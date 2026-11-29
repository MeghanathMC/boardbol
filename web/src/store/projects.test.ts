/**
 * Projects: make, open, save, rename and delete boards; the home page lists
 * them. Storage is an in-memory stand-in for the browser's localStorage.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mem = vi.hoisted(() => {
  const data = new Map<string, string>();
  const storage = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
    clear: () => data.clear(),
  };
  // Boards made before projects existed (the old global replay list).
  data.set(
    'boardbol.replays.v1',
    JSON.stringify([{ id: 'a', scene: 'atom', domain: 'chemistry', label: 'show the structure of sodium', said: 'sodium', at: 1000, params: { element: 'Sodium' }, steps: [{ id: 's0', data: {} }] }]),
  );
  (globalThis as { localStorage?: unknown }).localStorage = storage;
  return { data, storage };
});

const { useBoard, resetBoard } = await import('./board');
const { flush, useProjects } = await import('./projects');
const { runSaid } = await import('./pipeline');
const { configureReplies } = await import('./replies');

configureReplies({ tts: { speak: () => {}, cancel: () => {} }, chime: () => {} });
const P = () => useProjects.getState();

describe('projects', () => {
  it('boards made before projects existed become "My first board"', () => {
    const first = P().projects.find((p) => p.title === 'My first board');
    expect(first).toMatchObject({ scene: 'atom', domain: 'chemistry', count: 1 });
    expect(P().peek(first!.id)?.scene).toBe('atom');
  });

  describe('a new project', () => {
    beforeEach(() => {
      resetBoard();
      P().goHome();
    });

    it('opens an empty board with its title, and lists it first', () => {
      const id = P().create('Loops for 9B');
      expect(P()).toMatchObject({ view: 'board', currentId: id });
      expect(P().projects[0]?.title).toBe('Loops for 9B');
      expect(useBoard.getState()).toMatchObject({ title: 'Loops for 9B', scene: null, replays: [] });
    });

    it('saves what is drawn; opening it again shows the board as it was left, with its replays', () => {
      const id = P().create('Recursion');
      runSaid(['factorial of 3 using recursion']);
      flush();
      expect(P().projects[0]).toMatchObject({ id, scene: 'code', domain: 'cs', count: 1, label: 'factorial of 3 using recursion' });

      P().goHome();
      P().create('Something else');
      expect(useBoard.getState().replays).toEqual([]);

      P().open(id);
      const b = useBoard.getState();
      expect(b.scene).toBe('code');
      expect(b.replays).toHaveLength(1);
      expect(b.playing).toBe(false);
      expect(b.history).toEqual([]);
    });

    it('renaming on the board renames the project', () => {
      const id = P().create();
      useBoard.getState().setTitle('Graphs, period 3');
      flush();
      expect(P().projects.find((p) => p.id === id)?.title).toBe('Graphs, period 3');
    });

    it('rename and delete from the home page', () => {
      const id = P().create('Old name');
      P().goHome();
      P().rename(id, 'New name');
      expect(P().projects.find((p) => p.id === id)?.title).toBe('New name');
      P().remove(id);
      expect(P().projects.some((p) => p.id === id)).toBe(false);
      expect(mem.data.has(`boardbol.project.${id}`)).toBe(false);
    });

    it('going home stops playback and closes side panels', () => {
      P().create();
      runSaid(['for loop from 1 to 3']);
      useBoard.getState().toggleReplays(true);
      P().goHome();
      expect(useBoard.getState()).toMatchObject({ playing: false, replaysOpen: false });
      expect(P()).toMatchObject({ view: 'home', currentId: null });
    });

    it('examples run through the rules (no model) and land in Replays', () => {
      P().create('Pythagoras');
      runSaid(['right triangle with sides 3 and 4, show squares']);
      expect(useBoard.getState().scene).toBe('right_triangle');
      expect(useBoard.getState().replays[0]?.scene).toBe('right_triangle');
    });
  });
});
