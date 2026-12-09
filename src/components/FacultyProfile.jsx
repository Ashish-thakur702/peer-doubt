'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { fetchWithTimeout } from '@/lib/client-fetch';
import { formatDate } from '@/lib/format-date';

export default function FacultyProfile() {
    const [data, setData] = useState(null);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let active = true;
        fetchWithTimeout('/api/faculty/profile')
            .then(async (response) => {
                const result = await response.json();
                if (!response.ok) throw new Error(result.msg || 'Could not load your faculty profile.');
                if (active) setData(result);
            })
            .catch((loadError) => { if (active) setError(loadError.message); })
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, []);

    if (loading) return <div className="card h-56 animate-pulse" aria-label="Loading faculty profile" />;
    if (error) return <section className="card p-5" role="alert"><h1 className="font-bold">Profile unavailable</h1><p className="mt-2 text-sm text-graphite">{error}</p></section>;
    if (!data) return null;

    const metrics = [
        ['Verified answers', data.stats.verifiedCount],
        ['Average faculty rating', data.stats.averageRating ? `${data.stats.averageRating} / 5` : 'No ratings yet'],
        ['Average turnaround', data.stats.averageTurnaroundHours === null ? 'No data yet' : `${data.stats.averageTurnaroundHours} hours`],
    ];
    return <div className="space-y-6">
        <header><p className="text-xs font-bold uppercase tracking-[0.16em] text-pencil">Faculty profile</p><h1 className="mt-2 text-3xl font-bold tracking-tight">{data.faculty.name}</h1><p className="mt-2 text-sm text-graphite">{[data.faculty.designation, data.faculty.department].filter(Boolean).join(' · ') || 'Faculty reviewer'}</p></header>
        <section className="grid gap-3 sm:grid-cols-3" aria-label="Faculty review metrics">{metrics.map(([label, value]) => <article key={label} className="card p-4"><p className="text-xs font-semibold text-graphite">{label}</p><p className="mt-2 text-2xl font-bold">{value}</p></article>)}</section>
        <section className="card p-5"><h2 className="font-bold">Assigned subjects</h2>{data.subjects.length ? <ul className="mt-3 flex flex-wrap gap-2">{data.subjects.map((subject) => <li key={subject.code} className="rounded-full bg-marker px-3 py-1.5 text-xs font-semibold">{subject.code} · {subject.title}</li>)}</ul> : <p className="mt-2 text-sm text-graphite">No courses have been assigned to your profile yet.</p>}</section>
        <section><h2 className="mb-3 text-xl font-bold">Recently verified answers</h2>{data.recentAnswers.length ? <ul className="grid gap-3 sm:grid-cols-2">{data.recentAnswers.map((answer) => <li key={answer._id} className="card p-4"><p className="text-xs font-semibold text-pencil">{answer.doubt.course}{answer.doubt.unitNumber ? ` · Unit ${answer.doubt.unitNumber}` : ''} · {answer.doubt.topic}</p><Link href={`/knowledge?course=${encodeURIComponent(answer.doubt.course)}&topic=${encodeURIComponent(answer.doubt.topic)}`} className="mt-2 block font-bold hover:text-pencil">{answer.doubt.title}</Link><p className="mt-2 text-xs text-graphite">Verified {formatDate(answer.verifiedAt)}</p></li>)}</ul> : <p className="card p-5 text-sm text-graphite">Verified answers will appear here as you review them.</p>}</section>
    </div>;
}
