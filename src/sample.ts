import type { Item } from './types';
import { newNote } from './note';
import { newEvent, newRepeat, newSlots, newTask, startOfDay } from './logic';

/** Example tasks for the preview build, timed around the moment it is opened. */
export const isSample = (i: Item) => i.id.startsWith('sample-');
export function sample(): Item[] {
  const now = Date.now(), m = 60_000, day = 86_400_000;
  const old = (title: string, kind: 'idea' | 'reminder' | 'someday', days: number) =>
    newTask({ title, kind, createdAt: now - days * day, updatedAt: now - days * day });
  const near = (min: number) => Math.round((now + min * m) / (5 * m)) * 5 * m;
  const list: Item[] = [
    newTask({ title: 'Write the release notes', tags: ['Office'], status: 'priority', minutes: 25, at: near(20), createdAt: now - 3 }),
    newTask({ title: 'Review a pull request', tags: ['Office'], status: 'priority', minutes: 15, at: near(240), createdAt: now - 2 }),
    newTask({ title: 'Fix the pagination defect', tags: ['Office'], status: 'priority', minutes: 120, due: now + 360 * m, createdAt: now - 1, blocks: [{ at: now - 90 * m, min: 15 }] }),
    { ...old('Book the dentist', 'reminder', 0), at: near(-45) },
    old('Record a *short* _demo_ video', 'idea', 21),
    old('Start the 3-month course', 'someday', 28),
    { ...old('Seal the bedroom window gaps', 'someday', 35), tags: ['Home'] },
    { ...old('Learn to play the harmonium', 'someday', 60), archived: now - 16 * day },
    ...([['Send the invoice', 0, 'Office'], ['Water the plants', 1, 'Home'], ['Practise the new raga', 1, 'Hobby'], ['Reply to the school', 3, 'Home'], ['Fix the login bug', 4, 'Office']] as const).map(([title, ago, tag]) => newTask({ title, tags: [tag], status: 'done', createdAt: now - 9 * day, updatedAt: now - ago * day - 5 * m, doneAt: now - ago * day - 5 * m, blocks: [{ at: now - ago * day - 5 * m, min: 15 }] })),
    newEvent('Team standup', now + 56 * m),
    { ...newEvent('Badminton', now + 440 * m), end: now + 530 * m, place: 'Club court' },
    newSlots({ title: 'Guitar class', minutes: 30, gap: 0, windows: [1, 8].map((d) => { const t = new Date(startOfDay(now)); t.setDate(t.getDate() + d); const from = t.setHours(10), to = t.setHours(13); return { from, to }; }) }),
    ...([['LIC premium', 9, 'year', 15, '₹12,400'], ['Emission test', -2, 'half', 15, null], ['RD instalment', 6, 'month', 3, '₹5,000'], ['Vehicle insurance', 74, 'year', 28, null], ['FD maturity', 131, 'once', 7, '₹1,00,000']] as const)
      .map(([title, days, every, before, amount]) => { const d = new Date(startOfDay(now)); d.setDate(d.getDate() + days); d.setHours(9); const ago = title === 'RD instalment' ? [24, 55, 87] : title === 'LIC premium' ? [358] : []; return newRepeat({ title, next: d.getTime(), every, before, amount, log: ago.map((n, i) => ({ at: now - n * day, due: d.getTime() - (title === 'LIC premium' ? 365 : 31 * (i + 1) - 1) * day, amount })).reverse() }); }),
  ];
  ([['Trip ideas\nHampi in winter\nCoorg with the family\nAsk about the *night train*', 'mint', 1], ['A small app that reads old handwritten notes?', 'sky', 4], ['Things to ask the bank\nRate for a longer deposit\nNominee on the old account', 'butter', 9], ['Gift for Amma: silk or a good radio', 'rose', 25], ['“Release owner” idea: one page, every Friday', 'lilac', 2]] as const).forEach(([t, c, ago]) => list.push(newNote(t, c, now - ago * day)));
  return list.map((i, n) => ({ ...i, id: `sample-${n}` }));
}
