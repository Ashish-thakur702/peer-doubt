'use client';
import { useEffect, useState } from 'react';
import { fetchWithTimeout } from '@/lib/client-fetch';

export default function BadgesPage() {
  const [badges, setBadges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    fetchWithTimeout('/api/gamification/summary')
      .then(async (response) => { const data = await response.json(); if (!response.ok) throw new Error(data.msg || 'Could not load badges'); if (active) setBadges(data.badges || []); })
      .catch((loadError) => { if (active) setError(loadError.message || 'Could not load badges'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  return <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6"><header><p className="text-xs font-bold uppercase tracking-[0.14em] text-pencil">Achievements</p><h1 className="mt-1 text-3xl font-bold">Badges</h1></header>
    {loading && <div className="mt-6 grid gap-4 sm:grid-cols-2">{[1,2,3].map((item) => <div key={item} className="card h-28 animate-pulse" />)}</div>}
    {error && <p role="alert" className="card mt-6 p-5 text-sm text-margin">{error}</p>}
    {!loading && !error && (badges.length ? <ul className="mt-6 grid gap-4 sm:grid-cols-2">{badges.map((badge) => <li key={badge.key} className="card p-5"><span className="text-xs font-bold uppercase text-pencil">Badge earned</span><h2 className="mt-2 text-lg font-bold">{badge.name}</h2><p className="mt-2 text-xs text-graphite">{new Date(badge.earnedAt).toLocaleDateString()}</p></li>)}</ul> : <p className="card mt-6 p-6 text-sm text-graphite">No badges earned yet. Your first faculty-verified answer starts the collection.</p>)}
  </div>;
}
