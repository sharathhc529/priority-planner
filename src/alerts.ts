import { plain } from './Rich';
import { useEffect, useRef, useState } from 'react';
import type { Item } from './types';
import { clock, isEvent, isRepeat, startOfDay, inArchive } from './logic';
import { daysTo, longDate, warnAt } from './repeat';

const MIN = 60_000, LATE = 5 * MIN;
const PREF = 'now.alerts', SENT = 'now.alertsSent';
export interface Alert { key: string; at: number; title: string; body: string; /** Still worth showing until then, if the app was closed at the time. */ until?: number }

/** Everything worth a knock: a finished block, and a warning before and at each deadline or meeting. */
export function alertsFor(items: Item[], now = Date.now()): Alert[] {
  const out: Alert[] = [];
  for (const i of items) {
    if (i.deletedAt || i.type === 'slots' || i.type === 'note' || i.type === 'day') continue;
    const name = plain(i.title);
    if (isEvent(i) && i.allDay) {
      const eight = new Date(i.at).setHours(8, 0, 0, 0), eve = new Date(eight).setDate(new Date(eight).getDate() - 1);
      if ((i.warn ?? 0) >= 1440 && eve > i.updatedAt) out.push({ key: `early:${i.id}:${i.at}`, at: eve, until: i.at, title: 'Tomorrow', body: name });
      if (eight > i.updatedAt) out.push({ key: `now:${i.id}:${i.at}`, at: eight, until: i.end ?? eight + 57_600_000, title: 'Today', body: name });
      continue;
    }
    if (isRepeat(i)) {
      if (i.doneAt) continue;
      const early = warnAt(i), before = new Date(i.next); before.setDate(before.getDate() - 1);
      const eve = before.getTime(), body = `${i.amount ? `${i.amount}, ` : ''}due ${longDate(i.next)}`;
      if (i.before > 1 && early > i.updatedAt) out.push({ key: `rep:${i.id}:${i.next}:early`, at: early, until: eve, title: `${name} in ${i.before} days`, body });
      if (i.before > 0 && eve > i.updatedAt) out.push({ key: `rep:${i.id}:${i.next}:eve`, at: eve, until: i.next, title: `${name} tomorrow`, body });
      // On the day, then once a day until it is marked done.
      const today = i.next + Math.max(0, daysTo(now, i.next)) * 86_400_000;
      out.push({ key: `rep:${i.id}:${i.next}:${startOfDay(today)}`, at: today, until: today + 86_400_000, title: today === i.next ? `${name} is due today` : `${name} is overdue`, body });
      continue;
    }
    const meeting = isEvent(i);
    if (!meeting) {
      if (i.status === 'done' || inArchive(i)) continue;
      if (i.run && i.run.held == null) out.push({ key: `run:${i.id}:${i.run.startedAt}:${i.run.minutes}`, at: i.run.startedAt + i.run.minutes * MIN, title: 'Block finished', body: name });
    }
    // The time chosen in To Do. Nothing is said twice when that is also the deadline.
    if (!meeting && i.at && i.at !== i.due && i.at > i.updatedAt && !(i.run && i.run.held == null)) out.push({ key: `plan:${i.id}:${i.at}`, at: i.at, until: i.at + 30 * MIN, title: 'Time to start', body: name });
    const at = meeting ? i.at : i.due;
    if (!at) continue;
    const lead = meeting ? i.warn ?? 10 : 30, early = at - lead * MIN;
    // Skipped when it was set with less time than that to go.
    if (lead > 0 && early > i.updatedAt) out.push({ key: `early:${i.id}:${at}`, at: early, title: `${meeting ? 'Starts' : 'Due'} in ${lead >= 1440 ? '1 day' : lead === 60 ? '1 hour' : `${lead} min`}`, body: `${name}, ${clock(at)}${meeting && i.place ? `, ${i.place}` : ''}` });
    if (lead >= 0) out.push({ key: `now:${i.id}:${at}`, at, title: meeting ? 'Starting now' : 'Due now', body: name });
  }
  return out;
}
export const dueNow = (alerts: Alert[], sent: string[], now: number) => alerts.filter((a) => a.at <= now && (a.until ? now < a.until : now - a.at < LATE) && !sent.includes(a.key));

let audio: AudioContext | null = null;
/** Browsers allow sound only after a tap, so any tap readies it. */
const wake = () => { try { audio ??= new AudioContext(); if (audio.state === 'suspended') void audio.resume(); } catch { /* no sound here */ } };

/** Three knocks on wood, made on the spot. Returns false if the browser won't play sound yet. */
export function knock() {
  wake();
  if (!audio || audio.state !== 'running') return false;
  const ac = audio;
  [0, 0.17, 0.42].forEach((wait, n) => {
    const t = ac.currentTime + 0.03 + wait, loud = n === 2 ? 1 : 0.8;
    // The body of the knock: a low thump that drops in pitch.
    const body = ac.createOscillator(), bodyGain = ac.createGain();
    body.frequency.setValueAtTime(210, t); body.frequency.exponentialRampToValueAtTime(95, t + 0.07);
    bodyGain.gain.setValueAtTime(0.0001, t); bodyGain.gain.exponentialRampToValueAtTime(0.9 * loud, t + 0.004); bodyGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
    body.connect(bodyGain).connect(ac.destination); body.start(t); body.stop(t + 0.15);
    // The knuckle: a very short burst of filtered noise.
    const buf = ac.createBuffer(1, Math.ceil(ac.sampleRate * 0.03), ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
    const hit = ac.createBufferSource(), band = ac.createBiquadFilter(), hitGain = ac.createGain();
    hit.buffer = buf; band.type = 'bandpass'; band.frequency.value = 1100; band.Q.value = 0.9; hitGain.gain.value = 0.7 * loud;
    hit.connect(band).connect(hitGain).connect(ac.destination); hit.start(t);
  });
  return true;
}

async function show(title: string, body: string, tag: string, silent: boolean) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const options = { body, tag, silent, icon: './icon-192.png' };
  // Android shows notifications only through the service worker.
  const worker = await navigator.serviceWorker?.getRegistration();
  if (worker) await worker.showNotification(title, options); else new Notification(title, options);
}

export type Alerts = ReturnType<typeof useAlerts>;
export function useAlerts(items: Item[], now: number, demo?: boolean) {
  const [pref, setPref] = useState<{ on: boolean; sound: boolean }>(() => { try { return { on: false, sound: true, ...JSON.parse(localStorage.getItem(PREF) ?? '{}') }; } catch { return { on: false, sound: true }; } });
  const can = !demo && 'Notification' in window;
  const [permission, setPermission] = useState(can ? Notification.permission : 'denied');
  const sent = useRef<string[]>([]);
  const save = (p: typeof pref) => { setPref(p); try { localStorage.setItem(PREF, JSON.stringify(p)); } catch { /* lasts until reload */ } };

  useEffect(() => { addEventListener('pointerdown', wake); return () => removeEventListener('pointerdown', wake); }, []);
  useEffect(() => {
    if (!pref.on) return;
    // Shared between tabs, so two open tabs don't both knock.
    try { sent.current = JSON.parse(localStorage.getItem(SENT) ?? '[]'); } catch { /* keep what we have */ }
    const due = dueNow(alertsFor(items, now), sent.current, now);
    if (!due.length) return;
    sent.current = [...sent.current, ...due.map((a) => a.key)].slice(-200);
    try { localStorage.setItem(SENT, JSON.stringify(sent.current)); } catch { /* fine for this tab */ }
    const heard = pref.sound && knock();
    // Our knock replaces the system sound when it could be played.
    due.forEach((a) => void show(a.title, a.body, a.key, heard || !pref.sound).catch(() => {}));
  }, [items, now, pref]);

  return {
    ...pref, can, permission,
    async toggle() {
      if (pref.on) return save({ ...pref, on: false });
      if (can && Notification.permission === 'default') setPermission(await Notification.requestPermission());
      else if (can) setPermission(Notification.permission);
      save({ ...pref, on: true });
      if (pref.sound) knock();
    },
    toggleSound() { save({ ...pref, sound: !pref.sound }); if (!pref.sound) knock(); },
    /** A notice of its own, sent once per key across tabs. */
    announce(title: string, body: string, key: string) {
      if (!pref.on) return;
      let done: string[] = [];
      try { done = JSON.parse(localStorage.getItem(SENT) ?? '[]'); } catch { /* tell again */ }
      if (done.includes(key)) return;
      try { localStorage.setItem(SENT, JSON.stringify([...done, key].slice(-200))); } catch { /* fine */ }
      const heard = pref.sound && knock();
      void show(title, body, key, heard || !pref.sound).catch(() => {});
    },
    test() { const heard = pref.sound && knock(); void show('Knock, knock', 'Reminders will look like this.', 'test', heard || !pref.sound).catch(() => {}); },
  };
}
