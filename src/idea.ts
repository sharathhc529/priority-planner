import { useReducer } from 'react';
import { IDEAS, type Idea } from './ideas';

/** Which idea is showing. It stays for an hour, through refreshes, unless the next one is asked for. Kept on this device. */
const KEY = 'now.ideas';
export const STAY = 3_600_000;
/** A kept idea leaves the list this long after it was kept. */
export const WEEK = 7 * 86_400_000;
interface Kept { order: string[]; at: number; kept: string[]; own: Idea[]; /** When each one was kept. */ since: Record<string, number> }
const read = (): Kept => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (s && Array.isArray(s.order) && Array.isArray(s.kept) && Array.isArray(s.own)) return { order: s.order, at: Number(s.at) || 0, kept: s.kept, own: s.own, since: s.since && typeof s.since === 'object' ? s.since : {} };
  } catch { /* starts afresh */ }
  return { order: [], at: 0, kept: [], own: [], since: {} };
};
let st: Kept | null = null;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* lasts for this visit */ } };
const all = () => [...IDEAS, ...st!.own];
const find = (id: string) => all().find((i) => i.id === id);
const shuffle = (l: string[]) => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };

/** Nothing comes round again until everything has been seen. */
function step(now: number) {
  const was = st!.order[0];
  let rest = st!.order.slice(1).filter(find);
  if (!rest.length) rest = shuffle(all().map((i) => i.id).filter((id) => id !== was));
  st = { ...st!, order: rest, at: now };
  save();
}

/** Drops what has been kept for a week. Ones kept before there were dates get a full week from now. */
function tidy(now: number) {
  const since = Object.fromEntries(st!.kept.map((id) => [id, Math.min(now, Number(st!.since[id]) || now)])), kept = st!.kept.filter((id) => now - since[id] < WEEK);
  if (kept.length === st!.kept.length && kept.every((id) => st!.since[id] === since[id])) return;
  st = { ...st!, kept, since: Object.fromEntries(kept.map((id) => [id, since[id]])) };
  save();
}

export function useIdea(now: number) {
  const [, again] = useReducer((x: number) => x + 1, 0);
  st ??= read();
  tidy(now);
  // A clock set back would otherwise hold one idea for longer than its hour.
  if (!find(st.order[0]) || now - st.at >= STAY || st.at > now + 60_000) step(now);
  const idea = find(st.order[0])!, act = (f: () => void) => () => { f(); again(); };
  const show = (id: string) => { st = { ...st!, order: [id, ...st!.order.filter((x) => x !== id)], at: Date.now() }; save(); };
  return {
    idea, until: st.at + STAY, kept: st.kept.map(find).filter((i): i is Idea => Boolean(i)), isKept: st.kept.includes(idea.id),
    goes: (id: string) => (st!.since[id] ?? now) + WEEK,
    next: act(() => step(Date.now())),
    keep: act(() => { const k = st!.kept; st = { ...st!, kept: k.includes(idea.id) ? k.filter((x) => x !== idea.id) : [idea.id, ...k], since: { ...st!.since, [idea.id]: Date.now() } }; save(); }),
    show: (id: string) => act(() => show(id))(),
    add: (say: string, who: string) => act(() => {
      const id = `own-${crypto.randomUUID()}`, n = say.length;
      st = { ...st!, own: [...st!.own, { id, who: who || 'You', about: '', say, lesson: '', next: '', art: [n % 16, (n * 7 + 5) % 16], own: true }], kept: [id, ...st!.kept], since: { ...st!.since, [id]: Date.now() } };
      show(id);
    })(),
    drop: (id: string) => act(() => { st = { ...st!, own: st!.own.filter((i) => i.id !== id), kept: st!.kept.filter((x) => x !== id), order: st!.order.filter((x) => x !== id) }; save(); })(),
  };
}
