/**
 * Print a program as C, Java or Python. Every line remembers which statement
 * (and which part of it) it shows, so the board can highlight the running
 * line in whichever language is on screen. Pure.
 */
import { rangeOf, type Expr, type FuncDef, type Lang, type Part, type Program, type Stmt, type ValueType } from './ast';

export type SegKind = 'kw' | 'type' | 'num' | 'str' | 'name' | 'op' | 'punct' | 'fn';

export interface Seg {
  text: string;
  kind: SegKind;
  /** Underlined when this part runs (e.g. the condition of a for line). */
  part?: Part;
}

export interface CodeLine {
  segs: Seg[];
  indent: number;
  stmt: number | null;
  part: Part;
}

const PREC: Record<string, number> = { '||': 1, '&&': 2, '==': 3, '!=': 3, '<': 4, '<=': 4, '>': 4, '>=': 4, '+': 5, '-': 5, '*': 6, '/': 6, '%': 6 };

const pyOp = (op: string) => ({ '&&': 'and', '||': 'or', '/': '//' })[op] ?? op;

/** Expression as source text in a language ("sum + i", "i < len(arr)"). */
export function exprText(e: Expr, lang: Lang, parentPrec = 0, rightSide = false): string {
  switch (e.k) {
    case 'num':
      return String(e.v);
    case 'bool':
      return lang === 'python' ? (e.v ? 'True' : 'False') : String(e.v);
    case 'str':
      return JSON.stringify(e.v);
    case 'var':
      return e.name;
    case 'index':
      return `${e.name}[${exprText(e.i, lang)}]`;
    case 'len':
      return lang === 'python' ? `len(${e.name})` : lang === 'java' ? `${e.name}.length` : `sizeof(${e.name}) / sizeof(${e.name}[0])`;
    case 'arr':
      return lang === 'python' ? `[${e.items.map((x) => exprText(x, lang)).join(', ')}]` : `{${e.items.map((x) => exprText(x, lang)).join(', ')}}`;
    case 'newArr':
      return lang === 'python' ? `[0] * ${exprText(e.size, lang, 6)}` : lang === 'java' ? `new int[${exprText(e.size, lang)}]` : `{0}`;
    case 'call':
      return `${e.name}(${e.args.map((a) => exprText(a, lang)).join(', ')})`;
    case 'un': {
      const inner = exprText(e.e, lang, 7);
      return e.op === '!' ? (lang === 'python' ? `not ${inner}` : `!${inner}`) : `-${inner}`;
    }
    case 'bin': {
      const p = PREC[e.op] ?? 0;
      const s = `${exprText(e.l, lang, p)} ${lang === 'python' ? pyOp(e.op) : e.op} ${exprText(e.r, lang, p, true)}`;
      return p < parentPrec || (rightSide && p === parentPrec) ? `(${s})` : s;
    }
  }
}

const typeName = (t: ValueType, lang: Lang) => (t === 'bool' ? (lang === 'java' ? 'boolean' : 'bool') : t === 'int[]' ? (lang === 'java' ? 'int[]' : 'int') : 'int');

/** Split a code string into coloured segments (keywords, numbers, strings…). */
function tokens(text: string, part?: Part): Seg[] {
  const out: Seg[] = [];
  const re = /("(?:[^"\\]|\\.)*"|f"(?:[^"\\]|\\.)*")|(\d+)|([A-Za-z_][A-Za-z0-9_.]*)|(\s+)|(.)/g;
  const KW = new Set(['for', 'while', 'if', 'else', 'elif', 'in', 'break', 'continue', 'return', 'new', 'and', 'or', 'not', 'True', 'False', 'true', 'false', 'void', 'public', 'static']);
  const TYPES = new Set(['int', 'bool', 'boolean', 'String', 'char']);
  const FNS = new Set(['printf', 'print', 'System.out.println', 'System.out.print', 'range', 'len', 'sizeof', 'main']);
  for (let m = re.exec(text); m; m = re.exec(text)) {
    const [whole, str, num, word] = m;
    const kind: SegKind = str ? 'str' : num ? 'num' : word ? (KW.has(word) ? 'kw' : TYPES.has(word) ? 'type' : FNS.has(word) ? 'fn' : 'name') : /[(){}[\];,:]/.test(whole) ? 'punct' : 'op';
    const last = out[out.length - 1];
    if (last && last.kind === kind && kind !== 'name' && last.part === part) last.text += whole;
    else out.push({ text: whole, kind, ...(part ? { part } : {}) });
  }
  return out;
}

/** The text of a simple statement, without the trailing semicolon (for a for-loop header). */
function simpleText(s: Stmt, lang: Lang): string {
  switch (s.k) {
    case 'decl': {
      if (lang === 'python') {
        if (!s.init) return `${s.name} = 0`;
        return `${s.name} = ${exprText(s.init, lang)}`;
      }
      if (s.type === 'int[]') {
        const init = s.init;
        if (lang === 'c') {
          if (init?.k === 'newArr') return init.size.k === 'num' ? `int ${s.name}[${init.size.v}] = {0}` : `int ${s.name}[${exprText(init.size, lang)}]`;
          return `int ${s.name}[] = ${init ? exprText(init, lang) : '{0}'}`;
        }
        return `int[] ${s.name} = ${init ? exprText(init, lang) : 'new int[0]'}`;
      }
      return `${typeName(s.type, lang)} ${s.name}${s.init ? ` = ${exprText(s.init, lang)}` : ''}`;
    }
    case 'assign': {
      const target = s.index ? `${s.name}[${exprText(s.index, lang)}]` : s.name;
      const op = lang === 'python' && s.op === '/=' ? '//=' : s.op;
      return `${target} ${op} ${exprText(s.value, lang)}`;
    }
    case 'incr':
      return lang === 'python' ? `${s.name} ${s.delta > 0 ? '+=' : '-='} 1` : `${s.name}${s.delta > 0 ? '++' : '--'}`;
    default:
      return '';
  }
}

const strBody = (s: string) => JSON.stringify(s).slice(1, -1);

function printText(s: Extract<Stmt, { k: 'print' }>, lang: Lang): string {
  const parts = s.parts;
  if (lang === 'c') {
    let fmt = '';
    const args: string[] = [];
    for (const p of parts) {
      if (p.k === 'str') fmt += strBody(p.v).replace(/%/g, '%%');
      else {
        fmt += '%d';
        args.push(exprText(p, lang));
      }
    }
    if (s.newline) fmt += '\\n';
    return `printf("${fmt}"${args.map((a) => `, ${a}`).join('')});`;
  }
  if (lang === 'java') {
    const fn = s.newline ? 'System.out.println' : 'System.out.print';
    if (parts.length === 0) return `${fn}();`;
    const texts = parts.map((p) => exprText(p, lang, 5));
    // "" + a + b: so two numbers print side by side instead of being added.
    if (parts.length > 1 && parts[0]?.k !== 'str') texts.unshift('""');
    return `${fn}(${texts.join(' + ')});`;
  }
  const end = s.newline ? '' : ', end=""';
  if (parts.length === 0) return `print(${end.slice(2)})`;
  if (parts.length === 1) return `print(${exprText(parts[0] as Expr, lang)}${end})`;
  const f = parts.map((p) => (p.k === 'str' ? strBody(p.v).replace(/[{}]/g, (c) => c + c) : `{${exprText(p, lang)}}`)).join('');
  return `print(f"${f}"${end})`;
}

/**
 * The whole program as lines. C and Java code sits inside main(); Python
 * needs no wrapper. Java uses the short `void main()` form (Java 25), so the
 * board shows the logic, not boilerplate.
 */
export function renderProgram(p: Program, lang: Lang): CodeLine[] {
  const lines: CodeLine[] = [];
  const add = (text: string, indent: number, stmt: number | null, part: Part = 'head') => lines.push({ segs: tokens(text), indent, stmt, part });
  const semi = lang === 'python' ? '' : ';';

  const block = (body: Stmt[], indent: number) => {
    for (const s of body) stmt(s, indent);
  };

  const closeBrace = (indent: number, id: number) => {
    if (lang !== 'python') add('}', indent, id, 'end');
  };

  const ifChain = (s: Extract<Stmt, { k: 'if' }>, indent: number, first: boolean) => {
    const cond = exprText(s.cond, lang);
    if (lang === 'python') add(`${first ? 'if' : 'elif'} ${cond}:`, indent, s.id);
    else lines.push({ segs: [...tokens(first ? 'if (' : '} else if ('), ...tokens(cond, 'cond'), ...tokens(') {')], indent, stmt: s.id, part: 'head' });
    block(s.then, indent + 1);
    const els = s.else;
    if (els && els.length === 1 && els[0]?.k === 'if') {
      ifChain(els[0], indent, false);
      return;
    }
    if (els) {
      add(lang === 'python' ? 'else:' : '} else {', indent, s.id, 'else');
      block(els, indent + 1);
    }
    closeBrace(indent, s.id);
  };

  const stmt = (s: Stmt, indent: number) => {
    switch (s.k) {
      case 'decl':
      case 'assign':
      case 'incr':
        add(simpleText(s, lang) + semi, indent, s.id);
        return;
      case 'print':
        add(printText(s, lang), indent, s.id);
        return;
      case 'break':
      case 'continue':
        add(s.k + semi, indent, s.id);
        return;
      case 'callStmt':
        add(exprText(s.call, lang) + semi, indent, s.id);
        return;
      case 'return':
        add(`return${s.value ? ` ${exprText(s.value, lang)}` : ''}${semi}`, indent, s.id);
        return;
      case 'if':
        ifChain(s, indent, true);
        return;
      case 'while':
        if (lang === 'python') lines.push({ segs: [...tokens('while '), ...tokens(exprText(s.cond, lang), 'cond'), ...tokens(':')], indent, stmt: s.id, part: 'head' });
        else lines.push({ segs: [...tokens('while ('), ...tokens(exprText(s.cond, lang), 'cond'), ...tokens(') {')], indent, stmt: s.id, part: 'head' });
        block(s.body, indent + 1);
        closeBrace(indent, s.id);
        return;
      case 'forEach':
        if (lang === 'python') add(`for ${s.name} in ${s.arr}:`, indent, s.id);
        else if (lang === 'java') add(`for (int ${s.name} : ${s.arr}) {`, indent, s.id);
        else {
          const k = `${s.name}_i`;
          add(`for (int ${k} = 0; ${k} < sizeof(${s.arr}) / sizeof(${s.arr}[0]); ${k}++) {`, indent, s.id);
          add(`int ${s.name} = ${s.arr}[${k}];`, indent + 1, s.id, 'item');
        }
        block(s.body, indent + 1);
        closeBrace(indent, s.id);
        return;
      case 'for': {
        if (lang === 'python') {
          const r = rangeOf(s);
          if (r) {
            const args = [exprText(r.start, lang), exprText(r.end, lang)];
            if (r.step !== 1) args.push(String(r.step));
            const simple = r.step === 1 && r.start.k === 'num' && r.start.v === 0;
            lines.push({
              segs: [...tokens('for '), ...tokens(r.name, 'init'), ...tokens(' in '), ...tokens(`range(${simple ? args[1] : args.join(', ')})`, 'cond'), ...tokens(':')],
              indent,
              stmt: s.id,
              part: 'head',
            });
            block(s.body, indent + 1);
            return;
          }
          // Not a counting loop: Python writes it as a while loop.
          if (s.init) add(simpleText(s.init, lang), indent, s.id, 'init');
          lines.push({ segs: [...tokens('while '), ...tokens(s.cond ? exprText(s.cond, lang) : 'True', 'cond'), ...tokens(':')], indent, stmt: s.id, part: 'cond' });
          block(s.body, indent + 1);
          if (s.update) add(simpleText(s.update, lang), indent + 1, s.id, 'update');
          return;
        }
        lines.push({
          segs: [
            ...tokens('for ('),
            ...tokens(s.init ? simpleText(s.init, lang) : '', 'init'),
            ...tokens('; '),
            ...tokens(s.cond ? exprText(s.cond, lang) : '', 'cond'),
            ...tokens('; '),
            ...tokens(s.update ? simpleText(s.update, lang) : '', 'update'),
            ...tokens(') {'),
          ],
          indent,
          stmt: s.id,
          part: 'head',
        });
        block(s.body, indent + 1);
        closeBrace(indent, s.id);
        return;
      }
    }
  };

  // Functions come first: C needs them defined before main, and it reads top-down in all three.
  for (const f of p.functions ?? []) {
    add(funcHead(f, lang), 0, f.id);
    block(f.body, 1);
    if (lang !== 'python') add('}', 0, f.id, 'end');
    lines.push({ segs: [], indent: 0, stmt: null, part: 'head' });
  }
  if (lang === 'python') {
    block(p.body, 0);
  } else {
    add(lang === 'java' ? 'void main() {' : 'int main() {', 0, null);
    block(p.body, 1);
    add('}', 0, null);
  }
  return lines;
}

/** "int add(int a, int b) {", "static int add(int a, int b) {", "def add(a, b):". */
function funcHead(f: FuncDef, lang: Lang): string {
  if (lang === 'python') return `def ${f.name}(${f.params.map((p) => p.name).join(', ')}):`;
  const param = (p: FuncDef['params'][number]) =>
    p.type === 'int[]' ? (lang === 'java' ? `int[] ${p.name}` : `int ${p.name}[]`) : `${p.type === 'bool' ? (lang === 'java' ? 'boolean' : 'bool') : 'int'} ${p.name}`;
  const ret = f.ret === 'bool' ? (lang === 'java' ? 'boolean' : 'bool') : f.ret;
  return `${lang === 'java' ? 'static ' : ''}${ret} ${f.name}(${f.params.map(param).join(', ')}) {`;
}

/** The line showing a statement's part, falling back to its first line. -1 if not shown. */
export function lineOf(lines: CodeLine[], stmt: number, part: Part): number {
  const exact = lines.findIndex((l) => l.stmt === stmt && l.part === part);
  if (exact >= 0) return exact;
  // A part that lives inside the head line (the condition of `for (...)`).
  return lines.findIndex((l) => l.stmt === stmt && (l.part === 'head' || l.part === 'cond'));
}

export const lineText = (l: CodeLine) => l.segs.map((s) => s.text).join('');

/** Plain source text, as a teacher would type it. */
export function programText(p: Program, lang: Lang): string {
  const unit = lang === 'python' ? '    ' : '    ';
  return renderProgram(p, lang)
    .map((l) => unit.repeat(l.indent) + lineText(l))
    .join('\n');
}
