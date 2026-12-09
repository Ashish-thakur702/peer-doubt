import { withApiErrors } from '@/lib/api-errors';
import { z } from 'zod';
import Course from '@/models/Course';
import CourseFollow from '@/models/CourseFollow';
import { findActiveCourse } from '@/lib/course-service';
import { requirePermission } from '@/lib/session';

const followSchema = z.object({ following: z.boolean() });

async function handlePUT(request, { params }) {
    const { session, error, status } = await requirePermission('canUseStudentFeatures');
    if (error) return Response.json({ msg: error }, { status });
    const { code: rawCode } = await params;
    const code = String(rawCode || '').trim().toUpperCase();
    if (!/^[A-Z0-9-]{2,20}$/.test(code)) return Response.json({ msg: 'Course not found' }, { status: 404 });

    let body;
    try { body = await request.json(); } catch { return Response.json({ msg: 'Request body must be valid JSON' }, { status: 400 }); }
    const parsed = followSchema.safeParse(body);
    if (!parsed.success) return Response.json({ msg: 'Choose whether to follow this course.' }, { status: 400 });

    const course = await findActiveCourse(code);
    if (!course) return Response.json({ msg: 'Course not found' }, { status: 404 });
    const stored = await Course.findOne({ code }).select('_id').lean();
    if (parsed.data.following) {
        await CourseFollow.updateOne(
            { user: session.user.id, courseCode: code },
            { $setOnInsert: { user: session.user.id, courseCode: code, ...(stored?._id ? { course: stored._id } : {}) } },
            { upsert: true },
        );
    } else {
        await CourseFollow.deleteOne({ user: session.user.id, courseCode: code });
    }
    return Response.json({ following: parsed.data.following });
}

export const PUT = withApiErrors(handlePUT, { route: '/api/courses/[code]/follow', method: 'PUT' });
