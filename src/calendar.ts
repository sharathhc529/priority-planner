import { plain } from './Rich';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Access } from './google';
import type { FixedEvent, Item, Store } from './types';
import { MAX_CALENDAR, rrule } from './repeat';

const API = 'https://www.googleapis.com/calendar/v3/calendars';
const SAVED = 'now.calendarAccess';
const LAST = 'now.calendarChoice';

/** Remembers the last answer to "Add to Google Calendar". */
export const lastChoice = () => { try { return localStorage.getItem(LAST) === '1'; } catch { return false; } };
export const keepChoice = (on: boolean) => { try { localStorage.setItem(LAST, on ? '1' : '0'); } catch { /* only a convenience */ } };

const when = (i: Item) => (i.type === 'event' ? i.at : i.type === 'repeat' ? i.next : i.type === 'slots' || i.type === 'note' || i.type === 'day' ? null : i.due);
const sentOf = (i: Item) => (i.type === 'repeat' ? i.sent : i.type === 'event' ? i.sent ?? i.calSync : i.calSync) ?? null;
/** An event with anything beyond a name and a time. */
const more = (e: FixedEvent) => [e.end ?? 0, e.allDay ? 1 : 0, e.place ?? '', e.note ?? '', e.warn ?? 10];
const short = (i: Item) => JSON.stringify([i.title, when(i), i.type === 'task' && i.status === 'done']);
/** What the calendar should show for an item, or null for nothing. An item is up to date when this equals calSync. */
export const wanted = (i: Item) => {
  const at = when(i);
  if (i.type === 'repeat') return i.cal && !i.deletedAt && !i.doneAt ? JSON.stringify([i.title, i.next, rrule(i), i.before, i.amount ?? '']) : null;
  if (!i.cal || !at || i.deletedAt) return null;
  return i.type === 'event' && more(i).join() !== '0,0,,,10' ? JSON.stringify([i.title, at, ...more(i)]) : short(i);
};
export const behind = (items: Item[]) => items.filter((i) => wanted(i) !== sentOf(i));

/** Calendar event ids allow only a-v and 0-9. An item's id without dashes fits, so a repeat can never make a double. */
const eventId = (i: Item) => i.id.toLowerCase().replace(/[^a-v0-9]/g, '');
const eventBody = (i: Item) => {
  if (i.type === 'repeat') {
    const rule = rrule(i), zone = Intl.DateTimeFormat().resolvedOptions().timeZone, early = Math.min(i.before, MAX_CALENDAR);
    return {
      id: eventId(i), status: 'confirmed', summary: i.amount ? `${plain(i.title)}, ${i.amount}` : plain(i.title), description: 'From Priority Planner',
      start: { dateTime: new Date(i.next).toISOString(), timeZone: zone }, end: { dateTime: new Date(i.next + 30 * 60_000).toISOString(), timeZone: zone },
      ...(rule ? { recurrence: [rule] } : {}),
      // Once on the chosen day, again the day before, and at the time itself.
      reminders: { useDefault: false, overrides: [...new Set([early, ...(early > 1 ? [1] : []), 0])].map((d) => ({ method: 'popup', minutes: d * 1440 })) },
    };
  }
  if (i.type === 'event') {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone, date = (t: number) => { const d = new Date(t), two = (n: number) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
    const warn = i.warn ?? 10, end = i.end ?? i.at + 30 * 60_000;
    return {
      id: eventId(i), status: 'confirmed', summary: plain(i.title), description: i.note ? `${i.note}\n\nFrom Priority Planner` : 'From Priority Planner', ...(i.place ? { location: i.place } : {}),
      start: i.allDay ? { date: date(i.at) } : { dateTime: new Date(i.at).toISOString(), timeZone: zone }, end: i.allDay ? { date: date(end) } : { dateTime: new Date(end).toISOString(), timeZone: zone },
      // For a whole day, Google counts back from midnight, so 16 hours is 8 am the day before.
      reminders: { useDefault: false, overrides: i.allDay ? (warn >= 1440 ? [{ method: 'popup', minutes: 960 }] : []) : warn < 0 ? [] : [{ method: 'popup', minutes: warn }] },
    };
  }
  const at = when(i)!, done = i.type === 'task' && i.status === 'done';
  return {
    id: eventId(i), status: 'confirmed',
    summary: `${done ? '✓' : 'Due:'} ${plain(i.title)}`,
    description: 'From Priority Planner',
    start: { dateTime: new Date(at).toISOString() },
    end: { dateTime: new Date(at + 15 * 60_000).toISOString() },
    reminders: { useDefault: false, overrides: done ? [] : [{ method: 'popup', minutes: 30 }] },
  };
};

class ApiError extends Error { constructor(public status: number, message: string) { super(message); } }

export async function syncItems(token: string, items: Item[], saved: (i: Item, sig: string | null, calId: string) => void) {
  const call = async (method: string, path: string, body?: unknown, allow: number[] = []) => {
    const res = await fetch(API + path, { method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    if (!res.ok && !allow.includes(res.status)) throw new ApiError(res.status, (await res.json().catch(() => null))?.error?.message ?? res.statusText);
    return res;
  };
  const create = async () => (await (await call('POST', '', { summary: 'Priority Planner', timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone })).json()).id as string;

  let todo = behind(items);
  let calId = items.find((i) => i.calId)?.calId ?? null;
  if (!calId) {
    if (!todo.some(wanted)) return;
    calId = await create();
  }
  let renewed = false;
  for (let n = 0; n < todo.length; n++) {
    const i = todo[n], sig = wanted(i), base = `/${encodeURIComponent(calId)}/events`;
    if (!sig) await call('DELETE', `${base}/${eventId(i)}`, undefined, [404, 410]);
    else if ((await call('PUT', `${base}/${eventId(i)}`, eventBody(i), [404])).status === 404) {
      const made = await call('POST', base, eventBody(i), [404, 409]);
      if (made.status === 409) await call('PUT', `${base}/${eventId(i)}`, eventBody(i));
      if (made.status === 404) {
        // The calendar itself was deleted. Make a new one and put everything back.
        if (renewed) throw new ApiError(404, 'Calendar not found');
        renewed = true; calId = await create(); todo = items.filter(wanted); n = -1;
        continue;
      }
    }
    saved(i, sig, calId);
  }
}

export type Calendar = ReturnType<typeof useCalendar>;

/** Keeps Google Calendar matching the planner. `ask` opens Google's permission window, so call connect() from a click. */
export function useCalendar(items: Item[], store: Store, ask?: () => Promise<Access>) {
  const [access, setAccess] = useState<{ token: string; until: number } | null>(() => {
    try { const a = JSON.parse(sessionStorage.getItem(SAVED) ?? 'null'); return a?.until > Date.now() ? a : null; } catch { return null; }
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const latest = useRef(items);
  latest.current = items;
  const working = useRef(false);

  const keep = (a: typeof access) => {
    setAccess(a);
    try { a ? sessionStorage.setItem(SAVED, JSON.stringify(a)) : sessionStorage.removeItem(SAVED); } catch { /* asks again after a reload */ }
  };
  const ready = () => Boolean(access && access.until > Date.now());
  const connect = useCallback(async () => {
    if (!ask) return;
    setError('');
    try { keep(await ask()); }
    catch (e) { setError(`Google Calendar isn't connected: ${(e as { code?: string }).code ?? (e as Error).message}`); }
  }, [ask]);

  const waiting = ask ? behind(items).length : 0;
  useEffect(() => {
    if (!waiting || error || !access || working.current) return;
    const t = setTimeout(async () => {
      if (access.until <= Date.now()) return keep(null);
      working.current = true; setBusy(true);
      try {
        await syncItems(access.token, latest.current, (i, sig, calId) => {
          // Uses the item as it is now, in case it was edited meanwhile.
          const cur = latest.current.find((x) => x.id === i.id);
          if (cur) store.put([cur.type === 'repeat' ? { ...cur, sent: sig, calId } : cur.type === 'event' ? { ...cur, sent: sig, calSync: sig && short(i), calId } : { ...cur, calSync: sig, calId }]);
        });
      } catch (e) {
        const s = (e as ApiError).status;
        if (s === 401) keep(null);
        else {
          if (s === 403) keep(null);
          setError(s === 403 ? `Google Calendar refused: ${(e as Error).message}` : `Google Calendar wasn't updated: ${(e as Error).message}`);
        }
      }
      working.current = false; setBusy(false);
    }, 700);
    return () => clearTimeout(t);
  }, [items, waiting, access, error, store, busy]);

  return { available: Boolean(ask), waiting, busy, error, ready, connect };
}
