'use client';
import { useEffect, useState } from 'react';
import { fetchWithTimeout } from '@/lib/client-fetch';
import { COURSES } from '@/lib/courses';

function formatWeekKey(weekKey) {
  const match = /^(\d{4})-W(\d{2})$/.exec(weekKey);
  return match ? `Week ${Number(match[2])}, ${match[1]}` : weekKey;
}

export default function LeaderboardPage() {
  const [course, setCourse] = useState(Object.keys(COURSES)[0] || 'DAA');
  const [view, setView] = useState('weekly');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    fetchWithTimeout(`/api/gamification/leaderboard?course=${encodeURIComponent(course)}&view=${view}`)
      .then(async (response) => { const result = await response.json(); if (!response.ok) throw new Error(result.msg || 'Could not load leaderboard'); if (active) setData(result); })
      .catch((loadError) => { if (active) setError(loadError.message || 'Could not load leaderboard'); });
    return () => { active = false; };
  }, [course, view]);
  return <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6"><header className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-pencil">Verified contributions</p><h1 className="mt-1 text-3xl font-bold">Course leaderboard</h1></div><div className="flex gap-2"><select className="field" value={course} onChange={(event) => setCourse(event.target.value)}>{Object.keys(COURSES).map((code) => <option key={code}>{code}</option>)}</select><select className="field" value={view} onChange={(event) => setView(event.target.value)}><option value="weekly">Weekly</option><option value="semester">Semester</option></select></div></header>
    {error && <p role="alert" className="card mt-6 p-5 text-sm text-margin">{error}</p>}
    {!data && !error && <div className="card mt-6 h-64 animate-pulse" aria-label="Loading leaderboard" />}
    {data?.hallOfFame?.length > 0 && <section className="card mt-6 p-5"><p className="text-xs font-bold uppercase tracking-[0.14em] text-pencil">Hall of fame</p><ul className="mt-3 flex flex-wrap gap-3">{data.hallOfFame.map((entry) => <li key={entry.weekKey} className="rounded-full bg-paper px-3 py-2 text-sm"><strong>{entry.name}</strong><span className="ml-2 text-graphite">{formatWeekKey(entry.weekKey)} · {entry.verified} verified</span></li>)}</ul></section>}
    {data && <div className="card mt-6 overflow-hidden"><table className="w-full text-left text-sm"><thead className="border-b border-rule bg-paper text-xs uppercase text-graphite"><tr><th className="p-4">Rank</th><th className="p-4">Helper</th><th className="p-4 text-right">Verified</th><th className="p-4 text-right">Points</th></tr></thead><tbody>{data.items.length ? data.items.map((item) => <tr key={item.userId} className="border-b border-rule last:border-0"><td className="p-4 font-mono font-bold text-pencil">{item.rank}</td><td className="p-4 font-semibold">{item.name}</td><td className="p-4 text-right">{item.verified}</td><td className="p-4 text-right">{item.points}</td></tr>) : <tr><td colSpan="4" className="p-8 text-center text-graphite">No verified contributions in this period.</td></tr>}</tbody></table></div>}
  </div>;
}
