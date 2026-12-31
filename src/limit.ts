import { useSyncExternalStore } from 'react';

const KEY = 'now.limit';
export const USUAL = 5, MOST = 99;
let kept: number | null = null;
const fit = (n: number) => Math.min(MOST, Math.max(1, Math.round(n)));
const read = () => { try { const n = Number(localStorage.getItem(KEY)); return n ? fit(n) : USUAL; } catch { return USUAL; } };
const watching = new Set<() => void>();

/** How many tasks fit in Priority on this device. Lowering it moves nothing; it only holds for what is added next. */
export const limit = () => (kept ??= read());
export const setLimit = (n: number) => { kept = fit(n); try { localStorage.setItem(KEY, String(kept)); } catch { /* lasts for this visit */ } watching.forEach((f) => f()); };
export const useLimit = () => useSyncExternalStore((f) => { watching.add(f); return () => { watching.delete(f); }; }, limit);
