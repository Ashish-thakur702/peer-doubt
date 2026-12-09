import { withApiErrors } from '@/lib/api-errors';
import connectDB from '@/lib/db';
import { requireAuth } from '@/lib/session';
import GamificationProfile from '@/models/GamificationProfile';
import KnowledgeUnitProgress from '@/models/KnowledgeUnitProgress';
import KnowledgeEntry from '@/models/KnowledgeEntry';
import KnowledgeReview from '@/models/KnowledgeReview';
import { z } from 'zod';

async function handleGET() {
  const { session, error, status } = await requireAuth();
  if (error) return Response.json({ msg: error }, { status });
  await connectDB();
  const [profile, unitProgress] = await Promise.all([
    GamificationProfile.findOne({ user: session.user.id }).lean(),
    KnowledgeUnitProgress.find({ user: session.user.id }).lean(),
  ]);
  const goals = await Promise.all((profile?.studyGoals || []).map(async (goal) => ({
    ...goal,
    progress: await KnowledgeReview.countDocuments({
      user: session.user.id,
      course: goal.course,
      ...(goal.unitNumber ? { unitNumber: goal.unitNumber } : {}),
    }),
  })));
  return Response.json({ goals, unitProgress });
}

async function handlePUT(req) {
  const { session, error, status } = await requireAuth();
  if (error) return Response.json({ msg: error }, { status });
  const parsed = z.object({ course: z.string().trim().min(2).max(20), target: z.number().int().min(1).max(1000), unitNumber: z.number().int().min(1).max(20).optional() }).safeParse(await req.json());
  if (!parsed.success) return Response.json({ msg: 'Invalid study goal.' }, { status: 400 });
  await connectDB();
  const profile = await GamificationProfile.findOneAndUpdate(
    { user: session.user.id },
    { $setOnInsert: { user: session.user.id }, $push: { studyGoals: parsed.data } },
    { upsert: true, new: true }
  ).lean();
  const filter = { course: parsed.data.course.toUpperCase(), published: { $ne: false }, $or: [{ status: 'ACTIVE' }, { status: { $exists: false } }] };
  if (parsed.data.unitNumber) filter.unitNumber = parsed.data.unitNumber;
  const entries = await KnowledgeEntry.countDocuments(filter);
  return Response.json({ goals: profile.studyGoals, totalAvailable: entries });
}

export const GET = withApiErrors(handleGET, { route: '/api/gamification/goals', method: 'GET' });
export const PUT = withApiErrors(handlePUT, { route: '/api/gamification/goals', method: 'PUT' });
