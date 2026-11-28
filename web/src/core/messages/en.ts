/**
 * English message catalogue. Every string the user sees comes from here.
 * `{name}` placeholders are filled by t(key, vars).
 * T28 adds the Hinglish catalogue and the remaining reply keys.
 */
export const en = {
  // App chrome
  appName: 'BoardBol',
  untitled: 'Untitled',
  renameBoard: 'Rename board',
  canvasLabel: 'Teaching canvas',
  emptyHint: 'Say “Board, make an array of 10 elements, 5 to 14”',
  emptySubHint: 'Press the mic or the spacebar to start',

  // Scene names (title pill)
  'scene.array': 'Array',
  'scene.linear_search': 'Linear search',
  'scene.binary_search': 'Binary search',
  'scene.linked_list': 'Linked list',
  'scene.right_triangle': 'Right triangle',

  // Status pill
  'status.listening': 'Listening',
  'status.heard': 'Heard you',
  'status.error': 'Didn’t catch that',
  'status.off': 'Mic off',

  // Language badge
  'lang.en': 'EN',
  'lang.hi': 'HI',
  'lang.mixed': 'MIX',
  'lang.label': 'Command language',

  // Theme
  'theme.toLight': 'Switch to light mode',
  'theme.toDark': 'Switch to dark mode',

  // Zoom panel
  'zoom.in': 'Zoom in',
  'zoom.out': 'Zoom out',
  'zoom.fit': 'Fit to screen',
  'zoom.level': 'Zoom level',

  // Step panel
  'step.counter': 'Step {n} of {total}',
  'step.speed': '{speed}x',

  // Dock: label — voice phrase
  'dock.label': 'Board controls',
  'dock.back': 'Step back — say “Board, go back”',
  'dock.play': 'Play — say “Board, play”',
  'dock.pause': 'Pause — say “Board, pause”',
  'dock.next': 'Next step — say “Board, next step”',
  'dock.micOn': 'Start listening (Space)',
  'dock.micOff': 'Stop listening (Space)',
  'dock.undo': 'Undo — say “Board, undo”',
  'dock.redo': 'Redo — say “Board, redo”',
  'dock.clear': 'Clear — say “Board, clear”',
  'dock.demo': 'Play the demo',
  'dock.cheat': 'Voice commands',
  'help': 'Help and voice commands',

  // Cheat sheet
  'cheat.title': 'Say “Board” and then…',
  'cheat.close': 'Close',
  'cheat.wake': 'Board,',
  'cheat.ex1': 'make an array of 10 elements, 5 to 14',
  'cheat.ex2': 'binary search for 12',
  'cheat.ex3': 'linear search for 8',
  'cheat.ex4': 'change 14 to 40',
  'cheat.ex5': 'slower · faster · pause · play · go back',
  'cheat.ex6': 'undo · redo · clear',

  // Captions
  'caption.start': 'Say “Board” and a command',
  'caption.demo': 'Demo',

  // Pipeline replies
  didntCatch: 'Didn’t catch that — say it again?',
  unsupported:
    'I can draw arrays, searches, linked lists and right triangles. Try: Board, binary search for 12.',
  heard: '“{text}”',

  // Playback and history replies
  speed: 'Speed {speed}x',
  paused: 'Paused',
  playing: 'Playing',
  nextStep: 'Next step',
  prevStep: 'Back one step',
  replaying: 'Replaying',
  noSteps: 'Nothing to play yet',
  undone: 'Undone',
  redone: 'Redone',
  nothingToUndo: 'Nothing to undo',
  nothingToRedo: 'Nothing to redo',
  cleared: 'Cleared',
  explainOn: 'I’ll explain each step',
  explainOff: 'Explanations off',

  // Array
  'arr.range': 'Array of {n}: {first} to {last}',
  'arr.list': 'Array of {n}: {list}',
  'arr.changed': 'Changed {from} → {to}',
  'arr.added': 'Added {value} at the end',
  'arr.coloured': 'Coloured index {index} {colour}',
  'arr.sorted': 'Sorted: {list}',
  askValues: 'How many elements, and which numbers?',
  askValuesCount: 'Which {count} numbers should go in the array?',
  tooMany: 'I can show up to 16 boxes',
  noArray: 'Make an array first. Try: Board, make an array of 5 elements, 1 to 5.',
  valueNotFound: '{value} isn’t in the array',
  indexOut: 'There is no index {index}. Indexes go from 0 to {last}.',
  colourTarget: 'Which box should I colour?',

  // Searches
  askTarget: 'Which number should I search for?',
  find: 'Find {target}',
  notSorted: 'This array isn’t sorted. Say “Board, sort it” first.',
  'bs.setup': 'Find {target}: low = {low}, high = {high}',
  'bs.right': 'mid = {mid}: {value} < {target} → go right',
  'bs.left': 'mid = {mid}: {value} > {target} → go left',
  'bs.hit': 'mid = {mid}: {value} = {target} → found',
  'bs.crossed': 'low {low} > high {high} → not here',
  'bs.found': 'Found {target} at index {index} in {checks} {checksWord}',
  'bs.notFound': '{target} is not in the array — low crossed high',
  'ls.check': 'index {index}: {value} = {target}? no',
  'ls.hit': 'index {index}: {value} = {target} → found',
  'ls.end': 'Checked all {n} — no {target}',
  'ls.found': 'Found {target} at index {index} after {checks} {checksWord}',
  'ls.notFound': '{target} is not in the array',
  step: 'step',
  steps: 'steps',
  check: 'check',
  checks: 'checks',

  // Linked list
  askList: 'Which numbers should go in the linked list?',
  listTooLong: 'I can show up to 8 nodes',
  noList: 'Make a linked list first. Try: Board, linked list 3, 7, 9.',
  afterMissing: '{after} isn’t in the list',
  'll.drawn': 'Linked list: {list}',
  'll.newNode': 'new = Node({value})',
  'll.connect': 'new.next = {after}.next → {next}',
  'll.repoint': '{after}.next = new',
  'll.inserted': 'Inserted {value} after {after}',

  // Right triangle
  askSides: 'What are the two shorter sides?',
  sideRange: 'Sides can be from 1 to 12',
  'rt.triangle': 'Legs {a} and {b}. Hypotenuse c = ?',
  'rt.squareA': '{a}² = {a2}',
  'rt.squareB': '{b}² = {b2}',
  'rt.hyp': '{a}² + {b}² = {a2} + {b2} = {c2} = {c}²',
  'rt.hypRoot': '{a}² + {b}² = {a2} + {b2} = {c2}, so c = √{c2} ≈ {c}',

  // Mic problems (T31 turns these into banners)
  micBlocked: 'Allow microphone access in Chrome to use BoardBol',
  unsupportedBrowser: 'Voice needs Chrome or Edge. You can still watch the demo.',
  network: 'Voice needs internet. Reconnect to continue.',
} as const;

export type EnKey = keyof typeof en;
