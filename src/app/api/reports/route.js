import { withApiErrors } from '@/lib/api-errors';
import connectDB from '@/lib/db';
import Answer from '@/models/Answer';
import Doubt from '@/models/Doubt';
import Report from '@/models/Report';
import { parsePagination } from '@/lib/moderation';
import { requirePermission } from '@/lib/session';
import { getModerationReportFilter } from '@/lib/auth/scope.mjs';
import { z } from 'zod';
import mongoose from 'mongoose';
import Course from '@/models/Course';
import User from '@/models/User';
import { notifyUsers } from '@/lib/notifications';
import { writeAuditLog } from '@/lib/audit-log';
import { consumeRateLimit } from '@/lib/rate-limit';
import { RATE_LIMITS } from '@/lib/security-constants.mjs';
import { findAbusiveText } from '@/lib/abuse-filter.mjs';
import { getOpenVerifiedAnswerReportSummary } from '@/lib/flagged-report-service.mjs';
import { ROLES } from '@/lib/auth/roles.mjs';

const submissionSchema = z.object({
    targetType: z.enum(['doubt', 'answer']),
    target: z.string().regex(/^[a-f\d]{24}$/i),
    reasonCategory: z.enum(['INCORRECT', 'OUTDATED', 'HARASSMENT', 'SPAM', 'PRIVACY', 'DUPLICATE', 'OTHER']),
    details: z.string().trim().max(2000).optional().default(''),
});
const REASONS = { INCORRECT: 'Incorrect or misleading content', OUTDATED: 'Outdated explanation', HARASSMENT: 'Harassment or abuse', SPAM: 'Spam or unrelated content', PRIVACY: 'Privacy concern', DUPLICATE: 'Duplicate question', OTHER: 'Other' };

async function handlePOST(req) {
    const limited = await consumeRateLimit(req, RATE_LIMITS.reportSubmission);
    if (limited) return limited;
    const { session, user, error, status } = await requirePermission('canUseStudentFeatures');
    if (error) return Response.json({ msg: error }, { status });

    let body;
    try {
        body = await req.json();
    } catch {
        return Response.json({ msg: 'Request body must be valid JSON' }, { status: 400 });
    }
    const parsed = submissionSchema.safeParse(body);
    if (!parsed.success) return Response.json({ msg: parsed.error.issues[0].message }, { status: 400 });
    const abuseMessage = findAbusiveText(parsed.data.details);
    if (abuseMessage) return Response.json({ msg: abuseMessage }, { status: 400 });

    await connectDB();
    const { targetType, target, details } = parsed.data;
    const answer = targetType === 'answer' ? await Answer.findById(target).select('status doubt').lean() : null;
    const exists = targetType === 'doubt' ? await Doubt.exists({ _id: target }) : Boolean(answer);
    if (!exists) return Response.json({ msg: 'Reported content was not found' }, { status: 404 });
    const isVerifiedAnswer = answer?.status === 'VERIFIED';
    if (isVerifiedAnswer && (!['INCORRECT', 'OUTDATED'].includes(parsed.data.reasonCategory) || details.trim().length < 3)) {
        return Response.json({ msg: 'Choose Incorrect or Outdated and add a short reason for a verified-answer report.' }, { status: 400 });
    }

    const recentReports = await Report.countDocuments({ reporter: session.user.id, createdAt: { $gte: new Date(Date.now() - 15 * 60 * 1000) } });
    if (recentReports >= 6) return Response.json({ msg: 'Report limit reached. Please wait before submitting another report.' }, { status: 429 });

    const existing = await Report.findOne({ targetType, target, reporter: session.user.id, status: 'OPEN' }).select('_id');
    if (existing) return Response.json({ msg: 'You already have an open report for this content' }, { status: 409 });

    try {
        const reportValues = { targetType, target, reporter: session.user.id, reasonCategory: parsed.data.reasonCategory, reason: REASONS[parsed.data.reasonCategory], details };
        let report;
        if (isVerifiedAnswer) {
            const transaction = await mongoose.startSession();
            try {
                await transaction.withTransaction(async () => {
                    const marked = await Answer.findOneAndUpdate(
                        { _id: target, status: 'VERIFIED' },
                        { $set: { flaggedForReview: true, flaggedBy: session.user.id, flaggedAt: new Date() } },
                        { new: true, session: transaction },
                    );
                    if (!marked) throw Object.assign(new Error('This answer is no longer verified.'), { status: 409 });
                    [report] = await Report.create([reportValues], { session: transaction });
                    await writeAuditLog({
                        actorId: session.user.id,
                        actorRole: user.roles,
                        action: 'VERIFIED_ANSWER_REPORTED',
                        entityType: 'report',
                        entityId: report._id,
                        details: `${parsed.data.reasonCategory}: ${details}`,
                        idempotencyKey: `report:${report._id}:submitted`,
                        session: transaction,
                    });
                });
            } finally { await transaction.endSession(); }

            try {
                const doubt = await Doubt.findById(answer.doubt).select('course').lean();
                const course = doubt ? await Course.findOne({ code: doubt.course }).select('assignedFaculty').lean() : null;
                const facultyQuery = course?.assignedFaculty?.length
                    ? { _id: { $in: course.assignedFaculty }, roles: ROLES.FACULTY, status: 'active' }
                    : { roles: ROLES.FACULTY, assignedCourses: doubt?.course, status: 'active' };
                const faculty = doubt?.course ? await User.find(facultyQuery).select('_id').lean() : [];
                await notifyUsers(faculty.map((person) => person._id), {
                    type: 'ANSWER_FLAGGED', doubt: answer.doubt, answer: target,
                    message: `A student reported a verified answer as ${parsed.data.reasonCategory.toLowerCase()}. Review the course flag.`,
                    href: '/moderation/flagged', dedupeKey: `answer:${target}:flag:${report._id}`,
                });
            } catch (notifyError) { console.error('FLAGGED_ANSWER_NOTIFICATION_FAILED', { name: notifyError?.name || 'Error' }); }
        } else {
            const transaction = await mongoose.startSession();
            try {
                await transaction.withTransaction(async () => {
                    [report] = await Report.create([reportValues], { session: transaction });
                    await writeAuditLog({
                        actorId: session.user.id,
                        actorRole: user.roles,
                        action: 'CONTENT_REPORTED',
                        entityType: 'report',
                        entityId: report._id,
                        details: `${parsed.data.reasonCategory}: ${details}`,
                        idempotencyKey: `report:${report._id}:submitted`,
                        session: transaction,
                    });
                });
            } finally { await transaction.endSession(); }
        }
        return Response.json({ ok: true, id: report._id }, { status: 201 });
    } catch (createError) {
        if (createError?.status) return Response.json({ msg: createError.message }, { status: createError.status });
        if (createError?.code === 11000) return Response.json({ msg: 'You already have an open report for this content' }, { status: 409 });
        throw createError;
    }
}

async function handleGET(req) {
    const { user, error, status } = await requirePermission('canViewReports');
    if (error) return Response.json({ msg: error }, { status });
    await connectDB();
    const url = new URL(req.url);
    const { page, limit, skip } = parsePagination(url.searchParams);
    const reportStatus = url.searchParams.get('status');
    const targetType = url.searchParams.get('type');
    const filter = { ...await getModerationReportFilter(user, { Doubt, Answer }) };
    if (reportStatus && !['OPEN', 'RESOLVED', 'DISMISSED'].includes(reportStatus)) return Response.json({ msg: 'Unknown report status' }, { status: 400 });
    if (targetType && !['doubt', 'answer'].includes(targetType)) return Response.json({ msg: 'Unknown reported content type' }, { status: 400 });
    if (reportStatus) filter.status = reportStatus;
    if (targetType) filter.targetType = targetType;

    const [reports, total] = await Promise.all([
        Report.find(filter)
            .populate('reporter', 'name')
            .populate('handledBy', 'name')
            .populate('decisionHistory.moderator', 'name')
            .sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
        Report.countDocuments(filter),
    ]);
    const doubtIds = reports.filter((item) => item.targetType === 'doubt').map((item) => item.target);
    const answerIds = reports.filter((item) => item.targetType === 'answer').map((item) => item.target);
    const [doubts, answers] = await Promise.all([
        Doubt.find({ _id: { $in: doubtIds } }).populate('author', 'name role roles').select('title description course topic unitNumber status flaggedForReview author').lean(),
        Answer.find({ _id: { $in: answerIds } })
            .populate({ path: 'doubt', select: 'title course topic unitNumber author', populate: { path: 'author', select: 'name role roles' } })
            .populate('helper', 'name role roles')
            .select('content body status doubt helper flaggedForReview')
            .lean(),
    ]);
    const courseCodes = [...new Set([
        ...doubts.map((item) => item.course),
        ...answers.map((item) => item.doubt?.course),
    ].filter(Boolean))];
    const courses = courseCodes.length ? await Course.find({ code: { $in: courseCodes } }).select('code title units').lean() : [];
    const courseByCode = new Map(courses.map((course) => [course.code, course]));
    const addCourseName = (courseCode) => courseByCode.get(courseCode)?.title || courseCode || 'Course unavailable';
    const addUnitName = (courseCode, unitNumber) => {
        if (!unitNumber) return '';
        const unit = courseByCode.get(courseCode)?.units?.find((item) => item.unitNumber === unitNumber);
        return unit ? `Unit ${unitNumber}: ${unit.title}` : `Unit ${unitNumber}`;
    };
    const targets = new Map([
        ...doubts.map((item) => [item._id.toString(), {
            kind: 'doubt',
            ...item,
            courseTitle: addCourseName(item.course),
            unitLabel: addUnitName(item.course, item.unitNumber),
            person: item.author,
        }]),
        ...answers.map((item) => [item._id.toString(), {
            kind: 'answer',
            ...item,
            content: item.content || item.body || '',
            courseTitle: addCourseName(item.doubt?.course),
            unitLabel: addUnitName(item.doubt?.course, item.doubt?.unitNumber),
            person: item.helper,
        }]),
    ]);
    const items = reports.map((report) => ({ ...report, targetContent: targets.get(report.target.toString()) || null }));
    const openVerifiedAnswerReports = await getOpenVerifiedAnswerReportSummary({ user, Answer, Doubt, Report });
    return Response.json({
        items,
        openVerifiedAnswerReports: openVerifiedAnswerReports.reportCount,
        pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
}

export const POST = withApiErrors(handlePOST, { route: '/api/reports', method: 'POST' });
export const GET = withApiErrors(handleGET, { route: '/api/reports', method: 'GET' });
