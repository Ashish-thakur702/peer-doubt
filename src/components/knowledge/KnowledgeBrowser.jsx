'use client';
import { fetchWithTimeout } from '@/lib/client-fetch';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import StatusBadge from '@/components/StatusBadge';
import KnowledgeSaveButton from '@/components/knowledge/KnowledgeSaveButton';
import { formatDate } from '@/lib/format-date';

export default function KnowledgeBrowser({ canSave = true, initialFilters = {}, initialSort = 'newest', initialPage = '' }) {
    const [filters, setFilters] = useState(() => ({ q: '', course: '', topic: '', unitNumber: '', faculty: '', ...initialFilters }));
    const [page, setPage] = useState(() => Math.max(1, Number.parseInt(initialPage, 10) || 1));
    const [sort, setSort] = useState(['relevance', 'newest', 'helpful', 'views'].includes(initialSort) ? initialSort : 'newest');
    const [data, setData] = useState({ items: [], filters: { courses: [], topics: [], units: [], faculty: [] }, pagination: null });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [attempt, setAttempt] = useState(0);
    const [searchHints, setSearchHints] = useState({ suggestions: [], didYouMean: null });

    useEffect(() => {
        let active = true;
        const controller = new AbortController();
        const timer = setTimeout(async () => {
            setLoading(true); setError('');
            const params = new URLSearchParams({ page: String(page), limit: '24', sort });
            if (filters.q.trim()) params.set('q', filters.q.trim());
            if (filters.course) params.set('course', filters.course);
            if (filters.topic) params.set('topic', filters.topic);
            if (filters.unitNumber) params.set('unitNumber', filters.unitNumber);
            if (filters.faculty) params.set('faculty', filters.faculty);
            try {
                const res = await fetchWithTimeout(`/api/knowledge?${params}`, { signal: controller.signal });
                const json = await res.json();
                if (!res.ok) throw new Error(json.msg || 'Could not load the knowledge library.');
                if (active) setData(json);
            } catch (err) { if (active && err.name !== 'AbortError') setError(err.message); }
            finally { if (active) setLoading(false); }
        }, 180);
        return () => { active = false; clearTimeout(timer); controller.abort(); };
    }, [filters, page, sort, attempt]);

    useEffect(() => {
        let active = true;
        const controller = new AbortController();
        const query = filters.q.trim();
        const timer = setTimeout(async () => {
            if (query.length < 2) {
                if (active) setSearchHints({ suggestions: [], didYouMean: null });
                return;
            }
            try {
                const params = new URLSearchParams({ q: query });
                const res = await fetchWithTimeout(`/api/knowledge/suggestions?${params}`, { signal: controller.signal });
                const json = await res.json();
                if (res.ok && active) setSearchHints(json);
            } catch (err) {
                if (active && err.name !== 'AbortError') setSearchHints({ suggestions: [], didYouMean: null });
            }
        }, 240);
        return () => { active = false; clearTimeout(timer); controller.abort(); };
    }, [filters.q]);

    useEffect(() => {
        const params = new URLSearchParams();
        Object.entries(filters).forEach(([key, value]) => { if (value) params.set(key, value); });
        if (sort !== 'newest') params.set('sort', sort);
        if (page > 1) params.set('page', String(page));
        const query = params.toString();
        window.history.replaceState(window.history.state, '', query ? `/knowledge?${query}` : '/knowledge');
    }, [filters, page, sort]);

    function setFilter(key, value) {
        setPage(1);
        setFilters((current) => ({ ...current, [key]: value, ...(key === 'course' ? { topic: '', unitNumber: '' } : {}) }));
        if (key === 'q' && value.trim() && sort === 'newest') setSort('relevance');
        if (key === 'q' && !value.trim() && sort === 'relevance') setSort('newest');
    }

    return <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <header className="mb-7 max-w-3xl"><p className="text-xs font-bold uppercase tracking-[0.16em] text-pencil">Verified class knowledge</p><h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Knowledge library</h1><p className="mt-3 text-base leading-7 text-graphite">Search explanations that have been reviewed by a CR or faculty member. Filter by course and topic to find a useful starting point.</p></header>
        <section aria-label="Search and filter verified answers" className="card mb-2 grid gap-3 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-[1.5fr_1fr_1fr_0.75fr_1fr_1fr]">
            <label className="sm:col-span-2 lg:col-span-1"><span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-graphite">Search</span><span className="relative block"><span aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-graphite">⌕</span><input className="field pl-9" type="search" maxLength={100} value={filters.q} onChange={(event) => setFilter('q', event.target.value)} placeholder="Question, topic or keyword" /></span></label>
            <label><span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-graphite">Course</span><select className="field" value={filters.course} onChange={(event) => setFilter('course', event.target.value)}><option value="">All courses</option>{(data.filters?.courses || []).map((course) => <option key={course} value={course}>{course}</option>)}</select></label>
            <label><span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-graphite">Topic</span><select className="field" value={filters.topic} onChange={(event) => setFilter('topic', event.target.value)}><option value="">All topics</option>{(data.filters?.topics || []).map((topic) => <option key={topic} value={topic}>{topic}</option>)}</select></label>
            <label><span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-graphite">Unit</span><select className="field" value={filters.unitNumber} onChange={(event) => setFilter('unitNumber', event.target.value)}><option value="">All units</option>{(data.filters?.units || []).map((unit) => <option key={unit} value={unit}>Unit {unit}</option>)}</select></label>
            <label><span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-graphite">Faculty reviewer</span><select className="field" value={filters.faculty} onChange={(event) => setFilter('faculty', event.target.value)}><option value="">All faculty</option>{(data.filters?.faculty || []).map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</select></label>
            <label><span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-graphite">Sort by</span><select className="field" value={sort} onChange={(event) => { setPage(1); setSort(event.target.value); }}><option value="relevance" disabled={!filters.q.trim()}>Relevance</option><option value="newest">Recently verified</option><option value="helpful">Most helpful</option><option value="views">Most viewed</option></select></label>
        </section>
        {filters.q.trim().length >= 2 && (searchHints.suggestions?.length > 0 || searchHints.didYouMean) && <div className="mb-4 flex flex-wrap items-center gap-2 px-1 text-sm" aria-live="polite">
            {searchHints.suggestions?.filter(({ value }) => value.toLocaleLowerCase() !== filters.q.trim().toLocaleLowerCase()).map(({ value }) => <button key={value} type="button" className="rounded-full border border-rule px-3 py-1 text-graphite hover:border-pencil hover:text-pencil" onClick={() => setFilter('q', value)}>Search “{value}”</button>)}
            {searchHints.didYouMean && <span className="text-graphite">Did you mean <button type="button" className="font-bold text-pencil hover:underline" onClick={() => setFilter('q', searchHints.didYouMean)}>{searchHints.didYouMean}</button>?</span>}
        </div>}
        <div className="mb-3 flex min-h-6 items-center justify-between text-sm text-graphite"><span>{loading ? 'Searching…' : `${data.pagination?.total || 0} verified ${data.pagination?.total === 1 ? 'answer' : 'answers'}`}</span>{filters.q || filters.course || filters.topic || filters.unitNumber || filters.faculty ? <button type="button" className="font-semibold text-pencil hover:underline" onClick={() => { setPage(1); setFilters({ q: '', course: '', topic: '', unitNumber: '', faculty: '' }); setSort('newest'); }}>Clear filters</button> : null}</div>
        {error && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-margin/30 bg-margin/10 p-4"><p className="text-sm text-margin" role="alert">{error}</p><button type="button" className="btn-quiet" onClick={() => { setError(''); setAttempt((value) => value + 1); }}>Try again</button></div>}
        {loading ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-label="Loading knowledge library">{[1, 2, 3].map((item) => <div key={item} className="card h-56 animate-pulse" />)}</div> : null}
        {!loading && !error && !data.items.length && <div className="card px-5 py-14 text-center"><span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-marker text-xl" aria-hidden="true">⌕</span><h2 className="mt-4 font-bold">No matching answers</h2><p className="mx-auto mt-1 max-w-md text-sm leading-6 text-graphite">Try a broader search or clear one of the filters. Verified answers will appear here as moderators publish them.</p></div>}
        {!loading && data.items.length > 0 && <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {data.items.map((entry) => <article key={entry._id} className="card flex h-full flex-col p-5 transition hover:border-pencil/40 hover:shadow-[var(--ui-shadow)]">
                <div className="flex items-center justify-between gap-2"><StatusBadge status="VERIFIED" />{canSave && <KnowledgeSaveButton id={entry._id} saved={entry.bookmarked} />}<span className="text-xs text-graphite">{formatDate(entry.verifiedAt)}</span></div>
                <p className="mt-4 text-xs font-bold uppercase tracking-wide text-pencil">{entry.course}{entry.unitNumber ? ` · Unit ${entry.unitNumber}` : ''} · {entry.topic}</p>
                <h2 className="mt-2 text-lg font-bold leading-snug">{entry.title}</h2>
                <p className="mt-2 line-clamp-3 text-sm leading-6 text-graphite">{entry.answerContent}</p>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-rule pt-3 text-xs text-graphite">
                    <p>Answered by <span className="font-semibold text-ink">{entry.helper?.name || 'Peer helper'}</span> <span aria-hidden="true">&middot;</span> Verified by <span className="font-semibold text-ink">{entry.verifiedBy?.name || 'Moderator'}</span></p>
                    <p>{entry.ratingCount > 0 ? <><span aria-hidden="true">&#9733;</span> {Number(entry.ratingAverage || 0).toFixed(1)} <span aria-hidden="true">&middot;</span> {entry.ratingCount} {entry.ratingCount === 1 ? 'rating' : 'ratings'}</> : 'No question ratings yet'}</p>
                </div>
                <Link href={`/knowledge/${entry._id}`} className="mt-auto inline-flex pt-5 text-sm font-bold text-pencil hover:underline">Read full explanation <span className="ml-1" aria-hidden="true">→</span></Link>
            </article>)}
        </div>}
        {!loading && !error && (data.pagination?.pages || 0) > 1 && <div className="mt-6 flex items-center justify-between"><button type="button" className="btn-quiet" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Previous</button><span className="text-sm text-graphite">Page {page} of {data.pagination.pages}</span><button type="button" className="btn-quiet" disabled={page >= data.pagination.pages} onClick={() => setPage((current) => current + 1)}>Next</button></div>}
    </div>;
}
