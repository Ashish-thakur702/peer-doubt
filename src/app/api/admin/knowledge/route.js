import { withApiErrors } from '@/lib/api-errors';
import connectDB from '@/lib/db';
import { requirePermission } from '@/lib/session';
import { parsePagination } from '@/lib/moderation';
import { listAdminKnowledgeEntries } from '@/lib/admin-knowledge';

async function handleGET(req) {
    const { error, status } = await requirePermission('canManageUsers');
    if (error) return Response.json({ msg: error }, { status });
    await connectDB();

    const url = new URL(req.url);
    const { page, limit, skip } = parsePagination(url.searchParams);
    const search = url.searchParams.get('q')?.trim().slice(0, 100);
    const visibility = url.searchParams.get('visibility') || 'all';
    if (!['all', 'published', 'unpublished'].includes(visibility))
        return Response.json({ msg: 'Unknown publication filter' }, { status: 400 });
    const result = await listAdminKnowledgeEntries({ search, visibility, skip, limit });
    const { total } = result;
    return Response.json({
        items: result.items,
        pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
}

export const GET = withApiErrors(handleGET, { route: '/api/admin/knowledge', method: 'GET' });
