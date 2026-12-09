import { withApiErrors } from '@/lib/api-errors';
import connectDB from '@/lib/db';
import { requirePermission } from '@/lib/session';
import { validObjectId } from '@/lib/moderation';
import { updateAdminKnowledgePublication } from '@/lib/admin-knowledge';
import { z } from 'zod';
import { gamificationSafe, reverseVerifiedAward } from '@/lib/gamification/service';

const updateSchema = z.object({
    published: z.boolean(),
    reason: z.string().trim().min(3).max(1000),
});

async function handlePATCH(req, { params }) {
    const { session, user, error, status } = await requirePermission('canManageUsers');
    if (error) return Response.json({ msg: error }, { status });
    const { id } = await params;
    if (!validObjectId(id)) return Response.json({ msg: 'Knowledge entry not found' }, { status: 404 });
    let body;
    try { body = await req.json(); } catch { return Response.json({ msg: 'Request body must be valid JSON' }, { status: 400 }); }
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) return Response.json({ msg: parsed.error.issues[0].message }, { status: 400 });

    await connectDB();
    const entry = await updateAdminKnowledgePublication({
        id,
        published: parsed.data.published,
        reason: parsed.data.reason,
        actorId: session.user.id,
        actorRoles: user.roles,
    });
    if (!entry) return Response.json({ msg: 'Entry is unavailable or already has that publication status' }, { status: 409 });
    if (!parsed.data.published) await gamificationSafe(() => reverseVerifiedAward(entry.answer), 'knowledge-unpublish-reversal');
    return Response.json({ ok: true, published: entry.published });
}

export const PATCH = withApiErrors(handlePATCH, { route: '/api/admin/knowledge/[id]', method: 'PATCH' });
