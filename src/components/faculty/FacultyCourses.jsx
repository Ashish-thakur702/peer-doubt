'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { fetchWithTimeout } from '@/lib/client-fetch';

export default function FacultyCourses() {
    const [courses, setCourses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        let active = true;
        fetchWithTimeout('/api/faculty/insights')
            .then(async (response) => {
                const result = await response.json();
                if (!response.ok) throw new Error(result.msg || 'Could not load your courses.');
                if (active) setCourses(result.courses || []);
            })
            .catch((loadError) => { if (active) setError(loadError.message || 'Could not load your courses.'); })
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, []);

    return <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <header><p className="text-xs font-bold uppercase tracking-[0.16em] text-pencil">Faculty workspace</p><h1 className="mt-1 text-3xl font-bold tracking-tight">My courses</h1><p className="mt-2 text-sm text-graphite">Verified-entry coverage and open doubts for your assigned courses.</p></header>
        {error && <p className="card p-4 text-sm text-margin" role="alert">{error}</p>}
        {loading && <div className="card h-40 animate-pulse" aria-label="Loading assigned courses" />}
        {!loading && !error && !courses.length && <p className="card p-6 text-sm text-graphite">No active courses are assigned to your account.</p>}
        {!loading && !error && <div className="grid gap-4">{courses.map((course) => <article key={course.code} className="card p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wide text-pencil">{course.code} · {course.department}</p><h2 className="mt-1 text-xl font-bold">{course.title}</h2></div><div className="rounded-full bg-marker px-3 py-1 text-sm font-semibold">{course.openDoubts} open doubts</div></div>
            <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{course.units.map((unit) => <div key={unit.unitNumber} className="rounded-xl border border-rule bg-paper p-3"><p className="font-semibold">Unit {unit.unitNumber}: {unit.title}</p><p className="mt-1 text-sm text-graphite">{unit.verifiedEntries} verified entries · {unit.openDoubts} open doubts</p></div>)}</div>
            <Link href={`/faculty/insights?course=${encodeURIComponent(course.code)}`} className="mt-4 inline-flex text-sm font-semibold text-pencil hover:underline">Open course insights</Link>
        </article>)}</div>}
    </main>;
}
