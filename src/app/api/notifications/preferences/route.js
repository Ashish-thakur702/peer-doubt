import { z } from 'zod';
import { withApiErrors } from '@/lib/api-errors';
import connectDB from '@/lib/db';
import NotificationPreference from '@/models/NotificationPreference';
import { requirePermission } from '@/lib/session';

const PreferenceInput = z.object({ inApp: z.boolean(), email: z.boolean(), digest: z.boolean() }).strict();
const DEFAULT_PREFERENCES = { inApp: true, email: false, digest: false };

async function handleGET() {
    const { session, error, status } = await requirePermission('canViewNotifications');
    if (error) return Response.json({ msg: error }, { status });
    await connectDB();
    const preferences = await NotificationPreference.findOne({ user: session.user.id }).select('inApp email digest').lean();
    return Response.json({ preferences: preferences ? { inApp: preferences.inApp, email: preferences.email, digest: preferences.digest } : DEFAULT_PREFERENCES });
}

async function handlePATCH(req) {
    const { session, error, status } = await requirePermission('canViewNotifications');
    if (error) return Response.json({ msg: error }, { status });
    let body;
    try { body = await req.json(); } catch { return Response.json({ msg: 'Request body must be valid JSON' }, { status: 400 }); }
    const parsed = PreferenceInput.safeParse(body);
    if (!parsed.success) return Response.json({ msg: 'Choose an on/off value for each notification channel' }, { status: 400 });
    await connectDB();
    const preferences = await NotificationPreference.findOneAndUpdate(
        { user: session.user.id },
        { $set: parsed.data, $setOnInsert: { user: session.user.id } },
        { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
    ).select('inApp email digest').lean();
    return Response.json({ preferences: { inApp: preferences.inApp, email: preferences.email, digest: preferences.digest } });
}

export const GET = withApiErrors(handleGET, { route: '/api/notifications/preferences', method: 'GET' });
export const PATCH = withApiErrors(handlePATCH, { route: '/api/notifications/preferences', method: 'PATCH' });
