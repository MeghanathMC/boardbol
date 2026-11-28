import type { Language, MessageKey, MessageVars } from '../types';
import { en } from './en';

type Catalogue = Partial<Record<string, string>>;

const catalogues: Record<Language, Catalogue> = {
  en,
  // T28 adds the Hinglish catalogue; until then Hindi and mixed fall back to English.
  hi: {},
  mixed: {},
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
