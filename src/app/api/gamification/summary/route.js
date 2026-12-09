import { withApiErrors } from '@/lib/api-errors';
import connectDB from '@/lib/db';
import { requireAuth } from '@/lib/session';
import PointsLedger from '@/models/PointsLedger';
import GamificationProfile from '@/models/GamificationProfile';
import Answer from '@/models/Answer';
import { getRank } from '@/lib/gamification/config';

async function handleGET() {
  const { session, error, status } = await requireAuth();
  if (error) return Response.json({ msg: error }, { status });
  await connectDB();
  const [ledger, profile, verifiedCount, helpfulCount] = await Promise.all([
    PointsLedger.aggregate([
      { $match: { userId: session.user._id ? session.user._id : session.user.id } },
      { $group: { _id: null, total: { $sum: '$points' } } },
    ]),
    GamificationProfile.findOneAndUpdate(
      { user: session.user.id },
      { $setOnInsert: { user: session.user.id } },
      { upsert: true, new: true }
    ).lean(),
    Answer.countDocuments({ helper: session.user.id, status: 'VERIFIED' }),
    PointsLedger.countDocuments({ userId: session.user.id, eventType: 'ANSWER_HELPFUL' }),
  ]);
  const total = Math.max(0, ledger[0]?.total || 0);
  const rank = getRank(total);
  const ranks = [{ name: 'Newcomer', minPoints: 0 }, { name: 'Helper', minPoints: 50 }, { name: 'Mentor', minPoints: 200 }, { name: 'Course Champion', minPoints: 500 }];
  const next = ranks.find((item) => item.minPoints > total);
  return Response.json({
    total,
    rank: rank.name,
    nextRank: next ? { name: next.name, pointsNeeded: next.minPoints - total } : null,
    streak: { current: profile.streakCurrent, best: profile.streakBest, freezeUsed: profile.freezeUsed },
    badges: profile.badges || [],
    leaderboardVisible: profile.leaderboardVisible,
    verifiedCount,
    helpfulCount,
  });
}

export const GET = withApiErrors(handleGET, { route: '/api/gamification/summary', method: 'GET' });
