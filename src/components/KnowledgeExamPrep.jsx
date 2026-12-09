'use client';

import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import { fetchWithTimeout } from '@/lib/client-fetch';
import { COURSE_CATALOG } from '@/lib/courses';
import { hasPermission } from '@/lib/auth/roles.mjs';

const EMPTY_DATA = { items: [], quizItems: [], courses: COURSE_CATALOG, units: [], pagination: null };
const DIFFICULTY_OPTIONS = ['easy', 'medium', 'hard'];
const MARK_OPTIONS = [2, 5, 10];
const DEFAULT_SORT = 'mostAsked';
const SEARCH_DEBOUNCE_MS = 300;
const EXAM_PREP_QUERY_PARAMS = ['q', 'course', 'unit', 'difficulty', 'marks', 'sort'];

function courseUnitLabel(unit, selectedCourse) {
    if (unit.unitNumber == null) return selectedCourse ? 'Unassigned' : `${unit.courseCode} · Unassigned`;
    const prefix = selectedCourse ? `Unit ${unit.unitNumber}` : `${unit.courseCode} · Unit ${unit.unitNumber}`;
    return `${prefix} — ${unit.title}`;
}

export default function KnowledgeExamPrep({
    initialCourse = 'DAA',
    initialUnitNumber = '',
    initialQuery = '',
    initialDifficulty = '',
    initialMarks = '',
    initialSort = DEFAULT_SORT,
    initialNeedsRevision = false,
}) {
    const { data: session } = useSession();
    const [course, setCourse] = useState(initialCourse);
    const [unitNumber, setUnitNumber] = useState(initialUnitNumber);
    const [search, setSearch] = useState(initialQuery);
    const [appliedSearch, setAppliedSearch] = useState(initialQuery);
    const [difficulty, setDifficulty] = useState(initialDifficulty);
    const [marks, setMarks] = useState(initialMarks);
    const [sort, setSort] = useState(initialSort);
    const [needsRevision, setNeedsRevision] = useState(initialNeedsRevision);
    const [data, setData] = useState(EMPTY_DATA);
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [attempt, setAttempt] = useState(0);
    const [quizIndex, setQuizIndex] = useState(0);
    const [answerRevealed, setAnswerRevealed] = useState(false);
    const [savingAction, setSavingAction] = useState('');
    const canTrackRevision = hasPermission(session?.user, 'canUseStudentFeatures');

    useEffect(() => {
        const timer = setTimeout(() => {
            const query = search.trim();
            if (query !== appliedSearch) {
                setAppliedSearch(query);
                setPage(1);
                setLoading(true);
            }
        }, SEARCH_DEBOUNCE_MS);
        return () => clearTimeout(timer);
    }, [search, appliedSearch]);

    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        for (const key of EXAM_PREP_QUERY_PARAMS) params.delete(key);
        if (appliedSearch) params.set('q', appliedSearch);
        params.set('course', course);
        if (unitNumber) params.set('unit', unitNumber);
        if (difficulty) params.set('difficulty', difficulty);
        if (marks) params.set('marks', marks);
        params.set('sort', sort);
        if (needsRevision) params.set('needsRevision', '1');
        else params.delete('needsRevision');
        const query = params.toString();
        const nextUrl = `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`;
        window.history.replaceState(null, '', nextUrl);
    }, [appliedSearch, course, unitNumber, difficulty, marks, sort, needsRevision]);

    useEffect(() => {
        let active = true;
        const params = new URLSearchParams({ page: String(page), sort });
        if (course) params.set('course', course);
        if (unitNumber) params.set('unit', unitNumber);
        if (difficulty) params.set('difficulty', difficulty);
        if (marks) params.set('marks', marks);
        if (appliedSearch) params.set('q', appliedSearch);
        if (needsRevision) params.set('needsRevision', '1');
        fetchWithTimeout(`/api/knowledge/exam-prep?${params}`)
            .then(async (response) => {
                const result = await response.json().catch(() => ({}));
                if (!response.ok) throw new Error(result.msg || 'Could not load exam-prep answers.');
                if (active) {
                    setData(result);
                    setError('');
                }
            })
            .catch((loadError) => { if (active) setError(loadError.message); })
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, [course, unitNumber, difficulty, marks, appliedSearch, needsRevision, sort, page, attempt]);

    function updateCourse(value) {
        setLoading(true);
        setCourse(value);
        setUnitNumber('');
        setPage(1);
        setQuizIndex(0);
        setAnswerRevealed(false);
    }

    function updateUnit(value) {
        setLoading(true);
        if (!value) {
            setUnitNumber('');
            setPage(1);
            return;
        }
        const [courseCode, selectedUnit = ''] = value.split(':');
        setCourse(courseCode);
        setUnitNumber(selectedUnit);
        setPage(1);
        setQuizIndex(0);
        setAnswerRevealed(false);
    }

    function updateLocalProgress(courseCode, selectedUnit, updater) {
        setData((current) => ({
            ...current,
            units: current.units.map((unit) => unit.courseCode === courseCode && unit.unitNumber === selectedUnit
                ? { ...unit, progress: updater(unit.progress) }
                : unit),
        }));
    }

    async function saveRevisionAction(payload) {
        const response = await fetchWithTimeout('/api/knowledge/revision-progress', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.msg || 'Could not save revision progress.');
        return result;
    }

    async function toggleUnitRevised(unit) {
        const nextRevised = !unit.progress.isRevised;
        const before = unit.progress;
        setError('');
        setSavingAction(`unit:${unit.courseCode}:${unit.unitNumber}`);
        updateLocalProgress(unit.courseCode, unit.unitNumber, (progress) => ({
            ...progress,
            isRevised: nextRevised,
            percent: nextRevised ? 100 : progress.total ? Math.round((progress.reviewedCount / progress.total) * 100) : 0,
        }));
        try {
            await saveRevisionAction({ action: 'markUnit', course: unit.courseCode, unitNumber: unit.unitNumber, revised: nextRevised });
        } catch (saveError) {
            updateLocalProgress(unit.courseCode, unit.unitNumber, () => before);
            setError(saveError.message);
        } finally {
            setSavingAction('');
        }
    }

    function updateReviewStatus(entryId, status) {
        const update = (items) => items.map((item) => item._id === entryId ? { ...item, reviewStatus: status } : item);
        setData((current) => ({ ...current, items: update(current.items), quizItems: update(current.quizItems) }));
    }

    async function rateQuizQuestion(status) {
        const question = data.quizItems[quizIndex % Math.max(data.quizItems.length, 1)];
        if (!question) return;
        const oldStatus = question.reviewStatus;
        const unit = data.units.find((item) => item.courseCode === question.course && item.unitNumber === question.unitNumber);
        const delta = status === 'KNOWN' ? (oldStatus === 'KNOWN' ? 0 : 1) : (oldStatus === 'KNOWN' ? -1 : 0);
        setError('');
        setSavingAction(`question:${question._id}`);
        updateReviewStatus(question._id, status);
        if (unit && delta) {
            updateLocalProgress(unit.courseCode, unit.unitNumber, (progress) => {
                const reviewedCount = Math.max(0, Math.min(progress.total, progress.reviewedCount + delta));
                return { ...progress, reviewedCount, percent: progress.isRevised ? 100 : progress.total ? Math.round((reviewedCount / progress.total) * 100) : 0 };
            });
        }
        try {
            await saveRevisionAction({ action: 'reviewQuestion', entryId: question._id, status });
            setQuizIndex((index) => (index + 1) % data.quizItems.length);
            setAnswerRevealed(false);
            setLoading(true);
            setAttempt((value) => value + 1);
        } catch (saveError) {
            setError(saveError.message);
            setLoading(true);
            setAttempt((value) => value + 1);
        } finally {
            setSavingAction('');
        }
    }

    function submitSearch(event) {
        event.preventDefault();
        const query = search.trim();
        if (query !== appliedSearch) {
            setLoading(true);
            setAppliedSearch(query);
            setPage(1);
        }
    }

    const quizEntry = data.quizItems.length ? data.quizItems[quizIndex % data.quizItems.length] : null;
    const quizUnit = data.units.find((unit) => unit.courseCode === data.quizCourse && unit.unitNumber === data.quizUnitNumber);
    const selectedUnitValue = unitNumber ? `${course}:${unitNumber}` : '';
    const totalPages = data.pagination?.pages || 0;
    const selectedUnit = data.units.find((unit) => unit.courseCode === course && String(unit.unitNumber) === unitNumber);
    const activeFilters = [
        appliedSearch && `Search: ${appliedSearch}`,
        course && `Course: ${course}`,
        unitNumber && `Unit ${selectedUnit?.unitNumber ?? unitNumber}`,
        difficulty && `Difficulty: ${difficulty}`,
        marks && `Marks: ${marks}`,
        needsRevision && 'Needs revision',
    ].filter(Boolean);

    function clearFilters() {
        setLoading(true);
        setSearch('');
        setAppliedSearch('');
        setCourse('');
        setUnitNumber('');
        setDifficulty('');
        setMarks('');
        setSort(DEFAULT_SORT);
        setNeedsRevision(false);
        setPage(1);
    }

    function retryLoad() {
        setLoading(true);
        setAttempt((value) => value + 1);
    }

    return <div className="exam-prep-page mx-auto max-w-6xl space-y-7 px-4 py-7 sm:px-6 lg:px-8">
        <header className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-3xl"><p className="text-xs font-bold uppercase tracking-[0.16em] text-pencil">Exam preparation</p><h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">Your revision desk</h1><p className="mt-2 text-sm leading-6 text-graphite">Review verified answers, track what you know, and build a print-ready pack for the next study session.</p></div>
            {course && <Link className="btn-quiet" href={`/knowledge/revision-pack?course=${encodeURIComponent(course)}`}>Course revision pack</Link>}
        </header>

        <section className="card p-4 sm:p-5" aria-label="Exam preparation filters">
            <div className="grid min-w-0 gap-3 md:grid-cols-2 xl:grid-cols-[minmax(12rem,1fr)_minmax(15rem,1.35fr)_minmax(18rem,1.8fr)]">
                <label className="min-w-0 text-sm font-semibold">Course<select className="field mt-1.5 min-w-0 w-full whitespace-normal" value={course} onChange={(event) => updateCourse(event.target.value)}><option value="">All courses</option>{data.courses.map((item) => <option key={item.code} value={item.code}>{item.code} · {item.title}</option>)}</select></label>
                <label className="min-w-0 text-sm font-semibold">Unit<select className="field mt-1.5 min-w-0 w-full whitespace-normal" value={selectedUnitValue} onChange={(event) => updateUnit(event.target.value)}><option value="">All units</option>{data.units.map((unit) => <option key={`${unit.courseCode}:${unit.unitNumber}`} value={`${unit.courseCode}:${unit.unitNumber}`}>{courseUnitLabel(unit, Boolean(course))}</option>)}</select></label>
                <form className="flex min-w-0 items-end gap-2" onSubmit={submitSearch}><label className="min-w-0 flex-1 text-sm font-semibold">Search questions<input className="field mt-1.5 w-full" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search a topic or question" /></label>{search && <button type="button" className="btn-quiet shrink-0" aria-label="Clear search" onClick={() => { setSearch(''); setAppliedSearch(''); setPage(1); }}>Clear</button>}<button type="submit" className="btn-primary shrink-0">Search</button></form>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-3">
                <p className="text-sm text-graphite" aria-live="polite">
                    {unitNumber ? `Searching ${selectedUnit ? `Unit ${selectedUnit.unitNumber}` : `Unit ${unitNumber}`} only` : 'Searching all units'}
                    {data.pagination && ` · ${data.pagination.total} ${data.pagination.total === 1 ? 'match' : 'matches'}`}
                </p>
                {activeFilters.length > 0 && <button type="button" className="btn-quiet" onClick={clearFilters}>Reset filters</button>}
            </div>
        </section>

        {error && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-margin/30 bg-margin/10 p-4"><p role="alert" className="text-sm text-margin">{error}</p><button type="button" className="btn-quiet" onClick={retryLoad}>Try again</button></div>}

        <section aria-labelledby="course-units-heading">
            <div className="mb-3 flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-pencil">Course outline</p><h2 id="course-units-heading" className="mt-1 text-xl font-bold">Units and revision progress</h2></div><p className="text-xs text-graphite">Progress is saved to your account.</p></div>
            {loading && !data.units.length ? <div className="card divide-y divide-rule" aria-label="Loading units">{[1, 2, 3].map((item) => <div key={item} className="h-28 animate-pulse bg-paper" />)}</div> : data.units.length ? <ul className="card divide-y divide-rule">{data.units.map((unit) => <li key={`${unit.courseCode}:${unit.unitNumber ?? 'unassigned'}`} className="grid gap-4 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-5">
                <div className="min-w-0"><p className="text-xs font-bold uppercase tracking-wide text-pencil">{unit.courseCode} · {unit.unitNumber == null ? 'Unassigned' : `Unit ${unit.unitNumber}`}</p><h3 className="mt-1 font-bold leading-snug">{unit.title}</h3><p className="mt-1 text-xs text-graphite">{unit.verifiedCount} verified {unit.verifiedCount === 1 ? 'answer' : 'answers'} · {unit.progress.isRevised ? 'marked as revised' : `${unit.progress.reviewedCount} marked as known`}</p><div className="mt-3 flex items-center gap-3"><div className="h-2 min-w-24 flex-1 overflow-hidden rounded-full bg-paper" role="progressbar" aria-label={`${unit.title} revision progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={unit.progress.percent}><div className="h-full rounded-full bg-verified transition-[width] duration-300" style={{ width: `${unit.progress.percent}%` }} /></div><span className="w-10 text-right text-xs font-semibold text-graphite">{unit.progress.percent}%</span></div></div>
                <div className="flex flex-wrap items-center gap-2 sm:justify-end">{unit.resources.map((resource) => <a key={`${resource.type}:${resource.url}`} className="btn-quiet" href={resource.url} target="_blank" rel="noreferrer">{resource.title} ↗</a>)}{unit.unitNumber != null && <Link className="btn-quiet" href={`/knowledge/revision-pack?course=${encodeURIComponent(unit.courseCode)}&unitNumber=${unit.unitNumber}`}>Revision pack</Link>}{canTrackRevision && unit.unitNumber != null && <button type="button" className={unit.progress.isRevised ? 'btn-primary' : 'btn-quiet'} aria-pressed={unit.progress.isRevised} disabled={savingAction === `unit:${unit.courseCode}:${unit.unitNumber}`} onClick={() => toggleUnitRevised(unit)}>{unit.progress.isRevised ? 'Revised' : 'Mark as revised'}</button>}</div>
            </li>)}</ul> : <p className="card p-5 text-sm text-graphite">No course units are available for this selection yet.</p>}
        </section>

        <section className="card p-5 sm:p-6" aria-labelledby="quick-quiz-heading">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-pencil">Active recall</p><h2 id="quick-quiz-heading" className="mt-1 text-xl font-bold">Quick quiz{quizUnit ? ` · Unit ${quizUnit.unitNumber}` : ''}</h2>{quizUnit && <p className="mt-1 text-sm text-graphite">{quizUnit.title}</p>}</div>{quizEntry && <button type="button" className="btn-quiet" onClick={() => { setQuizIndex((index) => (index + 1) % data.quizItems.length); setAnswerRevealed(false); }}>Next question</button>}</div>
            {loading && !quizEntry ? <div className="mt-5 h-24 animate-pulse rounded-lg bg-paper" aria-label="Loading quiz question" /> : quizEntry ? <div className="mt-5 border-t border-rule pt-4"><p className="text-xs font-semibold uppercase tracking-wide text-graphite">{quizEntry.topic}{quizEntry.difficulty ? ` · ${quizEntry.difficulty}` : ''}</p><h3 className="mt-2 text-lg font-bold leading-snug">{quizEntry.question}</h3>{answerRevealed ? <div className="mt-4 rounded-lg bg-paper p-4"><p className="text-xs font-bold uppercase tracking-wide text-graphite">Verified answer</p><p className="mt-2 whitespace-pre-wrap text-sm leading-6">{quizEntry.answerContent}</p></div> : <button type="button" className="btn-primary mt-4" onClick={() => setAnswerRevealed(true)}>Reveal answer</button>}{answerRevealed && canTrackRevision && <div className="mt-4 flex flex-wrap gap-2"><button type="button" className="btn-primary" disabled={Boolean(savingAction)} onClick={() => rateQuizQuestion('KNOWN')}>I knew it</button><button type="button" className="btn-quiet" disabled={Boolean(savingAction)} onClick={() => rateQuizQuestion('NEEDS_REVISION')}>Need to revise</button></div>}</div> : <p className="mt-5 rounded-lg bg-paper p-4 text-sm text-graphite">No quiz questions are available for this unit yet.</p>}
        </section>

        <section aria-labelledby="most-asked-heading">
            <div className="mb-3"><p className="text-xs font-bold uppercase tracking-[0.14em] text-pencil">Verified knowledge</p><h2 id="most-asked-heading" className="mt-1 text-xl font-bold">Most asked</h2></div>
            <div className="mb-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <label className="text-xs font-semibold">Difficulty<select className="field mt-1 text-sm" value={difficulty} onChange={(event) => { setLoading(true); setDifficulty(event.target.value); setPage(1); }}><option value="">All levels</option>{DIFFICULTY_OPTIONS.map((value) => <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>)}</select></label>
                <label className="text-xs font-semibold">Marks<select className="field mt-1 text-sm" value={marks} onChange={(event) => { setLoading(true); setMarks(event.target.value); setPage(1); }}><option value="">All marks</option>{MARK_OPTIONS.map((value) => <option key={value} value={value}>{value} marks</option>)}</select></label>
                <label className="text-xs font-semibold">Sort<select className="field mt-1 text-sm" value={sort} onChange={(event) => { setLoading(true); setSort(event.target.value); setPage(1); }}><option value="mostAsked">Most asked</option><option value="newest">Newest</option><option value="mostHelpful">Most helpful</option></select></label>
                {canTrackRevision && <label className="flex min-h-12 items-center gap-2 self-end rounded-lg border border-rule px-3 text-sm font-semibold"><input type="checkbox" checked={needsRevision} onChange={(event) => { setLoading(true); setNeedsRevision(event.target.checked); setPage(1); }} />Needs revision</label>}
            </div>
            {unitNumber && !loading && !data.items.length && data.otherUnitMatches > 0 && <p className="mb-3 rounded-lg bg-paper p-3 text-sm text-graphite" role="status">{data.otherUnitMatches} matches in other units. <button type="button" className="font-semibold text-pencil underline" onClick={() => { setUnitNumber(''); setPage(1); }}>Search all units</button></p>}
            {loading ? <div className="grid gap-3" aria-label="Loading verified answers">{[1, 2, 3].map((item) => <div key={item} className="card h-36 animate-pulse" />)}</div> : data.items.length ? <ol className="space-y-3">{data.items.map((entry, index) => <li key={entry._id} className="card p-4 sm:p-5"><div className="flex items-start gap-3"><span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-paper text-xs font-bold text-graphite">{(page - 1) * data.pagination.limit + index + 1}</span><div className="min-w-0 flex-1"><p className="text-sm font-semibold leading-6">{entry.question}</p><Link className="mt-1 inline-block text-xs font-semibold text-pencil hover:underline" href={`/knowledge/${entry._id}`}>{entry.title}</Link><div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-graphite"><span>{entry.course} · {entry.unitNumber ? `Unit ${entry.unitNumber}` : 'Unassigned'} · {entry.topic}</span>{entry.difficulty && <span className="rounded-full bg-paper px-2 py-1">{entry.difficulty}</span>}{entry.marks && <span>{entry.marks} marks</span>}<span>{entry.viewCount || 0} views</span><span>{entry.helpfulCount || 0} helpful</span>{entry.reviewStatus === 'NEEDS_REVISION' && <span className="font-semibold text-margin">Needs revision</span>}</div></div></div></li>)}</ol> : <div className="card p-6 text-center"><h3 className="font-bold">No matching questions</h3><p className="mt-2 text-sm text-graphite">{activeFilters.length ? `Active filters: ${activeFilters.join(', ')}.` : 'No verified answers are available for this selection.'} <button type="button" className="font-semibold text-pencil underline" onClick={clearFilters}>Clear filters</button></p></div>}
            {totalPages > 1 && <div className="mt-5 flex items-center justify-between gap-3"><button type="button" className="btn-quiet" disabled={page <= 1 || loading} onClick={() => { setLoading(true); setPage((value) => value - 1); }}>Previous</button><span className="text-sm text-graphite">Page {page} of {totalPages}</span><button type="button" className="btn-quiet" disabled={page >= totalPages || loading} onClick={() => { setLoading(true); setPage((value) => value + 1); }}>Next</button></div>}
        </section>
    </div>;
}
