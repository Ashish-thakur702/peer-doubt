import { withApiErrors } from '@/lib/api-errors';
import mongoose from 'mongoose';
import connectDB from '@/lib/db';
import KnowledgeReview from '@/models/KnowledgeReview';
import KnowledgeUnitProgress from '@/models/KnowledgeUnitProgress';
import { getExamPrepEntries, getExamPrepQuizEntries, getExamPrepUnitCounts } from '@/lib/knowledge-service';
import { EXAM_PREP_PAGE_SIZE } from '@/lib/knowledge-constants';
import { listActiveCourses } from '@/lib/course-service';
import { requirePermission } from '@/lib/session';
import { parsePagination } from '@/lib/moderation';
import { buildKnowledgeSearchFilter, normalizeExamPrepUnit } from '@/lib/knowledge-search.mjs';

const DIFFICULTIES = new Set(['easy', 'medium', 'hard']);
const MARK_VALUES = new Set([2, 5, 10]);
const SORT_MODES = new Set(['mostAsked', 'newest', 'mostHelpful']);
const ACTIVE_ENTRY_STATUS = { published: { $ne: false }, $or: [{ status: 'ACTIVE' }, { status: { $exists: false } }] };

async function handleGET(request) {
    const { session, error, status } = await requirePermission('canBrowseKnowledge');
    if (error) return Response.json({ msg: error }, { status });
    await connectDB();

    const params = new URL(request.url).searchParams;
    const courseCode = params.get('course')?.trim().toUpperCase() || '';
    const unitValue = normalizeExamPrepUnit(params.get('unit') || params.get('unitNumber'));
    const unassignedUnit = unitValue === 'unassigned';
    const difficulty = params.get('difficulty')?.trim().toLowerCase() || '';
    const marksValue = params.get('marks')?.trim() || '';
    const query = params.get('q')?.trim().slice(0, 100) || '';
    const sortMode = params.get('sort') || 'mostAsked';
    const needsRevision = ['1', 'true'].includes(params.get('needsRevision')?.toLowerCase() || '');
    if (unitValue && !unassignedUnit && (!/^\d{1,2}$/.test(unitValue) || Number(unitValue) < 1)) {
        return Response.json({ msg: 'Choose a valid unit.' }, { status: 400 });
    }
    if (difficulty && !DIFFICULTIES.has(difficulty)) return Response.json({ msg: 'Choose a valid difficulty.' }, { status: 400 });
    if (marksValue && !MARK_VALUES.has(Number(marksValue))) return Response.json({ msg: 'Choose valid marks.' }, { status: 400 });
    if (!SORT_MODES.has(sortMode)) return Response.json({ msg: 'Choose a valid sort order.' }, { status: 400 });

    const courses = await listActiveCourses();
    const course = courseCode ? courses.find((item) => item.code === courseCode) : null;
    if (courseCode && !course) return Response.json({ msg: 'Choose a valid course.' }, { status: 400 });
    if (unitValue && !unassignedUnit && course && !course.units.some((unit) => unit.unitNumber === Number(unitValue))) {
        return Response.json({ msg: 'Choose a valid unit for this course.' }, { status: 400 });
    }

    const { page, skip } = parsePagination(params);
    const sharedConditions = [ACTIVE_ENTRY_STATUS];
    if (courseCode) sharedConditions.push({ course: courseCode });
    if (difficulty) sharedConditions.push({ difficulty });
    if (marksValue) sharedConditions.push({ marks: Number(marksValue) });
    if (query) sharedConditions.push(buildKnowledgeSearchFilter(query));
    const conditions = [...sharedConditions];
    if (unassignedUnit) conditions.push({ $or: [{ unitNumber: { $exists: false } }, { unitNumber: null }] });
    else if (unitValue) conditions.push({ unitNumber: Number(unitValue) });

    const userId = session.user.id;
    let broaderReviewIds;
    if (needsRevision) {
        const reviewFilter = { user: userId, status: 'NEEDS_REVISION' };
        if (courseCode) reviewFilter.course = courseCode;
        const [reviews, broaderReviews] = await Promise.all([
            KnowledgeReview.find({
                ...reviewFilter,
                ...(unitValue && !unassignedUnit ? { unitNumber: Number(unitValue) } : {}),
            }).select('entry').lean(),
            unitValue ? KnowledgeReview.find(reviewFilter).select('entry').lean() : Promise.resolve([]),
        ]);
        broaderReviewIds = broaderReviews.map(({ entry }) => entry);
        conditions.push({ _id: { $in: reviews.map(({ entry }) => entry) } });
    }
    const match = { $and: conditions };
    const unitMatch = courseCode ? { course: courseCode } : {};
    const progressCourseCodes = courses.map(({ code }) => code);
    const [{ items: rawItems, total }, unitCounts, progressRecords, knownCounts] = await Promise.all([
        getExamPrepEntries({ match, skip, limit: EXAM_PREP_PAGE_SIZE, sortMode }),
        getExamPrepUnitCounts({ ...ACTIVE_ENTRY_STATUS, ...unitMatch }),
        KnowledgeUnitProgress.find({ user: userId, course: { $in: progressCourseCodes } }).select('course unitNumber isRevised').lean(),
        KnowledgeReview.aggregate([
            { $match: { user: new mongoose.Types.ObjectId(userId), status: 'KNOWN', ...(courseCode ? { course: courseCode } : {}) } },
            { $group: { _id: { course: '$course', unitNumber: '$unitNumber' }, reviewedCount: { $sum: 1 } } },
        ]),
    ]);
    const otherUnitMatches = unitValue && !total
        ? (await getExamPrepEntries({
            match: { $and: [
                ...sharedConditions,
                ...(needsRevision ? [{ _id: { $in: broaderReviewIds || [] } }] : []),
            ] },
            skip: 0,
            limit: 1,
            sortMode,
        })).total
        : 0;
    const coursesInView = course ? [course] : courses;
    const countMap = new Map(unitCounts.map((item) => [`${item.courseCode}:${item.unitNumber}`, item.verifiedCount]));
    const progressMap = new Map(progressRecords.map((item) => [`${item.course}:${item.unitNumber}`, item.isRevised]));
    const knownMap = new Map(knownCounts.map((item) => [`${item._id.course}:${item._id.unitNumber}`, item.reviewedCount]));
    const units = coursesInView.flatMap((item) => {
        const assigned = item.units.map((unit) => {
            const key = `${item.code}:${unit.unitNumber}`;
            const verifiedCount = countMap.get(key) || 0;
            const reviewedCount = knownMap.get(key) || 0;
            const isRevised = Boolean(progressMap.get(key));
            const percent = isRevised ? 100 : verifiedCount ? Math.min(100, Math.round((reviewedCount / verifiedCount) * 100)) : 0;
            return {
                courseCode: item.code,
                unitNumber: unit.unitNumber,
                title: unit.title,
                topics: unit.topics,
                resources: unit.resources || [],
                verifiedCount,
                progress: { isRevised, reviewedCount, total: verifiedCount, percent },
            };
        });
        const unassignedCount = countMap.get(`${item.code}:null`) || 0;
        return unassignedCount ? [...assigned, {
            courseCode: item.code,
            unitNumber: null,
            title: 'Unassigned',
            topics: [],
            resources: [],
            verifiedCount: unassignedCount,
            progress: { isRevised: false, reviewedCount: 0, total: unassignedCount, percent: 0 },
        }] : assigned;
    });
    const selectedUnit = unassignedUnit ? null : Number(unitValue) || units.find((unit) => unit.unitNumber != null)?.unitNumber;
    const quizCourse = courseCode || units[0]?.courseCode;
    const quizItems = quizCourse && selectedUnit
        ? await getExamPrepQuizEntries({ courseCode: quizCourse, unitNumber: selectedUnit })
        : [];
    const reviewEntryIds = [...new Set([...rawItems, ...quizItems].map((item) => item._id.toString()))];
    const reviewRecords = reviewEntryIds.length
        ? await KnowledgeReview.find({ user: userId, entry: { $in: reviewEntryIds } }).select('entry status').lean()
        : [];
    const reviewStatusByEntry = new Map(reviewRecords.map(({ entry, status: reviewStatus }) => [entry.toString(), reviewStatus]));
    const items = rawItems.map((item) => ({ ...item, reviewStatus: reviewStatusByEntry.get(item._id.toString()) || null }));
    const quizItemsWithStatus = quizItems.map((item) => ({ ...item, reviewStatus: reviewStatusByEntry.get(item._id.toString()) || null }));
    const limit = EXAM_PREP_PAGE_SIZE;

    return Response.json({
        items,
        quizItems: quizItemsWithStatus,
        quizCourse,
        quizUnitNumber: selectedUnit || null,
        otherUnitMatches,
        courses: courses.map(({ code, title }) => ({ code, title })),
        units,
        pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    }, { headers: { 'Cache-Control': 'private, no-store' } });
}

export const GET = withApiErrors(handleGET, { route: '/api/knowledge/exam-prep', method: 'GET' });
