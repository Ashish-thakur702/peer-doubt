'use client';
import { fetchWithTimeout } from '@/lib/client-fetch';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { COURSE_BY_CODE, COURSE_CATALOG } from '@/lib/courses';
import CourseFields from '@/components/CourseFields';

export default function EditDoubtForm({ doubt }) {
    const router = useRouter();
    const [editing, setEditing] = useState(false);
    const [courses, setCourses] = useState(COURSE_CATALOG);
    const [form, setForm] = useState({
        title: doubt.title,
        description: doubt.description,
        course: doubt.course,
        unitNumber: doubt.unitNumber || COURSE_BY_CODE[doubt.course]?.units.find((unit) => unit.topics.includes(doubt.topic))?.unitNumber || '',
        topic: doubt.topic,
        isAnonymous: doubt.isAnonymous,
    });
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        let active = true;
        fetchWithTimeout('/api/courses')
            .then(async (response) => {
                if (response.ok) {
                    const data = await response.json();
                    if (active && data.courses?.length) setCourses(data.courses);
                }
            })
            .catch(() => {});
        return () => { active = false; };
    }, []);

    async function save(event) {
        event.preventDefault();
        setSaving(true);
        setError('');
        try {
            const response = await fetchWithTimeout(`/api/doubts/${doubt.id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(form),
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.msg || 'Could not update this doubt.');
            setEditing(false);
            router.refresh();
        } catch (saveError) {
            setError(saveError.message);
        } finally {
            setSaving(false);
        }
    }

    if (!editing) {
        return <button type="button" className="btn-quiet" onClick={() => setEditing(true)}>Edit doubt</button>;
    }

    return (
        <form onSubmit={save} className="card space-y-4 p-4">
            {error && <p role="alert" className="text-sm text-margin">{error}</p>}
            <label className="block space-y-1.5 text-sm font-semibold">
                Title
                <input className="field" minLength={5} maxLength={150} required value={form.title}
                    onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} />
            </label>
            <CourseFields
                courses={courses}
                course={form.course}
                unitNumber={form.unitNumber}
                topic={form.topic}
                onCourseChange={(course) => setForm((current) => ({ ...current, course, unitNumber: '', topic: '' }))}
                onUnitChange={(unitNumber) => setForm((current) => ({ ...current, unitNumber, topic: '' }))}
                onTopicChange={(topic) => setForm((current) => ({ ...current, topic }))}
            />
            <label className="block space-y-1.5 text-sm font-semibold">
                Description
                <textarea className="field min-h-32 resize-y" minLength={10} maxLength={5000} required value={form.description}
                    onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} />
            </label>
            <label className="flex items-center gap-2 text-sm text-graphite">
                <input type="checkbox" checked={form.isAnonymous}
                    onChange={(event) => setForm((current) => ({ ...current, isAnonymous: event.target.checked }))} />
                Post anonymously
            </label>
            <div className="flex flex-wrap gap-2">
                <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button>
                <button type="button" className="btn-quiet" disabled={saving} onClick={() => { setError(''); setEditing(false); }}>Cancel</button>
            </div>
        </form>
    );
}
