import { useState } from 'react';
import type { Guest } from '../guest';
import { findPlace, getPlace, keepPlace } from '../news';


export function GuestForm({ start, back, returning }: { start: (g: Guest & { website?: string }) => void; back: () => void; returning: boolean }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [city, setCity] = useState(false);
  const [busy, setBusy] = useState(false);
  const go = async () => {
    const g: Guest & { website?: string } = { website, name: name.trim().slice(0, 80), email: email.trim().slice(0, 120) };
    if (city) {
      setBusy(true);
      // Saying no to the browser's question, or no signal, doesn't stop anyone starting.
      try { const p = getPlace() ?? await findPlace(); keepPlace(p); g.city = p.city.slice(0, 80); g.country = p.country.slice(0, 80); } catch { /* starts without it */ }
    }
    start(g);
  };
  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); if (name.trim() && !busy) void go(); }}>
      {returning && <p>Your tasks are still here. Just tell us who you are.</p>}
      <label className="lab" htmlFor="g-name">Your name</label>
      <input id="g-name" required maxLength={80} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
      <label className="lab" htmlFor="g-mail">Your email</label>
      <input id="g-mail" type="email" required maxLength={120} pattern="[^@ ]+@[^@ ]+[.][^@ ]+" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <input className="trap" tabIndex={-1} autoComplete="off" aria-hidden="true" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} />
      <label className="tick"><input type="checkbox" checked={city} onChange={(e) => setCity(e.target.checked)} />Share my city too (optional)</label>
      <button className="btn green full" disabled={busy}>{busy ? 'Finding your city…' : 'Start'}</button>
      <small>These go to the person who runs this app. Your tasks stay on this device.</small>
      <button type="button" className="btn quiet" onClick={back}>Back</button>
    </form>
  );
}
