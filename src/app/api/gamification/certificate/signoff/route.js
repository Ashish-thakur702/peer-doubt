import { withApiErrors } from '@/lib/api-errors';
import mongoose from 'mongoose';
import connectDB from '@/lib/db';
import { requirePermission } from '@/lib/session';
import GamificationProfile from '@/models/GamificationProfile';
import { z } from 'zod';

async function handlePATCH(req) {
  const { session, error, status } = await requirePermission('canVerifyAnswer');
  if (error) return Response.json({ msg: error }, { status });
  const parsed = z.object({ userId: z.string().refine((value) => mongoose.isValidObjectId(value)) }).safeParse(await req.json());
  if (!parsed.success) return Response.json({ msg: 'Unknown helper.' }, { status: 400 });
  await connectDB();
  await GamificationProfile.findOneAndUpdate(
    { user: parsed.data.userId },
    { $set: { signOffBy: session.user.id, signOffAt: new Date() } },
    { upsert: true, new: true }
  );
  return Response.json({ ok: true, signOffBy: session.user.id });
}

export const PATCH = withApiErrors(handlePATCH, { route: '/api/gamification/certificate/signoff', method: 'PATCH' });
