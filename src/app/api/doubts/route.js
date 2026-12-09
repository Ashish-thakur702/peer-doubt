import { withApiErrors } from '@/lib/api-errors';
import { z } from 'zod';
import connectDB from '@/lib/db';
import Doubt from '@/models/Doubt';
import { requirePermission } from '@/lib/session';
import { isValidCourseSelection } from '@/lib/course-service';
import { consumeRateLimit } from '@/lib/rate-limit';
import { RATE_LIMITS } from '@/lib/security-constants.mjs';
import { findAbusiveText } from '@/lib/abuse-filter.mjs';
import { gamificationSafe, recordStreak } from '@/lib/gamification/service';

const schema = z.object({
    title: z.string().trim().min(5).max(150),
    description: z.string().trim().min(10).max(5000),
    course: z.string().trim().toUpperCase().min(2).max(20),
    topic: z.string().trim().min(1).max(120),
    unitNumber: z.coerce.number().int().min(1).max(20).optional(),
    tags: z.array(z.string().trim().min(1).max(40)).max(8).optional().default([])
        .refine((tags) => new Set(tags.map((tag) => tag.toLowerCase())).size === tags.length, {
            message: 'Tags must be unique',
        }),
    isAnonymous: z.boolean().optional(),
});

async function handlePOST(req) {
    const limited = await consumeRateLimit(req, RATE_LIMITS.doubtSubmission);
    if (limited) return limited;
    const { session, error, status } = await requirePermission('canUseStudentFeatures');
    if (error) return Response.json({ msg: error }, { status });

    let body;
    try {
        body = await req.json();
    } catch {
        return Response.json({ msg: 'Request body must be valid JSON' }, { status: 400 });
    }
    const parsed = schema.safeParse(body);
    if (!parsed.success)
        return Response.json({ msg: parsed.error.issues[0].message }, { status: 400 });
    const abuseMessage = findAbusiveText([parsed.data.title, parsed.data.description, ...parsed.data.tags]);
    if (abuseMessage) return Response.json({ msg: abuseMessage }, { status: 400 });

    const { course, topic, unitNumber } = parsed.data;
    if (!await isValidCourseSelection(course, topic, unitNumber))
        return Response.json({ msg: 'Choose a valid course, unit, and topic.' }, { status: 400 });

    await connectDB();
    const doubt = await Doubt.create({ ...parsed.data, author: session.user.id });
    await gamificationSafe(() => recordStreak(session.user.id), 'doubt-created-streak');
    return Response.json(doubt, { status: 201 });
}

async function handleGET(req) {
    const { session, error, status } = await requirePermission('canUseStudentFeatures');
    if (error) return Response.json({ msg: error }, { status });

    await connectDB();
    const doubts = await Doubt.find({ author: session.user.id }).sort({ createdAt: -1 });
    return Response.json(doubts);
}

export const POST = withApiErrors(handlePOST, { route: '/api/doubts', method: 'POST' });
export const GET = withApiErrors(handleGET, { route: '/api/doubts', method: 'GET' });
