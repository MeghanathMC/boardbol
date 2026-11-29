/**
 * Hinglish catalogue (T28), in Roman script with numbers as digits, used when
 * a command was spoken in Hindi or Hinglish. Any key missing here falls back
 * to English. Placeholders must match en.ts (a test checks this).
 */
export const hi: Partial<Record<string, string>> = {
  // Captions and status
  'caption.start': 'Sun raha hoon — boliye “12 ko search karo”',
  emptyHint: '“10 elements ka array banao, 5 se 14” boliye',

  'domain.maths': 'Ganit',
  'domain.physics': 'Bhautiki',
  'domain.chemistry': 'Rasayan',

  // Pipeline replies
  didntCatch: 'Samajh nahi aaya — phir se boliye?',
  unsupported:
    'Main array, search, linked list aur right triangle bana sakta hoon. Boliye: “12 ko search karo”.',

  // Playback and history
  speed: 'Speed {speed}x',
  paused: 'Ruk gaya',
  playing: 'Chal raha hai',
  nextStep: 'Agla step',
  prevStep: 'Ek step peeche',
  replaying: 'Phir se chal raha hai',
  showingEarlier: 'Phir se dikha rahe hain: {label}',
  noEarlier: 'Isse pehle kuch nahi hai. Replays kholiye.',
  noSteps: 'Abhi chalane ko kuch nahi hai',
  undone: 'Wapas kar diya',
  redone: 'Phir se kar diya',
  nothingToUndo: 'Wapas karne ko kuch nahi',
  nothingToRedo: 'Phir se karne ko kuch nahi',
  cleared: 'Board saaf',
  explainOn: 'Main har step samjhaunga',
  explainOff: 'Samjhana band',

  // Step panel
  'step.counter': 'Step {n} / {total}',

  // Array
  'arr.range': '{n} ka array: {first} se {last}',
  'arr.list': '{n} ka array: {list}',
  'arr.changed': '{from} ko {to} kar diya',
  'arr.added': '{value} end mein jod diya',
  'arr.coloured': 'Index {index} ko {colour} kar diya',
  'arr.sorted': 'Sort ho gaya: {list}',
  'arr.empty': '{n} khaali boxes ka array — ab numbers daaliye',
  'arr.filled': 'Numbers daal diye: {list}',
  'arr.removed': '{value} hata diya',
  arrayEmpty: 'Kuch boxes abhi khaali hain. Pehle numbers daaliye.',
  askValues: 'Kitne elements, aur kaun se numbers?',
  askValuesCount: 'Array mein kaun se {count} numbers daalun?',
  tooMany: 'Main 16 boxes tak dikha sakta hoon',
  noArray: 'Pehle array banao. Boliye: “5 elements ka array banao, 1 se 5”.',
  valueNotFound: '{value} array mein nahi hai',
  indexOut: 'Index {index} nahi hai. Index 0 se {last} tak hain.',
  colourTarget: 'Kaun sa box colour karun?',

  // Searches
  askTarget: 'Kaun sa number dhoondhun?',
  find: '{target} dhoondho',
  notSorted: 'Yeh array sorted nahi hai. Pehle boliye “sort karo”.',
  'bs.setup': '{target} dhoondho: low = {low}, high = {high}',
  'bs.right': 'mid = {mid}: {value} < {target} → right jao',
  'bs.left': 'mid = {mid}: {value} > {target} → left jao',
  'bs.hit': 'mid = {mid}: {value} = {target} → mil gaya',
  'bs.crossed': 'low {low} > high {high} → yahan nahi hai',
  'bs.found': '{target} mila, index {index} par, {checks} steps mein',
  'bs.notFound': '{target} array mein nahi hai — low ne high ko cross kar diya',
  'ls.check': 'index {index}: {value} = {target}? nahi',
  'ls.hit': 'index {index}: {value} = {target} → mil gaya',
  'ls.end': 'Saare {n} check kiye — {target} nahi mila',
  'ls.found': '{target} mila, index {index} par, {checks} checks ke baad',
  'ls.notFound': '{target} array mein nahi hai',

  // Sorting
  'bub.start': 'Bubble sort: padosi numbers compare karo, left bada ho toh swap',
  'bub.cmpSwap': '{a} > {b} → swap karo',
  'bub.cmpKeep': '{a} ≤ {b} → waise hi rehne do',
  'bub.pass': 'Pass {pass} poora: {value} apni jagah par',
  'bub.early': 'Pass {pass} mein koi swap nahi, array sorted hai. Ruk jao.',
  'mer.start': 'Merge sort: aadha-aadha baanto, dono sort karo, phir jodo',
  'mer.take': '{a} vs {b} → {v} lo',
  sortTooMany: 'Itne steps dekhna mushkil hai. Is sort ke liye {max} ya kam numbers lijiye.',
  skippedToEnd: 'Seedha end par',

  // Graphs
  'bfs.visit': 'Queue ke aage se {node} nikalo',
  'bfs.enqueue': '{node} naya hai: queue mein daalo ({from} se)',
  'bfs.done': '{start} se BFS ka order: {order}',
  'dij.pick': 'Sabse paas wala unvisited node: {node} (distance {dist})',
  'dij.relax': '{from} → {node}: {old} → {next} (chhota raasta)',
  'dij.path': '{start} se {target} ka shortest path: {path}, distance {dist}',
  graphNoNode: 'Is graph mein {node} node nahi hai',

  // Projectile
  'proj.fly': 'Side mein speed {ux} m/s same rehti hai; upar gravity rokti hai, phir neeche kheenchti hai',
  'proj.done': 'Range {R} m · max height {H} m · time {T} s',
  projRange: 'Speed {umin}–{umax} m/s aur angle {amin}–{amax}° ke beech rakhiye',

  // Atom
  'atom.nucleus': '{name} ({symbol}): nucleus mein {p} protons aur {n} neutrons',
  'atom.fill': 'Shell {shell} mein {count} electron (zyada se zyada {cap})',
  'atom.summary': '{name} ({symbol}): {config} · valence electrons {valence} · valency {valency}',
  atomRange: 'Main 1 se 20 tak ke elements dikha sakta hoon, {what} nahi',

  // Linked list
  askList: 'Linked list mein kaun se numbers daalun?',
  listTooLong: 'Main 8 nodes tak dikha sakta hoon',
  noList: 'Pehle linked list banao. Boliye: “linked list 3, 7, 9”.',
  afterMissing: '{after} list mein nahi hai',
  'll.drawn': 'Linked list: {list}',
  'll.inserted': '{value} ko {after} ke baad daal diya',

  // Right triangle
  askSides: 'Do chhoti sides kitni hain?',
  sideRange: 'Sides 1 se 12 tak ho sakti hain',
  'rt.triangle': 'Sides {a} aur {b}. Hypotenuse c = ?',

  // Narration
  'bs.setup.say': 'Hum {target} dhoondh rahe hain. Low index {low} par, high index {high} par.',
  'bs.right.say': 'Mid {value} hai. {target} bada hai, toh left half hata do.',
  'bs.left.say': 'Mid {value} hai. {target} chhota hai, toh right half hata do.',
  'bs.hit.say': 'Mid {value} hai. Yahi {target} hai. Mil gaya!',
  'bs.crossed.say': 'Low ne high ko cross kar diya, toh {target} array mein nahi hai.',
  'ls.check.say': 'Index {index} par {value} hai. {target} nahi, aage chalo.',
  'ls.hit.say': 'Index {index} par {value} hai. {target} mil gaya!',
  'ls.end.say': 'Har box check kiya. {target} nahi hai.',
  'll.newNode.say': 'Pehle {value} ka naya node banao.',
  'll.connect.say': 'Naye node ko {next} se jodo, taaki baaki list na khoye.',
  'll.repoint.say': 'Ab {after} ko naye node se jodo. Ho gaya.',
  'rt.hyp.say': '{a2} plus {b2} barabar {c2}. Toh hypotenuse {c} hai.',

  // Banners
  micBlocked: 'BoardBol ke liye Chrome mein microphone allow karein',
  unsupportedBrowser: 'Voice ke liye Chrome ya Edge chahiye. Demo phir bhi dekh sakte hain.',
  network: 'Voice ke liye internet chahiye. Phir se connect karein.',
  'banner.demo': 'Demo dekhiye',
  'status.demo': 'Demo chal raha hai',
  'status.thinking': 'Soch raha hoon…',

  // Code in memory
  'code.start': 'Program shuru. Memory abhi khaali hai.',
  'code.decl': 'Memory mein {name} naam ka box banao aur usmein {value} rakho.',
  'code.declArray': 'Heap par {n} numbers ka array banta hai, address {addr}. {name} us address ko rakhta hai.',
  'code.assign': '{target} = {expr} → {calc} = {value}.',
  'code.incr': '{text} → {name} {from} se {value} ho gaya.',
  'code.update': 'Body khatam: {text} → {name} ab {value} hai.',
  'code.checkTrueFirst': '{cond} check karo: {sub} true hai, toh body chalegi.',
  'code.checkTrue': '{cond} phir check karo: {sub} true hai, toh body phir chalegi.',
  'code.checkFalse': '{cond} check karo: {sub} false hai, toh loop khatam.',
  'code.ifTrue': 'Kya {cond}? {sub} true hai, toh if wala part chalega.',
  'code.ifFalse': 'Kya {cond}? {sub} false hai, toh if wala part skip.',
  'code.ifFalseElse': 'Kya {cond}? {sub} false hai, toh else wala part chalega.',
  'code.rangeNext': '{name} ko range se agla number milta hai: {value}.',
  'code.rangeEnd': 'Range mein aur numbers nahi, toh loop khatam. Python mein {name} memory mein {value} ke saath rehta hai.',
  'code.scopeEnd': 'Loop khatam, toh {names} memory se hat gaya: {lang} mein woh sirf loop ke andar tha.',
  'code.print': 'Print: screen par dikhta hai “{text}”.',
  'code.done': 'Program khatam.',
  'code.errBounds': '{name}[{index}] hai hi nahi: {name} mein boxes 0 se {last} tak hain. Program yahin ruk gaya.',
  'code.errSteps': '{n} steps ke baad roka: loop kabhi khatam nahi hota, condition kabhi false nahi hoti.',
  'code.call': '{call} call hua: {name} ka naya frame stack ke upar aata hai, {params} ke saath. {caller} wait karta hai.',
  'code.return': 'return {expr} → {calc} = {value}. {name} ka frame hat jaata hai aur {value} {caller} ko wapas milta hai.',
  'code.returnPlain': 'return {value}. {name} ka frame hat jaata hai aur {value} {caller} ko wapas milta hai.',
  'code.errDepth': '{max} se zyada calls ek ke andar ek: recursion kabhi nahi rukta. Asli computer mein ise stack overflow kehte hain.',
};
