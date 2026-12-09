'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { fetchWithTimeout } from '@/lib/client-fetch';

export default function GamificationSummary() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    let active = true;
    fetchWithTimeout('/api/gamification/summary')
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.msg || 'Could not load gamification summary.');
        if (active) setData(result);
      })
      .catch((loadError) => { if (active) setError(loadError.message || 'Could not load gamification summary.'); });
    return () => { active = false; };
  }, []);
  if (error) return <section className="card p-5" role="alert"><p className="text-sm text-margin">{error}</p></section>;
  if (!data) return <section className="card h-28 animate-pulse p-5" aria-label="Loading progress" />;
  async function toggleLeaderboard() {
    setSaving(true);
    try {
      const response = await fetchWithTimeout('/api/gamification/preferences', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ leaderboardVisible: !data.leaderboardVisible }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.msg || 'Could not save preference.');
      setData({ ...data, leaderboardVisible: result.leaderboardVisible });
    } catch (saveError) { setError(saveError.message || 'Could not save preference.'); }
    finally { setSaving(false); }
  }
  return (
    <section className="card p-5 sm:p-6" aria-label="Gamification summary">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-xs font-bold uppercase tracking-[0.14em] text-pencil">Contribution</p><h2 className="mt-1 text-xl font-bold">{data.rank}</h2></div>
        <p className="font-mono text-2xl font-bold text-pencil">{data.total} pts</p>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-3 border-t border-rule pt-4 text-sm">
        <div><strong>{data.streak.current}</strong><span className="block text-xs text-graphite">day streak</span><span className="block text-[10px] text-graphite">{data.streak.freezeUsed ? 'Freeze used this week' : '1 freeze available'}</span></div>
        <div><strong>{data.verifiedCount}</strong><span className="block text-xs text-graphite">verified</span></div>
        <div><strong>{data.badges.length}</strong><span className="block text-xs text-graphite">badges</span></div>
      </div>
      {data.nextRank && <p className="mt-3 text-xs text-graphite">{data.nextRank.pointsNeeded} points to {data.nextRank.name}</p>}
      <div className="mt-4 flex flex-wrap gap-4 text-sm font-semibold"><Link className="text-pencil hover:underline" href="/badges">View badges</Link><Link className="text-pencil hover:underline" href="/challenges">Weekly challenges</Link></div>
      <label className="mt-4 flex items-center gap-2 text-xs text-graphite"><input type="checkbox" checked={data.leaderboardVisible} disabled={saving} onChange={toggleLeaderboard} />Show me on course leaderboards</label>
    </section>
  );
}
