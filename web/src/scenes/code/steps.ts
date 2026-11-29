/**
 * Code in memory: a program runs line by line, and each step shows the line,
 * the stack, the heap and the output. Pure: no React.
 *
 * The program comes from a template ("sum of 1 to 10"), from code a teacher
 * typed, or from the program already on the board (switching language).
 * Running it is always BoardBol's interpreter, never a model's guess.
 */
import { z } from 'zod';
import { LANGS, ProgramError, type Lang, type Program } from '../../core/program/ast';
import { runProgram, type ExecFrame } from '../../core/program/interpret';
import { guessLang, parseProgram } from '../../core/program/parse';
import type { BoardState, Step, Validation } from '../../core/types';
import { buildTemplate, MAX_RECURSION, MAX_ROUNDS, rounds, TEMPLATE_IDS, type TemplateId } from './templates';

export const codeSchema = z
  .object({
    template: z.enum(TEMPLATE_IDS as [TemplateId, ...TemplateId[]]).optional(),
    from: z.number().int().optional(),
    to: z.number().int().optional(),
    value: z.number().int().optional(),
    count: z.number().int().optional(),
    values: z.array(z.number().int()).max(12).optional(),
    /** Code a teacher typed or pasted, and the language it's in. */
    source: z.string().max(4000).optional(),
    srcLang: z.enum(['c', 'java', 'python']).optional(),
    /** Show it in this language. */
    lang: z.enum(['c', 'java', 'python']).optional(),
  })
  .passthrough();

export interface CodeParams {
  template?: TemplateId;
  from?: number;
  to?: number;
  value?: number;
  count?: number;
  values?: number[];
  source?: string;
  srcLang?: Lang;
  lang?: Lang;
  /** Resolved: the program to run, and the language it's shown in. */
  program?: Program;
  display?: Lang;
}

export interface CodeStepData {
  program: Program;
  lang: Lang;
  frame: ExecFrame;
}

const isLang = (v: unknown): v is Lang => LANGS.includes(v as Lang);

/** The program on the board now, if any (for "show it in Python"). */
function boardProgram(board: BoardState): Program | null {
  return board.scene === 'code' && board.params.program ? (board.params.program as Program) : null;
}

/** Work out the program. Throws ProgramError for code that can't run. */
function programFor(p: CodeParams, board: BoardState): Program | null {
  if (p.source) return parseProgram(p.source, p.srcLang ?? guessLang(p.source));
  if (p.template) return buildTemplate(p.template, p);
  return boardProgram(board);
}

export function validateCode(p: CodeParams, board: BoardState): Validation {
  const maxN = p.template ? MAX_RECURSION[p.template] : undefined;
  if (maxN !== undefined && (p.value ?? 4) > maxN) return { ok: false, errorKey: 'code.tooDeep', vars: { max: maxN } };
  if (maxN !== undefined && (p.value ?? 4) < 0) return { ok: false, errorKey: 'code.tooDeep', vars: { max: maxN } };
  if (p.template && rounds(p.template, p) > MAX_ROUNDS) return { ok: false, errorKey: 'code.tooMany', vars: { max: MAX_ROUNDS } };
  if (p.template && rounds(p.template, p) < 0) return { ok: false, errorKey: 'code.tooMany', vars: { max: MAX_ROUNDS } };
  try {
    const program = programFor(p, board);
    if (!program) return { ok: false, errorKey: 'code.nothing' };
  } catch (e) {
    if (e instanceof ProgramError) return { ok: false, errorKey: 'code.parseError', vars: { line: e.line, reason: e.reason } };
    throw e;
  }
  return { ok: true };
}

export function resolveCode(p: CodeParams, board: BoardState): CodeParams {
  const program = programFor(p, board) ?? buildTemplate('count', {});
  const prevDisplay = board.scene === 'code' ? (board.params.display as Lang | undefined) : undefined;
  // A language asked for now, else the program's own (typed code), else the teacher's setting.
  const display: Lang = p.lang ?? (p.source && !p.template ? (p.srcLang ?? guessLang(p.source)) : undefined) ?? (isLang(board.codeLang) ? board.codeLang : prevDisplay ?? 'java');
  return { ...p, program, display };
}

/** How long a step stays at 1x: long enough to read the line and the memory change. */
const HOLD: Partial<Record<ExecFrame['event'], number>> = {
  start: 1600,
  loopCheck: 2000,
  ifCheck: 2000,
  rangeStart: 2600,
  rangeNext: 1800,
  rangeEnd: 2600,
  scopeEnd: 2800,
  done: 2400,
  error: 4000,
};

export function buildCodeSteps(p: CodeParams): Step<CodeStepData>[] {
  const program = p.program ?? buildTemplate('count', {});
  const lang = p.display ?? 'java';
  const run = runProgram(program, lang);
  const last = run.frames.length - 1;
  return run.frames.map((frame, i) => ({
    id: `code.${i}`,
    data: { program, lang, frame },
    captionKey: frame.captionKey,
    captionVars: frame.captionVars,
    holdMs: HOLD[frame.event] ?? 1900,
    level: frame.level,
    // The caption bar gets the ending: the result, or what went wrong.
    reply: i === last ? { key: frame.captionKey, vars: frame.captionVars, tone: frame.error ? 'warn' : 'success' } : undefined,
  }));
}
