'use client';

import { useCallback, useEffect, useState } from 'react';
import { fetchWithTimeout } from '@/lib/client-fetch';
import Link from 'next/link';
import { formatDateTime } from '@/lib/format-date';
import { getPrimaryRole, roleLabel } from '@/lib/auth/roles.mjs';

function formatAge(value) {
    const timestamp = new Date(value).getTime();
    if (!Number.isFinite(timestamp)) return 'Age unavailable';
    const elapsed = Math.max(0, Date.now() - timestamp);
    const hours = Math.floor(elapsed / (60 * 60 * 1000));
    if (hours < 1) return 'Less than an hour ago';
    if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
    const days = Math.floor(hours / 24);
    return `${days} ${days === 1 ? 'day' : 'days'} ago`;
}

function reporterRole(reporter) {
    return reporter ? roleLabel(getPrimaryRole(reporter)) : 'Role unavailable';
}

function answererRole(helper) {
    return helper ? roleLabel(getPrimaryRole(helper)) : 'Role unavailable';
}

export default function FlaggedAnswers() {
    const [items, setItems] = useState([]);
    const [notes, setNotes] = useState({});
    const [busy, setBusy] = useState('');
    const [openId, setOpenId] = useState('');
    const [reportCount, setReportCount] = useState(0);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const [loading, setLoading] = useState(true);

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const response = await fetchWithTimeout('/api/moderation/flagged');
            const data = await response.json();
            if (!response.ok) throw new Error(data.msg || 'Could not load flagged answers.');
            setItems(data.items || []);
            setReportCount(data.reportCount || 0);
        } catch (loadError) {
            setError(loadError.message);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        const timer = setTimeout(load, 0);
        return () => clearTimeout(timer);
    }, [load]);

    async function decide(answer, decision) {
        const note = (notes[answer._id] || '').trim();
        if (decision === 'SEND_BACK' && note.length < 3) {
            setError('Add a short note before sending this answer back for revision.');
            return;
        }
        setBusy(answer._id);
        setError('');
        setMessage('');
        try {
            const response = await fetchWithTimeout(`/api/moderation/flagged/${answer._id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ decision, note }),
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.msg || 'Could not save this decision.');
            setItems((current) => current.filter((item) => item._id !== answer._id));
            setReportCount((count) => Math.max(0, count - answer.reports.length));
            setMessage(decision === 'SEND_BACK'
                ? 'The answer is back with its helper for revision.'
                : 'The reports were dismissed and the answer remains published.');
        } catch (decisionError) {
            setError(decisionError.message);
        } finally {
            setBusy('');
        }
    }

    return <div className="space-y-5">
        <header className="flex flex-wrap items-end justify-between gap-3">
            <div>
                <h2 className="text-xl font-bold">Flagged answers <span className="text-sm font-semibold text-graphite">({reportCount} open reports)</span></h2>
                <p className="mt-1 text-sm text-graphite">Verified answers with open reports in your assigned courses.</p>
            </div>
            <button type="button" className="btn-quiet" onClick={load} disabled={loading}>Refresh</button>
        </header>
        {message && <p className="rounded-xl border border-verified/30 bg-verified/10 p-3 text-sm text-verified" role="status">{message}</p>}
        {error && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-margin/30 bg-margin/10 p-3"><p role="alert" className="text-sm text-margin">{error}</p><button type="button" className="btn-quiet" onClick={load}>Retry</button></div>}
        {loading && <div className="space-y-3" aria-label="Loading flagged answers">{[1, 2, 3].map((item) => <div key={item} className="card h-28 animate-pulse" />)}</div>}
        {!loading && !error && !items.length && <div className="card px-5 py-12 text-center"><h3 className="font-bold">No flagged answers</h3><p className="mt-1 text-sm text-graphite">New reports on verified answers in your assigned courses will appear here.</p><Link className="mt-3 inline-block text-sm font-semibold text-pencil hover:underline" href="/moderation/reports">Review reports</Link></div>}
        {!loading && items.map((answer) => {
            const latestReport = answer.latestReport || answer.reports[0];
            const question = answer.doubt?.description || answer.doubt?.title || 'Question unavailable';
            const unit = answer.doubt?.unitNumber ? ` · Unit ${answer.doubt.unitNumber}` : '';
            const expanded = openId === answer._id;
            return <article key={answer._id} className="card p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                        <p className="text-xs font-semibold text-graphite">{answer.doubt?.course || 'Course unavailable'}{unit} · Verified · {formatAge(latestReport?.createdAt)}</p>
                        <h3 className="mt-2 text-base font-semibold leading-6">{question}</h3>
                        <p className="mt-1 text-sm text-graphite">{answer.reports.length} {answer.reports.length === 1 ? 'open report' : 'open reports'} · Latest: {latestReport?.reason || 'Reason unavailable'} · Answer by {answer.helper?.name || 'Unknown person'} ({answererRole(answer.helper)}) · Reported by {latestReport?.reporter?.name || 'Unknown person'} ({reporterRole(latestReport?.reporter)}) · Verified by {answer.verifiedBy?.name || 'Unknown'}</p>
                    </div>
                    <button type="button" className="btn-primary shrink-0" aria-expanded={expanded} onClick={() => setOpenId(expanded ? '' : answer._id)}>
                        {expanded ? 'Close details' : 'Review'}
                    </button>
                </div>
                {expanded && <div className="mt-4 space-y-4 border-t border-rule pt-4">
                    {answer.doubt?._id && <Link href={`/doubts/${answer.doubt._id}`} className="text-sm font-semibold text-pencil hover:underline">Open original question</Link>}
                    <ul className="space-y-2" aria-label="Open report details">
                        {answer.reports.map((report) => <li key={report._id} className="border-l-2 border-margin pl-3">
                            <p className="text-sm font-semibold">{report.reason} · {reporterRole(report.reporter)}</p>
                            {report.details && <p className="mt-1 whitespace-pre-wrap text-sm text-graphite">{report.details}</p>}
                            <time className="mt-1 block text-xs text-graphite" dateTime={report.createdAt}>{formatDateTime(report.createdAt)}</time>
                        </li>)}
                    </ul>
                    <label className="block text-sm font-semibold" htmlFor={`flag-note-${answer._id}`}>Decision note</label>
                    <textarea id={`flag-note-${answer._id}`} className="field" rows={2} maxLength={1000} value={notes[answer._id] || ''} onChange={(event) => setNotes((current) => ({ ...current, [answer._id]: event.target.value }))} placeholder="Explain the decision or requested correction" />
                    <div className="flex flex-wrap justify-end gap-2">
                        <button type="button" className="btn-quiet" disabled={Boolean(busy)} onClick={() => decide(answer, 'DISMISS')}>{busy === answer._id ? 'Saving…' : 'Dismiss report'}</button>
                        <button type="button" className="btn-primary" disabled={Boolean(busy)} onClick={() => decide(answer, 'SEND_BACK')}>{busy === answer._id ? 'Saving…' : 'Send back for revision'}</button>
                    </div>
                </div>}
            </article>;
        })}
    </div>;
}
