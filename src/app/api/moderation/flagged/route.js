import { withApiErrors } from '@/lib/api-errors';
import connectDB from '@/lib/db';
import Answer from '@/models/Answer';
import Doubt from '@/models/Doubt';
import Report from '@/models/Report';
import { parsePagination } from '@/lib/moderation';
import { requirePermission } from '@/lib/session';
import { getOpenVerifiedFlaggedAnswers } from '@/lib/flagged-report-service.mjs';

async function handleGET(request) {
    const { user, error, status } = await requirePermission('canAccessFlagged');
    if (error) return Response.json({ msg: error }, { status });
    await connectDB();
    const { page, limit, skip } = parsePagination(new URL(request.url).searchParams);
    const { items, total, reportCount } = await getOpenVerifiedFlaggedAnswers({
        user, Answer, Doubt, Report, skip, limit,
    });
    return Response.json({
        items,
        reportCount,
        pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
}

export const GET = withApiErrors(handleGET, { route: '/api/moderation/flagged', method: 'GET' });
