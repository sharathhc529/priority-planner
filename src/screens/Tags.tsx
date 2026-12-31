import { plain, Rich } from '../Rich';
import { useState } from 'react';
import type { ScreenProps } from '../App';
import { dueText } from '../logic';
import { cleanTag, has, MAX_TAG, rememberTag, sameTag, tagsOf, withTag } from '../tags';
import { Dot } from '../TagPicker';
import { Header } from '../Header';
import { Icon } from '../Icon';
import { TaskRow } from '../TaskRow';

/** Tasks by the part of life they belong to. */
export function TagsScreen(p: ScreenProps) {
  const { tag, tags, openTag } = p;
  return tag && tags.some((t) => sameTag(t, tag)) ? <OneTag key={tag} {...p} tag={tag} /> : <AllTags {...p} openTag={openTag} />;
}

function AllTags({ v, a, tags, openTag, openBell }: ScreenProps) {
  const [text, setText] = useState('');
  const [all, setAll] = useState(false);
  const open = [...v.priority, ...v.stored], loose = open.filter((t) => !tagsOf(t).length);
  const name = cleanTag(text), taken = tags.some((t) => sameTag(t, name));
  return <>
    <Header icon="tags" title="Tags" sub="Office, home, hobby, or your own." settings={openBell} add={() => a.setForm({})} />
    <div className="tagcards">{tags.map((tag) => {
      const o = open.filter((t) => has(t, tag)).length, d = v.done.filter((t) => has(t, tag)).length;
      return (
        <button className="card tagcard" key={tag} onClick={() => openTag(tag)}>
          <span className="name"><Dot tag={tag} />{tag}</span><b>{o}</b><small>{o === 1 ? 'open task' : 'open tasks'}{d > 0 && `, ${d} done`}</small>
        </button>
      );
    })}</div>
    <form className="row addtag" onSubmit={(e) => { e.preventDefault(); if (name && !taken) { rememberTag(name); setText(''); a.setToast({ text: `“${name}” added` }); } }}>
      <input aria-label="New tag" placeholder="New tag, such as Family" maxLength={MAX_TAG} value={text} onChange={(e) => setText(e.target.value)} /><button className="btn dark" disabled={!name || taken}>Add</button>
    </form>
    {taken && name && <p className="warn">You already have that tag.</p>}
    {loose.length > 0 && <section>
      <h3>No tag yet <small>{loose.length}</small></h3>
      <div className="list">{(all ? loose : loose.slice(0, 5)).map((t) => (
        <div className="card untagged" key={t.id}>
          <button className="title" onClick={() => a.setForm({ task: t })}><Rich text={t.title} /></button>
          <div className="chips" role="group" aria-label={`Tag ${plain(t.title)}`}>{tags.map((tag) => <button key={tag} onClick={() => a.tag(t, withTag(tagsOf(t), tag), `Tagged ${tag}`)}><Dot tag={tag} />{tag}</button>)}</div>
        </div>
      ))}{!all && loose.length > 5 && <button className="dashed" onClick={() => setAll(true)}>Show all {loose.length}</button>}</div>
    </section>}
    {!open.length && <p className="empty">Add a task and give it a tag to see it here.</p>}
  </>;
}

function OneTag({ v, now, a, tag, openTag, tags, openBell, go }: ScreenProps & { tag: string }) {
  const [edit, setEdit] = useState<string | null>(null);
  const top = v.priority.filter((t) => has(t, tag)), rest = v.stored.filter((t) => has(t, tag)), done = v.done.filter((t) => has(t, tag)).length;
  const name = cleanTag(edit ?? ''), taken = !sameTag(name, tag) && tags.some((t) => sameTag(t, name));
  const row = (t: typeof top[0]) => <TaskRow key={t.id} t={t} now={now} a={a} plain meta={t.due ? <span className="warn">{dueText(t.due, now)}</span> : undefined} />;
  return <>
    <Header icon="tags" title={tag} sub={`${top.length + rest.length} open, ${done} done`} settings={openBell} add={() => a.setForm({ tags: [tag] })} />
    <div className="chips"><button onClick={() => openTag(null)}>All tags</button>{tags.map((t) => <button key={t} aria-pressed={sameTag(t, tag)} onClick={() => openTag(t)}><Dot tag={t} />{t}</button>)}</div>
    {top.length > 0 && <section><h3>Priority <small>{top.length}</small></h3><div className="list">{top.map(row)}</div></section>}
    {rest.length > 0 && <section><h3>Parked <small>{rest.length}</small></h3><div className="list">{rest.map(row)}</div></section>}
    {!top.length && !rest.length && <button className="dashed tall" onClick={() => a.setForm({ tags: [tag] })}><Icon name="plus" />Add a task to {tag}</button>}
    {done > 0 && <button className="link left" onClick={() => go('done')}>See what's done</button>}
    {edit === null ? <div className="row manage"><button className="btn small" onClick={() => setEdit(tag)}>Rename tag</button><button className="btn small quiet" onClick={() => { a.dropTag(tag); openTag(null); }}>Delete tag</button></div>
      : <form className="row addtag" onSubmit={(e) => { e.preventDefault(); if (name && !taken) { a.renameTag(tag, name); openTag(name); } }}>
        <input aria-label="Tag name" autoFocus maxLength={MAX_TAG} value={edit} onChange={(e) => setEdit(e.target.value)} /><button type="button" className="btn" onClick={() => setEdit(null)}>Cancel</button><button className="btn dark" disabled={!name || taken}>Save</button></form>}
    {taken && <p className="warn">You already have that tag.</p>}
    {edit === null && <small>Deleting a tag keeps its tasks.</small>}
  </>;
}
