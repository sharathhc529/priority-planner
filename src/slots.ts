import { plain } from './Rich';
import type { FixedEvent, Item, Slots } from './types';
import { clock } from './logic';

const MIN = 60_000, SHOWN = 'now.appointments';
/** Off until someone turns it on in Settings. */
export const slotsOn = () => { try { return localStorage.getItem(SHOWN) === '1'; } catch { return false; } };
export const setSlotsOn = (on: boolean) => { try { if (on) localStorage.setItem(SHOWN, '1'); else localStorage.removeItem(SHOWN); } catch { /* stays as it is */ } };
export interface Slot { at: number; end: number; taken?: FixedEvent; busy?: string }
export const endOf = (e: FixedEvent) => e.end ?? e.at + 30 * MIN;

/** Each bookable time. One that meets something else in the planner is marked busy, so it isn't offered. */
export function slotsOf(s: Pick<Slots, 'id' | 'windows' | 'minutes' | 'gap'>, items: Item[]): Slot[] {
  const events = items.filter((i): i is FixedEvent => i.type === 'event' && !i.deletedAt && !i.allDay), out: Slot[] = [];
  for (const w of s.windows) for (let at = w.from; at + s.minutes * MIN <= w.to && out.length < 400; at += (s.minutes + s.gap) * MIN) {
    const end = at + s.minutes * MIN, taken = events.find((e) => e.from === s.id && e.at === at);
    const clash = taken ? undefined : events.find((e) => e.at < end && endOf(e) > at);
    out.push({ at, end, taken, busy: clash && plain(clash.title) });
  }
  return out;
}
export const free = (list: Slot[], now: number) => list.filter((x) => !x.taken && !x.busy && x.at > now);

/** The free times as a message to send someone. */
export function freeText(s: Slots, list: Slot[], now: number) {
  const days = new Map<string, string[]>();
  for (const x of free(list, now)) { const d = new Date(x.at).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }); days.set(d, [...(days.get(d) ?? []), clock(x.at)]); }
  return `${plain(s.title)}, ${s.minutes} minutes${s.place ? `, ${s.place}` : ''}\nFree times:\n${[...days].map(([d, t]) => `${d}: ${t.join(', ')}`).join('\n')}\nTell me which one suits you.`;
}
