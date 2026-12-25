import type { Item, Store } from '../types';
import { askGoogle, DRIVE, type Access, type Account } from '../google';
import { parseBackup } from '../logic';
import { drive, DriveError, ensure, ensureFolder } from './drive';
import { BRING, readLocal, retireLocal } from './local';

const stamp = (i: Item) => i.touched ?? i.updatedAt;
/** Keeps the newer version of every item, so two devices can change different tasks without losing either. */
export function merge(a: Item[], b: Item[]) {
  const all = new Map(a.map((i) => [i.id, i]));
  for (const i of b) { const have = all.get(i.id); if (!have || stamp(i) > stamp(have)) all.set(i.id, i); }
  return [...all.values()];
}
const same = (a: Item[], b: Item[]) => {
  const at = new Map(b.map((i) => [i.id, stamp(i)]));
  return a.length === b.length && a.every((i) => at.get(i.id) === stamp(i));
};

export interface SyncState { state: 'saved' | 'saving' | 'waiting' | 'error'; message: string; folderUrl: string }
export interface DriveFileStore extends Store { status(cb: (s: SyncState) => void): () => void; reconnect(): Promise<void>; leave(force?: boolean): Promise<void> }

/** Tasks live in the person's own Drive, with a copy on this device. This project keeps nothing. */
export function driveFileStore(account: Account, first: Access | null): DriveFileStore {
  const KEY = `now.drive.${account.sub}`, PASS = `now.drivePass.${account.sub}`, LINK = `${KEY}.folder`;
  let access = first, items: Item[] = [], fileId = '', folderUrl = localStorage.getItem(LINK) ?? '';
  let emit: (i: Item[]) => void = () => {}, fail: (m: string) => void = () => {}, tell: (s: SyncState) => void = () => {};
  let running: Promise<void> | null = null, again = false, timer = 0;
  try { access ??= JSON.parse(sessionStorage.getItem(PASS) ?? 'null'); } catch { /* asks again */ }
  try { items = parseBackup(localStorage.getItem(KEY) ?? '[]'); } catch { /* the Drive copy will fill it */ }
  const pass = (a: Access | null) => { access = a; if (a) sessionStorage.setItem(PASS, JSON.stringify(a)); else sessionStorage.removeItem(PASS); };
  if (first) pass(first);
  const bring = sessionStorage.getItem(BRING) !== null;
  sessionStorage.removeItem(BRING);

  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { fail('This browser is not saving. Copy a backup before you close the page.'); } };
  let last: SyncState = { state: access ? 'saving' : 'waiting', message: '', folderUrl };
  const say = (state: SyncState['state'], message = '') => { last = { state, message, folderUrl }; tell(last); };

  async function once() {
    if (!access || access.until <= Date.now()) { pass(null); return say('waiting'); }
    const { token } = access;
    say('saving');
    try {
      if (!fileId) {
        const folder = await ensureFolder(token);
        folderUrl = folder.webViewLink; localStorage.setItem(LINK, folderUrl);
        fileId = (await ensure(token, 'data', 'Priority Planner data.json', 'application/json', folder.id)).id;
      }
      const text = await (await drive(token, 'GET', `drive/v3/files/${fileId}?alt=media`)).text();
      // An unreadable file is never written over.
      const theirs = text.trim() ? parseBackup(text) : [];
      const joined = merge(theirs, items);
      if (!same(joined, items)) { items = joined; keep(); emit(items); }
      if (!same(joined, theirs)) await drive(token, 'PATCH', `upload/drive/v3/files/${fileId}?uploadType=media`, JSON.stringify({ app: 'now', version: 1, items: joined }));
      say('saved');
    } catch (e) {
      const s = (e as DriveError).status;
      if (s === 401) { pass(null); say('waiting'); }
      else if (s === 404) { fileId = ''; say('error', 'The planner file is missing from your Drive. It will be made again.'); }
      else say('error', navigator.onLine ? `Not saved to your Drive: ${(e as Error).message}` : 'You are offline. Changes are kept on this device.');
    }
  }
  const sync = (): Promise<void> => {
    if (running) { again = true; return running; }
    running = once().finally(() => { running = null; if (again) { again = false; soon(); } });
    return running;
  };
  const soon = () => { clearTimeout(timer); timer = window.setTimeout(sync, 1500); };

  return {
    mode: 'drive',
    subscribe(onItems, onError) {
      emit = onItems; fail = onError;
      if (bring) {
        try { const guest = readLocal(); items = merge(items, guest); keep(); if (guest.length) retireLocal(); } catch (e) { onError((e as Error).message); }
      }
      emit(items);
      void sync();
      const look = () => { if (document.visibilityState === 'visible') void sync(); };
      const every = setInterval(look, 60_000);
      document.addEventListener('visibilitychange', look); addEventListener('online', look);
      return () => { clearInterval(every); clearTimeout(timer); document.removeEventListener('visibilitychange', look); removeEventListener('online', look); };
    },
    put(changed) {
      const next = new Map(items.map((i) => [i.id, i])), touched = Date.now();
      changed.forEach((i) => next.set(i.id, { ...i, touched }));
      items = [...next.values()];
      keep(); emit(items); soon();
    },
    status(cb) { tell = cb; cb(last); return () => { tell = () => {}; }; },
    async reconnect() {
      try { pass(await askGoogle([DRIVE], { hint: account.email })); } catch (e) { return say('waiting', (e as Error).message); }
      await sync();
    },
    async leave(force) {
      clearTimeout(timer);
      if (!force) { await running; await sync(); if (last.state !== 'saved') throw new Error('Your latest changes are not in your Drive yet. Tap Sync first, then sign out.'); }
      [KEY, LINK].forEach((k) => localStorage.removeItem(k));
      localStorage.removeItem('now.draft');
      sessionStorage.clear();
    },
  };
}
