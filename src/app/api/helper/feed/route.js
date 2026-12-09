import { withApiErrors } from '@/lib/api-errors';
import connectDB from '@/lib/db';
import User from '@/models/User';
import Doubt from '@/models/Doubt';
import { requirePermission } from '@/lib/session';
import { getHelperCourses, getHelperTopics, isHelperAvailable } from '@/lib/helper-profile';

async function handleGET() {
    const { session, error, status } = await requirePermission('canAnswerDoubts');
    if (error) return Response.json({ msg: error }, { status });

    await connectDB();
    const me = await User.findById(session.user.id).lean();
    const courses = getHelperCourses(me);
    const topics = getHelperTopics(me);
    if (!isHelperAvailable(me))
        return Response.json({ ready: false, doubts: [] });

    const doubts = await Doubt.find({
        status: 'OPEN',
        flaggedForReview: { $ne: true },
        course: { $in: courses },
        author: { $ne: session.user.id },
    })
        .select('title description course topic createdAt')
        .sort({ createdAt: 1 })
        .lean();

    // doubts in the helper's chosen topics first, then oldest first
    doubts.sort((a, b) => {
        const am = topics.includes(a.topic) ? 0 : 1;
        const bm = topics.includes(b.topic) ? 0 : 1;
        return am - bm;
    });

    return Response.json({
        ready: true,
        doubts: doubts.map((d) => ({ ...d, description: d.description.slice(0, 160) })),
    });
}

export const GET = withApiErrors(handleGET, { route: '/api/helper/feed', method: 'GET' });
