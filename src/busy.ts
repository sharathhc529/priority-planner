import { useEffect, useRef, useState } from 'react';
import type { Access } from './google';
import type { FixedEvent, Task } from './types';
import { minutesLeft, startOfDay } from './logic';
import { endOf } from './slots';

/** The person's own Google calendars, from one account or several, read only, for the next 30 days. Kept on this device and nowhere else. */
export interface Cal { id: string; name: string; color: string; on: boolean }
export interface Busy { id: string; cal: string; title: string; at: number; end: number; allDay?: boolean; free?: boolean; maybe?: boolean; place?: string; link?: string; uid?: string; color?: string; mine?: FixedEvent; task?: Task }
/** An account, or one calendar added by its link. The link is a secret, so it is kept with this and never in a backup. */
export interface Linked { url?: string; email: string; at: number; cals: Cal[]; list: Busy[] }
export interface Saved { who: string; accounts: Linked[] }

const API = 'https://www.googleapis.com/calendar/v3';
const SAVED = 'now.busy', PASS = 'now.busyAccess', HOURS = 'now.myDay';
export const DAYS = 30, HOUR = 3_600_000;
export const MINE = '#257de0', MOST = 5;
/** For calendars Google gives the same colour, as it does for every new account. */
const SPARE = ['#7b5ea7', '#c0392b', '#d98e04', '#0b8043', '#c2185b', '#00838f', '#6d4c41', '#5c6bc0', '#7c8a1e', '#455a64'];

const read = (who: string): Saved | null => { try { const s = JSON.parse(localStorage.getItem(SAVED) ?? 'null'); return s?.who === who && Array.isArray(s.accounts) ? s : null; } catch { return null; } };
const write = (s: Saved | null) => { try { if (s) localStorage.setItem(SAVED, JSON.stringify(s)); else { localStorage.removeItem(SAVED); sessionStorage.removeItem(PASS); } } catch { /* read again next time */ } };
/** On signing out, nothing of the calendars stays behind. */
export const forgetBusy = () => write(null);

export const hours = (): [number, number] => { try { const [a, b] = (localStorage.getItem(HOURS) ?? '').split('-').map(Number); return b > a ? [a, b] : [8, 20]; } catch { return [8, 20]; } };
export const setHours = (a: number, b: number) => { try { localStorage.setItem(HOURS, `${a}-${b}`); } catch { /* stays as it was */ } };

export const addDays = (t: number, n: number) => { const d = new Date(startOfDay(t)); d.setDate(d.getDate() + n); return d.getTime(); };
const localDate = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };

const FINDER = import.meta.env.VITE_FEEDBACK_URL as string | undefined;
const canFind = Boolean(FINDER?.startsWith('https://script.google.com/'));
/** The same three kinds of address the script agrees to open. */
const LINKS = [/^https:\/\/calendar\.google\.com\/calendar\/ical\/[^\s?#\\]+\.ics$/, /^https:\/\/outlook\.(live|office|office365)\.com\/owa\/+calendar\/[^\s?#\\]+\.ics$/i, /^https:\/\/p\d{1,3}-(caldav|calendars?)\.icloud\.com\/published\/2\/[\w-]+$/];
/** Tidies a pasted link, or says what is wrong with it. */
export function checkLink(text: string): { url?: string; wrong?: string } {
  const url = text.trim().replace(/^webcals?:\/\//i, 'https://').replace(/^http:/i, 'https:');
  if (LINKS.some((r) => r.test(url))) return { url };
  if (/^https:\/\/calendar\.google\.com\//.test(url)) return { wrong: 'That link opens a calendar page. Copy the one named “Secret address in iCal format”. It ends in .ics.' };
  if (/^https:\/\/outlook\./.test(url)) return { wrong: 'That link opens a web page. Copy the ICS link instead. It ends in .ics.' };
  return { wrong: 'Paste a calendar link from Google, Outlook or iCloud.' };
}
const WHY: Record<string, string> = { gone: 'That link no longer works. It may have been reset, so copy it again.', large: 'That calendar is too big to read.', address: 'That address is not a calendar link.' };
/** Browsers can't read these links, so the app's own script fetches the file and keeps nothing. */
async function fetchLink(url: string, now: number) {
  const res = await fetch(FINDER!, { method: 'POST', body: JSON.stringify({ kind: 'calendar', url }) }), d = await res.json();
  if (!d.ok || typeof d.ics !== 'string') throw new Error(WHY[d.why] ?? 'The calendar could not be fetched just now. Try again in a while.');
  const me = decodeURIComponent(url.match(/\/ical\/([^/]+)\//)?.[1] ?? '').toLowerCase();
  return (await import('./ics')).readIcs(d.ics, startOfDay(now), addDays(now, DAYS), me);
}
const hex = (s: unknown) => (typeof s === 'string' && /^#[0-9a-f]{6}$/i.test(s) ? s : '#646A62');

interface GoogleEvent { id: string; iCalUID?: string; summary?: string; status?: string; transparency?: string; eventType?: string; htmlLink?: string; location?: string; start?: { date?: string; dateTime?: string }; end?: { date?: string; dateTime?: string }; attendees?: { self?: boolean; responseStatus?: string }[] }
class Refused extends Error { constructor(public status: number, m: string) { super(m); } }

/** Reads the calendar list, then the events of the ones that are on. */
export async function fetchBusy(token: string, saved: Linked[], now: number) {
  const get = async (path: string, q: Record<string, string>) => {
    const res = await fetch(`${API}${path}?${new URLSearchParams(q)}`, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) throw new Refused(res.status, (await res.json().catch(() => null))?.error?.message ?? res.statusText);
    return res.json();
  };
  const all = async <T,>(path: string, q: Record<string, string>) => {
    const out: T[] = [];
    for (let page = '', n = 0; n < 10; n++) {
      const r = await get(path, page ? { ...q, pageToken: page } : q);
      out.push(...(r.items ?? []));
      if (!(page = r.nextPageToken)) break;
    }
    return out;
  };
  const found = await all<{ id: string; summary?: string; summaryOverride?: string; primary?: boolean; selected?: boolean; backgroundColor?: string }>('/users/me/calendarList', { maxResults: '250', fields: 'nextPageToken,items(id,summary,summaryOverride,primary,selected,backgroundColor)' });
  // The app's own calendar only repeats what is already here.
  // The main calendar's id is the account's email, so nothing more has to be asked for.
  const email = found.find((c) => c.primary)?.id ?? 'Google account', was = saved.find((x) => x.email === email)?.cals;
  const used = new Set([MINE, ...saved.flatMap((x) => x.cals.map((c) => c.color))]);
  const distinct = (c: string) => { const pick = !used.has(c) ? c : SPARE.find((s) => !used.has(s)) ?? c; used.add(pick); return pick; };
  const cals: Cal[] = found.filter((c) => c.summary !== 'Priority Planner').map((c) => {
    const id = `${email} ${c.id}`, old = was?.find((x) => x.id === id);
    return { id, name: c.summaryOverride ?? c.summary ?? 'Calendar', color: old?.color ?? distinct(hex(c.backgroundColor).toLowerCase()), on: old?.on ?? Boolean(c.primary || (!was && c.selected)) };
  });
  const list: Busy[] = [], missed: string[] = [];
  const from = startOfDay(now), to = addDays(now, DAYS), on = cals.filter((c) => c.on);
  const got = await Promise.allSettled(on.map((c) => all<GoogleEvent>(`/calendars/${encodeURIComponent(c.id.slice(email.length + 1))}/events`, {
    timeMin: new Date(from).toISOString(), timeMax: new Date(to).toISOString(), singleEvents: 'true', orderBy: 'startTime', maxResults: '250', maxAttendees: '1',
    fields: 'nextPageToken,items(id,iCalUID,summary,status,transparency,eventType,htmlLink,location,start,end,attendees(self,responseStatus))',
  })));
  got.forEach((r, n) => {
    if (r.status === 'rejected') { if ((r.reason as Refused).status === 401) throw r.reason; return missed.push(on[n].id); }
    for (const e of r.value) {
      const reply = e.attendees?.find((x) => x.self)?.responseStatus, allDay = Boolean(e.start?.date);
      const at = allDay ? localDate(e.start!.date!) : Date.parse(e.start?.dateTime ?? ''), end = allDay ? localDate(e.end?.date ?? e.start!.date!) : Date.parse(e.end?.dateTime ?? '');
      if (e.status === 'cancelled' || reply === 'declined' || e.eventType === 'workingLocation' || !(end >= at)) continue;
      list.push({ id: `${on[n].id} ${e.id}`, cal: on[n].id, uid: `${e.iCalUID ?? e.id} ${at}`, title: e.summary || 'Busy', at, end, ...(allDay ? { allDay } : {}), ...(e.transparency === 'transparent' || e.eventType === 'birthday' ? { free: true } : {}), ...(reply === 'needsAction' || reply === 'tentative' ? { maybe: true } : {}), ...(e.location ? { place: e.location.slice(0, 120) } : {}), ...(/^https:\/\/(www|calendar)\.google\.com\//.test(e.htmlLink ?? '') ? { link: e.htmlLink } : {}) });
    }
  });
  if (on.length && missed.length === on.length) throw (got[0] as PromiseRejectedResult).reason;
  return { email, cals, list, missed };
}

/** ask() with an email goes straight to that account, and without one lets the person choose. */
export interface GoogleCals { ask?: (email?: string) => Promise<Access>; who: string; sample?: Saved }
export function useBusy({ ask, who, sample }: GoogleCals) {
  const [accounts, setAccounts] = useState<Linked[]>(() => (sample ?? read(who))?.accounts ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const working = useRef(false), tried = useRef(0), cur = useRef(accounts);
  const passes = useRef<Record<string, Access>>({});
  useState(() => { try { passes.current = JSON.parse(sessionStorage.getItem(PASS) ?? '{}') ?? {}; } catch { /* asks again */ } });
  const pass = (email: string) => { const p = passes.current[email]; return p?.until > Date.now() ? p : null; };
  const keepPass = (email: string, a: Access | null) => { if (a) passes.current[email] = a; else delete passes.current[email]; try { sessionStorage.setItem(PASS, JSON.stringify(passes.current)); } catch { /* asks again */ } };
  const keep = (l: Linked[]) => { cur.current = l; setAccounts(l); if (!sample) write(l.length ? { who, accounts: l } : null); };

  const load = async (key: Access, asked?: string) => {
    try {
      const r = await fetchBusy(key.token, cur.current, Date.now()), old = cur.current.find((x) => x.email === r.email);
      if (!old && cur.current.filter((x) => !x.url).length >= MOST) return `You can connect up to ${MOST} accounts.`;
      const next = { email: r.email, at: Date.now(), cals: r.cals, list: [...r.list, ...(old?.list ?? []).filter((b) => r.missed.includes(b.cal))] };
      keepPass(r.email, key);
      keep(old ? cur.current.map((x) => (x === old ? next : x)) : [...cur.current, next]);
      if (r.missed.length) return `Couldn't read ${r.cals.filter((c) => r.missed.includes(c.id)).map((c) => c.name).join(', ')}. The rest is up to date.`;
    } catch (e) {
      const s = (e as Refused).status;
      if (asked && (s === 401 || s === 403)) keepPass(asked, null);
      return s === 401 ? `Google needs you to tap Sync again${asked ? ` for ${asked}` : ''}.` : `${asked ?? 'That account'} wasn't read: ${(e as Error).message}`;
    }
    return '';
  };
  const loadLink = async (url: string, name?: string) => {
    const old = cur.current.find((x) => x.url === url), label = name?.trim() || old?.cals[0].name;
    try {
      const r = await fetchLink(url, Date.now());
      if (r.name === 'Priority Planner') return 'That calendar only holds what is already in this app.';
      const now = cur.current.find((x) => x.url === url), used = new Set([MINE, ...cur.current.flatMap((x) => x.cals.map((c) => c.color))]);
      const id = now?.email ?? `link ${crypto.randomUUID()}`, cal: Cal = { id, name: label || r.name || 'Calendar', color: now?.cals[0].color ?? SPARE.find((c) => !used.has(c)) ?? SPARE[0], on: now?.cals[0].on ?? true };
      const next: Linked = { url, email: id, at: Date.now(), cals: [cal], list: r.list.map((b, n) => ({ ...b, id: `${id} ${n}`, cal: id })) };
      // It may have been removed while it was being read.
      if (now) keep(cur.current.map((x) => (x === now ? next : x))); else if (!old) keep([...cur.current, next]);
    } catch (e) { return `${label ? `${label}: ` : ''}${(e as Error).message}`; }
    return '';
  };
  const links = (only?: string[]) => cur.current.filter((x) => x.url && (!only || only.includes(x.email))).map((x) => loadLink(x.url!));
  const run = async (jobs: () => Promise<string[]>) => {
    if (working.current) return;
    working.current = true; setBusy(true); setError('');
    try { setError((await jobs()).filter(Boolean).join(' ')); } catch (e) { setError((e as Error).message); }
    working.current = false; setBusy(false);
  };
  const ready = (only?: string[]) => cur.current.filter((x) => pass(x.email) && (!only || only.includes(x.email))).map((x) => load(pass(x.email)!, x.email));

  /** Both open Google's window, so call them from a tap. A browser allows one window for each tap. */
  const add = () => (ask ? run(async () => [await load(await ask(cur.current.length ? undefined : who || undefined))]) : undefined);
  const sync = (only?: string[]) => {
    if (sample) return keep(cur.current.map((x) => ({ ...x, at: Date.now() })));
    if (!cur.current.length) return add();
    return run(async () => {
      const stale = cur.current.filter((x) => !x.url && !pass(x.email) && (!only || only.includes(x.email))), going = [...ready(only), ...links(only)], out: string[] = [];
      if (stale[0] && ask) try { out.push(await load(await ask(stale[0].email), stale[0].email)); } catch (e) { out.push((e as Error).message); }
      if (stale[1]) out.push(`Tap Sync once more for ${stale[1].email}.`);
      return [...await Promise.all(going), ...out];
    });
  };
  const choose = (cals: Cal[]) => {
    const on = new Map(cals.map((c) => [c.id, c.on])), changed = cur.current.filter((x) => x.cals.some((c) => on.get(c.id) !== c.on)).map((x) => x.email);
    keep(cur.current.map((x) => ({ ...x, cals: x.cals.map((c) => ({ ...c, on: on.get(c.id) ?? c.on })) })));
    if (changed.length) void sync(changed);
  };
  /** Says what went wrong, or nothing when it is added. */
  const addLink = async (url: string, name: string) => {
    if (cur.current.filter((x) => x.url && x.url !== url).length >= MOST) return `You can add up to ${MOST} links.`;
    if (working.current) return 'Still reading your other calendars. Try again in a moment.';
    working.current = true; setBusy(true);
    const wrong = await loadLink(url, name);
    working.current = false; setBusy(false);
    return wrong;
  };
  const drop = (email: string) => { keepPass(email, null); keep(cur.current.filter((x) => x.email !== email)); setError(''); };

  // Reads again by itself while Google's permission lasts, about an hour.
  useEffect(() => {
    if (sample) return;
    const look = () => { const old = cur.current.filter((x) => (x.url ? Date.now() - x.at > 30 * 60_000 : pass(x.email) && Date.now() - x.at > 10 * 60_000)).map((x) => x.email); if (!document.hidden && navigator.onLine && old.length && !working.current && Date.now() - tried.current > 10 * 60_000) { tried.current = Date.now(); void run(() => Promise.all([...ready(old), ...links(old)])); } };
    look();
    const t = setInterval(look, 60_000);
    document.addEventListener('visibilitychange', look);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', look); };
  }, []);

  return { can: Boolean(ask || sample), sample: Boolean(sample), accounts, canLink: canFind && !sample, busy, error, sync, add, addLink, choose, drop };
}

/** What the connected calendars take up. The same event can sit in two calendars or accounts, and takes the time only once. */
export function taken(accounts: Linked[]) {
  const on = new Set(accounts.flatMap((x) => x.cals.filter((c) => c.on).map((c) => c.id))), seen = new Set<string>();
  return accounts.flatMap((x) => x.list).filter((b) => on.has(b.cal) && !(b.uid && (seen.has(b.uid) || !seen.add(b.uid))));
}

export type Part = Busy & { from: number; to: number; lane: number; lanes: number; clash: boolean };
export interface Day { day: number; parts: Part[]; flags: Busy[]; full: boolean; booked: number; open: [number, number][]; start: number; stop: number }

export const own = (e: FixedEvent): Busy => ({ id: e.id, cal: 'app', title: e.title, at: e.at, end: endOf(e), color: MINE, mine: e, ...(e.allDay ? { allDay: true, free: true } : {}), ...(e.place ? { place: e.place } : {}) });

/** A task with its time from Today, so the 30 days know about it too. */
export const planned = (t: Task): Busy => ({ id: t.id, cal: 'task', title: t.title, at: t.at!, end: t.at! + minutesLeft(t) * 60_000, color: '#3E7A55', task: t });

/** Joins times that touch or overlap. */
const join = (l: [number, number][]) => [...l].sort((a, b) => a[0] - b[0]).reduce<[number, number][]>((out, [a, b]) => { const p = out.at(-1); if (p && a <= p[1]) p[1] = Math.max(p[1], b); else out.push([a, b]); return out; }, []);

/** Thirty days from today: what fills each one, and what is left of your own hours. */
export function plan(list: Busy[], now: number, [h1, h2]: [number, number]): Day[] {
  return Array.from({ length: DAYS }, (_, n) => {
    const day = addDays(now, n), next = addDays(now, n + 1), d = new Date(day), here = list.filter((b) => b.at < next && (b.end > day || b.at >= day));
    const start = new Date(d.getFullYear(), d.getMonth(), d.getDate(), h1).getTime(), stop = new Date(d.getFullYear(), d.getMonth(), d.getDate(), h2).getTime();
    const parts = here.filter((b) => !b.allDay).map((b) => ({ ...b, from: Math.max(b.at, day), to: Math.min(b.end, next), lane: 0, lanes: 1, clash: false })).sort((a, b) => a.from - b.from || b.to - a.to);
    // Overlapping times sit side by side in one row.
    for (let i = 0; i < parts.length;) {
      let end = parts[i].to, j = i + 1;
      while (j < parts.length && parts[j].from < end) end = Math.max(end, parts[j++].to);
      const group = parts.slice(i, j), ends: number[] = [];
      for (const p of group) { const k = ends.findIndex((e) => e <= p.from); p.lane = k < 0 ? ends.length : k; ends[p.lane] = p.to; }
      group.forEach((p) => { p.lanes = ends.length; p.clash = !p.free && group.some((q) => q !== p && !q.free && q.from < p.to && p.from < q.to); });
      i = j;
    }
    const full = here.some((b) => b.allDay && !b.free);
    const taken = join(parts.filter((p) => !p.free && p.to > p.from).map((p) => [p.from, p.to]));
    const booked = full ? stop - start : taken.reduce((s, [a, b]) => s + b - a, 0);
    const open: [number, number][] = [];
    // Today counts only from the next quarter hour.
    let at = Math.max(start, n ? 0 : Math.ceil(now / 900_000) * 900_000);
    if (!full) for (const [a, b] of [...taken, [stop, stop] as [number, number]]) { const to = Math.min(a, stop); if (to - at >= 15 * 60_000) open.push([at, to]); at = Math.max(at, b); }
    return { day, parts, flags: here.filter((b) => b.allDay), full, booked, open, start, stop };
  });
}
export const freeTime = (d: Day) => d.open.reduce((s, [a, b]) => s + b - a, 0);
/** The first opening on each day that is long enough. */
export const openings = (days: Day[], need: number, most = 6) => days.flatMap((d) => d.open.filter(([a, b]) => b - a >= need).slice(0, 1)).slice(0, most);
