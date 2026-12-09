'use client';

import { useCallback, useEffect, useState } from 'react';
import { fetchWithTimeout } from '@/lib/client-fetch';
import { roleLabel } from '@/lib/auth/roles.mjs';

export default function AdminKnowledgeManager() {
    const [query, setQuery] = useState('');
    const [visibility, setVisibility] = useState('all');
    const [reason, setReason] = useState('');
    const [data, setData] = useState({ items: [], pagination: { page: 1, pages: 1, total: 0 } });
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [busyId, setBusyId] = useState('');
    const [error, setError] = useState('');

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const params = new URLSearchParams({ q: query, visibility, page: String(page), limit: '20' });
            const response = await fetchWithTimeout(`/api/admin/knowledge?${params}`);
            const result = await response.json();
            if (!response.ok) throw new Error(result.msg || 'Could not load knowledge entries.');
            setData(result);
        } catch (loadError) {
            setError(loadError.message || 'Could not load knowledge entries.');
        } finally {
            setLoading(false);
        }
    }, [query, visibility, page]);

    useEffect(() => {
        const timer = setTimeout(load, 200);
        return () => clearTimeout(timer);
    }, [load]);

    async function setPublished(entry) {
        const published = entry.published === false;
        if (reason.trim().length < 3) {
            setError('Enter a reason of at least 3 characters before changing publication.');
            return;
        }
        const action = published ? 'restore' : 'unpublish';
        if (!window.confirm(`Confirm ${action} for “${entry.title}”?`)) return;
        setBusyId(entry._id);
        setError('');
        try {
            const response = await fetchWithTimeout(`/api/admin/knowledge/${entry._id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ published, reason: reason.trim() }),
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result.msg || `Could not ${action} this entry.`);
            setReason('');
            await load();
        } catch (saveError) {
            setError(saveError.message || `Could not ${action} this entry.`);
        } finally {
            setBusyId('');
        }
    }

    return <div className="space-y-6">
        <header><p className="text-xs font-bold uppercase tracking-[0.16em] text-pencil">Administration</p><h1 className="mt-1 text-3xl font-bold">Knowledge library</h1><p className="mt-2 text-sm text-graphite">Search verified entries and control whether they are published. Changes are recorded in the audit log.</p></header>
        <section className="card grid gap-3 p-4 sm:grid-cols-[minmax(12rem,1fr)_12rem_minmax(12rem,1fr)] sm:items-end">
            <label className="text-sm font-semibold">Search<input className="field mt-1" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Title, course, or unit topic" /></label>
            <label className="text-sm font-semibold">Publication<select className="field mt-1" value={visibility} onChange={(event) => { setVisibility(event.target.value); setPage(1); }}><option value="all">All entries</option><option value="published">Published</option><option value="unpublished">Unpublished</option></select></label>
            <label className="text-sm font-semibold">Change reason<input className="field mt-1" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={1000} placeholder="Required for audit" /></label>
        </section>
        {error && <p role="alert" className="rounded-lg bg-margin/10 p-3 text-sm text-margin">{error}</p>}
        <div className="card overflow-hidden">
            {loading ? <p className="p-6 text-sm text-graphite">Loading entries…</p> : data.items.length === 0 ? <p className="p-6 text-sm text-graphite">No entries match these filters.</p> : <ul className="divide-y divide-rule">
                {data.items.map((entry) => <li key={entry._id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                        <h2 className="font-semibold">{entry.title}</h2>
                        <p className="mt-1 line-clamp-2 text-sm text-graphite">{entry.question}</p>
                        <p className="mt-1 text-sm text-graphite">{entry.course} · {entry.unitNumber ? `Unit ${entry.unitNumber}` : entry.topic}</p>
                        <p className="mt-1 text-xs text-graphite">Verified by {entry.verifiedBy?.name || 'Former user'} ({entry.verifiedBy?.roles?.[0] || entry.verifiedBy?.role ? roleLabel(entry.verifiedBy.roles?.[0] || entry.verifiedBy.role) : 'Role unavailable'}) · {entry.status === 'ARCHIVED' ? 'Archived' : entry.published === false ? 'Unpublished' : 'Published'}</p>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                        <button type="button" className="btn-quiet" disabled={busyId === entry._id || entry.status === 'ARCHIVED'} onClick={() => setPublished(entry)}>{busyId === entry._id ? 'Saving…' : entry.published === false ? 'Restore' : 'Unpublish'}</button>
                    </div>
                </li>)}
            </ul>}
        </div>
        {!loading && data.pagination.pages > 1 && <div className="flex items-center justify-between"><button type="button" className="btn-quiet" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button><span className="text-sm text-graphite">Page {page} of {data.pagination.pages} · {data.pagination.total} entries</span><button type="button" className="btn-quiet" disabled={page >= data.pagination.pages} onClick={() => setPage((value) => value + 1)}>Next</button></div>}
    </div>;
}
