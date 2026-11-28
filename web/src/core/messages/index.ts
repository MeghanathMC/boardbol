import type { Language, MessageKey, MessageVars } from '../types';
import { en } from './en';
import { hi } from './hi';

type Catalogue = Partial<Record<string, string>>;

/** Hindi and Hinglish commands both get the Hinglish (Roman script) catalogue. */
const catalogues: Record<Language, Catalogue> = {
  en,
  hi,
  mixed: hi,
};

/** Fill `{name}` placeholders. Unknown placeholders are left as-is. */
export function format(template: string, vars?: MessageVars): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in vars ? String(vars[name]) : whole,
  );
}

/**
 * Look up a message. Falls back to English, then to the key itself, so a
 * missing translation shows something readable instead of nothing.
 */
export function t(key: MessageKey, vars?: MessageVars, lang: Language = 'en'): string {
  const template = catalogues[lang][key] ?? (en as Catalogue)[key] ?? key;
  return format(template, vars);
}

/** True if the language (or English) has this key. */
export function hasMessage(key: MessageKey, lang: Language = 'en'): boolean {
  return catalogues[lang][key] !== undefined || (en as Catalogue)[key] !== undefined;
}

/**
 * Turn caption symbols into words, for text-to-speech:
 *   "9 < 12 → go right" -> "9 is less than 12, go right"
 */
export function speakable(text: string): string {
  return text
    .replace(/\s*→\s*/g, ', ')
    .replace(/(\d)²/g, '$1 squared')
    .replace(/\s*<\s*/g, ' is less than ')
    .replace(/\s*>\s*/g, ' is greater than ')
    .replace(/\s*=\s*/g, ' equals ')
    .replace(/√/g, 'root ')
    .replace(/≈/g, 'about')
    .replace(/[“”"—]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Spoken wording for a key: its `.say` version if there is one, else the caption made speakable. */
export function tSay(key: MessageKey, vars?: MessageVars, lang: Language = 'en'): string {
  const sayKey = `${key}.say`;
  if (catalogues[lang][sayKey] !== undefined || (lang === 'en' && hasMessage(sayKey))) {
    return t(sayKey, vars, lang);
  }
  // Hinglish without its own .say falls back to the Hinglish caption, not English narration.
  if (lang !== 'en' && catalogues[lang][key] !== undefined) return speakable(t(key, vars, lang));
  if (hasMessage(sayKey)) return t(sayKey, vars, 'en');
  return speakable(t(key, vars, lang));
}
