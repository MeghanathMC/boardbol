/**
 * Demo mode script (T33). Each line is fed through the same handleUtterance()
 * that live voice uses, so the demo can only show what voice really does.
 * Follows the PRD's demo-video order: core flow, controls and edits,
 * the safety checks, Hinglish, then the other scenes.
 */
export interface DemoLine {
  /** What the teacher "says". */
  transcript: string;
  /** Extra pause after the scene finishes, in ms at 1x (default 1200). */
  pauseAfter?: number;
}

export const DEMO_SCRIPT: DemoLine[] = [
  // Core flow
  { transcript: 'make an array of 10 elements, 5 to 14' },
  // "minary" shows the vocabulary fix: the caption underlines "binary".
  { transcript: 'minary search for 12' },
  { transcript: 'now search for 3', pauseAfter: 1600 },

  // Normal teaching talk that isn't a command changes nothing.
  { transcript: 'So you see, every step throws away half of the boxes', pauseAfter: 1800 },

  // Controls and edits
  { transcript: 'change 14 to 40' },
  { transcript: 'linear search for 8' },

  // Teaching mistake: binary search on an unsorted array is refused, not silently fixed.
  { transcript: 'array 9, 3, 7, 1, 5' },
  { transcript: 'binary search for 7', pauseAfter: 2200 },
  { transcript: 'sort it' },
  { transcript: 'binary search for 7' },

  // Hinglish
  { transcript: '3 ko search karo', pauseAfter: 1600 },

  // Other scenes
  { transcript: 'linked list 3, 7, 9' },
  { transcript: 'insert 5 after 3' },
  { transcript: 'right triangle with sides 3 and 4, show squares', pauseAfter: 2500 },
];
