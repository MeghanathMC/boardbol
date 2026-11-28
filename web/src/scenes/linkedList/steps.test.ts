import type { BoardState } from '../../core/types';
import { initialBoardState } from '../../store/board';
import { buildLinkedListSteps, resolveLinkedList, validateLinkedList } from './steps';

const board = (values?: number[]): BoardState => ({
  ...initialBoardState(),
  ...(values ? { scene: 'linked_list' as const, params: { values } } : {}),
});

describe('linked list: validate', () => {
  it('asks for values and caps at 8 nodes', () => {
    expect(validateLinkedList({}, board())).toMatchObject({ missing: ['values'], errorKey: 'askList' });
    expect(validateLinkedList({ values: [1, 2, 3, 4, 5, 6, 7, 8, 9] }, board())).toMatchObject({ errorKey: 'listTooLong' });
  });
  it('insert needs a list, and the "after" value must exist', () => {
    expect(validateLinkedList({ insert: 5, after: 3 }, board())).toMatchObject({ errorKey: 'noList' });
    expect(validateLinkedList({ insert: 5, after: 4 }, board([3, 7]))).toMatchObject({ errorKey: 'afterMissing' });
    expect(validateLinkedList({ insert: 5, after: 3 }, board([3, 7])).ok).toBe(true);
  });
});

describe('linked list: steps', () => {
  it('draws a list as one build step', () => {
    const steps = buildLinkedListSteps({ values: [3, 7, 9] });
    expect(steps).toHaveLength(1);
    expect(steps[0]).toMatchObject({ data: { phase: 'draw', build: true }, reply: { vars: { list: '3 → 7 → 9' } } });
  });

  it('insert 5 after 3: new node, connect it to 7, THEN re-point 3', () => {
    const p = resolveLinkedList({ insert: 5, after: 3 }, board([3, 7, 9]));
    expect(p.values).toEqual([3, 5, 7, 9]);
    const steps = buildLinkedListSteps(p);
    expect(steps.map((s) => s.data.phase)).toEqual(['newNode', 'connect', 'repoint']);
    expect(steps[1]?.captionVars).toEqual({ after: 3, next: 7 });
    expect(steps[2]?.reply).toMatchObject({ key: 'll.inserted', vars: { value: 5, after: 3 } });
  });

  it('insert after the last node connects the new node to null', () => {
    const p = resolveLinkedList({ insert: 10, after: 9 }, board([3, 7, 9]));
    expect(p.values).toEqual([3, 7, 9, 10]);
    expect(buildLinkedListSteps(p)[1]?.captionVars).toEqual({ after: 9, next: 'null' });
  });

  it('uses the first match when the value repeats', () => {
    expect(resolveLinkedList({ insert: 1, after: 2 }, board([2, 2])).values).toEqual([2, 1, 2]);
  });
});
