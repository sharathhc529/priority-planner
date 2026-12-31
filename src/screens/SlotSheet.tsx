import { plain, Rich, TitleBox } from '../Rich';
import { useState } from 'react';
import type { Actions } from '../App';
import type { Item, Slots } from '../types';
import { keepChoice, lastChoice, type Calendar } from '../calendar';
import { clock, dur, newEvent, newSlots, startOfDay, toField } from '../logic';
import { free, freeText, slotsOf, type Slot } from '../slots';
import { Icon } from '../Icon';
import { KindTabs } from '../KindTabs';
import { Sheet } from '../Sheet';
import { TimeField } from '../TimeField';
import { pickDate } from './EventSheet';

type P = { a: Actions; cal: Calendar; now: number; items: Item[] };

/** Sets up a run of bookable times, such as Saturday mornings in half hours. */
export function SlotForm({ was, title: given, a, cal, now, items }: P & { was?: Slots; title?: string }) {
  const first = was?.windows[0], tomorrow = new Date(startOfDay(now) + 36 * 3_600_000).setHours(0, 0, 0, 0);
  const [title, setTitle] = useState(was?.title ?? given ?? '');
  const [day, setDay] = useState(toField(first?.from ?? tomorrow).slice(0, 10));
  const [from, setFrom] = useState(first ? toField(first.from).slice(11) : '10:00');
  const [to, setTo] = useState(first ? toField(first.to).slice(11) : '13:00');
  const [minutes, setMinutes] = useState(was?.minutes ?? 30);
  const [gap, setGap] = useState(was?.gap ?? 0);
  const [weeks, setWeeks] = useState(was?.windows.length ?? 1);
  const [place, setPlace] = useState(was?.place ?? '');
  const [onCal, setOnCal] = useState(was ? Boolean(was.cal) : lastChoice());
  const close = () => a.setBook(null);
  const on = (t: string, w: number) => { const d = new Date(`${day}T${t}`); d.setDate(d.getDate() + 7 * w); return d.getTime(); };
  const windows = day ? Array.from({ length: weeks }, (_, w) => ({ from: on(from, w), to: on(to, w) })).filter((w) => w.to > w.from) : [];
  const list = slotsOf({ id: was?.id ?? '', windows, minutes, gap }, items), open = free(list, now), ok = title.trim() && list.length > 0 && (was || open.length > 0);
  const save = () => {
    if (!ok) return;
    if (cal.available) { keepChoice(onCal); if (onCal && !cal.ready()) void cal.connect(); }
    const p = { title: title.trim(), windows, minutes, gap, place: place.trim() || null, cal: cal.available ? onCal : Boolean(was?.cal) }, s = was ? { ...was, ...p } : newSlots(p);
    a.put(s); a.setBook({ see: s.id });
  };
  return (
    <Sheet label={was ? 'Edit appointment times' : 'New appointment times'} close={close}>
      <form className="form" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <div className="top"><button type="button" className="mini" aria-label="Close" onClick={close}><Icon name="close" /></button><b>{was ? 'Appointment times' : 'Add'}</b></div>
        {!was && <KindTabs on="slots" title={title} a={a} />}
        <TitleBox label="Title" placeholder="What can people book?" value={title} max={120} autoFocus={!was} onChange={setTitle} />
        <div className="rows">
          <div><Icon name="now" /><div className="cell">
            <input type="date" aria-label="Day" value={day} onChange={(e) => setDay(e.target.value)} onClick={pickDate} />
            <div className="span2"><TimeField label="Free from" value={from} onChange={setFrom} /><span>to</span><TimeField label="Free until" value={to} onChange={setTo} /></div>
            <select aria-label="Weeks" value={weeks} onChange={(e) => setWeeks(Number(e.target.value))}>{[...new Set([1, 2, 4, 8, 12, weeks])].sort((x, y) => x - y).map((w) => <option key={w} value={w}>{w === 1 ? 'Just that day' : `Every week for ${w} weeks`}</option>)}</select>
          </div></div>
          <div><Icon name="split" /><div className="span2">
            <select aria-label="Length" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>{[15, 20, 30, 45, 60, 90].map((m) => <option key={m} value={m}>{dur(m)} each</option>)}</select>
            <select aria-label="Break" value={gap} onChange={(e) => setGap(Number(e.target.value))}>{[0, 5, 10, 15, 30].map((m) => <option key={m} value={m}>{m ? `${m}m break` : 'No break'}</option>)}</select>
          </div></div>
          <div><Icon name="place" /><input aria-label="Place" placeholder="Add place or link" maxLength={200} value={place} onChange={(e) => setPlace(e.target.value)} /></div>
        </div>
        <p className={list.length ? '' : 'warn'}>{list.length ? `Makes ${list.length} time${list.length > 1 ? 's' : ''}, ${open.length} free${list.some((x) => x.busy) ? '. The rest clash with your calendar here' : ''}.` : 'The end needs to be later than the start, with room for at least one.'}</p>
        {cal.available && <label className="tick"><input type="checkbox" checked={onCal} onChange={(e) => setOnCal(e.target.checked)} />Add bookings to Google Calendar</label>}
        <div className="savebar"><button className="btn dark full" disabled={!ok}>Save</button></div>
      </form>
    </Sheet>
  );
}

/** The times themselves: tap a free one to put a name to it. */
export function SlotSheet({ s, a, now, items }: P & { s: Slots }) {
  const [pick, setPick] = useState<Slot | null>(null);
  const [name, setName] = useState('');
  const [msg, setMsg] = useState('');
  const [text, setText] = useState('');
  const close = () => a.setBook(null), list = slotsOf(s, items), open = free(list, now), days = new Map<number, Slot[]>();
  list.filter((x) => x.end > now).forEach((x) => { const d = startOfDay(x.at); days.set(d, [...(days.get(d) ?? []), x]); });
  const book = () => {
    if (!pick || !name.trim()) return;
    a.put({ ...newEvent(`${s.title}: ${name.trim()}`, pick.at), end: pick.end, place: s.place ?? null, from: s.id, cal: s.cal });
    setPick(null); setName(''); setMsg(`Booked for ${name.trim()}.`);
  };
  const share = async () => {
    const t = freeText(s, list, now);
    try {
      if (navigator.share) { await navigator.share({ text: t }); return; }
      await navigator.clipboard.writeText(t); setMsg('Free times copied. Paste them into a message.');
    } catch (e) { if ((e as Error).name !== 'AbortError') setText(t); }
  };
  return (
    <Sheet label={plain(s.title)} close={close}>
      <div className="top"><button className="mini" aria-label="Close" onClick={close}><Icon name="close" /></button><b className="grow"><Rich text={s.title} /></b><button className="link" onClick={() => a.setBook({ edit: s })}>Edit</button></div>
      <p>{open.length} free, {list.filter((x) => x.taken).length} booked. Tap a free time to book it.</p>
      {[...days].map(([d, xs]) => (
        <div key={d}>
          <div className="lab">{new Date(d).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
          <div className="slotgrid">{xs.map((x) => <button key={x.at} className={x.taken ? 'taken' : ''} disabled={!x.taken && (Boolean(x.busy) || x.at <= now)} aria-pressed={pick?.at === x.at} onClick={() => (x.taken ? a.setPlan({ was: x.taken }) : (setPick(x), setMsg('')))}><b>{clock(x.at)}</b><small>{x.taken ? x.taken.title.replace(`${s.title}: `, '') : x.busy ? `Busy: ${x.busy}` : x.at <= now ? 'Passed' : 'Free'}</small></button>)}</div>
          {pick && startOfDay(pick.at) === d && <form className="row bookfor" onSubmit={(e) => { e.preventDefault(); book(); }}><input aria-label="Who is it for" placeholder={`Who for ${clock(pick.at)}?`} autoFocus maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /><button className="btn green" disabled={!name.trim()}>Book</button></form>}
        </div>
      ))}
      {!days.size && <p className="empty">These times have all passed. Tap Edit to set new ones.</p>}
      <p role="status" className="msg">{msg}</p>
      {text && <textarea rows={5} readOnly aria-label="Free times" value={text} onFocus={(e) => e.target.select()} />}
      {open.length > 0 && <button className="btn dark full" onClick={() => void share()}><Icon name="share" />Share free times</button>}
      <button className="btn quiet full" onClick={() => { close(); a.remove(s); }}>Delete these times</button>
    </Sheet>
  );
}
