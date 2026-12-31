import type { Item, Note } from './types';

/** Notes are for thoughts not yet solid. They go a month after they were last touched, and can still be brought back from Done. */
export const NOTE_DAYS = 30, SOON = 7, NOTE_MAX = 5000;
const DAY = 86_400_000;
export const isNote = (i: Item): i is Note => i.type === 'note';
export const goesAt = (n: Note) => (n.kept ?? n.createdAt) + NOTE_DAYS * DAY;
export const daysLeft = (n: Note, now: number) => Math.max(0, Math.ceil((goesAt(n) - now) / DAY));
/** The first line is its title. The rest is its text. */
export const split = (all: string) => { const t = all.trim().slice(0, NOTE_MAX), n = t.indexOf('\n'); return n < 0 ? { title: t, text: '' } : { title: t.slice(0, n).trim(), text: t.slice(n + 1).trim() }; };
export const whole = (n: Pick<Note, 'title' | 'text'>) => (n.text ? `${n.title}\n${n.text}` : n.title);
export const newNote = (all: string, colour: string, now = Date.now()): Note => ({ id: crypto.randomUUID(), type: 'note', ...split(all), colour, kept: now, createdAt: now, updatedAt: now, deletedAt: null });

export const COLOURS = { paper: ['Paper', '#FFFFFF'], butter: ['Butter', '#FFF1BF'], peach: ['Peach', '#FFDFCF'], rose: ['Rose', '#FBD9E3'], lilac: ['Lilac', '#E7DCFB'], sky: ['Sky', '#D6E9FA'], mint: ['Mint', '#D8F1E0'] } as const;
export type Colour = keyof typeof COLOURS;
export const shadeOf = (c?: string) => COLOURS[(c && c in COLOURS ? c : 'paper') as Colour][1];
