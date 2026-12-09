import Link from 'next/link';
import { redirect } from 'next/navigation';
import connectDB from '@/lib/db';
import { listActiveCourses } from '@/lib/course-service';
import { requirePageAccess } from '@/lib/page-access';
import KnowledgeEntry from '@/models/KnowledgeEntry';
import PrintPageButton from '@/components/PrintPageButton';
import MarkdownContent from '@/components/MarkdownContent';

export const metadata = { title: 'Printable revision pack' };

async function getRevisionEntries(course, unitNumber) {
    const match = { course, published: { $ne: false }, $or: [{ status: 'ACTIVE' }, { status: { $exists: false } }] };
    if (unitNumber) match.unitNumber = unitNumber;
    return KnowledgeEntry.aggregate([
        { $match: match },
        { $lookup: { from: 'answers', localField: 'answer', foreignField: '_id', as: 'answerRecord' } },
        { $match: { 'answerRecord.status': 'VERIFIED', 'answerRecord.flaggedForReview': { $ne: true } } },
        { $lookup: { from: 'doubts', localField: 'doubt', foreignField: '_id', as: 'doubtRecord' } },
        { $match: { 'doubtRecord.flaggedForReview': { $ne: true }, 'doubtRecord.status': { $nin: ['DUPLICATE', 'REJECTED'] } } },
        { $sort: { unitNumber: 1, topic: 1, verifiedAt: -1 } },
        { $project: { title: 1, topic: 1, unitNumber: 1, question: 1, answerContent: 1, tags: 1, difficulty: 1, marks: 1 } },
    ]);
}

function RevisionUnitSection({ unit, entries }) {
    const unitLabel = unit.unitNumber == null ? 'Unassigned' : `Unit ${unit.unitNumber}`;
    const headingId = `unit-${unit.unitNumber ?? 'unassigned'}-heading`;
    return <section aria-labelledby={headingId}>
        <div className="mb-3 border-b border-rule pb-3"><p className="text-xs font-bold uppercase tracking-wide text-pencil">{unitLabel}</p><h2 id={headingId} className="mt-1 text-xl font-bold">{unit.title}</h2></div>
        <ol className="space-y-4">{entries.map((entry, index) => <li key={entry._id} className="revision-answer card p-5 sm:p-7">
            <p className="text-xs font-bold uppercase tracking-wide text-pencil">Question {index + 1} · {entry.topic}{entry.difficulty ? ` · ${entry.difficulty}` : ''}{entry.marks ? ` · ${entry.marks} marks` : ''}</p>
            <h3 className="mt-2 text-lg font-bold">{entry.title}</h3>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-6"><strong>Question:</strong> {entry.question}</p>
            <div className="mt-4 border-t border-rule pt-4"><p className="text-xs font-bold uppercase tracking-wide text-graphite">Verified explanation</p><MarkdownContent className="mt-2 text-sm leading-6">{entry.answerContent}</MarkdownContent></div>
            {entry.tags?.length > 0 && <p className="mt-4 text-xs text-graphite">Topics: {entry.tags.join(', ')}</p>}
        </li>)}</ol>
    </section>;
}

export default async function RevisionPackPage({ searchParams }) {
    const { error, status } = await requirePageAccess('/knowledge/revision-pack');
    if (error) redirect(status === 401 ? '/login' : '/access-denied');
    await connectDB();
    const courses = await listActiveCourses();
    const params = await searchParams;
    const requestedCourse = typeof params?.course === 'string' ? params.course.trim().toUpperCase() : '';
    const rawUnit = typeof params?.unitNumber === 'string' ? params.unitNumber.trim() : '';
    const compositeUnit = rawUnit.match(/^([A-Z0-9-]{2,20}):(\d{1,2})$/i);
    const courseCode = requestedCourse || compositeUnit?.[1]?.toUpperCase() || '';
    const unitValue = compositeUnit?.[2] || rawUnit;
    const course = courses.find((item) => item.code === courseCode);
    const unitNumber = /^\d{1,2}$/.test(unitValue) ? Number(unitValue) : null;
    const unit = unitNumber ? course?.units.find((item) => item.unitNumber === unitNumber) : null;
    const invalidCourse = Boolean(courseCode && !course);
    const invalidUnit = Boolean(unitValue && (!unitNumber || !unit));
    const entries = course && !invalidUnit ? await getRevisionEntries(courseCode, unitNumber) : [];
    const entriesByUnit = course && !unitNumber
        ? [
            ...course.units.map((item) => ({ unit: item, entries: entries.filter((entry) => entry.unitNumber === item.unitNumber) })).filter((group) => group.entries.length),
            ...(entries.some((entry) => !entry.unitNumber) ? [{ unit: { unitNumber: null, title: 'Unassigned' }, entries: entries.filter((entry) => !entry.unitNumber) }] : []),
        ]
        : unit && entries.length ? [{ unit, entries }] : [];
    const unitOptions = course
        ? course.units.map((item) => ({ courseCode: course.code, ...item }))
        : courses.flatMap((item) => item.units.map((unitItem) => ({ courseCode: item.code, ...unitItem })));

    return <div className="revision-pack mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:py-12">
        <div className="print-hide mb-6 flex flex-wrap items-center justify-between gap-3"><Link href="/knowledge/exam-prep" className="text-sm font-semibold text-pencil hover:underline">Back to exam preparation</Link>{course && !invalidUnit && <PrintPageButton />}</div>
        <header className="mb-7 border-b border-rule pb-5"><p className="text-xs font-bold uppercase tracking-[0.16em] text-pencil">unStuck · verified revision pack</p><h1 className="mt-2 text-3xl font-bold tracking-tight">{course && !invalidUnit ? unit ? `${course.title} · Unit ${unit.unitNumber}` : `${course.title} · Full course` : 'Build a revision pack'}</h1><p className="mt-2 text-sm text-graphite">{course && !invalidUnit ? unit ? `${unit.title} · ${entries.length} verified ${entries.length === 1 ? 'answer' : 'answers'}` : `${entries.length} verified ${entries.length === 1 ? 'answer' : 'answers'} across ${course.units.length} units` : 'Choose a course and optionally a unit to print its verified questions and explanations.'}</p></header>
        {!course && <form method="get" action="/knowledge/revision-pack" className="print-hide card grid gap-4 p-5 sm:grid-cols-2">
            <label className="text-sm font-semibold">Course<select name="course" className="field mt-1.5" required defaultValue={courseCode}><option value="" disabled>Choose a course</option>{courses.map((item) => <option key={item.code} value={item.code}>{item.code} · {item.title}</option>)}</select></label>
            <label className="text-sm font-semibold">Unit<select name="unitNumber" className="field mt-1.5" defaultValue=""><option value="">Whole course</option>{unitOptions.map((item) => <option key={`${item.courseCode}:${item.unitNumber}`} value={`${item.courseCode}:${item.unitNumber}`}>{item.courseCode} · Unit {item.unitNumber} — {item.title}</option>)}</select></label>
            <button className="btn-primary sm:col-span-2">Open revision pack</button>
        </form>}
        {invalidCourse && <p role="alert" className="rounded-lg bg-margin/10 p-3 text-sm text-margin">Choose a valid course to create a revision pack.</p>}
        {course && <form method="get" action="/knowledge/revision-pack" className="print-hide card mb-5 grid gap-3 p-4 sm:grid-cols-[1fr_1.5fr_auto] sm:items-end">
            <label className="text-sm font-semibold">Course<select name="course" className="field mt-1.5" defaultValue={course.code}><option value="" disabled>Choose a course</option>{courses.map((item) => <option key={item.code} value={item.code}>{item.code} · {item.title}</option>)}</select></label>
            <label className="text-sm font-semibold">Pack scope<select name="unitNumber" className="field mt-1.5" defaultValue={unit ? `${course.code}:${unit.unitNumber}` : ''}><option value="">Whole course</option>{unitOptions.map((item) => <option key={`${item.courseCode}:${item.unitNumber}`} value={`${item.courseCode}:${item.unitNumber}`}>{item.courseCode} · Unit {item.unitNumber} — {item.title}</option>)}</select></label>
            <button className="btn-primary">Update pack</button>
        </form>}
        {invalidUnit && <p role="alert" className="mb-4 rounded-lg bg-margin/10 p-3 text-sm text-margin">That unit is not part of the selected course. Choose a valid course unit.</p>}
        {course && !invalidUnit && entries.length === 0 && <section className="card p-6"><h2 className="font-bold">No verified answers in this pack yet</h2><p className="mt-2 text-sm text-graphite">Try another unit or come back after more answers are verified.</p></section>}
        {entriesByUnit.length > 0 && <div className="space-y-7">{entriesByUnit.map(({ unit: unitInfo, entries: unitEntries }) => <RevisionUnitSection key={unitInfo.unitNumber ?? 'unassigned'} unit={unitInfo} entries={unitEntries} />)}</div>}
        <footer className="print-hide mt-8 border-t border-rule pt-4 text-xs text-graphite">Only currently verified and published explanations are included. Use the browser print dialog to save this pack as a PDF.</footer>
    </div>;
}
