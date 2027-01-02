import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FixedEvent, Item, Note, Quad, Repeat, Slots, Store, Task } from './types';
import { between, blockLeft, isRunning, isTask, pauseRun, stopRun, views } from './logic';
import { limit, useLimit } from './limit';
import { useAlerts, type Alerts } from './alerts';
import { useUpdate } from './update';
import { useCalendar, type Calendar } from './calendar';
import { isSample } from './sample';
import { sampleBusy } from './sampleBusy';
import { Icon } from './Icon';
import { TabIcon } from './TabIcon';
import { NowScreen } from './screens/Now';
import { TagsScreen } from './screens/Tags';
import { allTags, forgetTag, has, rememberTag, renameKept, tagsOf, without, withTag } from './tags';
import { PlannerScreen } from './screens/Planner';
import { DayScreen } from './screens/Day';
import { NotesScreen } from './screens/Notes';
import { InspireScreen } from './screens/Inspire';
import { goesAt, isNote } from './note';
import { clock, startOfDay } from './logic';
import { plain } from './Rich';
import { pickSpark } from './spark';
import { SparkMoment } from './Spark';
import { RemindersScreen } from './screens/Reminders';
import { NextSheet, RemindSheet } from './screens/RemindSheet';
import { EventSheet } from './screens/EventSheet';
import { SlotForm, SlotSheet } from './screens/SlotSheet';
import type { Make } from './KindTabs';
import { MoreSheet } from './screens/MoreSheet';
import { after, daysTo, longDate, type Every } from './repeat';
import { ReportScreen } from './screens/Report';
import { TaskForm } from './screens/TaskForm';
import { LengthSheet } from './screens/LengthSheet';
import { CapSheet } from './screens/CapSheet';
import { VERSION } from './about';
import type { Access } from './google';
import type { DriveFileStore, SyncState } from './store/driveFile';
import { AboutSheet } from './screens/AboutSheet';
import { canSendFeedback, FeedbackSheet } from './screens/FeedbackSheet';
import { AlertSheet } from './screens/AlertSheet';
import type { DriveStore } from './screens/DriveCard';
import { DataSheet } from './screens/DataSheet';

const TABS = [['now', 'Now'], ['day', 'My Day'], ['todo', 'To Do'], ['remind', 'Reminders'], ['notes', 'Notes'], ['tags', 'Tags'], ['report', 'Report'], ['spark', 'Spark']] as const;
/** Tabs that became part of another. Old links still arrive. */
const MOVED: Record<string, Tab> = { '#doing': 'now', '#priority': 'now', '#chart': 'tags', '#done': 'report', '#parked': 'now', '#stored': 'now', '#waiting': 'now', '#calendar': 'todo', '#news': 'spark' };
/** On a phone, the rest sit under More. */
const BAR = 5;
export type Tab = (typeof TABS)[number][0];
/** Somewhere to go: a tab, or one of the two lists on Now. */
export type Place = Tab | 'priority' | 'waiting';
const LISTS: Record<string, string> = { '#priority': 'priority', '#doing': 'priority', '#waiting': 'waiting', '#parked': 'waiting', '#stored': 'waiting' };
const toList = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
const toTop = () => scrollTo({ top: 0, behavior: 'smooth' });
export type Actions = ReturnType<typeof useActions>;
type Form = { title?: string; task?: Task; dest?: 'priority' | 'stored'; tags?: string[]; at?: number; quad?: Quad } | null;

const NONE: Item[] = [];
const QUIET = 'now.noSparks';
export const sparksOn = () => { try { return localStorage.getItem(QUIET) !== '1'; } catch { return true; } };
export const setSparks = (on: boolean) => { try { if (on) localStorage.removeItem(QUIET); else localStorage.setItem(QUIET, '1'); } catch { /* stays as it is */ } };

const readTab = (): Tab => TABS.find(([t]) => `#${t}` === location.hash)?.[0] ?? MOVED[location.hash] ?? 'now';

function useActions(items: Item[], store: Store, go: (t: Place) => void) {
  const [form, setForm] = useState<Form>(null);
  /** The task about to start, while its length is being chosen. */
  const [length, setLength] = useState<Task | null>(null);
  const [asking, setAsking] = useState<{ t: Task; start?: boolean } | null>(null);
  const [remind, setRemind] = useState<{ item?: Repeat; title?: string; preset?: { title: string; every: Every; before: number } } | null>(null);
  const [plan, setPlan] = useState<{ was?: FixedEvent; title?: string; day?: number; at?: number; end?: number } | null>(null);
  const [book, setBook] = useState<{ see?: string; edit?: Slots; title?: string } | null>(null);
  const [nexting, setNexting] = useState<Repeat | null>(null);
  const [moment, setMoment] = useState<Task | null>(null);
  const endMoment = useCallback(() => setMoment(null), []);
  const [toast, setToast] = useState<{ text: string; undo?: Item[]; tag?: string } | null>(null);
  /** The note being turned into something. It is let go if the form closes without saving. */
  const growing = useRef<string | null>(null);
  useEffect(() => { if (!form && !plan && !remind && !book && !asking) growing.current = null; }, [form, plan, remind, book, asking]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  /** What the calendar was last sent is always taken from now, so an undo or an old copy still reaches it. */
  const put = (...changed: Item[]) => {
    // A note that became something else has done its job.
    const from = growing.current && changed.some((i) => i.type !== 'note' && !items.some((x) => x.id === i.id)) ? items.find((i) => i.id === growing.current) : undefined;
    if (from) { growing.current = null; changed = [...changed, { ...from, deletedAt: Date.now() }]; }
    store.put(changed.map((i) => {
    const cur = items.find((x) => x.id === i.id);
    const sent = !cur ? {} : cur.type === 'repeat' ? { sent: cur.sent ?? null, calId: cur.calId ?? null } : cur.type === 'event' ? { sent: cur.sent ?? null, calSync: cur.calSync ?? null, calId: cur.calId ?? null } : { calSync: cur.calSync ?? null, calId: cur.calId ?? null };
    // Anything picked up or finished is no longer in the archive.
    return { ...i, ...(isTask(i) && i.status !== 'stored' && i.archived ? { archived: null } : {}), ...sent, updatedAt: Date.now() } as Item;
    }));
  };
  const top = items.filter(isTask).filter((t) => t.status === 'priority' && !t.deletedAt);
  /** A task already in Priority never needs room, even after the limit was lowered. */
  const full = (t: Task) => top.length >= limit() && !top.some((x) => x.id === t.id);
  /** Saves with a way back. */
  const change = (text: string, before: Item, after: Item) => { put(after); setToast({ text, undo: [before] }); };

  /** Starts a task from any tab. It joins Priority if it isn't there, and anything running is paused. */
  const begin = (t: Task, out?: Task) => {
    const now = Date.now(), others = top.filter((x) => isRunning(x) && x.id !== t.id && x.id !== out?.id);
    put(...(out ? [out] : []), ...others.map((x) => pauseRun(x, now)),
      // A paused block carries on from where it stopped.
      { ...t, status: 'priority', doneAt: null, at: t.at && t.at < now ? now : t.at, pos: t.status === 'priority' ? t.pos : null, run: t.run?.held != null ? { ...t.run, startedAt: now - t.run.held, held: null } : { startedAt: now, minutes: t.minutes } });
    if (others.length) setToast({ text: `“${plain(others[0].title)}” paused` });
    // Now and To Do show the timer at the top.
    if (['now', 'todo'].includes(readTab())) toTop(); else go('now');
  };

  return {
    moment, endMoment, remind, setRemind, plan, setPlan, book, setBook, nexting, setNexting, form, setForm, asking, setAsking, length, setLength, toast, setToast, put,
    /** Every route into Priority checks the limit. */
    save(t: Task) {
      const was = items.find((i) => i.id === t.id);
      // A new task gets a picture and words of its own.
      if (!was && t.spark == null) { t = { ...t, spark: pickSpark(items) }; if (sparksOn()) { setToast(null); setMoment(t); } }
      // Taken out of Priority in the form: anything running stops and is recorded.
      if (was && isTask(was) && was.status !== t.status) t = { ...(t.status === 'stored' ? stopRun(t, Date.now()) : t), pos: null };
      if (t.status === 'priority' && full(t)) return setAsking({ t });
      put(t);
      if (was) setToast({ text: 'Saved', undo: [was] });
      else if (!sparksOn()) setToast({ text: t.status === 'priority' ? 'Added to Priority' : 'Added' });
    },
    swap(t: Task, out: Task, thenStart?: boolean) {
      const was = items.find((i) => i.id === t.id);
      setAsking(null);
      if (thenStart) begin(t, { ...stopRun(out, Date.now()), status: 'stored', pos: null });
      else put({ ...stopRun(out, Date.now()), status: 'stored', pos: null }, t);
      setToast({ text: `“${plain(out.title)}” is out of Priority`, undo: [was ?? { ...t, status: 'stored' }, out] });
    },
    /** Into Priority from the rest of the list, or a finished task. */
    toPriority(t: Task) {
      const next: Task = { ...t, status: 'priority', doneAt: null, at: t.status === 'done' ? null : t.at, pos: t.status === 'priority' ? t.pos : null };
      if (full(t)) return setAsking({ t: next });
      change('Moved to Priority', t, next);
    },
    /** Saves only the new place, so an item's age and edits stay as they were. */
    move(id: string, before: Task | Note | null, after: Task | Note | null) {
      const t = items.find((i) => i.id === id);
      if (t) store.put([{ ...t, pos: between(before, after) }]);
    },
    setQuad(t: Task, quad: Quad) { store.put([{ ...t, quad }]); },
    /** Full. A new task joins the rest of the list, and one that was already somewhere stays there. */
    stepAside(t: Task) {
      const was = items.find((i) => i.id === t.id);
      setAsking(null);
      if (was && isTask(was)) return put({ ...t, status: was.status, doneAt: was.doneAt, pos: was.pos, run: was.run });
      put({ ...t, status: 'stored', pos: null });
      setToast({ text: 'Added' });
    },
    show: go,
    /** Gives a task its time in To Do, or takes it away. */
    setAt(t: Task, at: number | null) { change(at ? `Planned for ${clock(at)}${startOfDay(at) > startOfDay(Date.now()) ? ' tomorrow' : ''}` : 'Taken off To Do', t, { ...t, at }); },
    planMany(list: { t: Task; at: number }[], asked: number) {
      if (!list.length) return setToast({ text: 'No free time in the next 24 hours' });
      put(...list.map(({ t, at }) => ({ ...t, at })));
      setToast({ text: `${list.length} planned${asked > list.length ? `, no room for ${asked - list.length}` : ''}`, undo: list.map((x) => x.t) });
    },
    /** Swaps one kind of new item for another, keeping what was typed. */
    make(kind: Make, title: string) {
      setForm(kind === 'task' ? { title, dest: top.length < limit() ? 'priority' : 'stored' } : null);
      setPlan(kind === 'event' ? { title } : null); setRemind(kind === 'remind' ? { title } : null); setBook(kind === 'slots' ? { title } : null);
    },
    growNote(n: Note, kind: Make) { const all = plain(n.text ? `${n.title}: ${n.text.replace(/\s*\n\s*/g, ', ')}` : n.title); this.make(kind, kind === 'task' && all.length <= 300 ? all : plain(n.title).slice(0, 120)); growing.current = n.id; },
    /** Starts the month again. */
    keepNote(...l: Note[]) { put(...l.map((n) => ({ ...n, kept: Date.now() }))); setToast({ text: `Kept for another 30 days`, undo: l }); },
    saveRepeat(r: Repeat, was?: Repeat) {
      put(r);
      setToast(was ? { text: 'Saved', undo: [was] } : { text: `First reminder ${daysTo(r.next, Date.now()) <= r.before ? 'is now showing' : longDate(r.next - r.before * 86_400_000)}` });
    },
    /** Marks it done and sets the next date. A day other than the planned one raises a question first. */
    finishRepeat(r: Repeat) {
      const now = Date.now();
      if (r.every === 'once') return change('Done', r, { ...r, doneAt: now, log: [...r.log, { at: now, due: r.next, amount: r.amount ?? null }] });
      if (r.every !== 'week' && daysTo(r.next, now) !== 0) return setNexting(r);
      this.nextRepeat(r, after(r, Math.max(r.next, now))!);
    },
    nextRepeat(r: Repeat, next: number, first = r.first) {
      change(`Done. Next ${longDate(next)}`, r, { ...r, next, first, rule: first === r.first ? r.rule : 'date', log: [...r.log, { at: Date.now(), due: r.next, amount: r.amount ?? null }].slice(-100) });
    },
    /** For one that happens once and was finished too soon. */
    reopenRepeat(r: Repeat) { change('Brought back', r, { ...r, doneAt: null, log: r.log.slice(0, -1) }); },
    tag(t: Task, tags: string[], text: string) { change(text, t, { ...t, tags }); },
    renameTag(from: string, to: string) {
      const mine = items.filter(isTask).filter((t) => has(t, from));
      renameKept(from, to); rememberTag(to);
      put(...mine.map((t) => ({ ...t, tags: withTag(without(tagsOf(t), from), to) })));
      setToast({ text: `Renamed to “${to}”` });
    },
    /** Takes the tag off its tasks. The tasks stay. */
    dropTag(tag: string) {
      const mine = items.filter(isTask).filter((t) => has(t, tag));
      // Only a tag that no open task uses can go.
      if (mine.some((t) => !t.deletedAt && t.status !== 'done')) return;
      forgetTag(tag);
      put(...mine.map((t) => ({ ...t, tags: without(tagsOf(t), tag) })));
      setToast({ text: `“${tag}” deleted`, undo: mine, tag });
    },
    toStored(t: Task) { change('Out of Priority', t, { ...stopRun(t, Date.now()), status: 'stored', pos: null }); },
    /** Out of every list, count, plan and reminder, until it is brought back. */
    archive(...l: Task[]) {
      const now = Date.now();
      put(...l.map((t) => ({ ...stopRun(t, now), status: 'stored' as const, archived: now, at: null, pos: null })));
      setToast({ text: l.length > 1 ? `${l.length} archived` : l[0].due ? 'Archived. Its deadline is quiet now' : 'Archived', undo: l });
    },
    unarchive(t: Task) { change('Back on your list', t, { ...t, archived: null, pos: null }); },
    done(t: Task) { change('Done', t, { ...stopRun(t, Date.now()), status: 'done', doneAt: Date.now() }); },
    remove(i: Item) { change('Deleted', i, { ...(isTask(i) ? stopRun(i, Date.now()) : i), deletedAt: Date.now() }); },
    /** Bulk delete. Undo brings back exactly these. */
    removeMany(list: Item[]) {
      put(...list.map((i) => ({ ...i, deletedAt: Date.now() })));
      setToast({ text: `${list.length} deleted`, undo: list });
    },
    restore(i: Item) {
      if (isNote(i)) { put({ ...i, deletedAt: null, kept: Date.now() }); return setToast({ text: 'Back in Notes' }); }
      if (!isTask(i)) { put({ ...i, deletedAt: null }); return setToast({ text: 'Brought back' }); }
      // A finished task that was deleted goes back to Report, not onto the to-do list.
      if (i.deletedAt && i.status === 'done') { put({ ...i, deletedAt: null }); return setToast({ text: 'Back in Report' }); }
      put({ ...i, deletedAt: null, doneAt: null, archived: null, at: null, status: 'stored', pos: null });
      setToast({ text: 'Back on your list' });
    },
    undo() {
      if (!toast?.undo) return;
      if (toast.tag) rememberTag(toast.tag);
      put(...toast.undo);
      setToast(null);
    },
    /** A paused block carries on. Anything else asks how long first. */
    start(t: Task) { if (t.run && blockLeft(t, Date.now()) > 0) this.startFor(t, t.minutes); else setLength(t); },
    startFor(task: Task, minutes: number) {
      const t = { ...task, minutes };
      setLength(null);
      if (full(t)) return setAsking({ t: { ...t, status: 'priority', doneAt: null, pos: null }, start: true });
      begin(t);
    },
    pause(t: Task) { put(pauseRun(t, Date.now())); },
    more(t: Task, minutes: number) {
      if (!t.run) return;
      const now = Date.now();
      put(blockLeft(t, now) > 0 ? { ...t, run: { ...t.run, minutes: t.run.minutes + minutes } } : { ...stopRun(t, now), run: { startedAt: now, minutes } });
    },
  };
}

export function App({ store, name, onLeave, demo, askCalendar, askLook, drive, onSignIn, own, notice, email }: { email?: string; drive?: DriveStore; store: Store; name?: string; onLeave?: (force?: boolean) => Promise<void> | void; onSignIn?: () => void; notice?: string; own?: DriveFileStore; demo?: boolean; askCalendar?: () => Promise<Access>; askLook?: (email?: string) => Promise<Access> }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>(readTab);
  const [data, setData] = useState(false);
  const [more, setMore] = useState(false);
  const [bell, setBell] = useState(false);
  const [about, setAbout] = useState(false);
  const [talk, setTalk] = useState(false);
  const [sync, setSync] = useState<SyncState | null>(null);
  useEffect(() => own?.status(setSync), [own]);
  const [now, setNow] = useState(Date.now());

  useEffect(() => store.subscribe(setItems, setError), [store]);
  useEffect(() => {
    const f = () => { setTab(readTab()); scrollTo(0, 0); const list = LISTS[location.hash]; if (list) requestAnimationFrame(() => toList(list)); };
    if (LISTS[location.hash]) setTimeout(f, 60);
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  const go = useCallback((t: Place) => { if (location.hash === `#${t}`) return LISTS[`#${t}`] ? toList(t) : toTop(); location.hash = t; setTab(readTab()); }, []);

  const [tag, setTag] = useState<string | null>(null);
  const openTag = useCallback((t: string | null) => { setTag(t); go('tags'); scrollTo(0, 0); }, [go]);
  const most = useLimit();
  const v = useMemo(() => views(items ?? [], now), [items, now]);
  const a = useActions(items ?? [], store, go);
  const cal = useCalendar(items ?? NONE, store, askCalendar);
  const al = useAlerts(items ?? NONE, now, demo);
  const google = useMemo(() => ({ ask: askLook, who: email ?? '', sample: demo ? sampleBusy(Date.now()) : undefined }), [email, demo]);
  const up = useUpdate(al.announce, demo || import.meta.env.DEV);
  const [later, setLater] = useState(false);
  const live = Boolean(v.running);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const t = setInterval(tick, live ? 1000 : 10_000);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', tick); };
  }, [live, items]);

  // Notes last a month. They move to the deleted list in Done, where they can still be brought back.
  useEffect(() => { const old = (items ?? NONE).filter(isNote).filter((n) => !n.deletedAt && goesAt(n) <= now); if (old.length) store.put(old.map((n) => ({ ...n, deletedAt: Date.now(), updatedAt: Date.now() }))); }, [items, now, store]);
  // Kept by News, which is gone. The place in it was where you live.
  useEffect(() => { try { ['now.news', 'now.place', 'now.channels'].forEach((k) => localStorage.removeItem(k)); } catch { /* nothing to tidy */ } }, []);

  if (!items) return <main className="gate"><h1>Priority Planner</h1><p>{error || 'Opening your tasks…'}</p></main>;
  const p = { v, now, a, go, cal, al, openBell: () => setBell(true), tags: allTags(items), tag, openTag };
  const seen = v.slots.find((s) => s.id === a.book?.see);
  const samples = items.filter((i) => isSample(i) && !i.deletedAt);
  const clearSample = () => a.put(...samples.map((i) => ({ ...(isTask(i) ? { ...i, run: null } : i), deletedAt: Date.now() })));

  return (
    <div className="shell">
      <nav aria-label="Sections">
        <div className="brand">Priority Planner</div>
        {TABS.map(([id, label], n) => (
          <a key={id} className={n < BAR ? '' : 'extra'} href={`#${id}`} aria-current={tab === id ? 'page' : undefined}><TabIcon name={id} /><span>{label}</span>{id === 'remind' && v.calling.length > 0 && <em aria-label={`${v.calling.length} need you`}>{v.calling.length}</em>}</a>
        ))}
        <button className="more" aria-current={TABS.findIndex(([t]) => t === tab) >= BAR ? 'page' : undefined} aria-label="More tabs" onClick={() => setMore(true)}><TabIcon name={TABS.findIndex(([t]) => t === tab) >= BAR ? tab : 'more'} /><span>{TABS.findIndex(([t]) => t === tab) >= BAR ? TABS.find(([t]) => t === tab)![1] : 'More'}</span></button>
        <button className="account" onClick={() => setBell(true)}>
          <Icon name="gear" /><span><b>Settings</b>
          <small>{up.next ? `Version ${up.next.version} is ready` : store.mode === 'drive' && sync && sync.state !== 'saved' ? (sync.state === 'saving' ? 'Saving to your Google Drive' : 'Waiting to sync') : name ?? (onSignIn ? 'Guest, not signed in' : 'This device only')}</small></span>
        </button>
      </nav>
      <main>
        {error && <p className="note warn" role="alert">{error}</p>}
        {own && sync && (sync.state === 'waiting' || sync.state === 'error') && <div className="note demo"><span className={sync.message ? 'warn' : ''}>{sync.message || 'Saved on this device. Tap Sync to update your Google Drive.'}</span><button className="link" onClick={() => void own.reconnect()}>Sync</button></div>}
        {up.next && !later && <div className="note update" role="status"><b>Version {up.next.version} is out</b>{up.next.changes.length > 0 && <span>{up.next.changes.join('. ')}.</span>}
          <div className="row"><button className="btn green" onClick={up.install}>Update now</button><button className="btn quiet" onClick={() => setLater(true)}>Later</button></div></div>}
        {notice && <p className="note warn" role="alert">{notice}</p>}
        {(cal.error || (cal.waiting > 0 && !cal.ready())) && <div className="note demo"><span className={cal.error ? 'warn' : ''}>{cal.error || `${cal.waiting} change${cal.waiting > 1 ? 's' : ''} waiting for Google Calendar.`}</span><button className="link" onClick={cal.connect}>{cal.error ? 'Try again' : 'Update'}</button></div>}
        {demo && samples.length > 0 && <div className="note demo"><span>Sample tasks, to try it out.</span><button className="link" onClick={clearSample}>Clear them</button></div>}
        {tab === 'now' && <NowScreen {...p} />}
        {tab === 'day' && <DayScreen {...p} />}
        {tab === 'todo' && <PlannerScreen {...p} google={google} />}
        {tab === 'remind' && <RemindersScreen {...p} />}
        {tab === 'notes' && <NotesScreen {...p} />}
        {tab === 'tags' && <TagsScreen {...p} />}
        {tab === 'spark' && <InspireScreen {...p} />}
        {tab === 'report' && <ReportScreen {...p} />}
      </main>
      {a.form && <TaskForm key={a.form.task?.id ?? 'new'} {...a.form} all={p.tags} a={a} cal={cal} now={now} full={v.priority.length >= most} />}
      {a.book && !a.book.see && <SlotForm key={a.book.edit?.id ?? 'new'} was={a.book.edit} title={a.book.title} a={a} cal={cal} now={now} items={items} />}
      {seen && <SlotSheet s={seen} a={a} cal={cal} now={now} items={items} />}
      {a.plan && <EventSheet key={a.plan.was?.id ?? 'new'} {...a.plan} a={a} cal={cal} now={now} />}
      {a.remind && <RemindSheet key={a.remind.item?.id ?? 'new'} {...a.remind} a={a} cal={cal} al={al} now={now} />}
      {a.nexting && <NextSheet r={a.nexting} a={a} now={now} />}
      {more && <MoreSheet tabs={TABS.slice(BAR)} tab={tab} go={go} close={() => setMore(false)} />}
      {a.length && <LengthSheet key={a.length.id} t={a.length} v={v} now={now} a={a} />}
      {a.asking && <CapSheet task={a.asking.t} start={a.asking.start} old={items.some((i) => i.id === a.asking!.t.id)} v={v} now={now} a={a} />}
      {about && <AboutSheet up={up} close={() => setAbout(false)} feedback={canSendFeedback && !demo ? () => { setAbout(false); setTalk(true); } : undefined} />}
      {talk && <FeedbackSheet close={() => setTalk(false)} name={name} email={email} />}
      {bell && <AlertSheet al={al} close={() => setBell(false)} calendar={cal.available} account={{ mode: store.mode, name, email, onLeave, onSignIn, demo }} links={[['Backup', () => { setBell(false); setData(true); }], ...(canSendFeedback && !demo ? [['Send feedback', () => { setBell(false); setTalk(true); }] as [string, () => void]] : []), [up.next ? `Update to ${up.next.version}` : `About, version ${VERSION}`, () => { setBell(false); setAbout(true); }]]} />}
      {data && <DataSheet items={items} a={a} close={() => setData(false)} mode={store.mode} demo={demo} drive={drive} sync={sync} />}
      {a.moment && !a.asking && !a.form && <SparkMoment t={a.moment} close={a.endMoment} off={() => { setSparks(false); a.endMoment(); }} />}
      <div className="toasts" role="status">
        {a.toast && <div className="toast"><span>{a.toast.text}</span>{a.toast.undo && <button onClick={a.undo}>Undo</button>}</div>}
      </div>
    </div>
  );
}

export type ScreenProps = { v: ReturnType<typeof views>; now: number; a: Actions; go: (t: Place) => void; cal: Calendar; al: Alerts; openBell: () => void; tags: string[]; tag: string | null; openTag: (t: string | null) => void };
