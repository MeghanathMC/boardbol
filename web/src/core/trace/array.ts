/**
 * Array traces: what an array algorithm does, frame by frame. Pure.
 *
 * An algorithm drives an ArrayRecorder the way the textbook code reads
 * (compare, swap, write, move a pointer, mark sorted...) and calls emit()
 * whenever the class should see a new picture. Every frame is a full
 * snapshot, so the player can jump anywhere and back/undo draws instantly.
 */
import type { MessageKey, MessageVars, Reply } from '../types';

export type MarkKind =
  | 'active' // the cell being looked at
  | 'compare' // one of two cells being compared
  | 'found'
  | 'discard' // ruled out
  | 'sorted' // in its final position
  | 'pivot'
  | 'min';

export interface TraceCell {
  /** Stable identity, so a swap animates the number moving. */
  id: string;
  value: number;
}

export interface TracePointer {
  name: string;
  /** May be -1 or n (just outside the array). */
  index: number;
  side: 'top' | 'bottom';
}

export type RangeKind = 'active' | 'left' | 'right';

export interface TraceRange {
  from: number;
  to: number;
  kind: RangeKind;
}

export interface Mark {
  index: number;
  kind: MarkKind;
}

/** A helper row under the array, such as merge sort's temp array. */
export interface AuxRow {
  /** Message key for the row's label, e.g. 'trace.temp'. */
  labelKey: string;
  cells: (number | null)[];
  /** Main-array index the first aux cell lines up under. */
  offset: number;
  /** Aux cell to highlight (the one just written). */
  active?: number;
}

export interface Counters {
  comparisons: number;
  swaps: number;
  writes: number;
}

export interface ArrayFrame {
  cells: TraceCell[];
  marks: Mark[];
  pointers: TracePointer[];
  ranges: TraceRange[];
  swap?: [number, number];
  aux: AuxRow[];
  counters: Counters;
  /** How to show the counters, e.g. 'trace.counters' (swaps) or 'trace.countersWrites'. */
  countersKey: MessageKey;
  caption: { key: MessageKey; vars?: MessageVars };
  /** 'pass' frames are the ones kept by "show only passes". */
  level: 'detail' | 'pass';
  holdMs?: number;
  reply?: Reply;
}

export interface EmitOptions {
  level?: 'detail' | 'pass';
  holdMs?: number;
  reply?: Reply;
}

/** When a cell has several marks, the most telling one wins. */
const MARK_ORDER: MarkKind[] = ['found', 'pivot', 'active', 'compare', 'min', 'sorted', 'discard'];

export class ArrayRecorder {
  readonly frames: ArrayFrame[] = [];
  private cells: TraceCell[];
  private pointers = new Map<string, TracePointer>();
  private persistent = new Map<number, MarkKind>();
  private transient: Mark[] = [];
  private ranges = new Map<RangeKind, TraceRange>();
  private auxRows: AuxRow[] = [];
  private swapPair: [number, number] | undefined;
  private counters: Counters = { comparisons: 0, swaps: 0, writes: 0 };
  private nextId: number;

  constructor(
    values: number[],
    private readonly countersKey: MessageKey = 'trace.counters',
  ) {
    this.cells = values.map((value, i) => ({ id: `c${i}`, value }));
    this.nextId = values.length;
  }

  get length(): number {
    return this.cells.length;
  }

  get values(): number[] {
    return this.cells.map((c) => c.value);
  }

  get stats(): Counters {
    return { ...this.counters };
  }

  at(i: number): number {
    return (this.cells[i] as TraceCell).value;
  }

  /** Place (or with null, remove) a named pointer. */
  pointer(name: string, index: number | null, side: 'top' | 'bottom' = 'top'): this {
    if (index === null) this.pointers.delete(name);
    else this.pointers.set(name, { name, index, side });
    return this;
  }

  /** Count a comparison and highlight the cells for the next frame. */
  compare(i: number, j?: number): this {
    this.counters.comparisons++;
    this.transient.push({ index: i, kind: 'compare' });
    if (j !== undefined) this.transient.push({ index: j, kind: 'compare' });
    return this;
  }

  /** Swap two cells; the next frame animates them changing places. */
  swap(i: number, j: number): this {
    if (i === j) return this;
    const a = this.cells[i] as TraceCell;
    this.cells[i] = this.cells[j] as TraceCell;
    this.cells[j] = a;
    this.counters.swaps++;
    this.swapPair = [i, j];
    return this;
  }

  /** Overwrite a value (merge sort's copy-back). The new number drops in. */
  write(i: number, value: number): this {
    this.cells[i] = { id: `c${this.nextId++}`, value };
    this.counters.writes++;
    return this;
  }

  mark(kind: MarkKind, ...indexes: number[]): this {
    for (const i of indexes) this.persistent.set(i, kind);
    return this;
  }

  unmark(...indexes: number[]): this {
    for (const i of indexes) this.persistent.delete(i);
    return this;
  }

  /** A mark for the next frame only. */
  flash(kind: MarkKind, ...indexes: number[]): this {
    for (const index of indexes) this.transient.push({ index, kind });
    return this;
  }

  range(kind: RangeKind, from: number | null, to?: number): this {
    if (from === null || to === undefined || to < from) this.ranges.delete(kind);
    else this.ranges.set(kind, { from, to, kind });
    return this;
  }

  aux(rows: AuxRow[]): this {
    this.auxRows = rows.map((r) => ({ ...r, cells: [...r.cells] }));
    return this;
  }

  /** Snapshot the current state as a frame. */
  emit(captionKey: MessageKey, vars?: MessageVars, opts: EmitOptions = {}): this {
    const byIndex = new Map<number, MarkKind>();
    const consider = (index: number, kind: MarkKind) => {
      const prev = byIndex.get(index);
      if (!prev || MARK_ORDER.indexOf(kind) < MARK_ORDER.indexOf(prev)) byIndex.set(index, kind);
    };
    for (const [i, k] of this.persistent) consider(i, k);
    for (const m of this.transient) consider(m.index, m.kind);

    this.frames.push({
      cells: this.cells.map((c) => ({ ...c })),
      marks: [...byIndex].map(([index, kind]) => ({ index, kind })),
      pointers: [...this.pointers.values()].map((p) => ({ ...p })),
      ranges: [...this.ranges.values()].map((r) => ({ ...r })),
      swap: this.swapPair,
      aux: this.auxRows.map((r) => ({ ...r, cells: [...r.cells] })),
      counters: { ...this.counters },
      countersKey: this.countersKey,
      caption: { key: captionKey, vars },
      level: opts.level ?? 'detail',
      holdMs: opts.holdMs,
      reply: opts.reply,
    });
    this.transient = [];
    this.swapPair = undefined;
    return this;
  }
}
