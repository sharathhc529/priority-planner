/** Made twice an hour by the news job, and kept on the project's "news" branch. */
const FROM = 'https://raw.githubusercontent.com/sharathhc529/priority-planner/news/news.json';
const KEPT = 'now.news';
export interface Story { title: string; outlet: string; url: string; at: number; others: number }
export interface News { made: number; local: Story[]; country: Story[]; world: Story[] }

function check(d: unknown): News {
  const n = d as News;
  const list = (v: unknown) => (Array.isArray(v) ? v : []).filter((s) => typeof s?.title === 'string' && typeof s.outlet === 'string' && typeof s.at === 'number' && /^https:\/\//.test(s.url)).slice(0, 5) as Story[];
  if (typeof n?.made !== 'number') throw new Error('Not news');
  return { made: n.made, local: list(n.local), country: list(n.country), world: list(n.world) };
}
export const keptNews = () => { try { return check(JSON.parse(localStorage.getItem(KEPT) ?? 'null')); } catch { return null; } };
export async function getNews() {
  const res = await fetch(FROM, { cache: 'no-cache' });
  if (!res.ok) throw new Error('News is not available');
  const n = check(await res.json());
  try { localStorage.setItem(KEPT, JSON.stringify(n)); } catch { /* read it again next time */ }
  return n;
}
