import type { Item } from './types';
import { newEvent, newTask } from './logic';

/** Example tasks for the preview build, timed around the moment it is opened. */
export const isSample = (i: Item) => i.id.startsWith('sample-');
export function sample(): Item[] {
  const now = Date.now(), m = 60_000, day = 86_400_000;
  const old = (title: string, kind: 'idea' | 'reminder' | 'someday', days: number) =>
    newTask({ title, kind, createdAt: now - days * day, updatedAt: now - days * day });
  const list: Item[] = [
    newTask({ title: 'Write the release notes', status: 'priority', minutes: 25, createdAt: now - 3 }),
    newTask({ title: 'Review a pull request', status: 'priority', minutes: 15, createdAt: now - 2 }),
    newTask({ title: 'Fix the pagination defect', status: 'priority', minutes: 120, due: now + 360 * m, createdAt: now - 1, blocks: [{ at: now - 90 * m, min: 15 }] }),
    old('Book the dentist', 'reminder', 0),
    old('Record a short demo video', 'idea', 21),
    old('Start the 3-month course', 'someday', 28),
    old('Seal the bedroom window gaps', 'someday', 35),
    newEvent('Team standup', now + 56 * m),
    newEvent('Badminton', now + 440 * m),
  ];
  return list.map((i, n) => ({ ...i, id: `sample-${n}` }));
}
