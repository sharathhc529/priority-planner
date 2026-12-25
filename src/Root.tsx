import { useEffect, useMemo, useState } from 'react';
import { App } from './App';
import { BRING, localStore } from './store/local';
import { Privacy } from './screens/Privacy';
import { sendGuest, type Guest } from './guest';
import { GuestForm } from './screens/GuestForm';
import { sample } from './sample';
import { askGoogle, CALENDAR, DRIVE, loadGoogle, whoIs, type Access, type Account } from './google';
import { driveFileStore } from './store/driveFile';

type Cloud = typeof import('./store/firestore');
type User = { uid: string; displayName: string | null; email: string | null };
const CLOUD = Boolean(import.meta.env.VITE_FIREBASE_API_KEY);
const DEMO = import.meta.env.MODE === 'demo';
const GUEST = 'now.guest', GUEST_NAME = 'now.guestName', ACCOUNT = 'now.account';
const readAccount = (): Account | null => { try { return JSON.parse(localStorage.getItem(ACCOUNT) ?? 'null'); } catch { return null; } };
const local = localStore(DEMO ? sample : undefined);

/** Picks the storage: this browser, or Firestore once its keys are set. */
export function Root() {
  return CLOUD ? <CloudRoot /> : <App store={local} demo={DEMO} />;
}

/**
 * Three kinds of person: the owner, whose tasks are in this project's Firestore; anyone else who signs in,
 * whose tasks are in their own Google Drive; and guests, whose tasks stay on the device.
 */
function CloudRoot() {
  const [cloud, setCloud] = useState<Cloud>();
  const [user, setUser] = useState<User | null | undefined>();
  const [account, setAccount] = useState(readAccount);
  const [access, setAccess] = useState<Access | null>(null);
  const [guest, setGuest] = useState(() => localStorage.getItem(GUEST) === '1');
  const [guestName, setGuestName] = useState(() => localStorage.getItem(GUEST_NAME));
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let off = () => {}, gone = false;
    void loadGoogle().catch(() => {});
    void sendGuest();
    import('./store/firestore').then((c) => { if (!gone) { setCloud(c); off = c.watchUser(setUser); } }, () => setError('Could not load. Check your connection and reload.'));
    return () => { gone = true; off(); };
  }, []);
  const uid = user?.uid;
  const store = useMemo(() => (cloud && uid ? cloud.cloudStore(uid) : null), [cloud, uid]);
  const drive = useMemo(() => (cloud && uid ? cloud.driveStore(uid) : undefined), [cloud, uid]);
  // access only starts the store. Later keys are the store's own business.
  const own = useMemo(() => (account ? driveFileStore(account, access) : null), [account]);

  const beGuest = (on: boolean) => { if (on) localStorage.setItem(GUEST, '1'); else [GUEST, GUEST_NAME].forEach((k) => localStorage.removeItem(k)); setGuest(on); };
  const startGuest = (g: Guest) => { void sendGuest(g); localStorage.setItem(GUEST_NAME, g.name); setGuestName(g.name); beGuest(true); };
  const signIn = async (fromGuest = false) => {
    setError(''); setBusy(true);
    try {
      const got = await askGoogle(['openid', 'email', 'profile', DRIVE], { choose: true });
      const who = await whoIs(got.token);
      // Marks the guest's tasks to come along.
      if (fromGuest) sessionStorage.setItem(BRING, '1');
      if (!await cloud!.enter(got.token)) {
        localStorage.setItem(ACCOUNT, JSON.stringify(who));
        setAccess(got); setAccount(who);
      }
      beGuest(false);
    } catch (e) { sessionStorage.removeItem(BRING); setError(`Sign-in didn't finish. ${(e as Error).message}`); }
    setBusy(false);
  };
  const askCalendar = (hint?: string | null) => () => askGoogle([CALENDAR], { hint: hint ?? undefined });

  if (cloud && user && store) return <App key={uid} store={store} name={user.displayName ?? 'You'} email={user.email ?? ''} onLeave={cloud.leave} askCalendar={askCalendar(user.email)} drive={drive} />;
  if (account && own && user !== undefined) return <App key={account.sub} store={own} own={own} name={account.name} email={account.email} askCalendar={askCalendar(account.email)}
    onLeave={async (force) => { await own.leave(force); localStorage.removeItem(ACCOUNT); location.reload(); }} />;
  if (guest && guestName && user !== undefined) return <App key="guest" store={local} name="Guest" onSignIn={() => void signIn(true)} notice={error} />;
  return (
    <main className="gate">
      <h1>Priority Planner</h1>
      {cloud && user === null && (asking || guest) ? <GuestForm start={startGuest} returning={guest} back={() => { setAsking(false); setGuest(false); }} /> : cloud && user === null ? <>
        <p>Three priorities at a time, one 15-minute block at a time.</p>
        <button className="btn green" disabled={busy} onClick={() => void signIn()}>{busy ? 'Signing in…' : 'Continue with Google'}</button>
        <small>Your tasks are saved in your own Google Drive, for all your devices. <b>Your name and email are shared with the person who runs this app</b>, so they can see who uses it. Your tasks are not.</small>
        <button className="btn" onClick={() => setAsking(true)}>Use as a guest</button>
        <small>Just your name and email, no account. Tasks stay on this device only, and you can sign in later.</small>
        <Privacy />
      </> : !error && <p>Opening your tasks…</p>}
      {error && <p className="warn" role="alert">{error}</p>}
    </main>
  );
}
