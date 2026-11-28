import type { CommandRule } from '../../core/types';

const SPEED = /(\d+(?:\.\d+)?)\s*(?:m s|ms|mps|m per s(?:ec(?:ond)?)?|met(?:er|re)s?\s+per\s+sec(?:ond)?|met(?:er|re)s?\s+a\s+second)\b/;
const ANGLE = /(\d+(?:\.\d+)?)\s*(?:degrees?|deg)\b|\bangle\s+(?:of\s+)?(\d+(?:\.\d+)?)/;

/** Speed and angle from a sentence; a bare second number is read by size. */
export function readLaunch(text: string): { speed?: number; angle?: number } {
  const out: { speed?: number; angle?: number } = {};
  const s = SPEED.exec(text);
  if (s) out.speed = Number(s[1]);
  const a = ANGLE.exec(text);
  if (a) out.angle = Number(a[1] ?? a[2]);
  return out;
}

export const projectileRules: CommandRule[] = [
  {
    id: 'projectile.launch',
    // "projectile", or a throw word WITH an angle, a speed or a thing thrown, so
    // "this step throws away half the boxes" is not a launch.
    patterns: [
      /\bprojectile\b/,
      /\b(?:throw|thrown|launch|launched|fire|fired|kick|kicked|shoot|shot|toss|tossed)\b.*\b(?:degrees?|deg|m s|mps|per second|ball|stone|rock|cricket|football|bullet|angle)\b/,
      // Hinglish puts the verb last: "60 degree par ball phenko" -> "... ball throw"
      /\b(?:degrees?|deg|m s|mps|per second|ball|stone|rock|cricket|football|bullet|angle)\b.*\b(?:throw|launch|kick|shoot|toss)\b/,
    ],
    toIntent: (_m, text) => ({ action: 'create', scene: 'projectile', params: { ...readLaunch(text) } }),
  },
];
