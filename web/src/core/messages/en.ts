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

  // Mic problems (T31 turns these into banners)
  micBlocked: 'Allow microphone access in Chrome to use BoardBol',
  unsupportedBrowser: 'Voice needs Chrome or Edge. You can still watch the demo.',
  network: 'Voice needs internet. Reconnect to continue.',
} as const;

export type EnKey = keyof typeof en;
