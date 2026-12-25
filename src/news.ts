/** Made twice an hour by the news job, and kept on the project's "news" branch. World news, and Bengaluru and India. */
const FROM = 'https://raw.githubusercontent.com/sharathhc529/priority-planner/news/news.json';
/** Finds news for any other place, and for a reader's own channels. See feedback/News.gs. */
const FINDER = import.meta.env.VITE_FEEDBACK_URL as string | undefined;
export const canFind = Boolean(FINDER?.startsWith('https://script.google.com/'));
const KEPT = 'now.news', PLACE = 'now.place', OWN = 'now.channels';

export interface Story { title: string; outlet: string; url: string; at: number; others: number }
export const PARTS = ['local', 'country', 'world'] as const;
export type Part = (typeof PARTS)[number];
export type Channels = Record<Part, string[]>;
export type Lists = Record<Part, Story[]>;
export interface News { made: number; key: string; main: Lists; own: Lists; empty: string[] }
export interface Place { city: string; region: string; country: string; cc: string; auto: boolean; at: number }

const read = <T,>(k: string): T | null => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') as T; } catch { return null; } };
const write = (k: string, v: unknown) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* stays for this visit only */ } };

export const getPlace = () => { const p = read<Place>(PLACE); return p?.city && p.cc ? p : null; };
export const keepPlace = (p: Place | null) => write(PLACE, p);
export const MAX_CHANNELS = 5;
export const getChannels = (): Channels => {
  const c = read<Partial<Channels>>(OWN);
  const one = (p: Part) => (Array.isArray(c?.[p]) ? c[p] : []).filter((n) => typeof n === 'string').slice(0, MAX_CHANNELS);
  return { local: one('local'), country: one('country'), world: one('world') };
};
export const keepChannels = (c: Channels) => write(OWN, c);

const list = (v: unknown) => (Array.isArray(v) ? v : []).filter((s) => typeof s?.title === 'string' && typeof s.outlet === 'string' && typeof s.at === 'number' && /^https:\/\//.test(s.url)).slice(0, 5) as Story[];
const lists = (d: unknown): Lists => { const l = d as Partial<Lists> | undefined; return { local: list(l?.local), country: list(l?.country), world: list(l?.world) }; };
const keyOf = (p: Place | null, c: Channels) => JSON.stringify([p?.city, p?.region, p?.cc, c]);

/** Last time's news, only if it was for the same place and channels. */
export const keptNews = (p: Place | null, c: Channels): News | null => {
  const n = read<News>(KEPT);
  return n && typeof n.made === 'number' && n.key === keyOf(p, c) ? { ...n, main: lists(n.main), own: lists(n.own), empty: Array.isArray(n.empty) ? n.empty : [] } : null;
};

export async function getNews(p: Place | null, c: Channels): Promise<News> {
  const home = p?.cc === 'IN', near = home && /^(bengaluru|bangalore)/i.test(p.city);
  const ready = async () => {
    const res = await fetch(FROM, { cache: 'no-cache' });
    if (!res.ok) throw new Error('News is not available');
    return await res.json();
  };
  const find = async () => {
    const own = PARTS.some((k) => c[k].length);
    if (!canFind || (!own && (!p || near))) return {};
    // Sent as plain text, which Apps Script accepts from another site.
    const res = await fetch(FINDER!, { method: 'POST', body: JSON.stringify({ kind: 'news', cc: p?.cc, place: p?.city, region: p?.region, land: p?.country, local: Boolean(p && !near), country: Boolean(p && !home), own: c }) });
    const d = await res.json();
    if (!d.ok) throw new Error('News is not available');
    return d;
  };
  const [a, b] = await Promise.all([ready(), find()]);
  const made = lists(a), found = lists(b);
  const n: News = {
    made: typeof a.made === 'number' && near && !PARTS.some((k) => c[k].length) ? a.made : Date.now(), key: keyOf(p, c),
    main: { local: near ? made.local : found.local, country: home ? made.country : found.country, world: made.world },
    own: lists(b.own), empty: Array.isArray(b.empty) ? b.empty.map(String) : [],
  };
  write(KEPT, n);
  return n;
}

/** Asks the browser where this is, then finds the city. Rounded to about 1 km before it leaves the device. */
export async function findPlace(): Promise<Place> {
  const at = await new Promise<GeolocationPosition>((ok, no) => {
    if (!navigator.geolocation) no(new Error('none'));
    else navigator.geolocation.getCurrentPosition(ok, no, { timeout: 15_000, maximumAge: 3_600_000 });
  });
  const res = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${at.coords.latitude.toFixed(2)}&longitude=${at.coords.longitude.toFixed(2)}&localityLanguage=en`);
  const d = await res.json();
  const city = String(d.city || d.locality || d.principalSubdivision || '');
  if (!city || !/^[A-Z]{2}$/.test(d.countryCode)) throw new Error('unknown');
  return { city, region: String(d.principalSubdivision ?? ''), country: String(d.countryName ?? ''), cc: d.countryCode, auto: true, at: Date.now() };
}
export const locationAllowed = async () => { try { return (await navigator.permissions.query({ name: 'geolocation' })).state === 'granted'; } catch { return false; } };

export async function searchPlace(text: string): Promise<Place[]> {
  const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=8&language=en&name=${encodeURIComponent(text)}`);
  const d = (await res.json()) as { results?: { name: string; admin1?: string; country?: string; country_code?: string; feature_code?: string }[] };
  return (d.results ?? []).filter((r) => r.country_code && r.country && r.feature_code?.startsWith('PPL')).slice(0, 5)
    .map((r) => ({ city: r.name, region: r.admin1 ?? '', country: r.country!, cc: r.country_code!, auto: false, at: Date.now() }));
}
