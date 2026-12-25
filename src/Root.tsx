import { useEffect, useMemo, useState } from 'react';
import { App } from './App';
import { localStore } from './store/local';
import { sample } from './sample';

type Cloud = typeof import('./store/firestore');
type User = { uid: string; displayName: string | null };
const CLOUD = Boolean(import.meta.env.VITE_FIREBASE_API_KEY);
const DEMO = import.meta.env.MODE === 'demo';
const local = localStore(DEMO ? sample : undefined);

/** Picks the storage: this browser, or Firestore once its keys are set. */
export function Root() {
  return CLOUD ? <CloudRoot /> : <App store={local} demo={DEMO} />;
}

function CloudRoot() {
  const [cloud, setCloud] = useState<Cloud>();
  const [user, setUser] = useState<User | null | undefined>();
  const [error, setError] = useState('');
  useEffect(() => {
    let off = () => {}, gone = false;
    import('./store/firestore').then((c) => { if (!gone) { setCloud(c); off = c.watchUser(setUser); } }, () => setError('Could not load. Check your connection and reload.'));
    return () => { gone = true; off(); };
  }, []);
  const uid = user?.uid;
  const store = useMemo(() => (cloud && uid ? cloud.cloudStore(uid) : null), [cloud, uid]);
  const drive = useMemo(() => (cloud && uid ? cloud.driveStore(uid) : undefined), [cloud, uid]);
  if (cloud && user && store) return <App key={uid} store={store} name={user.displayName ?? 'You'} onLeave={cloud.leave} askCalendar={cloud.calendarAccess} drive={drive} />;
  return (
    <main className="gate">
      <h1>Priority Planner</h1>
      {cloud && user === null ? <>
        <p>Sign in to see the same tasks on your phone and on the web.</p>
        <button className="btn green" onClick={() => cloud.signIn().catch((e) => setError(`Sign-in didn't finish: ${e.code}`))}>Continue with Google</button>
      </> : !error && <p>Opening your tasks…</p>}
      {error && <p className="warn" role="alert">{error}</p>}
    </main>
  );
}
