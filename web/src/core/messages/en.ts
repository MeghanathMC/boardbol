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
  emptyHint: 'Say “make an array of 10 elements, 5 to 14”',
  emptySubHint: 'Press the mic or the spacebar to start',

  // Domains
  'domain.cs': 'Computer science',
  'domain.maths': 'Maths',
  'domain.physics': 'Physics',
  'domain.chemistry': 'Chemistry',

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
  'status.demo': 'Demo playing',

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
  'dock.back': 'Step back — say “go back”',
  'dock.play': 'Play — say “play”',
  'dock.pause': 'Pause — say “pause”',
  'dock.next': 'Next step — say “next step”',
  'dock.micOn': 'Start listening (Space)',
  'dock.micOff': 'Stop listening (Space)',
  'dock.undo': 'Undo — say “undo”',
  'dock.redo': 'Redo — say “redo”',
  'dock.clear': 'Clear — say “clear”',
  'dock.demo': 'Play the demo',
  'dock.demoStop': 'Stop the demo',
  'dock.cheat': 'Voice commands',
  'help': 'Help and voice commands',

  // Cheat sheet
  'cheat.title': 'Things you can say',
  'cheat.close': 'Close',
  'cheat.controls': 'Playback and history',
  'cheat.hinglish': 'Hinglish works too: “12 ko search karo”, “das elements ka array banao, 1 se 10”. Starting with “Board, …” also works.',

  // Captions
  'caption.start': 'Listening — try “binary search for 12”',
  'caption.demo': 'Demo',

  'status.thinking': 'Thinking…',

  // Pipeline replies
  didntCatch: 'Didn’t catch that — say it again?',
  unsupported:
    'I can draw arrays, searches, linked lists and right triangles. Try: “binary search for 12”.',
  heard: '“{text}”',
  /** Free text from the AI layer (already in the teacher's language). */
  raw: '{text}',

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

  // Labels drawn on the canvas (CS terms stay in English in every language)
  'label.low': 'low',
  'label.high': 'high',
  'label.mid': 'mid',
  'label.i': 'i',
  'label.null': 'null',
  'label.crossed': 'low > high',
  'label.cUnknown': 'c = ?',
  'label.c': 'c = {c}',

  // Array
  'arr.range': 'Array of {n}: {first} to {last}',
  'arr.list': 'Array of {n}: {list}',
  'arr.changed': 'Changed {from} → {to}',
  'arr.added': 'Added {value} at the end',
  'arr.coloured': 'Coloured index {index} {colour}',
  'arr.sorted': 'Sorted: {list}',
  'arr.empty': 'Array of {n} empty boxes — now add some numbers',
  'arr.filled': 'Filled: {list}',
  'arr.removed': 'Removed {value}',
  arrayEmpty: 'Some boxes are still empty. Add numbers first, like “add some numbers”.',
  lastBox: 'An array needs at least one box',
  askValues: 'How many elements, and which numbers?',
  askValuesCount: 'Which {count} numbers should go in the array?',
  tooMany: 'I can show up to 16 boxes',
  noArray: 'Make an array first. Try: “make an array of 5 elements, 1 to 5”.',
  valueNotFound: '{value} isn’t in the array',
  indexOut: 'There is no index {index}. Indexes go from 0 to {last}.',
  colourTarget: 'Which box should I colour?',

  // Searches
  askTarget: 'Which number should I search for?',
  find: 'Find {target}',
  notSorted: 'This array isn’t sorted. Say “sort it” first.',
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

  // Sorting
  'scene.sort': 'Sorting',
  'sort.bubble': 'Bubble sort',
  'sort.merge': 'Merge sort',
  sortTooMany: 'That’s a lot of steps to watch. Use {max} numbers or fewer for this sort.',
  'trace.counters': 'Comparisons {comparisons} · Swaps {swaps}',
  'trace.countersWrites': 'Comparisons {comparisons} · Writes {writes}',
  'trace.temp': 'temp',
  'bub.start': 'Bubble sort: compare neighbours, swap when the left one is bigger',
  'bub.cmpSwap': '{a} > {b} → swap',
  'bub.cmpKeep': '{a} ≤ {b} → keep',
  'bub.swapped': 'Swapped {a} and {b}',
  'bub.pass': 'Pass {pass} done: {value} has bubbled into place',
  'bub.early': 'No swaps in pass {pass}, so it’s already sorted. Stop early.',
  'sort.done': 'Bubble sort done: {list} · {comparisons} comparisons, {swaps} swaps · {big}',
  'mer.start': 'Merge sort: split into halves, sort each half, merge them back',
  'mer.split': 'Split into [{left}] and [{right}]',
  'mer.merge': 'Merge [{left}] with [{right}]',
  'mer.take': '{a} vs {b} → take {v}',
  'mer.rest': 'Copy the rest: {v}',
  'mer.copy': 'Copy back: [{list}]',
  'sort.doneMerge': 'Merge sort done: {list} · {comparisons} comparisons · {big}',
  'bub.cmpSwap.say': '{a} is bigger than {b}, so we swap them.',
  'bub.cmpKeep.say': '{a} is not bigger than {b}, so they stay.',
  'bub.pass.say': 'End of pass {pass}. {value} is now in its final place.',
  'mer.take.say': 'Compare {a} and {b}. {v} is smaller, so it goes into the temp array.',

  // Graphs
  'scene.graph': 'Graph',
  'graph.drawn': 'A graph with {nodes} nodes and {edges} weighted edges',
  'graph.queue': 'Queue',
  'graph.visited': 'Visited',
  'graph.empty': '(empty)',
  'graph.node': 'Node',
  'graph.dist': 'Dist',
  'graph.prev': 'From',
  graphAskStart: 'Which node should I start from?',
  graphNoNode: 'There’s no node {node} on this graph',
  graphTooBig: 'I can draw up to {nodes} nodes',
  graphWeights: 'Edge weights must be positive numbers',
  'bfs.start': 'BFS from {start}: put {start} in the queue',
  'bfs.visit': 'Take {node} from the front of the queue',
  'bfs.enqueue': '{node} is new: mark it and add it to the queue (from {from})',
  'bfs.done': 'BFS from {start} visits: {order}',
  'dij.start': 'Dijkstra from {start} to {target}: distance to {start} is 0, all others ∞',
  'dij.startAll': 'Dijkstra from {start}: distance to {start} is 0, all others ∞',
  'dij.pick': 'Closest unvisited node: {node} (distance {dist})',
  'dij.relax': '{from} → {node}: {old} → {next} (shorter, via {from})',
  'dij.keep': '{from} → {node}: {via} is not shorter than {old}, keep it',
  'dij.path': 'Shortest path {start} → {target}: {path}, distance {dist}',
  'dij.doneAll': 'Shortest distances from {start}: {list}',
  'dij.unreachable': '{target} can’t be reached from {start}',
  'bfs.visit.say': 'Take {node} from the front of the queue.',
  'bfs.enqueue.say': '{node} is new, so it joins the back of the queue.',
  'dij.pick.say': 'The closest unvisited node is {node}, at distance {dist}.',
  'dij.relax.say': 'Going through {from}, {node} costs {next}. That is shorter, so update it.',
  'dij.keep.say': 'Through {from}, {node} would cost {via}, which is not shorter. Keep {old}.',
  'dij.path.say': 'The shortest path is {path}, with total distance {dist}.',

  // Physics: projectile motion
  'scene.projectile': 'Projectile motion',
  projRange: 'Try a speed of {umin}–{umax} m/s and an angle of {amin}–{amax}°',
  'proj.launch': 'Launch at {u} m/s, {angle}° above the ground (g = 9.8 m/s²)',
  'proj.launchDefault': 'Launch at {u} m/s, {angle}° (I filled in the missing value) · g = 9.8 m/s²',
  'proj.split': 'Split the velocity: uₓ = u cos θ = {ux} m/s, u_y = u sin θ = {uy} m/s',
  'proj.fly': 'Sideways it keeps a steady {ux} m/s; upwards gravity slows it, then pulls it down',
  'proj.height': 'Max height H = u² sin²θ / 2g = {H} m',
  'proj.range': 'Range R = u² sin 2θ / g = {R} m · time of flight T = 2u sin θ / g = {T} s',
  'proj.done': 'Range {R} m · max height {H} m · time of flight {T} s',
  'proj.xAxis': 'x (m)',
  'proj.uLabel': 'u = {u} m/s',
  'proj.angleLabel': 'θ = {angle}°',
  'proj.uxLabel': 'uₓ = {ux} m/s',
  'proj.uyLabel': 'u_y = {uy} m/s',
  'proj.hLabel': 'H = {H} m',
  'proj.rLabel': 'R = {R} m   T = {T} s',
  'proj.split.say': 'Split the speed into a horizontal part, {ux} metres per second, and a vertical part, {uy} metres per second.',
  'proj.fly.say': 'Sideways, the ball keeps a steady speed. Upwards, gravity slows it down, stops it, and pulls it back.',
  'proj.height.say': 'It reaches a maximum height of {H} metres.',
  'proj.range.say': 'It lands {R} metres away, after {T} seconds.',

  // Chemistry: atomic structure
  'scene.atom': 'Atomic structure',
  atomAsk: 'Which element? I can show elements 1 to 20.',
  atomRange: 'I can show elements 1 to 20 (hydrogen to calcium), not {what}',
  'atom.nucleus': '{name} ({symbol}): the nucleus has {p} protons and {n} neutrons',
  'atom.shells': '{count} electron shells, filled from the inside out',
  'atom.fill': 'Shell {shell} takes {count} electron(s) (holds up to {cap})',
  'atom.summary': '{name} ({symbol}): {config} · valence electrons {valence} · valency {valency}',
  'atom.p': '{p} p',
  'atom.n': '{n} n',
  'atom.cardConfig': 'Shells: {config}',
  'atom.valenceLine': 'Valence electrons: {valence}',
  'atom.valencyLine': 'Valency: {valency}',
  'atom.nucleus.say': '{name} has {p} protons and {n} neutrons in its nucleus.',
  'atom.fill.say': 'Shell {shell} gets {count} electrons.',
  'atom.summary.say': 'So {name} has the configuration {config}, with {valence} valence electrons and a valency of {valency}.',

  // Playback extras
  skippedToEnd: 'Jumped to the end',
  passesOn: 'Showing only the end of each pass',
  passesOff: 'Showing every step',

  // Linked list
  askList: 'Which numbers should go in the linked list?',
  listTooLong: 'I can show up to 8 nodes',
  noList: 'Make a linked list first. Try: “linked list 3, 7, 9”.',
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

  // Narration ("explain while you run"): spoken wording for each step.
  // A key without a .say version is spoken from its caption.
  'arr.range.say': 'Here is an array of {n} numbers, from {first} to {last}.',
  'bs.setup.say': 'We are looking for {target}. Low starts at index {low}, high at index {high}.',
  'bs.right.say': 'Mid is {value}. {target} is bigger, so we drop the left half.',
  'bs.left.say': 'Mid is {value}. {target} is smaller, so we drop the right half.',
  'bs.hit.say': 'Mid is {value}. That is {target}. Found it!',
  'bs.crossed.say': 'Low has crossed high, so {target} is not in the array.',
  'ls.check.say': 'Index {index} is {value}. Not {target}, move on.',
  'ls.hit.say': 'Index {index} is {value}. Found {target}!',
  'ls.end.say': 'We checked every box. {target} is not here.',
  'll.drawn.say': 'Here is the linked list.',
  'll.newNode.say': 'First, make a new node with {value}.',
  'll.connect.say': 'Point the new node to {next}, so we keep the rest of the list.',
  'll.repoint.say': 'Now point {after} to the new node. Inserted.',
  'rt.triangle.say': 'A right triangle with legs {a} and {b}. What is the hypotenuse?',
  'rt.squareA.say': 'The square on side {a} has area {a2}.',
  'rt.squareB.say': 'The square on side {b} has area {b2}.',
  'rt.hyp.say': '{a2} plus {b2} is {c2}. So the hypotenuse is {c}.',
  'rt.hypRoot.say': '{a2} plus {b2} is {c2}. So the hypotenuse is about {c}.',

  // Mic problems and banners
  'banner.demo': 'Watch the demo',
  'banner.close': 'Dismiss',
  'ai.keyNotSet': 'Natural speech is off (no Claude, OpenAI or Gemini key, and no Ollama model): use phrases like these',
  'ai.ready': 'Natural speech is on ({model}): say it your own way, follow-ups included',
  'ai.readyLocal': 'Natural speech is on with {model}, running on this computer: these phrases are instant, anything else takes a few seconds',
  'ai.unavailable': 'Natural speech is set up but not ready: {detail}. Using phrases like these.',
  micBlocked: 'Allow microphone access in Chrome to use BoardBol',
  unsupportedBrowser: 'Voice needs Chrome or Edge. You can still watch the demo.',
  network: 'Voice needs internet. Reconnect to continue.',
} as const;

export type EnKey = keyof typeof en;
