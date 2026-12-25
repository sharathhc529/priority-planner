import type { Item, Store } from '../types';
import { parseBackup } from '../logic';

export const KEY = 'now.items.v1';

/** Set when a guest chooses to sign in, so their tasks go with them and nobody else's do. */
export const BRING = 'now.bringGuestTasks';
/** Puts a guest's tasks aside once they are safely in an account. */
export function retireLocal() {
  const raw = localStorage.getItem(KEY);
  if (raw) localStorage.setItem(`${KEY}.copied`, raw);
  localStorage.removeItem(KEY);
}
// Version 1.3 and earlier left the copied tasks in place. Without this, the next guest here would see them.
try { if (localStorage.getItem('now.movedToCloud')) { retireLocal(); localStorage.removeItem('now.movedToCloud'); } } catch { /* storage is off */ }

export function readLocal(): Item[] {
  const raw = localStorage.getItem(KEY);
  if (!raw) return [];
  try {
    return parseBackup(raw);
  } catch {
    // Unreadable data is set aside, never written over.
    localStorage.setItem(`${KEY}.unreadable.${Date.now()}`, raw);
    localStorage.removeItem(KEY);
    throw new Error('Saved tasks could not be read. A copy was kept in this browser.');
  }
}

export function localStore(seed: () => Item[] = () => []): Store {
  let items: Item[] = [];
  let emit: (i: Item[]) => void = () => {};
  let fail: (m: string) => void = () => {};
  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(items)); }
    catch { fail('This browser is not saving. Copy a backup before you close the page.'); }
  };
  return {
    mode: 'local',
    subscribe(onItems, onError) {
      emit = onItems; fail = onError;
      try {
        const first = localStorage.getItem(KEY) === null;
        items = first ? seed() : readLocal();
        if (first && items.length) save();
      } catch (e) {
        onError((e as Error).message);
      }
      emit(items);
      // Another tab changed something.
      const sync = (e: StorageEvent) => {
        if (e.key !== KEY || !e.newValue) return;
        try { items = parseBackup(e.newValue); emit(items); } catch { /* keep what we have */ }
      };
      addEventListener('storage', sync);
      return () => removeEventListener('storage', sync);
    },
    put(changed) {
      const next = new Map(items.map((i) => [i.id, i]));
      changed.forEach((i) => next.set(i.id, i));
      items = [...next.values()];
      save();
      emit(items);
    },
  };
}
