import { withApiErrors } from '@/lib/api-errors';
import connectDB from '@/lib/db';
import ModerationLog from '@/models/ModerationLog';
import User from '@/models/User';
import { parsePagination, validObjectId } from '@/lib/moderation';
import { requirePermission } from '@/lib/session';
import Answer from '@/models/Answer';
import Doubt from '@/models/Doubt';
import { getModerationLogFilter } from '@/lib/auth/scope.mjs';
import { hasPermission } from '@/lib/auth/roles.mjs';
import { MODERATION_ACTIONS } from '@/lib/display-labels.mjs';
import { resolveAuditReferences } from '@/lib/audit-reference';

async function handleGET(req) {
    const { session, user, error, status } = await requirePermission('canViewModerationHistory');
    if (error) return Response.json({ msg: error }, { status });
    await connectDB();

    const url = new URL(req.url);
    const { page, limit, skip } = parsePagination(url.searchParams);
    const type = url.searchParams.get('type');
    const filter = { ...await getModerationLogFilter(user, { Doubt, Answer }) };
    const types = ['answer', 'doubt', 'report', 'knowledge', 'user'];
    if (type && !types.includes(type)) return Response.json({ msg: 'Unknown history type' }, { status: 400 });
    if (type === 'user' && !hasPermission(user, 'canManageUsers')) return Response.json({ msg: 'Forbidden' }, { status: 403 });
    if (type) filter.entityType = type;
    else if (!hasPermission(user, 'canManageUsers')) filter.entityType = { $ne: 'user' };

    const moderator = url.searchParams.get('moderator');
    if (moderator) {
        if (!validObjectId(moderator)) return Response.json({ msg: 'Invalid moderator filter' }, { status: 400 });
        filter.moderator = moderator;
    }
    const action = url.searchParams.get('action');
    if (action && !MODERATION_ACTIONS.includes(action)) return Response.json({ msg: 'Unknown history action' }, { status: 400 });
    if (action) filter.action = action;

    const from = url.searchParams.get('from');
    const to = url.searchParams.get('to');
    const createdAt = {};
    if (from) {
        const date = new Date(from);
        if (Number.isNaN(date.getTime())) return Response.json({ msg: 'Invalid start date' }, { status: 400 });
        createdAt.$gte = date;
    }
    if (to) {
        const date = new Date(to);
        if (Number.isNaN(date.getTime())) return Response.json({ msg: 'Invalid end date' }, { status: 400 });
        date.setUTCHours(23, 59, 59, 999);
        createdAt.$lte = date;
    }
    if (Object.keys(createdAt).length) filter.createdAt = createdAt;

    const [rawItems, total, moderatorIds] = await Promise.all([
        ModerationLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
        ModerationLog.countDocuments(filter),
        ModerationLog.distinct('moderator', filter),
    ]);
    const items = await resolveAuditReferences(rawItems);
    const moderators = await User.find({ _id: { $in: moderatorIds } }).select('name').sort({ name: 1 }).lean();
    return Response.json({ items, moderators, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
}

export const GET = withApiErrors(handleGET, { route: '/api/moderation/history', method: 'GET' });
