import { useCallback, useEffect, useRef, useState } from 'react';
import { VERSION } from './about';

interface Release { version: string; changes: string[] }
/** True when a is a later version than b. */
export const newer = (a: string, b: string) => {
  const [x, y] = [a, b].map((v) => v.split('.').map(Number));
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
};
const EVERY = 15 * 60_000;

export type Update = ReturnType<typeof useUpdate>;
/** Looks for a newer version on opening, on coming back, and every 15 minutes. tell() sends the notification, once per version. */
export function useUpdate(tell: (title: string, body: string, key: string) => void, off?: boolean) {
  const [next, setNext] = useState<Release | null>(null);
  const [checking, setChecking] = useState(false);
  const [said, setSaid] = useState('');
  const say = useRef(tell);
  say.current = tell;
  const last = useRef(0);

  const look = useCallback(async () => {
    last.current = Date.now();
    const res = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) throw new Error();
    const r = await res.json() as Release;
    if (typeof r?.version !== 'string' || !newer(r.version, VERSION)) return false;
    setNext({ version: r.version, changes: Array.isArray(r.changes) ? r.changes.map(String) : [] });
    say.current(`Priority Planner ${r.version} is out`, r.changes?.[0] ?? 'Open the app to update.', `version:${r.version}`);
    return true;
  }, []);
  useEffect(() => {
    if (off) return;
    const quiet = () => { if (Date.now() - last.current > 60_000) void look().catch(() => {}); };
    const back = () => { if (document.visibilityState === 'visible') quiet(); };
    quiet();
    const t = setInterval(quiet, EVERY);
    document.addEventListener('visibilitychange', back);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', back); };
  }, [look, off]);

  return {
    next, checking, said,
    async check() {
      setChecking(true); setSaid('');
      try { if (!await look()) setSaid('You have the newest version.'); } catch { setSaid("Couldn't check. Are you online?"); }
      setChecking(false);
    },
    /** Tasks and a running timer are already saved, so a reload loses nothing. */
    install: () => location.reload(),
  };
}
