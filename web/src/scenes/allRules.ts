import { controlRules, fallbackRules } from '../core/commonRules';
import type { CommandRule } from '../core/types';
import { arrayRules } from './array/rules';
import { binarySearchRules } from './binarySearch/rules';
import { linearSearchRules } from './linearSearch/rules';
import { linkedListRules } from './linkedList/rules';
import { rightTriangleRules } from './rightTriangle/rules';

/**
 * Every command rule, in match order (first match wins):
 *   1. whole-sentence controls ("slower", "undo") so they never collide with scene words
 *   2. scene rules, most specific first (linked list "insert 5 after 3" before array "insert 20")
 *   3. loose fallbacks ("search for 3", bare numbers answering a question)
 *
 * T20 replaces the scene part with registry.allRules().
 */
export const ALL_RULES: CommandRule[] = [
  ...controlRules,
  ...linkedListRules,
  ...rightTriangleRules,
  ...binarySearchRules,
  ...linearSearchRules,
  ...arrayRules,
  ...fallbackRules,
];
