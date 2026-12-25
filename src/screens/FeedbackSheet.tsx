import { useState } from 'react';
import { VERSION } from '../about';
import { Icon } from '../Icon';
import { Sheet } from '../Sheet';

const URL_ = import.meta.env.VITE_FEEDBACK_URL as string | undefined;
export const canSendFeedback = Boolean(URL_?.startsWith('https://script.google.com/'));
const DRAFT = 'now.feedbackDraft';
const device = () => (/iPhone|iPad/.test(navigator.userAgent) ? 'iPhone or iPad' : /Android/.test(navigator.userAgent) ? 'Android' : 'Computer');

export function FeedbackSheet({ close, name, email }: { close: () => void; name?: string; email?: string }) {
  const [message, setMessage] = useState(() => { try { return localStorage.getItem(DRAFT) ?? ''; } catch { return ''; } });
  const [who, setWho] = useState(name && name !== 'Guest' && name !== 'You' ? name : '');
  const [reply, setReply] = useState(email ?? '');
  const [website, setWebsite] = useState('');
  const [state, setState] = useState<'' | 'sending' | 'sent' | 'failed'>('');
  const write = (t: string) => { setMessage(t); try { if (t) localStorage.setItem(DRAFT, t); else localStorage.removeItem(DRAFT); } catch { /* only a convenience */ } };
  const send = async () => {
    setState('sending');
    try {
      // Sent as plain text, which Apps Script accepts from another site.
      const res = await fetch(URL_!, { method: 'POST', body: JSON.stringify({ message, name: who.trim(), email: reply.trim(), version: VERSION, device: device(), website }) });
      if (!(await res.json()).ok) throw new Error();
      write(''); setState('sent');
    } catch { setState('failed'); }
  };
  return (
    <Sheet label="Send feedback" close={close}>
      <div className="top"><button className="mini" aria-label="Close" onClick={close}><Icon name="close" /></button><b>Send feedback</b></div>
      {state === 'sent' ? <><h2>Thank you</h2><p role="status">Your feedback was sent.</p><button className="btn green full" onClick={close}>Close</button></> : (
        <form className="form" onSubmit={(e) => { e.preventDefault(); if (message.trim() && who.trim() && state !== 'sending') void send(); }}>
          <label className="lab" htmlFor="fb-text">What's working, or what isn't?</label>
          <textarea id="fb-text" rows={5} maxLength={2000} autoFocus value={message} onChange={(e) => write(e.target.value)} />
          <label className="lab" htmlFor="fb-name">Your name</label>
          <input id="fb-name" required maxLength={80} autoComplete="name" value={who} onChange={(e) => setWho(e.target.value)} />
          <label className="lab" htmlFor="fb-mail">Your email, for a reply</label>
          <input id="fb-mail" type="email" required maxLength={120} pattern="[^@ ]+@[^@ ]+[.][^@ ]+" autoComplete="email" value={reply} onChange={(e) => setReply(e.target.value)} />
          <input className="trap" tabIndex={-1} autoComplete="off" aria-hidden="true" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} />
          <p>This goes straight to the person who runs the app, so they can reply. The app version and kind of device are sent too. Your tasks are not included.</p>
          {state === 'failed' && <p className="warn" role="alert">It wasn't sent. Your words are kept here, so please try again in a while.</p>}
          <button className="btn green full" disabled={!message.trim() || !who.trim() || !reply.trim() || state === 'sending'}>{state === 'sending' ? 'Sending…' : 'Send'}</button>
        </form>
      )}
    </Sheet>
  );
}
