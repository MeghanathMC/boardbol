/**
 * Normaliser (T14): lowercase, strip punctuation and fillers, turn Hinglish
 * verbs into English, and convert number words to digits. The output is the
 * text every command rule matches against.
 */
import type { Language } from './types';
import { normalizeRanges, wordsToDigits } from './numbers';

/** Multi-word Hinglish phrases first, then single words. Order matters. */
const PHRASES: [RegExp, string][] = [
  [/\bsearch (?:karo|kar do|kijiye|karna)\b/g, 'search'],
  [/\b(?:dhoondo|dhundo|dhoondho|dhundho|dhoondh|dhundh|khojo|dhundiye)(?: do)?\b/g, 'search'],
  [/\b(?:bana do|banao|banaao|banaiye|banaye|banana)\b/g, 'make'],
  [/\b(?:hata do|hatao|hataao|nikalo)\b/g, 'remove'],
  [/\b(?:badal do|badlo|badlein|change karo|change kar do)\b/g, 'change'],
  [/\b(?:dikha do|dikhao|dikhaao|dikhaiye)\b/g, 'show'],
  [/\b(?:jod do|jodo|daal do|daalo|dalo|add karo|add kar do)\b/g, 'add'],
  [/\b(?:sort karo|sort kar do|sort kijiye)\b/g, 'sort'],
  [/\b(?:phir se|fir se|dobara|dubara)\b/g, 'again'],
  [/\b(?:dheere dheere|dheere|dhire|dheeme)\b/g, 'slower'],
  [/\b(?:tez|jaldi|jaldi jaldi)\b/g, 'faster'],
  [/\b(?:ruk jao|ruko|roko|rok do)\b/g, 'pause'],
  [/\b(?:shuru karo|chalao|chalo|chala do)\b/g, 'play'],
  [/\b(?:aage|agla|agla step)\b/g, 'next'],
  [/\b(?:peeche|pichhe|piche|pichla|pichhla)\b/g, 'back'],
  [/\b(?:wapas karo|wapas lo|wapas)\b/g, 'undo'],
  [/\b(?:saaf karo|saaf kar do|saaf|mitao|mita do)\b/g, 'clear'],
  [/\b(?:samjhao|samjhaao|samjhaiye|samjha do)\b/g, 'explain'],
  [/\b(?:laal|lal)\b/g, 'red'],
  [/\b(?:hara|haraa|hari)\b/g, 'green'],
  [/\b(?:neela|nila|neeli)\b/g, 'blue'],
  [/\b(?:peela|pila|peeli)\b/g, 'yellow'],
  [/\b(?:link list|linklist|linkedlist|linked-list)\b/g, 'linked list'],
  [/\b(?:phenko|fenko|phenk do|fenk do|phenkte hain)\b/g, 'throw'],
  [/\bdigree\b/g, 'degree'],
  // Spelled-out algorithm names: "b f s", "b.f.s."
  [/\bb f s\b/g, 'bfs'],
  [/\b(?:dijkstras|dykstra|dikstra|dijkstra s)\b/g, 'dijkstra'],
  [/\b(?:right angle triangle|right angled triangle|right-angled triangle)\b/g, 'right triangle'],
  [/\b(?:pythagoras|pythagorus|pythagorean)(?: theorem)?\b/g, 'right triangle'],
];

/** Words dropped outright. */
const FILLERS = new Set([
  'um', 'umm', 'uh', 'uhh', 'hmm', 'okay', 'ok', 'so', 'na', 'toh', 'please', 'like', 'just',
  'now', 'ji', 'zara', 'thoda', 'karo', 'kar', 'kijiye', 'karna', 'tak', 'bhai', 'yaar', 'haan',
  'acha', 'achha', 'well',
]);

/** Hindi words that survive normalising; they mark a sentence as Hinglish. */
const HINDI_PARTICLES = new Set(['ko', 'ka', 'ki', 'ke', 'se', 'mein', 'par', 'aur', 'baad', 'wala', 'wali', 'hai']);

/** Words that, if present in the raw text, are Hindi (from PHRASES or fillers). */
const HINDI_MARKERS =
  /\b(?:karo|kar do|kijiye|dhoond\w*|dhund\w*|khojo|bana\w*|hata\w*|nikalo|badal\w*|dikha\w*|jod\w*|daal\w*|dalo|phir|fir|dobara|dheere|dhire|tez|jaldi|ruk\w*|roko|chal\w*|shuru|aage|agla|peeche|pichh?\w*|wapas|saaf|mita\w*|samjh\w*|laal|lal|hara\w*|neel\w*|peel\w*|toh|yaar|tak)\b/g;

export interface Normalized {
  text: string;
  language: Language;
}

export function normalize(raw: string): Normalized {
  let text = raw
    .toLowerCase()
    .normalize('NFKC')
    // Keep digit ranges like "5-14" readable before hyphens become spaces.
    .replace(/(\d+)\s*[-–—]\s*(\d+)/g, '$1 to $2')
    .replace(/['’]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const hindiMarkers = (text.match(HINDI_MARKERS) ?? []).length;

  for (const [re, to] of PHRASES) text = text.replace(re, to);

  const digits = wordsToDigits(text);
  text = normalizeRanges(digits.text);

  const words = text.split(' ').filter((w) => w && !FILLERS.has(w));
  const particles = words.filter((w) => HINDI_PARTICLES.has(w)).length;
  text = words.join(' ');

  const hindiCount = hindiMarkers + particles + digits.hindi.length;
  const total = Math.max(1, words.length);
  const language: Language =
    hindiCount === 0 ? 'en' : hindiCount / total >= 0.6 ? 'hi' : 'mixed';

  return { text, language };
}
