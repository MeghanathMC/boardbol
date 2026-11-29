/**
 * Read a program a teacher typed or a model wrote, in C, Java or Python, and
 * check it fits the board. Pure.
 */
import { eachStmt, LIMITS, numberStmts, ProgramError, type Lang, type Program } from '../ast';
import { parseCLike } from './cLike';
import { parsePython } from './python';

export function parseProgram(src: string, lang: Lang): Program {
  const lines = src.split('\n').filter((l) => l.trim()).length;
  if (lines > LIMITS.lines + 8) throw new ProgramError(1, `programs up to about ${LIMITS.lines} lines fit on the board`);
  const p = numberStmts(lang === 'python' ? parsePython(src) : parseCLike(src, lang));
  if (p.body.length === 0) throw new ProgramError(1, 'there is no code to run');
  eachStmt(p.body, (s) => {
    if (s.k === 'decl' && s.init?.k === 'arr' && s.init.items.length > LIMITS.arrayCells) {
      throw new ProgramError(1, `arrays up to ${LIMITS.arrayCells} numbers fit on the board`);
    }
  });
  return p;
}

/** Guess the language of pasted code: Python if it has no braces or semicolons and uses ":" blocks. */
export function guessLang(src: string): Lang {
  if (/System\.out|\bpublic\b|String\[\]|boolean\b/.test(src)) return 'java';
  if (/printf\s*\(|#include|\bint\s+main\s*\(/.test(src)) return 'c';
  if (/:\s*$/m.test(src) && !/[{};]\s*$/m.test(src)) return 'python';
  if (/\bprint\s*\(/.test(src) && !/;\s*$/m.test(src)) return 'python';
  return 'java';
}
