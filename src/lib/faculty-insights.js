import { FACULTY_INSIGHTS_WEEKS, MIN_VERIFIED_ENTRIES_PER_UNIT } from './faculty-insights-constants.mjs';
import { getModerationStats } from './moderation-stats.js';

function startOfWeek(date) {
    const result = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
    result.setUTCDate(result.getUTCDate() - ((result.getUTCDay() + 6) % 7));
    return result;
}

function formatCourseUnit(course, unitNumber) {
    if (!unitNumber) return 'Unassigned';
    const unit = course.units.find((item) => item.unitNumber === unitNumber);
    return unit ? `Unit ${unitNumber}: ${unit.title}` : `Unit ${unitNumber}`;
}

export function scopeFacultyCourseCodes(assignedCodes, requestedCode = '') {
    const assigned = new Set((assignedCodes || []).map((code) => String(code).toUpperCase()));
    if (requestedCode) {
        const normalized = String(requestedCode).trim().toUpperCase();
        return assigned.has(normalized) ? [normalized] : null;
    }
    return [...assigned];
}

async function getAssignedCourses(user, Course) {
    const assignedCodes = scopeFacultyCourseCodes(user.assignedCourses);
    if (!user._id || !assignedCodes.length) return [];
    return Course.find({
        active: true,
        $and: [
            { $or: [{ assignedFaculty: user._id }, { code: { $in: assignedCodes } }] },
            { $or: [{ assignedFaculty: { $exists: false } }, { assignedFaculty: { $size: 0 } }, { assignedFaculty: user._id }] },
        ],
    }).select('code title department units assignedFaculty').sort({ code: 1 }).lean();
}

function verifiedKnowledgePipeline(courseCodes) {
    return [
        { $match: { course: { $in: courseCodes }, published: { $ne: false }, $or: [{ status: 'ACTIVE' }, { status: { $exists: false } }] } },
        { $lookup: { from: 'answers', localField: 'answer', foreignField: '_id', pipeline: [{ $match: { status: 'VERIFIED', flaggedForReview: { $ne: true } } }, { $project: { _id: 1 } }], as: 'verifiedAnswer' } },
        { $match: { 'verifiedAnswer.0': { $exists: true } } },
        { $lookup: { from: 'doubts', localField: 'doubt', foreignField: '_id', pipeline: [{ $match: { flaggedForReview: { $ne: true }, status: { $nin: ['DUPLICATE', 'REJECTED'] } } }, { $project: { _id: 1 } }], as: 'validDoubt' } },
        { $match: { 'validDoubt.0': { $exists: true } } },
    ];
}

async function getAnswerMetrics({ Answer, courseCodes, now }) {
    const weekStart = startOfWeek(now);
    weekStart.setUTCDate(weekStart.getUTCDate() - (FACULTY_INSIGHTS_WEEKS - 1) * 7);
    const base = [
        { $lookup: { from: 'doubts', localField: 'doubt', foreignField: '_id', pipeline: [{ $project: { course: 1 } }], as: 'scopedDoubt' } },
        { $match: { 'scopedDoubt.course': { $in: courseCodes } } },
    ];
    const [metrics] = await Answer.aggregate([
        { $match: { status: { $in: ['FACULTY_PENDING', 'VERIFIED'] } } },
        ...base,
        { $facet: {
            oldestPending: [
                { $match: { status: 'FACULTY_PENDING' } },
                { $sort: { forwardedAt: 1, submittedAt: 1, createdAt: 1 } },
                { $limit: 1 },
                { $project: { _id: 1, doubt: 1 } },
            ],
            weekly: [
                { $match: { status: 'VERIFIED' } },
                { $unwind: '$moderationHistory' },
                { $match: { 'moderationHistory.action': 'VERIFIED', 'moderationHistory.createdAt': { $gte: weekStart, $lte: now } } },
                { $group: { _id: { $dateTrunc: { date: '$moderationHistory.createdAt', unit: 'week', startOfWeek: 'monday' } }, count: { $sum: 1 } } },
                { $sort: { _id: 1 } },
            ],
        } },
    ]);

    const byWeek = new Map((metrics?.weekly || []).map((item) => [item._id.toISOString().slice(0, 10), item.count]));
    const weeklyActivity = Array.from({ length: FACULTY_INSIGHTS_WEEKS }, (_, index) => {
        const week = new Date(weekStart);
        week.setUTCDate(week.getUTCDate() + index * 7);
        const key = week.toISOString().slice(0, 10);
        return { weekStarting: key, count: byWeek.get(key) || 0 };
    });
    return {
        reviewNext: metrics?.oldestPending?.[0] || null,
        weeklyActivity,
    };
}

export async function getFacultyCourseInsights({ user, Course, Doubt, Answer, Report, KnowledgeEntry, courseCode = '', now = new Date() }) {
    const courses = await getAssignedCourses(user, Course);
    const allCodes = courses.map((course) => course.code);
    const courseByCode = new Map(courses.map((course) => [course.code, course]));
    if (!allCodes.length) {
        return {
            courses: [],
            selectedCourse: null,
            stats: { waitingInQueue: 0, averageReviewHours: null, pastSla: 0, verifiedThisMonth: 0, verifiedThisWeek: 0, openReports: 0, flaggedReports: 0 },
            unanswered: [],
            knowledgeGaps: [],
            mostViewed: [],
            mostFlagged: [],
            weeklyActivity: [],
            reviewNext: null,
        };
    }

    const scopeCodes = scopeFacultyCourseCodes(allCodes, courseCode);
    if (!scopeCodes) return { unauthorized: true };
    const weekStart = startOfWeek(now);
    weekStart.setUTCDate(weekStart.getUTCDate() - (FACULTY_INSIGHTS_WEEKS - 1) * 7);
    const [answerMetrics, stats, unanswered, unitKnowledge, openDoubtsByCourse, entryLeaders] = await Promise.all([
        getAnswerMetrics({ Answer, courseCodes: scopeCodes, now }),
        getModerationStats({ user, Answer, Doubt, Report, courseCode: courseCode || '', now }),
        Doubt.aggregate([
            { $match: { course: { $in: scopeCodes }, status: 'OPEN' } },
            { $sort: { createdAt: 1, _id: 1 } },
            { $limit: 12 },
            { $project: { title: 1, course: 1, topic: 1, unitNumber: 1, createdAt: 1 } },
        ]),
        KnowledgeEntry.aggregate([
            ...verifiedKnowledgePipeline(allCodes),
            { $group: { _id: { course: '$course', unitNumber: '$unitNumber' }, verifiedCount: { $sum: 1 } } },
        ]),
        Doubt.aggregate([
            { $match: { course: { $in: allCodes }, status: 'OPEN' } },
            { $group: { _id: { course: '$course', unitNumber: '$unitNumber' }, openDoubts: { $sum: 1 } } },
        ]),
        KnowledgeEntry.aggregate([
            ...verifiedKnowledgePipeline(scopeCodes),
            { $lookup: { from: 'reports', localField: 'answer', foreignField: 'target', pipeline: [{ $match: { targetType: 'answer', status: 'OPEN' } }, { $project: { _id: 1 } }], as: 'openReports' } },
            { $set: { openReportCount: { $size: '$openReports' } } },
            { $facet: {
                mostViewed: [{ $sort: { viewCount: -1, verifiedAt: -1 } }, { $limit: 5 }, { $project: { title: 1, question: 1, course: 1, unitNumber: 1, viewCount: 1, _id: 1 } }],
                mostFlagged: [{ $match: { openReportCount: { $gt: 0 } } }, { $sort: { openReportCount: -1, verifiedAt: -1 } }, { $limit: 5 }, { $project: { title: 1, question: 1, course: 1, unitNumber: 1, openReportCount: 1, _id: 1 } }],
            } },
        ]),
    ]);

    const verifiedCount = new Map(unitKnowledge.map((item) => [`${item._id.course}:${item._id.unitNumber || 0}`, item.verifiedCount]));
    const openDoubtCount = new Map(openDoubtsByCourse.map((item) => [`${item._id.course}:${item._id.unitNumber || 0}`, item.openDoubts]));
    const courseSummaries = courses.map((course) => ({
        code: course.code,
        title: course.title,
        units: course.units.map((unit) => ({
            ...unit,
            verifiedEntries: verifiedCount.get(`${course.code}:${unit.unitNumber}`) || 0,
            openDoubts: openDoubtCount.get(`${course.code}:${unit.unitNumber}`) || 0,
        })),
        openDoubts: openDoubtsByCourse.filter((item) => item._id.course === course.code).reduce((sum, item) => sum + item.openDoubts, 0),
    }));
    const knowledgeGaps = courses.filter((course) => scopeCodes.includes(course.code)).flatMap((course) => course.units
        .map((unit) => ({
            course: course.code,
            courseTitle: course.title,
            unitNumber: unit.unitNumber,
            unitTitle: unit.title,
            verifiedEntries: verifiedCount.get(`${course.code}:${unit.unitNumber}`) || 0,
        }))
        .filter((unit) => unit.verifiedEntries < MIN_VERIFIED_ENTRIES_PER_UNIT));
    const enrichEntries = (items) => items.map((item) => ({
        ...item,
        courseTitle: courseByCode.get(item.course)?.title || item.course,
        unitTitle: formatCourseUnit(courseByCode.get(item.course), item.unitNumber),
    }));

    return {
        courses: courseSummaries,
        selectedCourse: courseCode ? scopeCodes[0] : null,
        stats: {
            waitingInQueue: stats.pendingReviews,
            averageReviewHours: stats.averageReviewHours,
            pastSla: stats.pastSla,
            verifiedThisMonth: stats.verifiedThisMonth,
            verifiedThisWeek: stats.verifiedThisWeek,
            openReports: stats.openReports,
            flaggedReports: stats.flaggedReports,
        },
        unanswered: unanswered.map((item) => ({
            ...item,
            courseTitle: courseByCode.get(item.course)?.title || item.course,
            unitTitle: formatCourseUnit(courseByCode.get(item.course), item.unitNumber),
        })),
        knowledgeGaps,
        mostViewed: enrichEntries(entryLeaders[0]?.mostViewed || []),
        mostFlagged: enrichEntries(entryLeaders[0]?.mostFlagged || []),
        weeklyActivity: answerMetrics.weeklyActivity,
        reviewNext: answerMetrics.reviewNext,
        minimumVerifiedEntries: MIN_VERIFIED_ENTRIES_PER_UNIT,
        weeks: FACULTY_INSIGHTS_WEEKS,
        weekStart: weekStart.toISOString(),
    };
}
