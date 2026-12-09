import { withApiErrors } from '@/lib/api-errors';
import connectDB from '@/lib/db';
import { requireAuth } from '@/lib/session';
import GamificationProfile from '@/models/GamificationProfile';
import { z } from 'zod';

async function handlePATCH(req) {
  const { session, error, status } = await requireAuth();
  if (error) return Response.json({ msg: error }, { status });
  const parsed = z.object({ leaderboardVisible: z.boolean() }).safeParse(await req.json());
  if (!parsed.success) return Response.json({ msg: 'Invalid preference.' }, { status: 400 });
  await connectDB();
  await GamificationProfile.findOneAndUpdate(
    { user: session.user.id },
    { $set: { leaderboardVisible: parsed.data.leaderboardVisible } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  return Response.json({ leaderboardVisible: parsed.data.leaderboardVisible });
}

export const PATCH = withApiErrors(handlePATCH, { route: '/api/gamification/preferences', method: 'PATCH' });
