'use client';

import { useEffect, useMemo, useState } from 'react';
import { fetchWithTimeout } from '@/lib/client-fetch';
import { formatDateTime } from '@/lib/format-date';
import { getActionLabel, MODERATION_ACTIONS, ACTION_LABELS } from '@/lib/display-labels.mjs';
import CopyIdButton from '@/components/CopyIdButton';

const ENTITY_TYPES = ['answer', 'doubt', 'report', 'knowledge', 'user', 'course'];

export default function AuditLogBrowser() {
    const [type, setType] = useState('all');
    const [action, setAction] = useState('');
    const [actor, setActor] = useState('');
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    const [page, setPage] = useState(1);
    const [attempt, setAttempt] = useState(0);
    const [data, setData] = useState({ items: [], actors: [], pagination: { pages: 1, total: 0 } });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const query = useMemo(() => {
        const params = new URLSearchParams({ page: String(page), limit: '25' });
        if (type !== 'all') params.set('type', type);
        if (action) params.set('action', action);
        if (actor) params.set('actor', actor);
        if (from) params.set('from', from);
        if (to) params.set('to', to);
        return params;
    }, [type, action, actor, from, to, page]);

    useEffect(() => {
        let active = true;
        const controller = new AbortController();
        const timer = setTimeout(async () => {
            setLoading(true);
            setError('');
            try {
                const response = await fetchWithTimeout(`/api/admin/audit?${query}`, { signal: controller.signal });
                const result = await response.json();
                if (!response.ok) throw new Error(result.msg || 'Could not load the audit log.');
                if (active) setData(result);
            } catch (loadError) {
                if (active && loadError.name !== 'AbortError') setError(loadError.message || 'Could not load the audit log.');
            } finally {
                if (active) setLoading(false);
            }
        }, 0);
        return () => { active = false; clearTimeout(timer); controller.abort(); };
    }, [query, attempt]);

    const exportQuery = new URLSearchParams(query);
    exportQuery.set('format', 'csv');

    return <div className="space-y-5">
        <header><p className="text-xs font-bold uppercase tracking-[0.16em] text-pencil">Administration</p><h1 className="mt-1 text-3xl font-bold">Audit log</h1><p className="mt-2 text-sm leading-6 text-graphite">Review account access changes, moderation decisions, report outcomes, and duplicate merges.</p></header>
        <section aria-label="Audit log filters" className="card grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-6">
            <label className="space-y-1 text-xs font-semibold text-graphite">Entity<select className="field" value={type} onChange={(event) => { setType(event.target.value); setPage(1); }}><option value="all">All entities</option>{ENTITY_TYPES.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
            <label className="space-y-1 text-xs font-semibold text-graphite">Action<select className="field" value={action} onChange={(event) => { setAction(event.target.value); setPage(1); }}><option value="">All actions</option>{MODERATION_ACTIONS.map((value) => <option key={value} value={value}>{ACTION_LABELS[value]}</option>)}</select></label>
            <label className="space-y-1 text-xs font-semibold text-graphite">Actor<select className="field" value={actor} onChange={(event) => { setActor(event.target.value); setPage(1); }}><option value="">All actors</option>{data.actors.map((person) => <option key={person._id} value={person._id}>{person.name}</option>)}</select></label>
            <label className="space-y-1 text-xs font-semibold text-graphite">From<input className="field" type="date" value={from} onChange={(event) => { setFrom(event.target.value); setPage(1); }} /></label>
            <label className="space-y-1 text-xs font-semibold text-graphite">Through<input className="field" type="date" value={to} onChange={(event) => { setTo(event.target.value); setPage(1); }} /></label>
            <div className="flex items-end"><a className="btn-quiet w-full text-center" href={`/api/admin/audit?${exportQuery}`}>Export CSV</a></div>
        </section>
        <p className="text-sm text-graphite" aria-live="polite">{loading ? 'Loading audit entries…' : `${data.pagination.total} entries`}</p>
        {error && <div className="card flex flex-wrap items-center justify-between gap-3 p-4" role="alert"><p className="text-sm text-margin">{error}</p><button type="button" className="btn-quiet" onClick={() => setAttempt((current) => current + 1)}>Try again</button></div>}
        {loading && <div className="card space-y-3 p-5" aria-label="Loading audit entries">{[1, 2, 3].map((item) => <div className="h-16 animate-pulse rounded-lg bg-paper" key={item} />)}</div>}
        {!loading && !error && !data.items.length && <div className="card p-9 text-center"><h2 className="font-bold">No audit entries match</h2><p className="mt-1 text-sm text-graphite">Try changing the filters or check back after the next administrative action.</p></div>}
        {!loading && !error && data.items.length > 0 && <ol className="card divide-y divide-rule">
            {data.items.map((item) => <li key={item._id} className="grid gap-2 p-4 sm:grid-cols-[minmax(0,1fr)_12rem] sm:p-5">
                <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-marker px-2.5 py-1 text-xs font-bold">{item.entityType}</span><h2 className="font-semibold">{getActionLabel(item.action)}</h2></div><p className="mt-2 text-sm text-graphite">{item.actor?.name || 'Former user'} · {item.actorRole}</p><p className="mt-2 font-semibold">{item.reference?.title || 'Item no longer available'}</p><p className="mt-1 text-sm text-graphite">{[item.reference?.course, item.reference?.unit, item.reference?.personName, item.reference?.personRole].filter(Boolean).join(' · ') || 'Item no longer available'}</p><div className="mt-1"><CopyIdButton id={item.entityId} /></div>{item.details && <p className="mt-2 text-sm leading-6">{item.details}</p>}</div>
                <time className="text-xs text-graphite sm:text-right" dateTime={item.createdAt || undefined}>{formatDateTime(item.createdAt)}</time>
            </li>)}
        </ol>}
        {!loading && data.pagination.pages > 1 && <div className="flex items-center justify-between"><button type="button" className="btn-quiet" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Previous</button><span className="text-sm text-graphite">Page {page} of {data.pagination.pages}</span><button type="button" className="btn-quiet" disabled={page >= data.pagination.pages} onClick={() => setPage((current) => current + 1)}>Next</button></div>}
    </div>;
}
