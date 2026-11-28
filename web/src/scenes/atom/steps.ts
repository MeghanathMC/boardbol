/** Chemistry: Bohr model of an atom, elements 1–20. Pure. */
import { z } from 'zod';
import type { Step, Validation } from '../../core/types';

export interface Element {
  z: number;
  symbol: string;
  name: string;
  /** Mass number of the most common isotope (school value). */
  mass: number;
}

export const ELEMENTS: Element[] = [
  { z: 1, symbol: 'H', name: 'Hydrogen', mass: 1 },
  { z: 2, symbol: 'He', name: 'Helium', mass: 4 },
  { z: 3, symbol: 'Li', name: 'Lithium', mass: 7 },
  { z: 4, symbol: 'Be', name: 'Beryllium', mass: 9 },
  { z: 5, symbol: 'B', name: 'Boron', mass: 11 },
  { z: 6, symbol: 'C', name: 'Carbon', mass: 12 },
  { z: 7, symbol: 'N', name: 'Nitrogen', mass: 14 },
  { z: 8, symbol: 'O', name: 'Oxygen', mass: 16 },
  { z: 9, symbol: 'F', name: 'Fluorine', mass: 19 },
  { z: 10, symbol: 'Ne', name: 'Neon', mass: 20 },
  { z: 11, symbol: 'Na', name: 'Sodium', mass: 23 },
  { z: 12, symbol: 'Mg', name: 'Magnesium', mass: 24 },
  { z: 13, symbol: 'Al', name: 'Aluminium', mass: 27 },
  { z: 14, symbol: 'Si', name: 'Silicon', mass: 28 },
  { z: 15, symbol: 'P', name: 'Phosphorus', mass: 31 },
  { z: 16, symbol: 'S', name: 'Sulphur', mass: 32 },
  { z: 17, symbol: 'Cl', name: 'Chlorine', mass: 35 },
  { z: 18, symbol: 'Ar', name: 'Argon', mass: 40 },
  { z: 19, symbol: 'K', name: 'Potassium', mass: 39 },
  { z: 20, symbol: 'Ca', name: 'Calcium', mass: 40 },
];

/** Spoken and spelt alternatives (American spellings, common mishearings). */
const ALIASES: Record<string, number> = {
  aluminum: 13,
  sulfur: 16,
  sulphur: 16,
  phosphorous: 15,
  flourine: 9,
  chlorin: 17,
  'so dium': 11,
};

export const SHELL_NAMES = ['K', 'L', 'M', 'N'];
const SHELL_CAP = [2, 8, 8, 2];

/** Find an element by name, alias, symbol (exact case-insensitive) or atomic number. */
export function findElement(query: string | number): Element | undefined {
  if (typeof query === 'number') return ELEMENTS.find((e) => e.z === query);
  const q = query.trim().toLowerCase();
  if (/^\d+$/.test(q)) return findElement(Number(q));
  const byName = ELEMENTS.find((e) => e.name.toLowerCase() === q);
  if (byName) return byName;
  if (ALIASES[q]) return findElement(ALIASES[q] as number);
  return ELEMENTS.find((e) => e.symbol.toLowerCase() === q);
}

/** Electron shells by the school 2, 8, 8, 2 rule (valid for Z = 1–20). */
export function shells(z: number): number[] {
  const out: number[] = [];
  let left = z;
  for (const cap of SHELL_CAP) {
    if (left <= 0) break;
    const put = Math.min(cap, left);
    out.push(put);
    left -= put;
  }
  return out;
}

/** Valence electrons and valency (0 for a full outer shell: He, Ne, Ar). */
export function valency(z: number): { valence: number; valency: number } {
  const s = shells(z);
  const valence = s[s.length - 1] as number;
  const full = (s.length === 1 && valence === 2) || valence === 8;
  return { valence, valency: full ? 0 : valence <= 4 ? valence : 8 - valence };
}

export interface AtomStepData {
  element: Element;
  /** Shells shown filled so far (0 = none). */
  filled: number;
  /** 1 nucleus, 2 empty shells, 3 filling, 4 summary. */
  phase: 1 | 2 | 3 | 4;
}

export const atomSchema = z.object({ element: z.string().optional(), z: z.number().optional() }).passthrough();

export interface AtomParams {
  /** A name, alias or symbol. */
  element?: string;
  /** Atomic number. */
  z?: number;
}

const resolveElement = (p: AtomParams) =>
  p.z !== undefined ? findElement(p.z) : p.element ? findElement(p.element) : undefined;

export function validateAtom(p: AtomParams): Validation {
  if (p.z === undefined && !p.element) return { ok: false, missing: ['element'], errorKey: 'atomAsk' };
  if (!resolveElement(p)) return { ok: false, errorKey: 'atomRange', vars: { what: p.element ?? String(p.z) } };
  return { ok: true };
}

export function resolveAtom(p: AtomParams): AtomParams {
  const e = resolveElement(p);
  return e ? { z: e.z, element: e.name } : p;
}

export function buildAtomSteps(p: AtomParams): Step<AtomStepData>[] {
  const element = resolveElement(p) as Element;
  const s = shells(element.z);
  const { valence, valency: v } = valency(element.z);
  const base = { name: element.name, symbol: element.symbol, p: element.z, n: element.mass - element.z };
  const steps: Step<AtomStepData>[] = [
    { id: 'atom.nucleus', data: { element, filled: 0, phase: 1 }, captionKey: 'atom.nucleus', captionVars: base, holdMs: 2000 },
    { id: 'atom.shells', data: { element, filled: 0, phase: 2 }, captionKey: 'atom.shells', captionVars: { count: s.length }, holdMs: 1600 },
  ];
  s.forEach((count, i) => {
    steps.push({
      id: `atom.fill${i}`,
      data: { element, filled: i + 1, phase: 3 },
      captionKey: 'atom.fill',
      captionVars: { shell: SHELL_NAMES[i] as string, count, cap: SHELL_CAP[i] as number },
      holdMs: 900 + count * 260,
    });
  });
  const vars = { ...base, config: s.join(', '), valence, valency: v };
  steps.push({
    id: 'atom.summary',
    data: { element, filled: s.length, phase: 4 },
    captionKey: 'atom.summary',
    captionVars: vars,
    holdMs: 2400,
    reply: { key: 'atom.summary', vars, tone: 'success' },
  });
  return steps;
}
