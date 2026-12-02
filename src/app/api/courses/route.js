import { withApiErrors } from '@/lib/api-errors';
import { requirePermission } from '@/lib/session';
import { listActiveCourses } from '@/lib/course-service';

async function handleGET() {
    const { error, status } = await requirePermission('canUseStudentFeatures');
    if (error) return Response.json({ msg: error }, { status });
    return Response.json({ courses: await listActiveCourses() }, { headers: { 'Cache-Control': 'private, no-store' } });
}

export const GET = withApiErrors(handleGET, { route: '/api/courses', method: 'GET' });
