'use client';
import { useEffect, useState } from 'react';
import { fetchWithTimeout } from '@/lib/client-fetch';

export default function ChallengesPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    fetchWithTimeout('/api/gamification/challenges')
      .then(async (response) => { const result = await response.json(); if (!response.ok) throw new Error(result.msg || 'Could not load challenges'); if (active) setData(result); })
      .catch((loadError) => { if (active) setError(loadError.message || 'Could not load challenges'); });
    return () => { active = false; };
  }, []);
  return <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6"><header><p className="text-xs font-bold uppercase tracking-[0.14em] text-pencil">This week</p><h1 className="mt-1 text-3xl font-bold">Weekly challenges</h1></header>
    {error && <p role="alert" className="card mt-6 p-5 text-sm text-margin">{error}</p>}
    {!data && !error && <div className="card mt-6 h-40 animate-pulse" aria-label="Loading challenges" />}
    {data && <ul className="mt-6 space-y-4">{data.challenges.map((challenge) => <li key={challenge.key} className="card p-5"><div className="flex items-start justify-between gap-4"><div><h2 className="font-bold">{challenge.title}</h2><p className="mt-1 text-xs text-graphite">{challenge.progress} / {challenge.target} complete · +{challenge.bonus} bonus</p></div><span className="rounded-full bg-paper px-3 py-1 text-xs font-semibold">{challenge.completed ? 'Complete' : 'In progress'}</span></div><div className="mt-4 h-2 overflow-hidden rounded-full bg-rule"><div className="h-full rounded-full bg-pencil transition-[width]" style={{ width: `${Math.min(100, Math.round(challenge.progress / challenge.target * 100))}%` }} /></div></li>)}</ul>}
  </div>;
}
