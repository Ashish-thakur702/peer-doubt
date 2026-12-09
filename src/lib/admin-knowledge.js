import KnowledgeEntry from '@/models/KnowledgeEntry';
import { writeAuditLog } from '@/lib/audit-log';

export async function listAdminKnowledgeEntries({ search, visibility, skip, limit }) {
    const filter = {};
    if (visibility === 'published') filter.published = { $ne: false };
    if (visibility === 'unpublished') filter.published = false;
    if (search) {
        const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        filter.$or = ['title', 'course', 'topic'].map((field) => ({ [field]: { $regex: escaped, $options: 'i' } }));
    }

    const [result] = await KnowledgeEntry.aggregate([
        { $match: filter },
        { $sort: { updatedAt: -1, _id: -1 } },
        { $facet: {
            items: [
                { $skip: skip }, { $limit: limit },
                { $lookup: { from: 'users', localField: 'verifiedBy', foreignField: '_id', pipeline: [{ $project: { name: 1, role: 1, roles: 1 } }], as: 'reviewer' } },
                { $set: { verifiedBy: { $arrayElemAt: ['$reviewer', 0] } } },
                { $project: { reviewer: 0, answerContent: 0 } },
            ],
            total: [{ $count: 'value' }],
        } },
    ]);
    return { items: result?.items || [], total: result?.total?.[0]?.value || 0 };
}

export async function updateAdminKnowledgePublication({ id, published, reason, actorId, actorRoles }) {
    const entry = await KnowledgeEntry.findOneAndUpdate(
        { _id: id, published: { $ne: published } },
        { $set: { published } },
        { new: true },
    ).select('_id answer title course topic unitNumber published isDemoData demoKey').lean();
    if (!entry) return null;

    const action = entry.published ? 'KNOWLEDGE_RESTORED' : 'KNOWLEDGE_UNPUBLISHED';
    await writeAuditLog({
        actorId,
        actorRole: actorRoles,
        action,
        entityType: 'knowledge',
        entityId: entry._id,
        details: reason,
        isDemoData: Boolean(entry.isDemoData),
    });
    return entry;
}
