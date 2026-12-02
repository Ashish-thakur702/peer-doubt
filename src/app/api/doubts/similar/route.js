import { withApiErrors } from '@/lib/api-errors';
import connectDB from '@/lib/db';
import Doubt from '@/models/Doubt';
import { requirePermission } from '@/lib/session';
import { COURSES } from '@/lib/courses';

async function handleGET(req) {
    const { error, status } = await requirePermission('canUseStudentFeatures');
    if (error) return Response.json({ msg: error }, { status });

    const url = new URL(req.url);
    const q = url.searchParams.get('q')?.trim().slice(0, 250);
    const course = url.searchParams.get('course')?.trim();
    const topic = url.searchParams.get('topic')?.trim();
    const unitNumber = url.searchParams.get('unitNumber')?.trim();
    if (!q || q.length < 3) return Response.json([]);
    if (course && !Object.hasOwn(COURSES, course)) return Response.json({ msg: 'Unknown course' }, { status: 400 });
    if (topic && !(course ? COURSES[course] : Object.values(COURSES).flat()).includes(topic))
        return Response.json({ msg: 'Unknown topic' }, { status: 400 });

    await connectDB();
    const filter = { $text: { $search: q }, status: 'VERIFIED', flaggedForReview: { $ne: true } };
    if (course) filter.course = course;
    if (topic) filter.topic = topic;
    if (unitNumber && /^\d{1,2}$/.test(unitNumber)) filter.unitNumber = Number(unitNumber);
    const results = await Doubt.find(
        filter,
        { score: { $meta: 'textScore' }, title: 1, course: 1, topic: 1, unitNumber: 1, status: 1 }
    )
        .sort({ score: { $meta: 'textScore' } })
        .limit(5);

    return Response.json(results);
}

export const GET = withApiErrors(handleGET, { route: '/api/doubts/similar', method: 'GET' });
