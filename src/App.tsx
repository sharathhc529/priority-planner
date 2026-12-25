import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Item, Store, Task } from './types';
import { BLOCK, isTask, MAX_PRIORITY, stopRun, views } from './logic';
import { isSample } from './sample';
import { Icon } from './Icon';
import { NowScreen } from './screens/Now';
import { PriorityScreen } from './screens/Priority';
import { DoingScreen } from './screens/Doing';
import { StoredScreen } from './screens/Stored';
import { DoneScreen } from './screens/Done';
import { TaskForm } from './screens/TaskForm';
import { CapSheet } from './screens/CapSheet';
import { DataSheet } from './screens/DataSheet';

const TABS = [['now', 'Now'], ['priority', 'Priority'], ['doing', 'Doing'], ['stored', 'Stored'], ['done', 'Done']] as const;
export type Tab = (typeof TABS)[number][0];
export type Actions = ReturnType<typeof useActions>;
type Form = { task?: Task; dest?: 'priority' | 'stored' } | null;

const readTab = (): Tab => TABS.find(([t]) => `#${t}` === location.hash)?.[0] ?? 'now';

function useActions(items: Item[], store: Store, go: (t: Tab) => void) {
  const [form, setForm] = useState<Form>(null);
  const [asking, setAsking] = useState<Task | null>(null);
  const [toast, setToast] = useState<{ text: string; undo?: Item[] } | null>(null);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  const put = (...changed: Item[]) => store.put(changed.map((i) => ({ ...i, updatedAt: Date.now() })));
  const top = items.filter(isTask).filter((t) => t.status === 'priority' && !t.deletedAt);
  const full = (t: Task) => top.filter((x) => x.id !== t.id).length >= MAX_PRIORITY;
  /** Saves with a way back. */
  const change = (text: string, before: Item, after: Item) => { put(after); setToast({ text, undo: [before] }); };

  return {
    form, setForm, asking, setAsking, toast, setToast, put,
    /** Every route into Priority comes through here, so the limit of three always holds. */
    save(t: Task) {
      if (t.status === 'priority' && full(t)) return setAsking(t);
      put(t);
      setToast({ text: t.status === 'priority' ? 'In Priority' : 'Safe in Stored' });
    },
    swap(t: Task, out: Task) {
      put({ ...stopRun(out, Date.now()), status: 'stored' }, t);
      setAsking(null);
      setToast({ text: `“${out.title}” moved to Stored` });
    },
    keepThree(t: Task) { put({ ...t, status: 'stored' }); setAsking(null); setToast({ text: 'Safe in Stored' }); },
    toStored(t: Task) { change('Moved to Stored', t, { ...stopRun(t, Date.now()), status: 'stored' }); },
    done(t: Task) { change('Done', t, { ...stopRun(t, Date.now()), status: 'done', doneAt: Date.now() }); },
    remove(i: Item) { change('Deleted', i, { ...(isTask(i) ? stopRun(i, Date.now()) : i), deletedAt: Date.now() }); },
    /** Bulk delete. Undo brings back exactly these. */
    removeMany(list: Item[]) {
      put(...list.map((i) => ({ ...i, deletedAt: Date.now() })));
      setToast({ text: `${list.length} deleted`, undo: list });
    },
    restore(i: Item) {
      if (!isTask(i)) return put({ ...i, deletedAt: null });
      put({ ...i, deletedAt: null, doneAt: null, status: 'stored' });
      setToast({ text: 'Back in Stored' });
    },
    undo() {
      if (!toast?.undo) return;
      put(...toast.undo.map((i) => (isTask(i) && i.status === 'priority' && full(i) ? { ...i, status: 'stored' as const } : i)));
      setToast(null);
    },
    start(t: Task) {
      const now = Date.now();
      put(...top.filter((x) => x.run && x.id !== t.id).map((x) => stopRun(x, now)), { ...t, run: { startedAt: now, minutes: BLOCK } });
      go('doing');
    },
    stop(t: Task) { put(stopRun(t, Date.now())); },
    more(t: Task) {
      if (!t.run) return;
      const now = Date.now(), over = now >= t.run.startedAt + t.run.minutes * 60_000;
      put(over ? { ...stopRun(t, now), run: { startedAt: now, minutes: BLOCK } } : { ...t, run: { ...t.run, minutes: t.run.minutes + BLOCK } });
    },
  };
}

export function App({ store, name, onLeave, demo }: { store: Store; name?: string; onLeave?: () => void; demo?: boolean }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>(readTab);
  const [data, setData] = useState(false);
  const [now, setNow] = useState(Date.now());

  useEffect(() => store.subscribe(setItems, setError), [store]);
  useEffect(() => {
    const f = () => { setTab(readTab()); scrollTo(0, 0); };
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  const go = useCallback((t: Tab) => { location.hash = t; setTab(t); }, []);

  const v = useMemo(() => views(items ?? [], now), [items, now]);
  const a = useActions(items ?? [], store, go);
  const live = Boolean(v.running);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const t = setInterval(tick, live ? 1000 : 10_000);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', tick); };
  }, [live, items]);

  if (!items) return <main className="gate"><h1>Priority Planner</h1><p>{error || 'Opening your tasks…'}</p></main>;
  const p = { v, now, a, go };
  const samples = items.filter((i) => isSample(i) && !i.deletedAt);
  const clearSample = () => a.put(...samples.map((i) => ({ ...(isTask(i) ? { ...i, run: null } : i), deletedAt: Date.now() })));

  return (
    <div className="shell">
      <nav aria-label="Sections">
        <div className="brand">Priority Planner</div>
        {TABS.map(([id, label]) => (
          <a key={id} href={`#${id}`} aria-current={tab === id ? 'page' : undefined}><Icon name={id} /><span>{label}</span></a>
        ))}
        <button className="account" onClick={() => setData(true)}>
          <b>{name ?? 'This device only'}</b>
          <small>{store.mode === 'cloud' ? 'Same tasks on phone and web' : 'Backup and deleted tasks'}</small>
        </button>
      </nav>
      <main>
        {error && <p className="note warn" role="alert">{error}</p>}
        {demo && samples.length > 0 && <div className="note demo"><span>Sample tasks, to try it out.</span><button className="link" onClick={clearSample}>Clear them</button></div>}
        {tab === 'now' && <NowScreen {...p} />}
        {tab === 'priority' && <PriorityScreen {...p} />}
        {tab === 'doing' && <DoingScreen {...p} />}
        {tab === 'done' && <DoneScreen {...p} />}
        {tab === 'stored' && <StoredScreen {...p} openData={() => setData(true)} />}
      </main>
      {a.form && <TaskForm key={a.form.task?.id ?? 'new'} {...a.form} a={a} full={v.priority.length >= MAX_PRIORITY} />}
      {a.asking && <CapSheet task={a.asking} v={v} now={now} a={a} />}
      {data && <DataSheet items={items} a={a} close={() => setData(false)} cloud={store.mode === 'cloud'} onLeave={onLeave} demo={demo} />}
      <div className="toasts" role="status">
        {a.toast && <div className="toast"><span>{a.toast.text}</span>{a.toast.undo && <button onClick={a.undo}>Undo</button>}</div>}
      </div>
    </div>
  );
}

export type ScreenProps = { v: ReturnType<typeof views>; now: number; a: Actions; go: (t: Tab) => void };
