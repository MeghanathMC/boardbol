import { describe, expect, it } from 'vitest';
import type { Lang } from './ast';
import { runProgram } from './interpret';
import { parseProgram } from './parse';
import { programText } from './render';

const run = (src: string, lang: Lang) => runProgram(parseProgram(src, lang), lang);

const JAVA_FACT = `public class Main {
    static int fact(int n) {
        if (n <= 1) {
            return 1;
        }
        return n * fact(n - 1);
    }

    public static void main(String[] args) {
        int result = fact(4);
        System.out.println("4! = " + result);
    }
}`;

const C_ADD = `#include <stdio.h>
int add(int a, int b) {
    int sum = a + b;
    return sum;
}
int main() {
    int x = add(2, 3);
    printf("%d\\n", x);
    return 0;
}`;

const PY_TOTAL = `def total(arr):
    s = 0
    for v in arr:
        s += v
    return s

marks = [4, 9, 2]
print(total(marks))`;

describe('functions and the call stack', () => {
  it('runs the same functions in C, Java and Python', () => {
    expect(run(C_ADD, 'c').output).toEqual(['5']);
    expect(run(JAVA_FACT, 'java').output).toEqual(['4! = 24']);
    expect(run(PY_TOTAL, 'python').output).toEqual(['15']);
  });

  it('a call pushes a frame with its parameters; return pops it and hands the value back', () => {
    const r = run(C_ADD, 'c');
    const call = r.frames.find((f) => f.event === 'call');
    expect(call?.stack.map((s) => s.label)).toEqual(['main()', 'add(a=2, b=3)']);
    expect(call?.vars.map((v) => `${v.name}=${v.shown}`)).toEqual(['a=2', 'b=3']);
    expect(call?.captionVars).toMatchObject({ call: 'add(2, 3)', params: 'a = 2, b = 3', caller: 'main()' });
    const ret = r.frames.find((f) => f.event === 'return');
    expect(ret?.returning).toEqual({ text: 'sum', calc: '5', value: '5' });
    const back = r.frames.find((f) => f.captionKey === 'code.declCall');
    expect(back?.stack.map((s) => s.label)).toEqual(['main()']);
    expect(back?.captionVars).toMatchObject({ expr: 'add(2, 3)', calc: '5', value: '5' });
  });

  it('recursion: the stack grows to fact(1), then unwinds with each value', () => {
    const r = run(JAVA_FACT, 'java');
    const deepest = Math.max(...r.frames.map((f) => f.stack.length));
    expect(deepest).toBe(5); // main + fact(4..1)
    const returns = r.frames.filter((f) => f.event === 'return').map((f) => `${f.captionVars.calc || f.captionVars.value}`);
    expect(returns).toEqual(['1', '2 * 1', '3 * 2', '4 * 6']);
    expect(r.finals).toEqual({ result: 24 });
  });

  it('arrays are passed by reference: both frames point at one heap block', () => {
    const r = run(PY_TOTAL, 'python');
    const inside = r.frames.find((f) => f.event === 'call');
    const main = inside?.stack[0]?.vars.find((v) => v.name === 'marks');
    const param = inside?.vars.find((v) => v.name === 'arr');
    expect(param?.ref).toBe(main?.ref);
    expect(inside?.heap).toHaveLength(1);
  });

  it('endless recursion is a stack overflow, explained', () => {
    const r = run('int f(int n) {\n  return f(n + 1);\n}\nint main() {\n  int x = f(1);\n}', 'c');
    expect(r.frames.at(-1)?.captionKey).toBe('code.errDepth');
  });

  it('void functions, and a function that forgets to return', () => {
    expect(run('def hello(n):\n    print("hi", n)\n\nhello(2)\nhello(3)', 'python').output).toEqual(['hi 2', 'hi 3']);
    expect(run('int f(int n) {\n  if (n > 0) {\n    return 1;\n  }\n}\nint main() {\n  int x = f(0);\n}', 'c').frames.at(-1)?.captionKey).toBe('code.errNoReturn');
  });

  it('prints functions above main in every language, and parses back the same', () => {
    const p = parseProgram(JAVA_FACT, 'java');
    expect(programText(p, 'c')).toMatch(/^int fact\(int n\) \{/);
    expect(programText(p, 'java')).toMatch(/^static int fact\(int n\) \{/);
    expect(programText(p, 'python')).toMatch(/^def fact\(n\):/);
    for (const lang of ['c', 'java', 'python'] as Lang[]) {
      expect(run(programText(p, lang), lang).output, lang).toEqual(['4! = 24']);
    }
  });
});
