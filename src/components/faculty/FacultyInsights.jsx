'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { fetchWithTimeout } from '@/lib/client-fetch';
import { formatDateTime } from '@/lib/format-date';
import { formatDurationHours } from '@/lib/format-duration.mjs';

function ageLabel(value, now = Date.now()) {
    const timestamp = new Date(value).getTime();
    if (!Number.isFinite(timestamp)) return 'Age unavailable';
    const hours = Math.max(0, Math.floor((now - timestamp) / 3600000));
    if (hours < 1) return 'Less than 1 h';
    if (hours < 24) return `${hours} h`;
    const days = Math.floor(hours / 24);
    const remainingHours = hours % 24;
    return remainingHours ? `${days} d ${remainingHours} h` : `${days} d`;
}

export default function FacultyInsights({ initialCourse = '' }) {
    const [course, setCourse] = useState(initialCourse);
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const params = new URLSearchParams();
            if (course) params.set('course', course);
            const response = await fetchWithTimeout(`/api/faculty/insights?${params}`);
            const result = await response.json();
            if (!response.ok) throw new Error(result.msg || 'Could not load course insights.');
            setData(result);
        } catch (loadError) {
            setError(loadError.message || 'Could not load course insights.');
        } finally {
            setLoading(false);
        }
    }, [course]);

    useEffect(() => {
        const timer = setTimeout(() => load(), 0);
        return () => clearTimeout(timer);
    }, [load]);

    const selectedCourse = data?.courses?.find((item) => item.code === (course || data.selectedCourse)) || null;
    const reviewNext = data?.reviewNext;
    const reviewParams = new URLSearchParams({ status: 'PENDING' });
    if (selectedCourse?.code) reviewParams.set('course', selectedCourse.code);
    if (reviewNext?._id) reviewParams.set('focus', reviewNext._id);
    const reviewHref = `/moderation/answers?${reviewParams}`;

    return <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <header className="flex flex-wrap items-end justify-between gap-4">
            <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-pencil">Faculty workspace</p><h1 className="mt-1 text-3xl font-bold tracking-tight">Course insights</h1><p className="mt-2 text-sm text-graphite">A live view limited to your assigned courses.</p></div>
            <label className="min-w-52 text-sm font-semibold">Course<select className="field mt-1" value={course} onChange={(event) => setCourse(event.target.value)}><option value="">All my courses</option>{data?.courses?.map((item) => <option key={item.code} value={item.code}>{item.code} · {item.title}</option>)}</select></label>
        </header>
        {error && <div className="card flex flex-wrap items-center justify-between gap-3 p-4" role="alert"><p className="text-sm text-margin">{error}</p><button className="btn-quiet" type="button" onClick={load}>Try again</button></div>}
        {loading && <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Loading course insights">{[1, 2, 3, 4].map((item) => <div key={item} className="card h-28 animate-pulse" />)}</div>}
        {!loading && data && <>
            <section aria-label="Faculty review statistics" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <InsightCard label="Waiting in my queue" value={data.stats.waitingInQueue} />
                <InsightCard label="Average review time" value={formatDurationHours(data.stats.averageReviewHours)} />
                <InsightCard label="Past SLA" value={data.stats.pastSla} />
                <InsightCard label="Verified this month" value={data.stats.verifiedThisMonth} />
            </section>
            <div className="grid items-start gap-5 xl:grid-cols-2">
                <section className="card p-5 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-bold">Unanswered doubts in my courses</h2><p className="mt-1 text-sm text-graphite">Oldest first</p></div><Link href="/faculty/courses" className="text-sm font-semibold text-pencil hover:underline">My courses</Link></div>
                    {data.unanswered.length ? <ol className="mt-4 divide-y divide-rule">{data.unanswered.map((item) => <li key={item._id} className="py-3"><Link href={`/doubts/${item._id}`} className="font-semibold hover:text-pencil">{item.title}</Link><p className="mt-1 text-xs text-graphite">{item.courseTitle} · {item.unitTitle} · {ageLabel(item.createdAt)}</p></li>)}</ol> : <p className="mt-4 rounded-lg bg-paper p-4 text-sm text-graphite">No unanswered doubts in this course scope.</p>}
                </section>
                <section className="card p-5 sm:p-6">
                    <div className="flex items-center justify-between gap-3"><div><h2 className="text-lg font-bold">Knowledge gaps</h2><p className="mt-1 text-sm text-graphite">Units with fewer than {data.minimumVerifiedEntries} verified entries</p></div></div>
                    {data.knowledgeGaps.length ? <ul className="mt-4 divide-y divide-rule">{data.knowledgeGaps.map((item) => <li key={`${item.course}-${item.unitNumber}`} className="flex flex-wrap justify-between gap-2 py-3"><span className="font-medium">{item.courseTitle} · Unit {item.unitNumber}: {item.unitTitle}</span><span className="text-sm text-graphite">{item.verifiedEntries} / {data.minimumVerifiedEntries}</span></li>)}</ul> : <p className="mt-4 rounded-lg bg-paper p-4 text-sm text-graphite">All assigned units meet the current coverage threshold.</p>}
                </section>
            </div>
            <div className="grid items-start gap-5 xl:grid-cols-2">
                <EntryList title="Most viewed" entries={data.mostViewed} metric="views" />
                <EntryList title="Most flagged" entries={data.mostFlagged} metric="openReportCount" />
            </div>
            <section className="card p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-bold">Weekly verification activity</h2><p className="mt-1 text-sm text-graphite">The last {data.weeks} weeks</p></div><Link href={reviewHref} className="btn-primary">Review next</Link></div>
                <WeeklyChart items={data.weeklyActivity} />
            </section>
            {selectedCourse && <p className="text-xs text-graphite">Showing {selectedCourse.code} · {selectedCourse.title}</p>}
        </>}
    </main>;
}

function InsightCard({ label, value }) {
    return <article className="card p-5"><p className="text-sm font-medium text-graphite">{label}</p><p className="mt-3 text-3xl font-bold">{value ?? '0'}</p></article>;
}

function EntryList({ title, entries, metric }) {
    return <section className="card p-5 sm:p-6"><h2 className="text-lg font-bold">{title}</h2>{entries.length ? <ol className="mt-3 divide-y divide-rule">{entries.map((item) => <li key={item._id} className="py-3"><Link href={`/knowledge/${item._id}`} className="font-semibold hover:text-pencil">{item.title || item.question}</Link><p className="mt-1 text-xs text-graphite">{item.courseTitle} · {item.unitTitle} · {item[metric] || 0} {metric === 'views' ? 'views' : 'open reports'}</p></li>)}</ol> : <p className="mt-3 rounded-lg bg-paper p-4 text-sm text-graphite">No verified entries in this course scope yet.</p>}</section>;
}

function WeeklyChart({ items }) {
    const peak = Math.max(1, ...items.map((item) => item.count));
    return <div className="mt-6 grid h-44 grid-cols-8 items-end gap-2" role="img" aria-label="Weekly verification count chart">
        {items.map((item) => <div key={item.weekStarting} className="flex h-full flex-col justify-end text-center" title={`${formatDateTime(item.weekStarting)}: ${item.count} verified`}>
            <span className="mb-1 text-xs font-semibold">{item.count}</span>
            <div className="min-h-1 rounded-t bg-pencil" style={{ height: `${Math.max(3, (item.count / peak) * 100)}%` }} />
            <span className="mt-2 text-[10px] text-graphite">{item.weekStarting.slice(5)}</span>
        </div>)}
    </div>;
}
