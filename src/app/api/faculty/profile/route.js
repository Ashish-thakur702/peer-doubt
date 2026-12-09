import { withApiErrors } from '@/lib/api-errors';
import connectDB from '@/lib/db';
import Answer from '@/models/Answer';
import { COURSE_BY_CODE } from '@/lib/courses';
import { requirePermission } from '@/lib/session';

async function handleGET() {
    const { user, error, status } = await requirePermission('canManageFacultyProfile');
    if (error) return Response.json({ msg: error }, { status });
    await connectDB();

    const [summary, recentAnswers] = await Promise.all([
        Answer.aggregate([
            { $match: { verifiedBy: user._id, status: 'VERIFIED' } },
            { $set: { verifiedReviews: { $filter: { input: { $ifNull: ['$moderationHistory', []] }, as: 'review', cond: { $eq: ['$$review.action', 'VERIFIED'] } } } } },
            { $set: {
                latestReview: { $arrayElemAt: ['$verifiedReviews', -1] },
                turnaroundMs: { $subtract: [{ $ifNull: ['$verifiedAt', '$updatedAt'] }, { $ifNull: ['$submittedAt', '$createdAt'] }] },
            } },
            { $group: {
                _id: null,
                verifiedCount: { $sum: 1 },
                averageRating: { $avg: '$latestReview.rating' },
                averageTurnaroundMs: { $avg: '$turnaroundMs' },
            } },
        ]),
        Answer.find({ verifiedBy: user._id, status: 'VERIFIED', flaggedForReview: { $ne: true } })
            .select('doubt verifiedAt')
            .populate('doubt', 'title course topic unitNumber')
            .sort({ verifiedAt: -1 }).limit(8).lean(),
    ]);
    const subjects = (user.assignedCourses || []).map((code) => ({ code, title: COURSE_BY_CODE[code]?.title || code }));
    return Response.json({
        faculty: { name: user.name, department: user.department || '', designation: user.designation || '' },
        subjects,
        stats: {
            verifiedCount: summary[0]?.verifiedCount || 0,
            averageRating: summary[0]?.averageRating ? Math.round(summary[0].averageRating * 10) / 10 : null,
            averageTurnaroundHours: summary[0]?.averageTurnaroundMs ? Math.round(summary[0].averageTurnaroundMs / 360000) / 10 : null,
        },
        recentAnswers: recentAnswers.filter((answer) => answer.doubt),
    });
}

export const GET = withApiErrors(handleGET, { route: '/api/faculty/profile', method: 'GET' });
