import { withApiErrors } from '@/lib/api-errors';
import connectDB from '@/lib/db';
import Answer from '@/models/Answer';
import Course from '@/models/Course';
import Doubt from '@/models/Doubt';
import KnowledgeEntry from '@/models/KnowledgeEntry';
import Report from '@/models/Report';
import { getFacultyCourseInsights } from '@/lib/faculty-insights';
import { requireRole } from '@/lib/session';

async function handleGET(request) {
    const { user, error, status } = await requireRole('faculty');
    if (error) return Response.json({ msg: error }, { status });
    await connectDB();
    const courseCode = new URL(request.url).searchParams.get('course')?.trim() || '';
    const insights = await getFacultyCourseInsights({ user, Course, Doubt, Answer, Report, KnowledgeEntry, courseCode });
    if (insights.unauthorized) return Response.json({ msg: 'This course is outside your assigned scope.' }, { status: 403 });
    return Response.json(insights, { headers: { 'Cache-Control': 'private, no-store' } });
}

export const GET = withApiErrors(handleGET, { route: '/api/faculty/insights', method: 'GET' });
