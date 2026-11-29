import { describe, expect, it } from 'vitest';
import { numberStmts, ProgramError, type Lang, type Program } from './ast';
import { runProgram } from './interpret';
import { parseProgram } from './parse';
import { programText } from './render';

const C_SUM = `#include <stdio.h>
int main() {
    int sum = 0;
    for (int i = 1; i <= 5; i++) {
        sum = sum + i;
    }
    printf("sum = %d\\n", sum);
    return 0;
}`;
const JAVA_SUM = `public class Main {
  public static void main(String[] args) {
    int sum = 0;
    for (int i = 1; i <= 5; i++) {
      sum = sum + i;
    }
    System.out.println("sum = " + sum);
  }
}`;
const PY_SUM = `sum = 0
for i in range(1, 6):
    sum = sum + i
print("sum =", sum)`;

const strip = (p: Program): unknown => JSON.parse(JSON.stringify(p, (k, v) => (k === 'id' ? undefined : v)));

describe('parsing C, Java and Python into one program', () => {
  it('the same loop in three languages runs to the same result', () => {
    for (const [src, lang] of [[C_SUM, 'c'], [JAVA_SUM, 'java'], [PY_SUM, 'python']] as [string, Lang][]) {
      const r = runProgram(parseProgram(src, lang), lang);
      expect(r.error).toBeNull();
      expect(r.output).toEqual(['sum = 15']);
      expect(r.finals.sum).toBe(15);
    }
  });

  it('C and Java parse to the identical program', () => {
    expect(strip(parseProgram(C_SUM, 'c'))).toEqual(strip(parseProgram(JAVA_SUM, 'java')));
  });

  it('printing back and parsing again gives the same program, in every language', () => {
    const p = parseProgram(JAVA_SUM, 'java');
    for (const lang of ['c', 'java', 'python'] as Lang[]) {
      const again = parseProgram(programText(p, lang), lang);
      const r = runProgram(again, lang);
      expect(r.output, lang).toEqual(['sum = 15']);
    }
  });

  it('shows the for loop the way each language writes it', () => {
    const p = parseProgram(PY_SUM, 'python');
    expect(programText(p, 'c')).toContain('for (int i = 1; i < 6; i++) {');
    expect(programText(p, 'java')).toContain('System.out.println("sum = " + sum);');
    expect(programText(p, 'python')).toContain('for i in range(1, 6):');
    expect(programText(p, 'c')).toContain('printf("sum = %d\\n", sum);');
  });

  it.each([
    ['int n;\nscanf("%d", &n);', 'c', 2, /reading input/],
    ['double x = 2.5;', 'java', 1, /whole numbers/],
    ['x = 10 / 3', 'python', 1, /use \/\//],
    ['n = int(input())', 'python', 1, /reading input/],
    ['for (int i = 0; i < 3; i++) {\n  sum += i;\n', 'java', 3, /closing \}/],
    ['def f():\n    def g():\n        return 1', 'python', 2, /functions inside functions/],
    ['int x = 1;\nint main() {\n  return x;\n}', 'c', 1, /globals/],
    ['a, b = b, a', 'python', 1, /temp variable/],
    ['int x = 5\nint y = 6;', 'c', 2, /;/],
  ])('%j (%s) is refused with a pointed reason', (src, lang, line, reason) => {
    try {
      parseProgram(src, lang as Lang);
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(ProgramError);
      expect((e as ProgramError).line).toBe(line);
      expect((e as ProgramError).reason).toMatch(reason);
    }
  });
});

describe('running: frames that teach', () => {
  const run = (src: string, lang: Lang) => runProgram(parseProgram(src, lang), lang);

  it('a for loop over n makes n + 1 checks, n bodies and n updates (C/Java)', () => {
    const r = run('int sum = 0;\nfor (int i = 0; i < 4; i++) {\n  sum += i;\n}', 'java');
    const count = (e: string) => r.frames.filter((f) => f.event === e).length;
    expect(count('loopCheck')).toBe(5);
    expect(r.frames.filter((f) => f.event === 'assign').length).toBe(4);
    expect(count('update')).toBe(4);
    const checks = r.frames.filter((f) => f.check).map((f) => `${f.check?.sub} ${f.check?.result}`);
    expect(checks).toEqual(['0 < 4 true', '1 < 4 true', '2 < 4 true', '3 < 4 true', '4 < 4 false']);
  });

  it('C/Java remove the counter after the loop; Python keeps it', () => {
    const java = run('int s = 0;\nfor (int i = 0; i < 3; i++) {\n  s += i;\n}', 'java');
    const end = java.frames.find((f) => f.event === 'scopeEnd');
    expect(end?.removed).toEqual(['i']);
    expect(java.frames.at(-1)?.vars.map((v) => v.name)).toEqual(['s']);
    expect(java.finals).toEqual({ s: 3 });

    const py = run('s = 0\nfor i in range(3):\n    s += i', 'python');
    expect(py.frames.some((f) => f.event === 'scopeEnd')).toBe(false);
    expect(py.finals).toEqual({ s: 3, i: 2 });
    expect(py.frames.find((f) => f.event === 'rangeEnd')?.captionVars).toMatchObject({ name: 'i', value: '2' });
  });

  it('captions carry the values: sum = sum + i -> 3 + 3 = 6', () => {
    const r = run('int sum = 0;\nfor (int i = 1; i <= 3; i++) {\n  sum = sum + i;\n}', 'c');
    const assigns = r.frames.filter((f) => f.captionKey === 'code.assign').map((f) => `${f.captionVars.calc} -> ${f.captionVars.value}`);
    expect(assigns).toEqual(['0 + 1 -> 1', '1 + 2 -> 3', '3 + 3 -> 6']);
    const changed = r.frames.find((f) => f.captionKey === 'code.assign' && f.captionVars.value === '3')?.vars.find((v) => v.name === 'sum');
    expect(changed).toMatchObject({ changed: true, prev: '1', shown: '3' });
  });

  it('integer division and remainder follow each language', () => {
    expect(run('int a = -7 / 2;\nint b = -7 % 2;', 'java').finals).toEqual({ a: -3, b: -1 });
    expect(run('a = -7 // 2\nb = -7 % 2', 'python').finals).toEqual({ a: -4, b: 1 });
  });

  it('while, if/else, break and continue', () => {
    const r = run(
      'int n = 10;\nint evens = 0;\nwhile (n > 0) {\n  n--;\n  if (n % 2 == 1) {\n    continue;\n  }\n  if (n < 3) {\n    break;\n  }\n  evens++;\n}\nSystem.out.println(evens);',
      'java',
    );
    expect(r.error).toBeNull();
    expect(r.output).toEqual(['3']); // 8, 6, 4
  });

  it('arrays live on the heap; the stack holds the address', () => {
    const r = run('int[] a = {4, 9, 2};\nint max = a[0];\nfor (int i = 1; i < a.length; i++) {\n  if (a[i] > max) {\n    max = a[i];\n  }\n}', 'java');
    expect(r.finals.max).toBe(9);
    const decl = r.frames.find((f) => f.captionKey === 'code.declArray');
    expect(decl?.heap[0]).toMatchObject({ owner: 'a', cells: [4, 9, 2] });
    expect(decl?.vars[0]?.ref).toBe(decl?.heap[0]?.addr);
    expect(r.frames.some((f) => f.heap[0]?.activeKind === 'read' && f.heap[0]?.active === 1)).toBe(true);
  });

  it('errors become a frame that explains them', () => {
    const bounds = run('int[] a = {1, 2, 3};\nint x = a[3];', 'java');
    expect(bounds.frames.at(-1)).toMatchObject({ event: 'error', captionKey: 'code.errBounds', captionVars: { name: 'a', index: 3, last: 2 } });
    expect(run('int x = 0;\nint y = 5 / x;', 'c').frames.at(-1)?.captionKey).toBe('code.errDivZero');
    const forever = run('int i = 0;\nwhile (i < 5) {\n  System.out.println(i);\n}', 'java');
    expect(forever.frames.at(-1)?.captionKey).toBe('code.errSteps');
    expect(forever.frames.length).toBeLessThanOrEqual(200);
  });

  it('a template-built program (no source) runs too', () => {
    const p = numberStmts({
      body: [
        { k: 'for', id: 0, init: { k: 'decl', id: 0, type: 'int', name: 'i', init: { k: 'num', v: 3 } }, cond: { k: 'bin', op: '>', l: { k: 'var', name: 'i' }, r: { k: 'num', v: 0 } }, update: { k: 'incr', id: 0, name: 'i', delta: -1 }, body: [{ k: 'print', id: 0, parts: [{ k: 'var', name: 'i' }], newline: true }] },
      ],
    });
    expect(runProgram(p, 'python').output).toEqual(['3', '2', '1']);
    expect(programText(p, 'python')).toContain('for i in range(3, 0, -1):');
  });
});
