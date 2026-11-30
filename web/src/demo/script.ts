/**
 * Demo mode script (T33). Each line is fed through the same handleUtterance()
 * that live voice uses, so the demo can only show what voice really does.
 * One stop per domain, in the order of the demo video: arrays, search and a
 * linked list, then a graph, Pythagoras, atoms and a projectile, so every
 * subject appears early, then sorting, and code in memory last.
 */
export interface DemoLine {
  /** What the teacher "says". */
  transcript: string;
  /** Extra pause after the scene finishes, in ms at 1x (default 1200). */
  pauseAfter?: number;
}

export const DEMO_SCRIPT: DemoLine[] = [
  // Computer science: arrays and searching
  { transcript: 'make an array of 10 elements, 5 to 14' },
  // "minary" shows the vocabulary fix: the caption underlines "binary".
  { transcript: 'minary search for 12', pauseAfter: 1600 },

  // Normal teaching talk that isn't a command changes nothing.
  { transcript: 'So you see, every step throws away half of the boxes', pauseAfter: 1600 },

  // Linked list
  { transcript: 'linked list 3, 7, 9' },
  { transcript: 'insert 5 after 3' },

  // Then variety first, so every subject shows up early: a graph, a triangle,
  // atoms and a projectile.
  // Graphs: Dijkstra's shortest path on the sample graph
  { transcript: 'shortest path from A to F', pauseAfter: 2200 },

  // Maths
  { transcript: 'right triangle with sides 3 and 4, show squares', pauseAfter: 2000 },

  // Chemistry, the second line in Hinglish
  { transcript: 'show the structure of sodium', pauseAfter: 1600 },
  { transcript: 'chlorine ka atomic structure', pauseAfter: 2000 },

  // Physics
  { transcript: 'throw a ball at 45 degrees at 20 metres per second', pauseAfter: 2000 },

  // Sorting: two algorithms
  { transcript: 'bubble sort 7 3 9 1 5', pauseAfter: 1600 },
  { transcript: 'merge sort 8 3 5 1 9 2', pauseAfter: 1600 },

  // Code in memory: a for loop running line by line, then the same program in Python
  { transcript: 'sum of 1 to 3 using a for loop', pauseAfter: 1600 },
  { transcript: 'show it in python', pauseAfter: 2500 },
];
