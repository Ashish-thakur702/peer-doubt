'use client';

import { fetchWithTimeout } from '@/lib/client-fetch';
import { useCallback, useEffect, useState } from 'react';

const DEFAULT_PREFERENCES = { inApp: true, email: false, digest: false };

export default function NotificationPreferences() {
    const [preferences, setPreferences] = useState(DEFAULT_PREFERENCES);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');

    const load = useCallback(async () => {
        try {
            const response = await fetchWithTimeout('/api/notifications/preferences');
            const data = await response.json();
            if (!response.ok) throw new Error(data.msg || 'Could not load notification preferences.');
            setPreferences({ ...DEFAULT_PREFERENCES, ...data.preferences });
            setError('');
        } catch (loadError) {
            setError(loadError.message || 'Could not load notification preferences.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        const timer = setTimeout(load, 0);
        return () => clearTimeout(timer);
    }, [load]);

    async function save(event) {
        event.preventDefault();
        setSaving(true);
        setError('');
        setMessage('');
        try {
            const response = await fetchWithTimeout('/api/notifications/preferences', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(preferences),
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.msg || 'Could not save preferences.');
            setPreferences({ ...DEFAULT_PREFERENCES, ...data.preferences });
            setMessage('Notification preferences saved.');
        } catch (saveError) {
            setError(saveError.message || 'Could not save preferences.');
        } finally {
            setSaving(false);
        }
    }

    const options = [
        { key: 'inApp', title: 'In-app notifications', description: 'Show updates in your Notifications inbox.' },
        { key: 'email', title: 'Email notifications', description: 'Send supported updates as they happen. Requires SMTP configuration.' },
        { key: 'digest', title: 'Daily email digest', description: 'Bundle updates into a daily email. Requires SMTP configuration.' },
    ];

    return <div className="mx-auto max-w-3xl space-y-5 px-4 py-8 sm:px-6">
        <header><p className="text-xs font-bold uppercase tracking-[0.16em] text-pencil">Your account</p><h1 className="mt-1 text-3xl font-bold">Notification preferences</h1><p className="mt-2 text-sm leading-6 text-graphite">Choose how you receive answer, course, and moderation updates.</p></header>
        {error && <p className="card p-4 text-sm text-margin" role="alert">{error}<button type="button" className="ml-3 font-semibold underline" onClick={load}>Retry</button></p>}
        <form className="card divide-y divide-rule" onSubmit={save}>
            {options.map(({ key, title, description }) => <label key={key} className="flex cursor-pointer items-start gap-4 p-5">
                <input className="mt-1 h-4 w-4 accent-pencil focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pencil" type="checkbox" checked={preferences[key]} disabled={loading || saving} onChange={(event) => setPreferences((current) => ({ ...current, [key]: event.target.checked }))} />
                <span><span className="block font-semibold">{title}</span><span className="mt-1 block text-sm leading-6 text-graphite">{description}</span></span>
            </label>)}
            <div className="flex flex-wrap items-center justify-between gap-3 p-5">
                <p className="text-sm text-verified" role="status" aria-live="polite">{message}</p>
                <button className="btn-primary" type="submit" disabled={loading || saving}>{saving ? 'Saving…' : 'Save preferences'}</button>
            </div>
        </form>
    </div>;
}
