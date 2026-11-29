/**
 * Scene registry (T20). Adding a scene = one import and one entry in SCENES.
 * The player, pipeline and canvas never change.
 */
import { controlRules, fallbackRules } from '../core/commonRules';
import type { CommandRule, SceneId } from '../core/types';
import { arrayScene } from './array';
import { atomScene } from './atom';
import { codeScene } from './code';
import { graphScene } from './graph';
import { binarySearchScene } from './binarySearch';
import { linearSearchScene } from './linearSearch';
import { linkedListScene } from './linkedList';
import { projectileScene } from './projectile';
import { rightTriangleScene } from './rightTriangle';
import { sortScene } from './sort';
import type { SceneDefinition } from './types';

/**
 * Scenes in rule-match order: most specific first, so linked list
 * "insert 5 after 3" is tried before array "insert 20".
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- each scene has its own param/data types
export const SCENES: SceneDefinition<any, any>[] = [
  // Code first: "for loop from 1 to 5" and "sum of 1 to 10 using a loop" are programs, not arrays.
  codeScene,
  // "shortest path from A to F" must not fall to any array or search rule.
  graphScene,
  linkedListScene,
  rightTriangleScene,
  projectileScene,
  atomScene,
  binarySearchScene,
  linearSearchScene,
  // Before the array: "bubble sort it" must not become the array's instant "sort it".
  sortScene,
  arrayScene,
];

const byId = new Map(SCENES.map((s) => [s.id, s]));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function getScene(id: SceneId): SceneDefinition<any, any> | undefined {
  return byId.get(id);
}

/**
 * Every command rule, in match order (first match wins):
 *   1. whole-sentence controls ("slower", "undo") so they never collide with scene words
 *   2. each scene's rules, in SCENES order
 *   3. loose fallbacks ("search for 3", bare numbers answering a question)
 */
export function allRules(): CommandRule[] {
  return [...controlRules, ...SCENES.flatMap((s) => s.rules), ...fallbackRules];
}

export const ALL_RULES = allRules();
