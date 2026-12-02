import { withApiErrors } from '@/lib/api-errors';
import Course from '@/models/Course';
import CourseFollow from '@/models/CourseFollow';
import Doubt from '@/models/Doubt';
import KnowledgeEntry from '@/models/KnowledgeEntry';
import User from '@/models/User';
import { requirePermission } from '@/lib/session';
import { hasPermission, ROLES } from '@/lib/auth/roles.mjs';
import { findActiveCourse } from '@/lib/course-service';

async function handleGET(_request, { params }) {
    const { session, user, error, status } = await requirePermission('canUseStudentFeatures');
    if (error) return Response.json({ msg: error }, { status });
    const { code: rawCode } = await params;
    const code = String(rawCode || '').trim().toUpperCase();
    if (!/^[A-Z0-9-]{2,20}$/.test(code)) return Response.json({ msg: 'Course not found' }, { status: 404 });

    const course = await findActiveCourse(code);
    if (!course) return Response.json({ msg: 'Course not found' }, { status: 404 });

    const courseRecord = await Course.findOne({ code, active: true }).select('_id assignedFaculty').lean();
    const [knowledge, recentDoubts, assignedFaculty, following] = await Promise.all([
        KnowledgeEntry.aggregate([
            { $match: { course: code, published: { $ne: false }, $or: [{ status: 'ACTIVE' }, { status: { $exists: false } }] } },
            { $lookup: { from: 'answers', localField: 'answer', foreignField: '_id', as: 'answerRecord' } },
            { $match: { 'answerRecord.status': 'VERIFIED', 'answerRecord.flaggedForReview': { $ne: true } } },
            { $sort: { verifiedAt: -1 } },
            { $limit: 8 },
            { $project: { title: 1, course: 1, topic: 1, unitNumber: 1, verifiedAt: 1, helpfulCount: 1 } },
        ]),
        Doubt.find({ course: code, status: { $nin: ['DUPLICATE', 'REJECTED'] } })
            .select('title course topic unitNumber status createdAt').sort({ createdAt: -1 }).limit(8).lean(),
        courseRecord?.assignedFaculty?.length
            ? User.find({ _id: { $in: courseRecord.assignedFaculty }, roles: ROLES.FACULTY, status: 'active' }).select('name department designation').lean()
            : User.find({ roles: ROLES.FACULTY, assignedCourses: code, status: 'active' }).select('name department designation').limit(12).lean(),
        CourseFollow.exists({ user: session.user.id, courseCode: code }),
    ]);

    return Response.json({
        course,
        knowledge,
        recentDoubts,
        faculty: assignedFaculty,
        following: Boolean(following),
        canFollow: hasPermission(user, 'canUseStudentFeatures'),
    }, { headers: { 'Cache-Control': 'private, no-store' } });
}

export const GET = withApiErrors(handleGET, { route: '/api/courses/[code]', method: 'GET' });
