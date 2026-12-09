import { withApiErrors } from '@/lib/api-errors';
import mongoose from 'mongoose';
import connectDB from '@/lib/db';
import { requireAuth } from '@/lib/session';
import Answer from '@/models/Answer';
import KnowledgeEntry from '@/models/KnowledgeEntry';
import PointsLedger from '@/models/PointsLedger';
import GamificationProfile from '@/models/GamificationProfile';
import User from '@/models/User';
import AnswerFeedback from '@/models/AnswerFeedback';
import { getRank } from '@/lib/gamification/config';

async function handleGET(req) {
  const { session, error, status } = await requireAuth();
  if (error) return Response.json({ msg: error }, { status });
  await connectDB();
  const requested = new URL(req.url).searchParams.get('user');
  const userId = requested || session.user.id;
  if (!mongoose.isValidObjectId(userId)) return Response.json({ msg: 'Unknown helper.' }, { status: 404 });
  const [user, ledger, verified, profile, rating] = await Promise.all([
    User.findById(userId).select('name email helperProfile courses').lean(),
    PointsLedger.aggregate([{ $match: { userId: new mongoose.Types.ObjectId(userId) } }, { $group: { _id: null, total: { $sum: '$points' } } }]),
    KnowledgeEntry.aggregate([
      { $lookup: { from: 'answers', localField: 'answer', foreignField: '_id', as: 'answerRecord' } },
      { $match: { 'answerRecord.helper': new mongoose.Types.ObjectId(userId), 'answerRecord.status': 'VERIFIED', status: 'ACTIVE', published: { $ne: false } } },
      { $group: { _id: '$course', count: { $sum: 1 } } },
    ]),
    GamificationProfile.findOne({ user: userId }).lean(),
    Answer.aggregate([
      { $match: { helper: new mongoose.Types.ObjectId(userId), status: 'VERIFIED' } },
      { $lookup: { from: 'doubts', localField: 'doubt', foreignField: '_id', as: 'doubtRecord' } },
      { $unwind: '$doubtRecord' },
      { $group: { _id: null, ratings: { $push: '$doubtRecord.ratings' } } },
    ]),
  ]);
  if (!user) return Response.json({ msg: 'Unknown helper.' }, { status: 404 });
  const answerIds = await Answer.find({ helper: userId, status: 'VERIFIED' }).distinct('_id');
  const helpfulVotes = await AnswerFeedback.countDocuments({ answer: { $in: answerIds }, helpful: true });
  const total = Math.max(0, ledger[0]?.total || 0);
  const flatRatings = (rating[0]?.ratings || []).flat();
  const average = flatRatings.length ? Number((flatRatings.reduce((sum, item) => sum + item.value, 0) / flatRatings.length).toFixed(2)) : 0;
  return Response.json({ user: { name: user.name, email: user.email }, total, rank: getRank(total).name, verifiedByCourse: verified, badges: profile?.badges || [], helpfulVotes, rating: { average, count: flatRatings.length }, signOff: profile?.signOffBy ? { at: profile.signOffAt } : null });
}

export const GET = withApiErrors(handleGET, { route: '/api/gamification/certificate', method: 'GET' });
