import { withApiErrors } from '@/lib/api-errors';
import mongoose from 'mongoose';
import connectDB from '@/lib/db';
import { requireAuth } from '@/lib/session';
import PointsLedger from '@/models/PointsLedger';
import GamificationProfile from '@/models/GamificationProfile';
import HallOfFame from '@/models/HallOfFame';

async function handleGET(req) {
  const { error, status } = await requireAuth();
  if (error) return Response.json({ msg: error }, { status });
  await connectDB();
  const url = new URL(req.url);
  const course = url.searchParams.get('course')?.trim().toUpperCase();
  const view = url.searchParams.get('view') === 'semester' ? 'semester' : 'weekly';
  const page = Math.max(1, Number(url.searchParams.get('page') || 1));
  const limit = Math.min(50, Math.max(1, Number(url.searchParams.get('limit') || 20)));
  if (!course) return Response.json({ msg: 'Choose a course.' }, { status: 400 });
  const since = new Date();
  since.setUTCDate(since.getUTCDate() - (view === 'semester' ? 180 : 7));
  const hidden = await GamificationProfile.find({ leaderboardVisible: false }).distinct('user');
  const pipeline = [
    { $match: { courseId: course, eventType: 'ANSWER_VERIFIED', points: { $gt: 0 }, createdAt: { $gte: since }, userId: { $nin: hidden.map((id) => new mongoose.Types.ObjectId(id)) } } },
    { $group: { _id: '$userId', verified: { $sum: 1 }, points: { $sum: '$points' } } },
    { $sort: { verified: -1, points: -1 } },
    {
      $facet: {
        items: [
          { $skip: (page - 1) * limit },
          { $limit: limit },
          { $lookup: { from: 'users', localField: '_id', foreignField: '_id', pipeline: [{ $project: { name: 1 } }], as: 'user' } },
          { $set: { name: { $arrayElemAt: ['$user.name', 0] } } },
          { $project: { user: 0 } },
        ],
        total: [{ $count: 'value' }],
      },
    },
  ];
  const [[result], hallOfFame] = await Promise.all([
    PointsLedger.aggregate(pipeline),
    HallOfFame.find({ course }).sort({ weekKey: -1 }).limit(5).populate('user', 'name').lean(),
  ]);
  const items = (result?.items || []).map((item, index) => ({ rank: (page - 1) * limit + index + 1, userId: item._id, name: item.name || 'Helper', verified: item.verified, points: item.points }));
  return Response.json({
    course,
    view,
    items,
    hallOfFame: hallOfFame.map((entry) => ({ weekKey: entry.weekKey, name: entry.user?.name || 'Helper', verified: entry.verifiedCount, points: entry.points })),
    pagination: { page, limit, total: result?.total?.[0]?.value || 0 },
  });
}

export const GET = withApiErrors(handleGET, { route: '/api/gamification/leaderboard', method: 'GET' });
