import { withApiErrors } from '@/lib/api-errors';
import connectDB from '@/lib/db';
import { findActiveCourse } from '@/lib/course-service';
import KnowledgeEntry from '@/models/KnowledgeEntry';
import KnowledgeReview from '@/models/KnowledgeReview';
import KnowledgeUnitProgress from '@/models/KnowledgeUnitProgress';
import { requirePermission } from '@/lib/session';
import { validObjectId } from '@/lib/moderation';
import { z } from 'zod';
import { gamificationSafe, recordStreak, updateChallengeProgress } from '@/lib/gamification/service';

const revisionActionSchema = z.discriminatedUnion('action', [
    z.object({ action: z.literal('markUnit'), course: z.string().trim().min(2).max(20), unitNumber: z.number().int().min(1).max(20), revised: z.boolean() }),
    z.object({ action: z.literal('reviewQuestion'), entryId: z.string().refine(validObjectId), status: z.enum(['KNOWN', 'NEEDS_REVISION']) }),
]);

async function handlePUT(request) {
    const { session, error, status } = await requirePermission('canUseStudentFeatures');
    if (error) return Response.json({ msg: error }, { status });
    let body;
    try { body = await request.json(); } catch { return Response.json({ msg: 'Request body must be valid JSON.' }, { status: 400 }); }
    const parsed = revisionActionSchema.safeParse(body);
    if (!parsed.success) return Response.json({ msg: parsed.error.issues[0].message }, { status: 400 });
    await connectDB();

    if (parsed.data.action === 'markUnit') {
        const courseCode = parsed.data.course.toUpperCase();
        const course = await findActiveCourse(courseCode);
        if (!course || !course.units.some((unit) => unit.unitNumber === parsed.data.unitNumber)) {
            return Response.json({ msg: 'Choose a valid course unit.' }, { status: 400 });
        }
        const progress = await KnowledgeUnitProgress.findOneAndUpdate(
            { user: session.user.id, course: courseCode, unitNumber: parsed.data.unitNumber },
            { $set: { isRevised: parsed.data.revised } },
            { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
        ).select('course unitNumber isRevised updatedAt').lean();
        await gamificationSafe(() => recordStreak(session.user.id), 'unit-progress-streak');
        return Response.json({ progress });
    }

    const entry = await KnowledgeEntry.findOne({
        _id: parsed.data.entryId,
        published: { $ne: false },
        $or: [{ status: 'ACTIVE' }, { status: { $exists: false } }],
    }).select('course unitNumber').lean();
    if (!entry?.unitNumber) return Response.json({ msg: 'This knowledge entry is unavailable for revision.' }, { status: 404 });
    const priorReview = await KnowledgeReview.findOne({ user: session.user.id, entry: entry._id }).select('_id').lean();
    await KnowledgeReview.findOneAndUpdate(
        { user: session.user.id, entry: entry._id },
        { $set: { course: entry.course, unitNumber: entry.unitNumber, status: parsed.data.status } },
        { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
    );
    await gamificationSafe(() => recordStreak(session.user.id), 'knowledge-review-streak');
    if (!priorReview) await gamificationSafe(() => updateChallengeProgress(session.user.id, 'reviewSavedEntries', 1), 'review-challenge-progress');
    return Response.json({ entryId: entry._id.toString(), status: parsed.data.status });
}

export const PUT = withApiErrors(handlePUT, { route: '/api/knowledge/revision-progress', method: 'PUT' });
