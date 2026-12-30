import { useState, type MouseEvent } from 'react';
import type { Actions } from '../App';
import type { FixedEvent } from '../types';
import { keepChoice, lastChoice, type Calendar } from '../calendar';
import { newEvent, startOfDay, toField } from '../logic';
import { endOf } from '../slots';
import { Icon } from '../Icon';
import { KindTabs } from '../KindTabs';
import { Sheet } from '../Sheet';
import { TimeField } from '../TimeField';

export const pickDate = (e: MouseEvent<HTMLInputElement>) => { try { e.currentTarget.showPicker(); } catch { /* typing still works */ } };
const WARN: [number, string][] = [[-1, 'No warning'], [5, '5 minutes before'], [10, '10 minutes before'], [30, '30 minutes before'], [60, '1 hour before'], [1440, '1 day before']];

export function EventSheet({ was, title: given, day: on, at: begin, end: finish, a, cal, now }: { was?: FixedEvent; title?: string; day?: number; at?: number; end?: number; a: Actions; cal: Calendar; now: number }) {
  const hour = new Date(now + 3_600_000).setMinutes(0, 0, 0);
  const start = was?.at ?? begin ?? (on && startOfDay(on) !== startOfDay(now) ? new Date(on).setHours(9, 0, 0, 0) : hour);
  const [title, setTitle] = useState(was?.title ?? given ?? '');
  const [allDay, setAllDay] = useState(Boolean(was?.allDay));
  const [day, setDay] = useState(toField(start).slice(0, 10));
  const [from, setFrom] = useState(was?.allDay ? '09:00' : toField(start).slice(11));
  const [to, setTo] = useState(was?.allDay ? '10:00' : toField(was ? endOf(was) : finish ?? start + 3_600_000).slice(11));
  const [place, setPlace] = useState(was?.place ?? '');
  const [note, setNote] = useState(was?.note ?? '');
  const [warn, setWarn] = useState(was?.warn ?? 10);
  const [onCal, setOnCal] = useState(was ? Boolean(was.cal) : lastChoice());
  const [leaving, setLeaving] = useState(false);
  const close = () => a.setPlan(null);

  const time = (t: string) => new Date(`${day}T${t}`).getTime();
  const at = !day ? 0 : allDay ? time('00:00') : time(from);
  // An end before the start means it runs past midnight.
  const end = !day ? 0 : allDay ? new Date(at).setHours(24) : time(to) > at ? time(to) : new Date(time(to)).setDate(new Date(time(to)).getDate() + 1);
  const moveFrom = (t: string) => { const long = Math.min(end - at, 12 * 3_600_000), next = time(t) + long; setFrom(t); if (Number.isFinite(next)) setTo(toField(next).slice(11)); };
  const over = end <= now, ok = title.trim() && at > 0 && (was || !over);
  const changed = was ? title !== was.title || at !== was.at || allDay !== Boolean(was.allDay) || (!allDay && end !== endOf(was)) || place !== (was.place ?? '') || note !== (was.note ?? '') || warn !== (was.warn ?? 10) || (cal.available && onCal !== Boolean(was.cal)) : Boolean(title.trim());
  const leave = () => (changed && !leaving ? setLeaving(true) : close());

  const save = () => {
    if (!ok) return;
    const put = cal.available && onCal;
    if (cal.available && !was) keepChoice(onCal);
    if (put && !cal.ready()) void cal.connect();
    const extra = { end, allDay, place: place.trim() || null, note: note.trim() || null, warn, cal: cal.available ? onCal : Boolean(was?.cal) };
    if (was) { a.put({ ...was, title: title.trim(), at, ...extra }); if (changed) a.setToast({ text: 'Saved', undo: [was] }); }
    else { a.put({ ...newEvent(title.trim(), at), ...extra }); a.setToast({ text: 'Event added' }); }
    close();
  };
  return (
    <Sheet label={was ? 'Edit event' : 'New event'} close={leave}>
      <form className="form" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <div className="top"><button type="button" className="mini" aria-label="Close" onClick={leave}><Icon name="close" /></button><b>{was ? (was.from ? 'Appointment' : 'Event') : 'Add'}</b></div>
        {!was && <KindTabs on="event" title={title} a={a} />}
        <input className="big" aria-label="Title" placeholder="Add title" value={title} maxLength={200} autoFocus={!was} onChange={(e) => setTitle(e.target.value)} />
        <div className="rows">
          <div><Icon name="now" /><div className="cell">
            <input type="date" aria-label="Day" value={day} onChange={(e) => setDay(e.target.value)} onClick={pickDate} />
            {!allDay && <div className="span2"><TimeField label="Starts" value={from} onChange={moveFrom} /><span>to</span><TimeField label="Ends" value={to} onChange={setTo} /></div>}
            <label className="tick"><input type="checkbox" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} />All day</label>
          </div></div>
          <div><Icon name="remind" /><select aria-label="Warning" value={allDay ? (warn >= 1440 ? 1440 : -1) : warn} onChange={(e) => setWarn(Number(e.target.value))}>{(allDay ? WARN.filter(([m]) => m === -1 || m === 1440) : WARN).map(([m, name]) => <option key={m} value={m}>{allDay && m === -1 ? 'On the morning' : name}</option>)}</select></div>
          <div><Icon name="place" /><input aria-label="Place" placeholder="Add place or link" maxLength={200} value={place} onChange={(e) => setPlace(e.target.value)} /></div>
          <div><Icon name="priority" /><input aria-label="Note" placeholder="Add note" maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} /></div>
        </div>
        {cal.available && <label className="tick"><input type="checkbox" checked={onCal} onChange={(e) => setOnCal(e.target.checked)} />Add to Google Calendar</label>}
        <div className="savebar">
          {over && at > 0 && !leaving && !was && <p className="warn">That time has already passed.</p>}
          {leaving && <p className="warn" role="alert">You haven't saved this. Save it?</p>}
          <div className="row">{leaving && <button type="button" className="btn grow" onClick={close}>Discard</button>}{was && !leaving && <button type="button" className="btn danger" onClick={() => { close(); a.remove(was); }}>{was.from ? 'Cancel appointment' : 'Delete'}</button>}<button className="btn dark grow" disabled={!ok || Boolean(was && !changed)}>Save</button></div>
        </div>
      </form>
    </Sheet>
  );
}
