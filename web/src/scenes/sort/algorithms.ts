/**
 * Sorting algorithms as traces (pure). Each reads like the textbook version;
 * the recorder turns every interesting moment into a frame.
 */
import { ArrayRecorder, type ArrayFrame } from '../../core/trace/array';

export type SortAlgorithm = 'bubble' | 'merge';

export const SORT_NAMES: Record<SortAlgorithm, string> = {
  bubble: 'sort.bubble',
  merge: 'sort.merge',
};

export const SORT_COMPLEXITY: Record<SortAlgorithm, string> = {
  bubble: 'O(n²)',
  merge: 'O(n log n)',
};

/** Bubble sort with early exit: neighbours swap until a pass makes no swaps. */
export function bubbleSort(values: number[]): ArrayFrame[] {
  const rec = new ArrayRecorder(values);
  const n = rec.length;
  rec.emit('bub.start', { n }, { level: 'pass', holdMs: 1400 });

  for (let pass = 0; pass < n - 1; pass++) {
    let swapped = false;
    const last = n - 1 - pass;
    for (let j = 0; j < last; j++) {
      const a = rec.at(j);
      const b = rec.at(j + 1);
      rec.pointer('j', j).pointer('j+1', j + 1).compare(j, j + 1);
      if (a > b) {
        rec.emit('bub.cmpSwap', { a, b }, { holdMs: 900 });
        rec.swap(j, j + 1).emit('bub.swapped', { a, b }, { holdMs: 900 });
        swapped = true;
      } else {
        rec.emit('bub.cmpKeep', { a, b }, { holdMs: 900 });
      }
    }
    rec.pointer('j', null).pointer('j+1', null).mark('sorted', last);
    if (!swapped) {
      for (let i = 0; i < last; i++) rec.mark('sorted', i);
      rec.emit('bub.early', { pass: pass + 1 }, { level: 'pass', holdMs: 1500 });
      return finish(rec, 'bubble');
    }
    rec.emit('bub.pass', { pass: pass + 1, value: rec.at(last) }, { level: 'pass', holdMs: 1200 });
  }
  rec.mark('sorted', 0);
  return finish(rec, 'bubble');
}

/** Top-down merge sort: split into halves, sort each, merge through a temp row. */
export function mergeSort(values: number[]): ArrayFrame[] {
  const rec = new ArrayRecorder(values, 'trace.countersWrites');
  const n = rec.length;
  rec.emit('mer.start', { n }, { level: 'pass', holdMs: 1400 });

  const slice = (lo: number, hi: number) => rec.values.slice(lo, hi + 1).join(', ');

  const sort = (lo: number, hi: number): void => {
    if (lo >= hi) return;
    const mid = Math.floor((lo + hi) / 2);
    rec.range('active', lo, hi).range('left', lo, mid).range('right', mid + 1, hi);
    rec.emit('mer.split', { left: slice(lo, mid), right: slice(mid + 1, hi) }, { holdMs: 1100 });
    sort(lo, mid);
    sort(mid + 1, hi);
    merge(lo, mid, hi);
  };

  const merge = (lo: number, mid: number, hi: number): void => {
    const temp: (number | null)[] = Array.from({ length: hi - lo + 1 }, () => null);
    const row = (active?: number) => [{ labelKey: 'trace.temp', cells: temp, offset: lo, active }];
    rec.range('active', lo, hi).range('left', lo, mid).range('right', mid + 1, hi).aux(row());
    rec.emit('mer.merge', { left: slice(lo, mid), right: slice(mid + 1, hi) }, { holdMs: 1100 });

    let i = lo;
    let j = mid + 1;
    let k = 0;
    while (i <= mid && j <= hi) {
      const a = rec.at(i);
      const b = rec.at(j);
      rec.pointer('i', i).pointer('j', j).compare(i, j);
      // "<=" keeps equal values in their original order (stable).
      const takeLeft = a <= b;
      temp[k] = takeLeft ? a : b;
      rec.aux(row(k));
      rec.emit('mer.take', { a, b, v: temp[k] as number }, { holdMs: 1000 });
      if (takeLeft) i++;
      else j++;
      k++;
    }
    while (i <= mid || j <= hi) {
      const from = i <= mid ? i++ : j++;
      temp[k] = rec.at(from);
      rec.pointer('i', i <= mid ? i : null).pointer('j', j <= hi ? j : null).aux(row(k));
      rec.emit('mer.rest', { v: temp[k] as number }, { holdMs: 800 });
      k++;
    }

    rec.pointer('i', null).pointer('j', null);
    temp.forEach((v, t) => rec.write(lo + t, v as number));
    if (lo === 0 && hi === n - 1) for (let t = 0; t < n; t++) rec.mark('sorted', t);
    rec.aux([]).range('left', null).range('right', null);
    rec.emit('mer.copy', { list: slice(lo, hi) }, { level: 'pass', holdMs: 1200 });
  };

  sort(0, n - 1);
  rec.range('active', null).range('left', null).range('right', null);
  for (let t = 0; t < n; t++) rec.mark('sorted', t);
  return finish(rec, 'merge');
}

/** Final frame: everything sorted, with the counts and the complexity. */
function finish(rec: ArrayRecorder, algorithm: SortAlgorithm): ArrayFrame[] {
  for (let t = 0; t < rec.length; t++) rec.mark('sorted', t);
  const s = rec.stats;
  const vars = {
    name: algorithm,
    comparisons: s.comparisons,
    swaps: algorithm === 'merge' ? s.writes : s.swaps,
    big: SORT_COMPLEXITY[algorithm],
    list: rec.values.join(', '),
  };
  const key = algorithm === 'merge' ? 'sort.doneMerge' : 'sort.done';
  rec.emit(key, vars, { level: 'pass', holdMs: 1600, reply: { key, vars, tone: 'success' } });
  return rec.frames;
}

export const SORTERS: Record<SortAlgorithm, (values: number[]) => ArrayFrame[]> = {
  bubble: bubbleSort,
  merge: mergeSort,
};
