import { withApiErrors } from '@/lib/api-errors';
import mongoose from 'mongoose';
import { z } from 'zod';
import connectDB from '@/lib/db';
import Answer from '@/models/Answer';
import Doubt from '@/models/Doubt';
import Report from '@/models/Report';
import KnowledgeEntry from '@/models/KnowledgeEntry';
import { recordModerationAction, validObjectId } from '@/lib/moderation';
import { notifyUsers } from '@/lib/notifications';
import { requirePermission } from '@/lib/session';
import { getModerationAnswerFilter } from '@/lib/auth/scope.mjs';
import { writeAuditLog } from '@/lib/audit-log';

const decisionSchema = z.object({
    decision: z.enum(['DISMISS', 'SEND_BACK']),
    note: z.string().trim().max(1000).optional().default(''),
}).refine((value) => value.decision !== 'SEND_BACK' || value.note.length >= 3, {
    message: 'Add a short note explaining why the answer needs revision.',
});

async function handlePATCH(request, { params }) {
    const { session, user, error, status } = await requirePermission('canAccessFlagged');
    if (error) return Response.json({ msg: error }, { status });
    const { id } = await params;
    if (!validObjectId(id)) return Response.json({ msg: 'Flagged answer not found' }, { status: 404 });
    let body;
    try { body = await request.json(); } catch { return Response.json({ msg: 'Request body must be valid JSON' }, { status: 400 }); }
    const parsed = decisionSchema.safeParse(body);
    if (!parsed.success) return Response.json({ msg: parsed.error.issues[0].message }, { status: 400 });

    await connectDB();
    const transaction = await mongoose.startSession();
    let result;
    try {
        await transaction.withTransaction(async () => {
            const scope = await getModerationAnswerFilter(user, { Doubt }, id);
            const answer = await Answer.findOne({ ...scope, status: 'VERIFIED' })
                .session(transaction)
                .populate({ path: 'doubt', options: { session: transaction } });
            if (!answer?.doubt) throw Object.assign(new Error('Flagged answer not found in your assigned courses'), { status: 404 });

            const reports = await Report.find({ targetType: 'answer', target: answer._id, status: 'OPEN' }).session(transaction);
            if (!reports.length) throw Object.assign(new Error('This answer no longer has open reports'), { status: 404 });

            const decisionAt = new Date();
            const isSendBack = parsed.data.decision === 'SEND_BACK';
            const updated = await Answer.findOneAndUpdate(
                { ...scope, status: 'VERIFIED' },
                {
                    $set: {
                        flaggedForReview: false,
                        ...(isSendBack ? { status: 'REVISION_REQUESTED', returnToQueue: 'FACULTY' } : {}),
                    },
                    $unset: { flaggedBy: 1, flaggedAt: 1, ...(isSendBack ? { reviewAssignedTo: 1, reviewAssignedAt: 1 } : {}) },
                    ...(isSendBack ? { $push: { moderationHistory: { moderator: session.user.id, action: 'REVISION_REQUESTED', reason: parsed.data.note, feedback: parsed.data.note, createdAt: decisionAt } } } : {}),
                },
                { new: true, session: transaction },
            );
            if (!updated) throw Object.assign(new Error('This answer changed while the flag was being reviewed.'), { status: 409 });

            const nextReportStatus = isSendBack ? 'RESOLVED' : 'DISMISSED';
            const reportAction = isSendBack ? 'SENT_BACK_FOR_REVISION' : 'DISMISSED';
            for (const report of reports) {
                report.status = nextReportStatus;
                report.handledBy = session.user.id;
                report.decisionNote = parsed.data.note;
                report.resolvedAt = decisionAt;
                report.decisionHistory.push({ moderator: session.user.id, action: reportAction, reason: parsed.data.note, createdAt: decisionAt });
                await report.save({ session: transaction });
            }
            if (isSendBack) {
                await KnowledgeEntry.updateOne(
                    { answer: answer._id },
                    { $set: { status: 'ARCHIVED', archivedBy: session.user.id, archivedAt: decisionAt, archiveReason: parsed.data.note } },
                    { session: transaction },
                );
            }

            const eventKey = `answer:${id}:flag:${answer.flaggedAt?.getTime?.() || answer.updatedAt.getTime()}:${isSendBack ? 'revision' : 'dismissed'}`;
            await recordModerationAction({
                entityType: 'answer', entityId: answer._id,
                action: isSendBack ? 'ANSWER_SENT_BACK_FOR_REVISION' : 'ANSWER_FLAG_DISMISSED',
                moderator: session.user.id, reason: parsed.data.note,
                relatedEntity: answer.doubt._id, relatedEntityType: 'doubt',
                idempotencyKey: eventKey, session: transaction,
            });
            await writeAuditLog({
                actorId: session.user.id,
                actorRole: user.roles,
                action: isSendBack ? 'ANSWER_SENT_BACK_FOR_REVISION' : 'ANSWER_FLAG_DISMISSED',
                entityType: 'answer',
                entityId: answer._id,
                details: parsed.data.note,
                idempotencyKey: eventKey,
                isDemoData: Boolean(answer.isDemoData),
                demoKey: answer.isDemoData ? `${answer.demoKey}:audit:flag:${isSendBack ? 'revision' : 'dismissed'}:${answer.flaggedAt?.getTime?.() || answer.updatedAt.getTime()}` : undefined,
                session: transaction,
            });
            result = { helper: answer.helper, doubt: answer.doubt._id, reporterIds: reports.map((report) => report.reporter), isSendBack };
        });
    } catch (reviewError) {
        if (reviewError?.status) return Response.json({ msg: reviewError.message }, { status: reviewError.status });
        console.error('FLAGGED_ANSWER_REVIEW_FAILED', { name: reviewError?.name || 'Error', code: reviewError?.code || 'UNKNOWN' });
        return Response.json({ msg: 'Could not save this flagged-answer decision.' }, { status: 500 });
    } finally { await transaction.endSession(); }

    try {
        if (result.isSendBack) {
            await notifyUsers([result.helper], {
                type: 'REVISION_REQUESTED', doubt: result.doubt, answer: id,
                message: `Faculty sent your verified answer back for revision: ${parsed.data.note}`,
                href: `/doubts/${result.doubt}#answer-${id}`, dedupeKey: `answer:${id}:flag:${Date.now()}:revision`,
            });
        } else {
            await notifyUsers(result.reporterIds, {
                type: 'REPORT_RESOLVED', doubt: result.doubt, answer: id,
                message: `Faculty reviewed and dismissed the flag on this answer.${parsed.data.note ? ` ${parsed.data.note}` : ''}`,
                href: `/doubts/${result.doubt}#answer-${id}`, dedupeKey: `answer:${id}:flag:${Date.now()}:dismissed`,
            });
        }
    } catch (notifyError) { console.error('FLAGGED_ANSWER_DECISION_NOTIFICATION_FAILED', { name: notifyError?.name || 'Error' }); }
    return Response.json({ ok: true, status: result.isSendBack ? 'REVISION_REQUESTED' : 'VERIFIED' });
}

export const PATCH = withApiErrors(handlePATCH, { route: '/api/moderation/flagged/[id]', method: 'PATCH' });
