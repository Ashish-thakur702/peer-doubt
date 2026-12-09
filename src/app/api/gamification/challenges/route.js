import { withApiErrors } from '@/lib/api-errors';
import connectDB from '@/lib/db';
import { requireAuth } from '@/lib/session';
import Doubt from '@/models/Doubt';
import KnowledgeReview from '@/models/KnowledgeReview';
import ChallengeProgress from '@/models/ChallengeProgress';
import { getWeekKey } from '@/lib/gamification/service';

async function handleGET() {
  const { session, error, status } = await requireAuth();
  if (error) return Response.json({ msg: error }, { status });
  await connectDB();
  const weekKey = getWeekKey();
  const [reviewedCount, progress] = await Promise.all([
    KnowledgeReview.countDocuments({ user: session.user.id }),
    ChallengeProgress.find({ user: session.user.id, weekKey }).lean(),
  ]);
  const answerChallenge = progress.find((item) => item.challengeKey.startsWith('answerOpen'));
  const challengeCourse = answerChallenge?.challengeKey.replace(/^answerOpen/, '') || 'DAA';
  const openCount = await Doubt.countDocuments({ course: challengeCourse, status: 'OPEN' });
  const byKey = new Map(progress.map((item) => [item.challengeKey, item]));
  return Response.json({
    weekKey,
    challenges: [
      { key: answerChallenge?.challengeKey || 'answerOpenDAA', title: `Answer 3 open ${challengeCourse} doubts`, target: 3, progress: answerChallenge?.progress || 0, availableTargets: openCount, completed: answerChallenge?.completed || false, bonus: 25 },
      { key: 'reviewSavedEntries', title: 'Review 5 saved entries', target: 5, progress: byKey.get('reviewSavedEntries')?.progress || 0, availableTargets: reviewedCount, completed: byKey.get('reviewSavedEntries')?.completed || false, bonus: 25 },
    ],
  });
}

export const GET = withApiErrors(handleGET, { route: '/api/gamification/challenges', method: 'GET' });
