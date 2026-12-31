import type { Quad } from './types';
import { sameTag } from './tags';

/** The four built-in tags. Every open task has exactly one: the one chosen, or the one its place and deadline suggest. */
export const BOXES: { q: Quad; name: string; hint: string; colour: string }[] = [
  { q: 'do', name: 'Do first', hint: 'Important and urgent', colour: '#C2492B' },
  { q: 'plan', name: 'Plan it', hint: 'Important, not urgent', colour: '#3E7A55' },
  { q: 'quick', name: 'Quick or hand over', hint: 'Urgent, less important', colour: '#D98E04' },
  { q: 'later', name: 'Later or drop', hint: 'Neither', colour: '#7B837C' },
];
export const boxOf = (q: Quad) => BOXES.find((b) => b.q === q)!;
export const builtIn = (name: string) => BOXES.some((b) => sameTag(b.name, name));
