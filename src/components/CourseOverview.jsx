'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { fetchWithTimeout } from '@/lib/client-fetch';
import { formatDate } from '@/lib/format-date';

export default function CourseOverview({ code }) {
    const [data, setData] = useState(null);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);
    const [savingFollow, setSavingFollow] = useState(false);

    useEffect(() => {
        let active = true;
        fetchWithTimeout(`/api/courses/${encodeURIComponent(code)}`)
            .then(async (response) => {
                const result = await response.json().catch(() => ({}));
                if (!response.ok) throw new Error(result.msg || 'Could not load this course.');
                if (active) setData(result);
            })
            .catch((loadError) => { if (active) setError(loadError.message); })
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, [code]);

    async function toggleFollow() {
        if (!data || savingFollow) return;
        setSavingFollow(true);
        setError('');
        try {
            const following = !data.following;
            const response = await fetchWithTimeout(`/api/courses/${encodeURIComponent(code)}/follow`, {
                method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ following }),
            });
            const result = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(result.msg || 'Could not update your course follow.');
            setData((current) => ({ ...current, following: result.following }));
        } catch (saveError) { setError(saveError.message); }
        finally { setSavingFollow(false); }
    }

    if (loading) return <div className="mx-auto max-w-7xl px-4 py-8" aria-label="Loading course"><div className="card h-48 animate-pulse" /></div>;
    if (error && !data) return <div className="mx-auto max-w-3xl px-4 py-10"><section className="card p-6" role="alert"><h1 className="text-xl font-bold">Course unavailable</h1><p className="mt-2 text-sm text-graphite">{error}</p><Link href="/courses" className="btn-primary mt-5">Browse courses</Link></section></div>;
    if (!data) return null;

    const { course, knowledge, recentDoubts, faculty } = data;
    return <div className="mx-auto max-w-7xl space-y-7 px-4 py-8 sm:px-6 lg:px-8">
        <header className="card flex flex-col gap-5 p-5 sm:flex-row sm:items-end sm:justify-between sm:p-7">
            <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-pencil">{course.code} · {course.department}</p><h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">{course.title}</h1><p className="mt-2 text-sm text-graphite">{course.units.length} units{course.semester ? ` · Semester ${course.semester}` : ''}</p></div>
            {data.canFollow && <button type="button" className={data.following ? 'btn-quiet' : 'btn-primary'} disabled={savingFollow} onClick={toggleFollow}>{savingFollow ? 'Saving…' : data.following ? 'Following course' : 'Follow course'}</button>}
        </header>
        {error && <p className="rounded-lg bg-margin/10 p-3 text-sm text-margin" role="alert">{error}</p>}
        <section className="space-y-3" aria-labelledby="course-units-heading">
            <div><p className="text-xs font-bold uppercase tracking-[0.14em] text-pencil">Course outline</p><h2 id="course-units-heading" className="mt-1 text-xl font-bold">Units and topics</h2></div>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {course.units.map((unit) => <article key={unit.unitNumber} className="card p-4 sm:p-5"><p className="text-xs font-bold uppercase tracking-wide text-pencil">Unit {unit.unitNumber}</p><h3 className="mt-1 font-bold">{unit.title}</h3><ul className="mt-3 flex flex-wrap gap-2">{unit.topics.map((topic) => <li key={topic} className="rounded-full bg-paper px-2.5 py-1 text-xs text-graphite">{topic}</li>)}</ul><Link className="mt-4 inline-flex text-sm font-semibold text-pencil hover:underline" href={`/knowledge?course=${encodeURIComponent(course.code)}&unitNumber=${unit.unitNumber}`}>Verified answers for this unit</Link>{unit.resources?.length > 0 && <ul className="mt-3 space-y-1">{unit.resources.map((resource) => <li key={`${resource.type}:${resource.url}`}><a className="text-sm font-semibold text-pencil hover:underline" href={resource.url} target="_blank" rel="noreferrer">{resource.title} ↗</a></li>)}</ul>}</article>)}
            </div>
        </section>
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(16rem,.8fr)]">
            <section className="space-y-3" aria-labelledby="course-knowledge-heading"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-pencil">Knowledge repository</p><h2 id="course-knowledge-heading" className="mt-1 text-xl font-bold">Recently verified</h2></div>
                {knowledge.length ? <ul className="grid gap-3 sm:grid-cols-2">{knowledge.map((entry) => <li key={entry._id} className="card p-4"><p className="text-xs font-semibold text-pencil">{entry.unitNumber ? `Unit ${entry.unitNumber} · ` : ''}{entry.topic}</p><Link className="mt-2 block font-bold hover:text-pencil" href={`/knowledge/${entry._id}`}>{entry.title}</Link><p className="mt-2 text-xs text-graphite">Verified {formatDate(entry.verifiedAt)} · {entry.helpfulCount || 0} helpful</p></li>)}</ul> : <p className="card p-5 text-sm text-graphite">No verified answers are available for this course yet.</p>}
            </section>
            <aside className="space-y-6">
                <section className="space-y-3" aria-labelledby="course-doubts-heading"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-pencil">Class questions</p><h2 id="course-doubts-heading" className="mt-1 text-xl font-bold">Recent doubts</h2></div>{recentDoubts.length ? <ul className="card divide-y divide-rule px-4">{recentDoubts.map((doubt) => <li key={doubt._id} className="py-3"><Link className="font-semibold hover:text-pencil" href={`/doubts/${doubt._id}`}>{doubt.title}</Link><p className="mt-1 text-xs text-graphite">{doubt.unitNumber ? `Unit ${doubt.unitNumber} · ` : ''}{doubt.topic} · {formatDate(doubt.createdAt)}</p></li>)}</ul> : <p className="card p-4 text-sm text-graphite">No recent doubts in this course.</p>}</section>
                <section className="space-y-3" aria-labelledby="course-faculty-heading"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-pencil">Course team</p><h2 id="course-faculty-heading" className="mt-1 text-xl font-bold">Assigned faculty</h2></div>{faculty.length ? <ul className="card divide-y divide-rule px-4">{faculty.map((person) => <li key={person._id} className="py-3"><p className="font-semibold">{person.name}</p><p className="mt-1 text-xs text-graphite">{[person.designation, person.department].filter(Boolean).join(' · ') || 'Faculty'}</p></li>)}</ul> : <p className="card p-4 text-sm text-graphite">Faculty assignments have not been added yet.</p>}</section>
            </aside>
        </div>
    </div>;
}
