import type { Item, Task } from './types';

const KEPT = 'now.tags';
const START = ['Office', 'Home', 'Hobby'];
export const MAX_TAG = 24;
export const cleanTag = (t: string) => t.trim().replace(/\s+/g, ' ').slice(0, MAX_TAG);
export const sameTag = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const unique = (list: string[]) => list.filter((t, i) => t && list.findIndex((x) => sameTag(x, t)) === i);

/** Tags are kept on the tasks, so they go wherever the tasks go. This device also remembers ones with no task yet. */
const read = (): string[] => { try { const l = JSON.parse(localStorage.getItem(KEPT) ?? 'null'); return Array.isArray(l) ? unique(l.filter((t) => typeof t === 'string').map(cleanTag)) : START; } catch { return START; } };
const write = (l: string[]) => { try { localStorage.setItem(KEPT, JSON.stringify(l)); } catch { /* tags in use still show */ } };
export const tagsOf = (t: Task) => t.tags ?? [];
export const has = (t: Task, tag: string) => tagsOf(t).some((x) => sameTag(x, tag));
export const allTags = (items: Item[]) => unique([...read(), ...items.flatMap((i) => (i.type === 'task' && !i.deletedAt ? tagsOf(i) : []))]);
export const rememberTag = (tag: string) => write(unique([...read(), tag]));
export const forgetTag = (tag: string) => write(read().filter((t) => !sameTag(t, tag)));
export const renameKept = (from: string, to: string) => write(unique(read().map((t) => (sameTag(t, from) ? to : t))));
export const withTag = (list: string[], tag: string) => unique([...list, tag]);
export const without = (list: string[], tag: string) => list.filter((t) => !sameTag(t, tag));

// The colour belongs to the name, so it never changes. The name is always written beside it.
const COLORS = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
export const tagColor = (tag: string) => {
  const n = START.findIndex((s) => sameTag(s, tag));
  return COLORS[n >= 0 ? n : 3 + [...tag.toLowerCase()].reduce((h, c) => (h * 31 + c.codePointAt(0)!) >>> 0, 7) % 5];
};
