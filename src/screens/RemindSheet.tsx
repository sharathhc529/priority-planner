import { useState } from 'react';
import type { Actions } from '../App';
import type { Alerts } from '../alerts';
import type { Repeat } from '../types';
import { keepChoice, type Calendar } from '../calendar';
import { clock, newRepeat, toField } from '../logic';
import { LogDue } from './Reminders';
import { after, daysTo, EVERY, later, longDate, MAX_CALENDAR, read, rules, says, type Every, type Rule } from '../repeat';
import { Icon } from '../Icon';
import { Sheet } from '../Sheet';
import { nice, TimeField } from '../TimeField';

const picker = (e: React.MouseEvent<HTMLInputElement>) => { try { e.currentTarget.showPicker(); } catch { /* typing still works */ } };
const at = (day: string, time: string) => (day && time ? new Date(`${day}T${time}`).getTime() : 0);

export function RemindSheet({ item, preset, a, cal, al, now }: { item?: Repeat; preset?: { title: string; every: Every; before: number }; a: Actions; cal: Calendar; al: Alerts; now: number }) {
  const [title, setTitle] = useState(item?.title ?? preset?.title ?? '');
  const [day, setDay] = useState(item ? toField(item.next).slice(0, 10) : '');
  const [time, setTime] = useState(item ? toField(item.next).slice(11) : '09:00');
  const [every, setEvery] = useState<Every>(item?.every ?? preset?.every ?? 'year');
  const [before, setBefore] = useState(String(item?.before ?? preset?.before ?? 7));
  const [amount, setAmount] = useState(item?.amount ?? '');
  const [onCal, setOnCal] = useState(item ? Boolean(item.cal) : true);
  const [notify, setNotify] = useState(true);
  const [ask, setAsk] = useState<Rule | null>(null);
  const [leaving, setLeaving] = useState(false);

  const close = () => a.setRemind(null);
  const next = at(day, time), days = Math.max(0, Math.min(365, Math.round(Number(before)) || 0));
  // An unchanged date keeps its place in the plan, such as the 31st while February uses the 28th.
  const kept = Boolean(item && item.next === next && item.every === every);
  const heard = !item && title.trim().split(' ').length > 1 ? read(title, now) : null;
  const useful = heard && heard.title && (heard.day || heard.every || heard.before !== undefined) ? heard : null;
  const fill = () => { if (!useful) return; setTitle(useful.title); if (useful.every) setEvery(useful.every); if (useful.before !== undefined) setBefore(String(useful.before)); if (useful.day) setDay(toField(useful.day).slice(0, 10)); };
  const changed = item ? title !== item.title || !kept || days !== item.before || amount !== (item.amount ?? '') || (cal.available && onCal !== Boolean(item.cal)) : Boolean(title.trim() && title !== preset?.title);
  const leave = () => (changed && !leaving ? setLeaving(true) : close());
  const ok = title.trim() && next > 0;

  const save = (rule: Rule) => {
    if (cal.available) { keepChoice(onCal); if (onCal && !cal.ready()) void cal.connect(); }
    if (notify && !al.on && al.can) void al.toggle();
    const plan = { title: title.trim(), next, first: kept ? item!.first : next, every, rule: kept ? (ask ?? item!.rule) : rule, before: days, amount: amount.trim() || null, cal: cal.available ? onCal : item?.cal ?? true, doneAt: item?.doneAt && kept ? item.doneAt : null };
    a.saveRepeat(item ? { ...item, ...plan } : newRepeat(plan), item);
    close();
  };
  const submit = () => {
    if (!ok) return;
    if (every === 'week' || every === 'once' || kept) return save(kept ? item!.rule : 'date');
    setLeaving(false); setAsk('date');
  };

  if (ask) {
    const list = rules(next, every);
    return (
      <Sheet label="How should it repeat?" close={() => setAsk(null)}>
        <div className="top"><button className="mini" aria-label="Back" onClick={() => setAsk(null)}><Icon name="back" /></button><b>How should it repeat?</b></div>
        <p>{title.trim()} is due {longDate(next)}. After that:</p>
        {list.map(([rule, words]) => {
          const p = { first: next, every, rule }, two = after(p, next)!, three = after(p, two)!;
          return <label className="pick" key={rule}><input type="radio" name="rule" checked={ask === rule} onChange={() => setAsk(rule)} /><span><b>{rule === 'date' ? 'Same date' : rule === 'nth' ? 'Same day of the same week' : 'Same day of the last week'}</b><small>{words}</small><small>Then {longDate(two)} and {longDate(three)}</small></span></label>;
        })}
        <button className="btn dark full" autoFocus onClick={() => save(ask)}>Save reminder</button>
      </Sheet>
    );
  }
  return (
    <Sheet label={item ? 'Edit reminder' : 'New reminder'} close={leave}>
      <form className="form" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <div className="top"><button type="button" className="mini" aria-label="Close" onClick={leave}><Icon name="close" /></button><b>{item ? 'Edit reminder' : 'New reminder'}</b></div>
        {item && !item.doneAt && <div className="acts two">
          <button type="button" className="main" onClick={() => { close(); a.finishRepeat(item); }}><Icon name="done" />Done</button>
          <button type="button" disabled={item.every === 'once'} onClick={() => { close(); a.skipRepeat(item); }}><Icon name="next" />Skip this one</button>
        </div>}
        {item?.doneAt && <div className="acts one"><button type="button" onClick={() => { close(); a.reopenRepeat(item); }}><Icon name="up" />Not done yet, bring it back</button></div>}
        <label className="lab" htmlFor="r-title">What is it?</label>
        <input id="r-title" value={title} maxLength={120} autoFocus={!item && !preset} placeholder="LIC 15 Jan yearly 10 days before" onChange={(e) => setTitle(e.target.value)} />
        {useful && <button type="button" className="fill" onClick={fill}><span>Fill in for me: <b>{useful.title}</b>{useful.day && `, ${longDate(useful.day)}`}{useful.every && `, ${useful.every === 'once' ? 'just once' : `every ${EVERY.find(([k]) => k === useful.every)![1].toLowerCase()}`}`}{useful.before !== undefined && `, ${useful.before} days before`}</span></button>}
        <div className="two">
          <div><label className="lab" htmlFor="r-day">Next due</label><input id="r-day" type="date" value={day} onChange={(e) => setDay(e.target.value)} onClick={picker} /></div>
          <div><label className="lab" htmlFor="r-time">Time</label><TimeField id="r-time" label="Time" value={time} onChange={setTime} /></div>
        </div>
        <div className="lab">Repeats every</div>
        <div className="chips" role="group" aria-label="Repeats every">{EVERY.map(([k, name]) => <button type="button" key={k} aria-pressed={every === k} onClick={() => setEvery(k)}>{name}</button>)}</div>
        <label className="lab" htmlFor="r-before">Start reminding me</label>
        <div className="row before"><input id="r-before" type="number" inputMode="numeric" min={0} max={365} value={before} onChange={(e) => setBefore(e.target.value)} /><span>days before</span></div>
        <div className="chips" role="group" aria-label="Days before">{[0, 1, 3, 7, 15, 30].map((n) => <button type="button" key={n} aria-pressed={days === n} onClick={() => setBefore(String(n))}>{n ? n : 'On the day'}</button>)}</div>
        <label className="lab" htmlFor="r-amount">Amount (optional)</label>
        <input id="r-amount" value={amount} maxLength={30} placeholder="₹12,400" onChange={(e) => setAmount(e.target.value)} />
        {cal.available ? <label className="tick"><input type="checkbox" checked={onCal} onChange={(e) => setOnCal(e.target.checked)} />Add to Google Calendar</label> : <small>Sign in with Google to add this to your calendar too.</small>}
        {cal.available && onCal && days > MAX_CALENDAR && <small>Google Calendar can warn at most {MAX_CALENDAR} days ahead, so it will use {MAX_CALENDAR}. This app will use {days}.</small>}
        {!al.on && al.can && <label className="tick"><input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} />Turn on notifications on this device</label>}
        {item && <><div className="lab">Done log</div>{item.log.length ? <div className="card log">{[...item.log].reverse().map((l) => <div key={l.at}><Icon name="done" /><span><b>{longDate(l.at)}, {clock(l.at)}{l.amount && <em>{l.amount}</em>}</b><LogDue at={l.at} due={l.due} /></span></div>)}</div> : <small>Not done yet. Each time you tap Done, the date is kept here.</small>}</>}
        <div className="savebar">
          {next > 0 && next < now && !leaving && <p className="warn">{daysTo(next, now) < 0 ? 'That date has passed, so it will show as overdue.' : `${nice(time)} has already passed today.`}</p>}
          {leaving && <p className="warn" role="alert">You haven't saved this. Save it?</p>}
          <div className="row">{leaving && <button type="button" className="btn grow" onClick={close}>Discard</button>}<button className="btn dark grow" disabled={!ok}>{item ? 'Save changes' : 'Save'}</button></div>
        </div>
        {item && every !== 'week' && every !== 'once' && kept && <button type="button" className="btn full" onClick={() => setAsk(item.rule)}>Change how it repeats</button>}
        {item && <button type="button" className="btn quiet" onClick={() => { close(); a.remove(item); }}>Delete reminder</button>}
      </form>
    </Sheet>
  );
}

/** Asked only when it was done on another day than planned, since a certificate may run from the day of the test. */
export function NextSheet({ r, a, now }: { r: Repeat; a: Actions; now: number }) {
  const planned = after(r, Math.max(r.next, now))!, counted = later(r.every, now, r.next), late = daysTo(r.next, now);
  const [pick, setPick] = useState<'plan' | 'today' | 'other'>('plan');
  const [day, setDay] = useState(toField(planned).slice(0, 10));
  const close = () => a.setNexting(null), other = at(day, toField(r.next).slice(11));
  return (
    <Sheet label="When is the next one?" close={close}>
      <div className="top"><button className="mini" aria-label="Close" onClick={close}><Icon name="close" /></button><b>When is the next one?</b></div>
      <p>{r.title} was {late < 0 ? 'due' : 'planned for'} {longDate(r.next)}, and you did it today.</p>
      <label className="pick"><input type="radio" name="n" checked={pick === 'plan'} onChange={() => setPick('plan')} /><span><b>Keep the plan: {longDate(planned)}</b><small>{says(r)}. Suits premiums and bills.</small></span></label>
      <label className="pick"><input type="radio" name="n" checked={pick === 'today'} onChange={() => setPick('today')} /><span><b>Count from today: {longDate(counted)}</b><small>Suits a certificate that runs from the day you got it.</small></span></label>
      <label className="pick"><input type="radio" name="n" checked={pick === 'other'} onChange={() => setPick('other')} /><span><b>Another date</b><small>Such as the one printed on the new policy.</small></span></label>
      {pick === 'other' && <input type="date" aria-label="Next due" value={day} min={toField(now).slice(0, 10)} onChange={(e) => setDay(e.target.value)} onClick={picker} />}
      <button className="btn green full" disabled={pick === 'other' && other <= now} onClick={() => { close(); if (pick === 'plan') a.nextRepeat(r, planned); else { const t = pick === 'today' ? counted : other; a.nextRepeat(r, t, t); } }}>Done, remind me then</button>
    </Sheet>
  );
}
