import { useState } from 'react';

export interface AccountProps { mode: 'local' | 'cloud' | 'drive'; name?: string; email?: string; onLeave?: (force?: boolean) => Promise<void> | void; onSignIn?: () => void; demo?: boolean }

/** Who is signed in here, with a way out or in. */
export function AccountCard({ mode, name, email, onLeave, onSignIn, demo }: AccountProps) {
  const [busy, setBusy] = useState(false);
  const [stuck, setStuck] = useState('');
  const leave = async (force?: boolean) => {
    setBusy(true); setStuck('');
    try { await onLeave?.(force); } catch (e) { setStuck((e as Error).message); }
    setBusy(false);
  };
  const who = onLeave ? name || email || 'You' : onSignIn ? 'Guest' : 'This device only';
  return (
    <section className="who" aria-label="Account">
      <div className="whois">
        <span className="avatar" aria-hidden="true">{who.trim().charAt(0).toUpperCase()}</span>
        <div><b>{who}</b>{onLeave ? <small>{email || 'Signed in with Google'}</small> : <small>{demo ? 'Your Google account shows here in the live app' : 'Not signed in'}</small>}</div>
      </div>
      {onLeave && <>
        <button className="btn full" disabled={busy} onClick={() => void leave()}>{busy ? 'Signing out…' : 'Sign out'}</button>
        <p>To use another account, sign out and choose it. Your tasks leave this device but stay in your {mode === 'drive' ? 'Google Drive' : 'account'}.</p>
        {stuck && <p className="warn" role="alert">{stuck}</p>}
        {stuck && mode === 'drive' && <button className="btn danger full" onClick={() => void leave(true)}>Sign out anyway and lose unsynced changes</button>}
      </>}
      {onSignIn && <>
        <button className="btn green full" onClick={onSignIn}>Sign in with Google</button>
        <p>Your guest tasks come with you, into your own Google Drive. Your name and email are shared with the person who runs this app, so they can see who uses it. Your tasks are not.</p>
      </>}
    </section>
  );
}
