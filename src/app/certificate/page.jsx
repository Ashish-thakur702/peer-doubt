'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { fetchWithTimeout } from '@/lib/client-fetch';

export default function CertificatePage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    fetchWithTimeout('/api/gamification/certificate')
      .then(async (response) => { const result = await response.json(); if (!response.ok) throw new Error(result.msg || 'Could not load certificate'); if (active) setData(result); })
      .catch((loadError) => { if (active) setError(loadError.message || 'Could not load certificate'); });
    return () => { active = false; };
  }, []);
  return <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6"><div className="print-hide mb-4"><Link href="/profile" className="text-sm font-semibold text-pencil hover:underline">Back to profile</Link><button type="button" onClick={() => window.print()} className="btn-primary ml-4">Print / Save PDF</button></div>
    {error && <p role="alert" className="card p-5 text-sm text-margin">{error}</p>}
    {!data && !error && <div className="card h-96 animate-pulse" aria-label="Loading certificate" />}
    {data && <section className="certificate-card border border-rule bg-sheet p-8 text-center sm:p-14"><p className="text-xs font-bold uppercase tracking-[0.22em] text-pencil">unStuck · contribution certificate</p><h1 className="mt-8 text-3xl font-bold">Contribution Summary</h1><p className="mt-3 text-lg font-semibold">{data.user.name}</p><dl className="mx-auto mt-8 grid max-w-xl grid-cols-2 gap-4 text-left"><div className="card p-4"><dt className="text-xs text-graphite">Rank</dt><dd className="mt-1 font-bold">{data.rank}</dd></div><div className="card p-4"><dt className="text-xs text-graphite">Points</dt><dd className="mt-1 font-bold">{data.total}</dd></div><div className="card p-4"><dt className="text-xs text-graphite">Helpful votes</dt><dd className="mt-1 font-bold">{data.helpfulVotes}</dd></div><div className="card p-4"><dt className="text-xs text-graphite">Question rating</dt><dd className="mt-1 font-bold">{data.rating.count ? `${data.rating.average} / 5` : 'No ratings yet'}</dd></div></dl><div className="mt-6"><h2 className="font-bold">Verified answers by course</h2><p className="mt-2 text-sm text-graphite">{data.verifiedByCourse.map((item) => `${item._id}: ${item.count}`).join(' · ') || 'No verified answers yet'}</p></div><div className="mt-6"><h2 className="font-bold">Badges</h2><p className="mt-2 text-sm text-graphite">{data.badges.map((badge) => badge.name).join(' · ') || 'No badges earned yet'}</p></div><div className="mt-8 border-t border-rule pt-5 text-sm text-graphite">Faculty sign-off: {data.signOff ? `Recorded ${new Date(data.signOff.at).toLocaleDateString()}` : 'Pending'}</div></section>}
  </div>;
}
