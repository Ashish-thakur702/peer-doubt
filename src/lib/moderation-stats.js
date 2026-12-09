import { getModerationDoubtIds, getModerationReportFilter } from './auth/scope.mjs';
import { hasPermission } from './auth/roles.mjs';
import { getOpenVerifiedAnswerReportSummary } from './flagged-report-service.mjs';
import { MODERATION_SLA_TARGET_MS } from './moderation-constants.js';
import { validReviewTimingStages } from './review-timing.mjs';

const FACULTY_PENDING_STATUSES = ['FACULTY_PENDING'];
const FIRST_LEVEL_PENDING_STATUSES = ['PENDING', 'SUBMITTED', 'PENDING_REVIEW', 'ACCEPTED'];
const ALL_PENDING_STATUSES = [...FIRST_LEVEL_PENDING_STATUSES, ...FACULTY_PENDING_STATUSES];

function count(value) {
    return Number.isSafeInteger(value) && value > 0 ? value : 0;
}

export async function getModerationStats({ user, Answer, Doubt, Report, courseCode = '', now = new Date() }) {
    const scopedUser = courseCode ? { ...user, assignedCourses: [courseCode] } : user;
    const doubtIds = await getModerationDoubtIds(scopedUser, Doubt);
    const doubtFilter = doubtIds === null ? {} : { doubt: { $in: doubtIds } };
    const reportFilter = await getModerationReportFilter(scopedUser, { Doubt, Answer });
    const isAdmin = hasPermission(user, 'canManageUsers');
    const pendingStatuses = isAdmin
        ? ALL_PENDING_STATUSES
        : hasPermission(user, 'canVerifyAnswer') ? FACULTY_PENDING_STATUSES : FIRST_LEVEL_PENDING_STATUSES;
    const since = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const slaCutoff = new Date(now.getTime() - MODERATION_SLA_TARGET_MS);

    const [openReports, pendingReviews, verifiedThisWeek, verifiedThisMonth, verifiedAnswers, pastSla, verification, reportSummary, resolvedReports] = await Promise.all([
        Report.countDocuments({ ...reportFilter, status: 'OPEN' }),
        Answer.countDocuments({ ...doubtFilter, status: { $in: pendingStatuses } }),
        Answer.countDocuments({ ...doubtFilter, status: 'VERIFIED', moderationHistory: { $elemMatch: { action: 'VERIFIED', createdAt: { $gte: since } } } }),
        Answer.countDocuments({ ...doubtFilter, status: 'VERIFIED', $or: [{ verifiedAt: { $gte: monthStart } }, { moderationHistory: { $elemMatch: { action: 'VERIFIED', createdAt: { $gte: monthStart } } } }] }),
        Answer.countDocuments({ ...doubtFilter, status: 'VERIFIED' }),
        hasPermission(user, 'canVerifyAnswer')
            ? Answer.countDocuments({ ...doubtFilter, status: 'FACULTY_PENDING', $or: [{ forwardedAt: { $lte: slaCutoff } }, { forwardedAt: { $exists: false }, submittedAt: { $lte: slaCutoff } }, { forwardedAt: { $exists: false }, submittedAt: { $exists: false }, createdAt: { $lte: slaCutoff } }] })
            : Promise.resolve(0),
        Answer.aggregate([
            { $match: { ...doubtFilter, status: 'VERIFIED' } },
            ...validReviewTimingStages(),
            { $group: { _id: null, milliseconds: { $avg: '$_reviewDurationMs' } } },
        ]),
        getOpenVerifiedAnswerReportSummary({ user: scopedUser, Answer, Doubt, Report }),
        Report.countDocuments({ ...reportFilter, status: 'RESOLVED' }),
    ]);

    const averageMilliseconds = verification[0]?.milliseconds;
    const averageReviewHours = Number.isFinite(averageMilliseconds) && averageMilliseconds >= 0
        ? Math.round((averageMilliseconds / 3600000) * 10) / 10
        : null;

    return {
        openReports: count(openReports),
        flaggedReports: count(reportSummary.answerIds.length),
        openFlaggedReports: count(reportSummary.reportCount),
        flaggedAnswers: count(reportSummary.answerIds.length),
        pendingReviews: count(pendingReviews),
        verifiedThisWeek: count(verifiedThisWeek),
        verifiedThisMonth: count(verifiedThisMonth),
        verifiedAnswers: count(verifiedAnswers),
        pastSla: count(pastSla),
        averageReviewHours,
        resolvedReports: count(resolvedReports),
        since: since.toISOString(),
    };
}
