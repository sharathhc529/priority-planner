import { useCallback, useEffect, useState } from 'react';
import { getNews, keptNews, type Story } from '../news';

const ago = (t: number, now: number) => {
  const m = Math.max(1, Math.round((now - t) / 60_000));
  return m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : 'Yesterday';
};
const PARTS = [['local', 'Bengaluru and Karnataka'], ['country', 'India'], ['world', 'World']] as const;

export function NewsScreen({ now, demo }: { now: number; demo?: boolean }) {
  const [news, setNews] = useState(keptNews);
  const [state, setState] = useState<'' | 'loading' | 'failed'>('');
  const load = useCallback(async () => {
    setState('loading');
    try { setNews(await getNews()); setState(''); } catch { setState('failed'); }
  }, []);
  useEffect(() => {
    if (demo) return;
    void load();
    const back = () => { if (document.visibilityState === 'visible') void load(); };
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, [load, demo]);

  if (demo) return <><header><div><h1>News</h1></div></header><p className="empty">News shows in the live app, not in this preview.</p></>;
  return <>
    <header>
      <div><h1>News</h1><p>{news ? `The 15 most covered stories, updated ${ago(news.made, now)}` : 'The 15 most covered stories right now'}</p></div>
      <button className="btn small" disabled={state === 'loading'} onClick={() => void load()}>{state === 'loading' ? 'Loading…' : 'Refresh'}</button>
    </header>
    {state === 'failed' && <p className="note warn" role="alert">{news ? "Couldn't get the latest, so these are from last time." : "Couldn't load the news. Check your connection."}</p>}
    {news && <div className="news">{PARTS.map(([key, name]) => (
      <section key={key}>
        <h3>{name}</h3>
        <div className="list">
          {news[key].map((s: Story) => (
            <a className="card story" key={s.url} href={s.url} target="_blank" rel="noreferrer noopener">
              <span>{s.title}</span>
              <small>{s.outlet}, {ago(s.at, now)}{s.others > 0 && ', '}{s.others > 0 && <b>also in {s.others} other{s.others > 1 && 's'}</b>}</small>
            </a>
          ))}
          {!news[key].length && <p className="empty">Nothing just now.</p>}
        </div>
      </section>
    ))}</div>}
    <p className="note">Headlines link to each outlet's own site. A story ranks higher when more outlets are reporting it.</p>
  </>;
}
