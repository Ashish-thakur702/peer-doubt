'use client';

import { useCallback, useEffect, useState } from 'react';
import { fetchWithTimeout } from '@/lib/client-fetch';
import { ADMIN_ANALYTICS_REPORTS } from '@/lib/admin-analytics-constants.mjs';
import { formatDateTime } from '@/lib/format-date';
import { formatDurationHours } from '@/lib/format-duration.mjs';
import { getStatusLabel } from '@/lib/display-labels.mjs';

const REPORTS = {
    course: { label: 'Doubts by course', description: 'Question volume and duplicate counts for each course.' },
    section: { label: 'Doubts by section', description: 'Question volume grouped by the author’s section.' },
    weekly: { label: 'Weekly activity', description: 'Questions created in each of the last twelve weeks.' },
    unanswered: { label: 'Unanswered alerts', description: 'Open or claimed questions older than the selected threshold.' },
    verification: { label: 'Verification turnaround', description: 'Average elapsed time from answer submission to verification.' },
    duplicates: { label: 'Duplicate rate', description: 'Share of questions linked to a canonical duplicate.' },
    faculty: { label: 'Faculty activity', description: 'Verification, rejection, revision, and flag review actions.' },
    cr: { label: 'CR performance', description: 'Answers reviewed, forwarded to faculty, and rejected.' },
};

const COLUMN_LABELS = {
    course: 'Course', section: 'Section', weekStarting: 'Week starting', title: 'Question', status: 'Status',
    totalDoubts: 'Questions', duplicateDoubts: 'Duplicates', authorName: 'Student', createdAt: 'Asked at',
    verifiedAnswers: 'Verified answers', averageVerificationHours: 'Average hours to verify', duplicateRatePercent: 'Duplicate rate (%)',
    userId: 'Account ID', name: 'Name', totalActions: 'Actions', verified: 'Verified', rejected: 'Rejected',
    forwarded: 'Forwarded', reviewed: 'Reviewed', revisionRequests: 'Revision requests', lastActionAt: 'Last action',
};

export default function AdminAnalytics() {
    const [report, setReport] = useState('course');
    const [hours, setHours] = useState(48);
    const [page, setPage] = useState(1);
    const [data, setData] = useState({ metrics: {}, items: [], pagination: { pages: 1, total: 0, limit: 25 } });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const load = useCallback(async () => {
        const controller = new AbortController();
        setLoading(true);
        setError('');
        try {
            const params = new URLSearchParams({ report, hours: String(hours), page: String(page), limit: '25' });
            const response = await fetchWithTimeout(`/api/admin/analytics?${params}`, { signal: controller.signal });
            const result = await response.json();
            if (!response.ok) throw new Error(result.msg || 'Could not load analytics.');
            setData(result);
        } catch (loadError) {
            if (loadError.name !== 'AbortError') setError(loadError.message || 'Could not load analytics.');
        } finally {
            setLoading(false);
        }
    }, [report, hours, page]);

    useEffect(() => {
        const timer = setTimeout(load, 0);
        return () => clearTimeout(timer);
    }, [load]);

    const params = new URLSearchParams({ report, hours: String(hours), page: String(page), limit: String(data.pagination?.limit || 25), format: 'csv' });
    const columns = data.items?.[0] ? Object.keys(data.items[0]).filter((key) => key !== '_id') : [];

    function formatValue(key, value) {
        if (value == null || value === '') return '—';
        if (key.endsWith('At') || key === 'createdAt') return formatDateTime(value);
        if (key === 'status') return getStatusLabel(value);
        return String(value);
    }

    return <div className="space-y-6">
        <header><p className="text-xs font-bold uppercase tracking-[0.16em] text-pencil">Administration</p><h1 className="mt-1 text-3xl font-bold">Analytics</h1><p className="mt-2 text-sm leading-6 text-graphite">Operational reports are computed in MongoDB and paginated for export.</p></header>
        <section aria-label="Platform summary" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <article className="card p-4"><p className="text-xs font-bold uppercase tracking-wide text-graphite">Unanswered over {hours}h</p><p className="mt-2 text-3xl font-bold">{data.metrics.unansweredCount ?? '—'}</p><p className="mt-1 text-xs text-graphite">Open or claimed questions past the threshold</p></article>
            <article className="card p-4"><p className="text-xs font-bold uppercase tracking-wide text-graphite">Average verification</p><p className="mt-2 text-3xl font-bold">{formatDurationHours(data.metrics.averageVerificationHours)}</p><p className="mt-1 text-xs text-graphite">Across {data.metrics.verifiedAnswers || 0} verified answers</p></article>
            <article className="card p-4"><p className="text-xs font-bold uppercase tracking-wide text-graphite">Duplicate rate</p><p className="mt-2 text-3xl font-bold">{data.metrics.duplicateRatePercent ?? '—'}%</p><p className="mt-1 text-xs text-graphite">{data.metrics.duplicateCount || 0} duplicate links across {data.metrics.totalDoubts || 0} questions</p></article>
            <article className="card p-4"><p className="text-xs font-bold uppercase tracking-wide text-graphite">Open reports</p><p className="mt-2 text-3xl font-bold">{data.metrics.openReports ?? '—'}</p><p className="mt-1 text-xs text-graphite">All currently open reports</p></article>
            <article className="card p-4"><p className="text-xs font-bold uppercase tracking-wide text-graphite">Pending reviews</p><p className="mt-2 text-3xl font-bold">{data.metrics.pendingReviews ?? '—'}</p><p className="mt-1 text-xs text-graphite">All active moderation queues</p></article>
            <article className="card p-4"><p className="text-xs font-bold uppercase tracking-wide text-graphite">Flagged answers</p><p className="mt-2 text-3xl font-bold">{data.metrics.flaggedReports ?? '—'}</p><p className="mt-1 text-xs text-graphite">Verified answers with open reports</p></article>
            <article className="card p-4"><p className="text-xs font-bold uppercase tracking-wide text-graphite">Verified this week</p><p className="mt-2 text-3xl font-bold">{data.metrics.verifiedThisWeek ?? '—'}</p><p className="mt-1 text-xs text-graphite">Verified answers from the last 7 days</p></article>
        </section>
        <section className="grid gap-4 lg:grid-cols-3">
            <article className="card p-4"><h2 className="font-bold">Users by role</h2><ul className="mt-3 space-y-2 text-sm">{data.metrics.usersByRole?.map((item) => <li key={item.role} className="flex justify-between"><span className="capitalize">{item.role}</span><strong>{item.users}</strong></li>)}</ul></article>
            <article className="card p-4"><h2 className="font-bold">Top helpers</h2><ol className="mt-3 space-y-2 text-sm">{data.metrics.topHelpers?.map((item, index) => <li key={`${item.name}-${index}`} className="flex justify-between gap-2"><span>{item.name}</span><strong>{item.verifiedAnswers} verified</strong></li>)}</ol></article>
            <article className="card p-4"><h2 className="font-bold">Review team activity</h2><div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-1"><div><h3 className="text-xs font-bold uppercase tracking-wide text-graphite">Faculty</h3><ul className="mt-2 space-y-1 text-sm">{data.metrics.facultyActivity?.slice(0, 3).map((item) => <li key={item.userId} className="flex justify-between gap-2"><span>{item.name}</span><span>{item.totalActions}</span></li>)}</ul></div><div><h3 className="text-xs font-bold uppercase tracking-wide text-graphite">CRs</h3><ul className="mt-2 space-y-1 text-sm">{data.metrics.crActivity?.slice(0, 3).map((item) => <li key={item.userId} className="flex justify-between gap-2"><span>{item.name}</span><span>{item.totalActions}</span></li>)}</ul></div></div></article>
        </section>
        <section className="card flex flex-wrap items-end justify-between gap-4 p-4 sm:p-5">
            <div className="grid flex-1 gap-3 sm:grid-cols-[minmax(14rem,1fr)_12rem]">
                <label className="text-xs font-bold uppercase tracking-wide text-graphite">Report<select className="field mt-1 normal-case" value={report} onChange={(event) => { setReport(event.target.value); setPage(1); }}>{ADMIN_ANALYTICS_REPORTS.map((key) => <option key={key} value={key}>{REPORTS[key].label}</option>)}</select></label>
                <label className="text-xs font-bold uppercase tracking-wide text-graphite">Unanswered threshold<select className="field mt-1 normal-case" value={hours} onChange={(event) => { setHours(Number(event.target.value)); setPage(1); }}><option value={24}>24 hours</option><option value={48}>48 hours</option><option value={72}>72 hours</option><option value={168}>7 days</option></select></label>
            </div>
            <a className="btn-quiet inline-flex items-center" href={`/api/admin/analytics?${params}`}>Export CSV</a>
        </section>
        <div className="flex flex-wrap items-end justify-between gap-2"><div><h2 className="text-xl font-bold">{REPORTS[report].label}</h2><p className="mt-1 text-sm text-graphite">{REPORTS[report].description}</p></div><p className="text-sm text-graphite" aria-live="polite">{loading ? 'Loading report…' : `${data.pagination.total} rows`}</p></div>
        {error && <div className="card flex flex-wrap items-center justify-between gap-3 p-4" role="alert"><p className="text-sm text-margin">{error}</p><button type="button" className="btn-quiet" onClick={load}>Try again</button></div>}
        <div className="card overflow-hidden">
            {loading ? <div className="space-y-3 p-5" aria-label="Loading analytics report">{[1, 2, 3].map((item) => <div className="h-12 animate-pulse rounded-lg bg-paper" key={item} />)}</div> : !error && !data.items.length ? <div className="p-10 text-center"><h3 className="font-bold">No report data yet</h3><p className="mt-1 text-sm text-graphite">Records will appear here as the platform is used.</p></div> : !error && <div className="overflow-x-auto"><table className="min-w-full text-left text-sm"><thead className="bg-paper text-xs uppercase tracking-wide text-graphite"><tr>{columns.map((key) => <th key={key} scope="col" className="whitespace-nowrap px-4 py-3">{COLUMN_LABELS[key] || key}</th>)}</tr></thead><tbody className="divide-y divide-rule">{data.items.map((item, index) => <tr key={item.userId || item._id || `${report}-${index}`} className="align-top">{columns.map((key) => <td key={key} className="max-w-sm px-4 py-3">{formatValue(key, item[key])}</td>)}</tr>)}</tbody></table></div>}
        </div>
        {!loading && data.pagination.pages > 1 && <div className="flex items-center justify-between"><button type="button" className="btn-quiet" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Previous</button><span className="text-sm text-graphite">Page {page} of {data.pagination.pages}</span><button type="button" className="btn-quiet" disabled={page >= data.pagination.pages} onClick={() => setPage((current) => current + 1)}>Next</button></div>}
    </div>;
}
