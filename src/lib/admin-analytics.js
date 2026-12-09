import Doubt from '@/models/Doubt';
import Answer from '@/models/Answer';
import User from '@/models/User';
import { getModerationStats } from './moderation-stats.js';
import ModerationLog from '@/models/ModerationLog';
import {
    ADMIN_ANALYTICS_WEEKS,
    CR_ANALYTICS_ACTIONS,
    FACULTY_ANALYTICS_ACTIONS,
} from '@/lib/admin-analytics-constants.mjs';

const DOUBT_DUPLICATE_COUNT = { $sum: { $cond: [{ $eq: ['$status', 'DUPLICATE'] }, 1, 0] } };

async function runPagedAggregate(model, pipeline, { skip, limit }) {
    const [result] = await model.aggregate([
        ...pipeline,
        { $facet: { items: [{ $skip: skip }, { $limit: limit }], total: [{ $count: 'value' }] } },
    ]);
    return { items: result?.items || [], total: result?.total?.[0]?.value || 0 };
}

function moderationRolePipeline(role, actions) {
    return [
        { $match: { entityType: 'answer', action: { $in: actions } } },
        { $lookup: { from: 'users', localField: 'moderator', foreignField: '_id', pipeline: [{ $project: { name: 1, role: 1, roles: 1 } }], as: 'actor' } },
        { $match: { $or: [{ 'actor.roles': role }, { 'actor.role': role }] } },
        { $group: {
            _id: '$moderator',
            totalActions: { $sum: 1 },
            verified: { $sum: { $cond: [{ $eq: ['$action', 'VERIFIED'] }, 1, 0] } },
            rejected: { $sum: { $cond: [{ $eq: ['$action', 'REJECTED'] }, 1, 0] } },
            forwarded: { $sum: { $cond: [{ $eq: ['$action', 'FORWARDED_TO_FACULTY'] }, 1, 0] } },
            revisionRequests: { $sum: { $cond: [{ $in: ['$action', ['REVISION_REQUESTED', 'ANSWER_SENT_BACK_FOR_REVISION']] }, 1, 0] } },
            lastActionAt: { $max: '$createdAt' },
        } },
        { $lookup: { from: 'users', localField: '_id', foreignField: '_id', pipeline: [{ $project: { name: 1 } }], as: 'user' } },
        { $project: {
            _id: 0,
            userId: { $toString: '$_id' },
            name: { $ifNull: [{ $arrayElemAt: ['$user.name', 0] }, 'Former user'] },
            totalActions: 1,
            verified: 1,
            rejected: 1,
            forwarded: 1,
            revisionRequests: 1,
            reviewed: { $add: ['$forwarded', '$rejected'] },
            lastActionAt: 1,
        } },
    ];
}

export async function getAdminAnalyticsMetrics(hours, now = new Date()) {
    const unansweredSince = new Date(now.getTime() - hours * 60 * 60 * 1000);
    const [unanswered, verifiedAnswers, duplicateSummary] = await Promise.all([
        Doubt.countDocuments({ status: { $in: ['OPEN', 'CLAIMED'] }, createdAt: { $lt: unansweredSince } }),
        Answer.countDocuments({ status: 'VERIFIED' }),
        Doubt.aggregate([
            { $group: { _id: null, totalDoubts: { $sum: 1 }, duplicateDoubts: DOUBT_DUPLICATE_COUNT } },
            { $project: {
                _id: 0,
                totalDoubts: 1,
                duplicateDoubts: 1,
                duplicateRatePercent: { $cond: [{ $gt: ['$totalDoubts', 0] }, { $round: [{ $multiply: [{ $divide: ['$duplicateDoubts', '$totalDoubts'] }, 100] }, 1] }, 0] },
            } },
        ]),
    ]);
    return {
        unansweredCount: unanswered,
        unansweredThresholdHours: hours,
        verifiedAnswers,
        totalDoubts: duplicateSummary[0]?.totalDoubts || 0,
        duplicateCount: duplicateSummary[0]?.duplicateDoubts || 0,
        duplicateRatePercent: duplicateSummary[0]?.duplicateRatePercent || 0,
    };
}

export async function getAdminAnalyticsSummary({ Answer, Doubt, Report, ModerationLog, user }) {
    const [usersByRole, topHelpers, facultyActivity, crActivity, moderationStats] = await Promise.all([
        User.aggregate([
            { $match: { status: 'active' } },
            { $set: { roleSet: { $setUnion: [{ $ifNull: ['$roles', []] }, ['$role']] } } },
            { $unwind: '$roleSet' },
            { $group: { _id: '$roleSet', users: { $sum: 1 } } },
            { $sort: { _id: 1 } },
        ]),
        Answer.aggregate([
            { $match: { status: 'VERIFIED', helper: { $ne: null } } },
            { $group: { _id: '$helper', verifiedAnswers: { $sum: 1 } } },
            { $sort: { verifiedAnswers: -1, _id: 1 } },
            { $limit: 5 },
            { $lookup: { from: 'users', localField: '_id', foreignField: '_id', pipeline: [{ $project: { name: 1 } }], as: 'helper' } },
            { $project: { _id: 0, name: { $ifNull: [{ $arrayElemAt: ['$helper.name', 0] }, 'Former user'] }, verifiedAnswers: 1 } },
        ]),
        ModerationLog.aggregate(moderationRolePipeline('faculty', FACULTY_ANALYTICS_ACTIONS).concat([
            { $sort: { verified: -1, totalActions: -1, name: 1 } }, { $limit: 5 },
        ])),
        ModerationLog.aggregate(moderationRolePipeline('cr', CR_ANALYTICS_ACTIONS).concat([
            { $sort: { reviewed: -1, totalActions: -1, name: 1 } }, { $limit: 5 },
        ])),
        getModerationStats({ user, Answer, Doubt, Report, ModerationLog }),
    ]);
    return {
        usersByRole: usersByRole.map(({ _id, users }) => ({ role: _id, users: Math.max(0, users || 0) })),
        topHelpers,
        facultyActivity,
        crActivity,
        moderationStats,
    };
}

export async function getAdminAnalyticsReport(report, { skip, limit, hours }, now = new Date()) {
    if (report === 'course') return runPagedAggregate(Doubt, [
        { $group: { _id: '$course', totalDoubts: { $sum: 1 }, duplicateDoubts: DOUBT_DUPLICATE_COUNT } },
        { $sort: { totalDoubts: -1, _id: 1 } },
        { $project: { _id: 0, course: '$_id', totalDoubts: 1, duplicateDoubts: 1 } },
    ], { skip, limit });

    if (report === 'section') return runPagedAggregate(Doubt, [
        { $lookup: { from: 'users', localField: 'author', foreignField: '_id', pipeline: [{ $project: { section: 1 } }], as: 'author' } },
        { $set: { section: { $ifNull: [{ $arrayElemAt: ['$author.section', 0] }, ''] } } },
        { $group: {
            _id: { $cond: [{ $eq: ['$section', ''] }, 'Not specified', '$section'] },
            totalDoubts: { $sum: 1 },
            duplicateDoubts: DOUBT_DUPLICATE_COUNT,
        } },
        { $sort: { totalDoubts: -1, _id: 1 } },
        { $project: { _id: 0, section: '$_id', totalDoubts: 1, duplicateDoubts: 1 } },
    ], { skip, limit });

    if (report === 'weekly') {
        const since = new Date(now.getTime() - ADMIN_ANALYTICS_WEEKS * 7 * 24 * 60 * 60 * 1000);
        return runPagedAggregate(Doubt, [
            { $match: { createdAt: { $gte: since } } },
            { $set: { weekStart: { $dateTrunc: { date: '$createdAt', unit: 'week', startOfWeek: 'monday' } } } },
            { $group: { _id: '$weekStart', totalDoubts: { $sum: 1 }, duplicateDoubts: DOUBT_DUPLICATE_COUNT } },
            { $sort: { _id: -1 } },
            { $project: { _id: 0, weekStarting: { $dateToString: { format: '%Y-%m-%d', date: '$_id' } }, totalDoubts: 1, duplicateDoubts: 1 } },
        ], { skip, limit });
    }

    if (report === 'unanswered') {
        const cutoff = new Date(now.getTime() - hours * 60 * 60 * 1000);
        return runPagedAggregate(Doubt, [
            { $match: { status: { $in: ['OPEN', 'CLAIMED'] }, createdAt: { $lt: cutoff } } },
            { $lookup: { from: 'users', localField: 'author', foreignField: '_id', pipeline: [{ $project: { name: 1, section: 1 } }], as: 'authorInfo' } },
            { $set: {
                authorName: { $ifNull: [{ $arrayElemAt: ['$authorInfo.name', 0] }, 'Unknown student'] },
                section: { $ifNull: [{ $arrayElemAt: ['$authorInfo.section', 0] }, 'Not specified'] },
            } },
            { $sort: { createdAt: 1 } },
            { $project: { _id: { $toString: '$_id' }, title: 1, course: 1, status: 1, section: 1, authorName: 1, createdAt: 1 } },
        ], { skip, limit });
    }

    if (report === 'verification') return { items: [], total: 0 };

    if (report === 'duplicates') {
        const result = await getAdminAnalyticsMetrics(hours, now);
        return { items: [{ totalDoubts: result.totalDoubts, duplicateDoubts: result.duplicateCount, duplicateRatePercent: result.duplicateRatePercent }], total: 1 };
    }

    if (report === 'faculty') return runPagedAggregate(ModerationLog, moderationRolePipeline('faculty', FACULTY_ANALYTICS_ACTIONS).concat([{ $sort: { verified: -1, totalActions: -1, name: 1 } }]), { skip, limit });
    if (report === 'cr') return runPagedAggregate(ModerationLog, moderationRolePipeline('cr', CR_ANALYTICS_ACTIONS).concat([{ $sort: { reviewed: -1, totalActions: -1, name: 1 } }]), { skip, limit });
    return { items: [], total: 0 };
}
