import { withApiErrors } from '@/lib/api-errors';
import connectDB from '@/lib/db';
import AuditLog from '@/models/AuditLog';
import User from '@/models/User';
import { parsePagination, validObjectId } from '@/lib/moderation';
import { requirePermission } from '@/lib/session';
import { getActionLabel, MODERATION_ACTIONS } from '@/lib/display-labels.mjs';
import { resolveAuditLogItems } from '@/lib/audit-reference';
import { formatDateTime } from '@/lib/format-date';

const ENTITY_TYPES = ['answer', 'doubt', 'report', 'knowledge', 'user', 'course'];
const CSV_COLUMNS = ['createdAt', 'actorName', 'actorRole', 'action', 'entityType', 'title', 'course', 'unit', 'personName', 'personRole', 'entityId', 'details'];

function csvCell(value) {
    const text = value instanceof Date ? value.toISOString() : String(value ?? '');
    const safeText = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
    return `"${safeText.replaceAll('"', '""')}"`;
}

function createCsv(items) {
    const header = CSV_COLUMNS.map(csvCell).join(',');
    const rows = items.map((item) => CSV_COLUMNS.map((column) => {
        if (column === 'createdAt') return csvCell(formatDateTime(item.createdAt));
        if (column === 'actorName') return csvCell(item.actor?.name || 'Former user');
        if (column === 'actorRole') return csvCell(item.actorRole);
        if (column === 'entityId') return csvCell(item.entityId?.toString?.() || item.entityId);
        if (column === 'action') return csvCell(getActionLabel(item.action));
        if (column === 'title') return csvCell(item.reference?.title || 'Item no longer available');
        if (column === 'course') return csvCell(item.reference?.course);
        if (column === 'unit') return csvCell(item.reference?.unit);
        if (column === 'personName') return csvCell(item.reference?.personName);
        if (column === 'personRole') return csvCell(item.reference?.personRole);
        return csvCell(item[column]);
    }).join(','));
    return [header, ...rows].join('\r\n');
}

async function handleGET(req) {
    const { error, status } = await requirePermission('canManageUsers');
    if (error) return Response.json({ msg: error }, { status });
    await connectDB();
    const url = new URL(req.url);
    const { page, limit, skip } = parsePagination(url.searchParams);
    const filter = {};
    const entityType = url.searchParams.get('type');
    if (entityType && entityType !== 'all') {
        if (!ENTITY_TYPES.includes(entityType)) return Response.json({ msg: 'Unknown audit entity type' }, { status: 400 });
        filter.entityType = entityType;
    }
    const action = url.searchParams.get('action')?.trim().toUpperCase();
    if (action) {
        if (!MODERATION_ACTIONS.includes(action)) return Response.json({ msg: 'Invalid audit action' }, { status: 400 });
        filter.action = action;
    }
    const actorId = url.searchParams.get('actor');
    if (actorId) {
        if (!validObjectId(actorId)) return Response.json({ msg: 'Invalid actor filter' }, { status: 400 });
        filter.actor = actorId;
    }
    const createdAt = {};
    const from = url.searchParams.get('from');
    const to = url.searchParams.get('to');
    if (from) {
        const start = new Date(from);
        if (Number.isNaN(start.getTime())) return Response.json({ msg: 'Invalid start date' }, { status: 400 });
        createdAt.$gte = start;
    }
    if (to) {
        const end = new Date(to);
        if (Number.isNaN(end.getTime())) return Response.json({ msg: 'Invalid end date' }, { status: 400 });
        end.setUTCHours(23, 59, 59, 999);
        createdAt.$lte = end;
    }
    if (Object.keys(createdAt).length) filter.createdAt = createdAt;

    const [rawItems, total, actorIds] = await Promise.all([
        AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
        AuditLog.countDocuments(filter),
        AuditLog.distinct('actor'),
    ]);
    const items = await resolveAuditLogItems(rawItems);
    const actors = await User.find({ _id: { $in: actorIds } }).select('name').sort({ name: 1 }).limit(200).lean();
    const format = url.searchParams.get('format') || 'json';
    if (!['json', 'csv'].includes(format)) return Response.json({ msg: 'Unknown response format' }, { status: 400 });
    if (format === 'csv') return new Response(createCsv(items), {
        headers: {
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': `attachment; filename="unstuck-audit-log-page-${page}.csv"`,
            'Cache-Control': 'private, no-store',
        },
    });
    return Response.json({ items, actors, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
}

export const GET = withApiErrors(handleGET, { route: '/api/admin/audit', method: 'GET' });
