import { withApiErrors } from '@/lib/api-errors';
import mongoose from 'mongoose';
import { z } from 'zod';
import connectDB from '@/lib/db';
import Doubt from '@/models/Doubt';
import { requirePermission } from '@/lib/session';
import { isValidCourseSelection } from '@/lib/course-service';

const updateSchema = z.object({
    title: z.string().trim().min(5).max(150),
    description: z.string().trim().min(10).max(5000),
    course: z.string().trim().toUpperCase().min(2).max(20),
    topic: z.string().trim().min(1).max(120),
    unitNumber: z.coerce.number().int().min(1).max(20).optional(),
    isAnonymous: z.boolean(),
});

async function handleGET(req, { params }) {
    const { session, error, status } = await requirePermission('canUseStudentFeatures');
    if (error) return Response.json({ msg: error }, { status });

    const { id } = await params;
    if (!mongoose.isValidObjectId(id))
        return Response.json({ msg: 'Not found' }, { status: 404 });

    await connectDB();
    const doubt = await Doubt.findById(id).populate('author', 'name').lean();
    if (!doubt) return Response.json({ msg: 'Not found' }, { status: 404 });

    const isOwner = doubt.author._id.toString() === session.user.id;
    if (doubt.isAnonymous && !isOwner) doubt.author = { name: 'Anonymous' };
    return Response.json(doubt);
}

async function handlePATCH(req, { params }) {
    const { session, error, status } = await requirePermission('canUseStudentFeatures');
    if (error) return Response.json({ msg: error }, { status });

    const { id } = await params;
    if (!mongoose.isValidObjectId(id))
        return Response.json({ msg: 'Not found' }, { status: 404 });

    let body;
    try {
        body = await req.json();
    } catch {
        return Response.json({ msg: 'Request body must be valid JSON' }, { status: 400 });
    }
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success)
        return Response.json({ msg: parsed.error.issues[0].message }, { status: 400 });
    if (!await isValidCourseSelection(parsed.data.course, parsed.data.topic, parsed.data.unitNumber))
        return Response.json({ msg: 'Choose a valid course, unit, and topic.' }, { status: 400 });

    await connectDB();
    const current = await Doubt.findById(id).select('author status').lean();
    if (!current) return Response.json({ msg: 'Not found' }, { status: 404 });
    if (current.author.toString() !== session.user.id)
        return Response.json({ msg: 'Only the person who asked can edit this doubt' }, { status: 403 });
    if (current.status !== 'OPEN')
        return Response.json({ msg: 'A doubt can only be edited while it is open' }, { status: 409 });

    const updated = await Doubt.findOneAndUpdate(
        { _id: id, author: session.user.id, status: 'OPEN' },
        { $set: parsed.data },
        { new: true, runValidators: true }
    ).lean();
    if (!updated)
        return Response.json({ msg: 'This doubt changed while you were editing it. Refresh and try again.' }, { status: 409 });
    return Response.json(updated);
}

export const GET = withApiErrors(handleGET, { route: '/api/doubts/[id]', method: 'GET' });
export const PATCH = withApiErrors(handlePATCH, { route: '/api/doubts/[id]', method: 'PATCH' });
