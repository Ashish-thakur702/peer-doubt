import connectDB from '@/lib/db';
import Answer from '@/models/Answer';
import Doubt from '@/models/Doubt';
import User from '@/models/User';
import PointsLedger from '@/models/PointsLedger';
import GamificationProfile from '@/models/GamificationProfile';
import ChallengeProgress from '@/models/ChallengeProgress';
import HallOfFame from '@/models/HallOfFame';
import { GAMIFICATION_CONFIG, getExamWeeks, getRank } from '@/lib/gamification/config';
import { notifyUsers } from '@/lib/notifications';

function isoDate(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

export function getWeekKey(date = new Date()) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

export async function awardLedger({ userId, courseId = '', eventType, referenceId, points }) {
  await connectDB();
  if (!userId || !eventType || !referenceId || points === 0) return false;
  const result = await PointsLedger.updateOne(
    { userId, eventType, referenceId },
    { $setOnInsert: { userId, courseId, eventType, referenceId, points } },
    { upsert: true }
  );
  const awarded = Number(result.upsertedCount || 0) > 0;
  if (awarded) {
    await User.updateOne({ _id: userId }, { $inc: { 'helperProfile.reputation': points } });
  }
  return awarded;
}

export async function reverseVerifiedAward(answerId) {
  const answer = await Answer.findById(answerId).select('helper doubt').lean();
  if (!answer) return false;
  const positive = await PointsLedger.exists({ userId: answer.helper, eventType: 'ANSWER_VERIFIED', referenceId: String(answerId), points: { $gt: 0 } });
  if (!positive) return false;
  const doubt = await Doubt.findById(answer.doubt).select('course bountyPoints').lean();
  await awardLedger({
    userId: answer.helper,
    courseId: doubt?.course || '',
    eventType: 'ANSWER_VERIFIED_REVERSED',
    referenceId: String(answerId),
    points: -(GAMIFICATION_CONFIG.points.verifiedAnswer + (doubt?.bountyPoints || 0)),
  });
  return true;
}

export async function awardVerifiedAnswer({ answerId, helperId, courseId, bountyPoints = 0 }) {
  const points = GAMIFICATION_CONFIG.points.verifiedAnswer
    + Math.round(bountyPoints * GAMIFICATION_CONFIG.points.bountyMultiplier);
  const awarded = await awardLedger({ userId: helperId, courseId, eventType: 'ANSWER_VERIFIED', referenceId: String(answerId), points });
  if (awarded) await evaluateBadges(helperId, courseId);
  return awarded;
}

export async function awardAcceptedAnswer(answerId, helperId, courseId) {
  const awarded = await awardLedger({ userId: helperId, courseId, eventType: 'ANSWER_ACCEPTED', referenceId: String(answerId), points: GAMIFICATION_CONFIG.points.acceptedAnswer });
  if (awarded) await recordStreak(helperId);
  return awarded;
}

export async function awardHelpfulVote(answerId, voterId, helperId, courseId, helpful) {
  const positiveRef = `${String(answerId)}:${String(voterId)}`;
  if (helpful) {
    await awardLedger({ userId: helperId, courseId, eventType: 'ANSWER_HELPFUL', referenceId: positiveRef, points: GAMIFICATION_CONFIG.points.helpfulVote });
  } else {
    const positive = await PointsLedger.exists({ userId: helperId, eventType: 'ANSWER_HELPFUL', referenceId: positiveRef, points: { $gt: 0 } });
    if (positive) await awardLedger({ userId: helperId, courseId, eventType: 'ANSWER_HELPFUL_REVERSED', referenceId: positiveRef, points: -GAMIFICATION_CONFIG.points.helpfulVote });
  }
}

export async function recordStreak(userId, date = new Date()) {
  await connectDB();
  const profile = await GamificationProfile.findOneAndUpdate(
    { user: userId },
    { $setOnInsert: { user: userId } },
    { upsert: true, new: true }
  );
  const today = isoDate(date);
  if (profile.lastActiveDate === today) return profile;
  const previous = profile.lastActiveDate ? new Date(`${profile.lastActiveDate}T00:00:00Z`) : null;
  const yesterday = new Date(date);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  const consecutive = previous && isoDate(previous) === isoDate(yesterday);
  const weekKey = getWeekKey(date);
  const missedDay = previous && !consecutive;
  let canFreeze = false;
  if (missedDay && profile.freezeWeek !== weekKey && GAMIFICATION_CONFIG.freezePerWeek > 0) canFreeze = true;
  const examDouble = getExamWeeks().some((range) => today >= range.start && today <= range.end);
  let nextStreak = consecutive ? profile.streakCurrent + (examDouble ? 2 : 1) : (canFreeze ? profile.streakCurrent + (examDouble ? 2 : 1) : (examDouble ? 2 : 1));
  const update = {
    streakCurrent: nextStreak,
    streakBest: Math.max(profile.streakBest || 0, nextStreak),
    lastActiveDate: today,
  };
  if (missedDay && canFreeze) Object.assign(update, { freezeWeek: weekKey, freezeUsed: true });
  return GamificationProfile.findOneAndUpdate({ user: userId }, { $set: update }, { new: true });
}

export async function evaluateBadges(userId, courseId = '') {
  await connectDB();
  const [profile, verifiedCount, courseCount, revisionCount] = await Promise.all([
    GamificationProfile.findOneAndUpdate({ user: userId }, { $setOnInsert: { user: userId } }, { upsert: true, new: true }),
    PointsLedger.countDocuments({ userId, eventType: 'ANSWER_VERIFIED', points: { $gt: 0 } }),
    courseId ? PointsLedger.countDocuments({ userId, courseId, eventType: 'ANSWER_VERIFIED', points: { $gt: 0 } }) : 0,
    Answer.countDocuments({ helper: userId, status: 'VERIFIED', 'moderationHistory.action': 'REVISION_REQUESTED' }),
  ]);
  const earned = new Set((profile.badges || []).map((badge) => badge.key));
  const candidates = [];
  if (verifiedCount >= GAMIFICATION_CONFIG.badgeDefinitions.firstVerified.threshold) candidates.push(['firstVerified', GAMIFICATION_CONFIG.badgeDefinitions.firstVerified]);
  if (verifiedCount >= GAMIFICATION_CONFIG.badgeDefinitions.tenVerified.threshold) candidates.push(['tenVerified', GAMIFICATION_CONFIG.badgeDefinitions.tenVerified]);
  if (revisionCount >= GAMIFICATION_CONFIG.badgeDefinitions.revisionMaster.threshold) candidates.push(['revisionMaster', GAMIFICATION_CONFIG.badgeDefinitions.revisionMaster]);
  if (courseCount >= GAMIFICATION_CONFIG.badgeDefinitions.courseExpert.threshold) candidates.push(['courseExpert', GAMIFICATION_CONFIG.badgeDefinitions.courseExpert]);
  const newBadges = candidates.filter(([key]) => !earned.has(key)).map(([key, badge]) => ({ key, name: badge.name, earnedAt: new Date() }));
  if (newBadges.length) {
    await GamificationProfile.updateOne({ user: userId }, { $push: { badges: { $each: newBadges } } });
    await notifyUsers([userId], {
      type: 'BADGE_EARNED', message: `Badge earned: ${newBadges.map((badge) => badge.name).join(', ')}`,
      href: '/badges', dedupeKey: `badge:${userId}:${newBadges.map((badge) => badge.key).join('-')}:${Date.now()}`,
    });
  }
}

export async function awardQuickResponder(answerId, helperId, doubtCreatedAt) {
  if (!doubtCreatedAt) return false;
  const elapsed = Date.now() - new Date(doubtCreatedAt).getTime();
  if (elapsed > GAMIFICATION_CONFIG.badgeDefinitions.quickResponder.threshold) return false;
  await connectDB();
  const profile = await GamificationProfile.findOneAndUpdate({ user: helperId }, { $setOnInsert: { user: helperId } }, { upsert: true, new: true });
  if ((profile.badges || []).some((badge) => badge.key === 'quickResponder')) return false;
  const badge = GAMIFICATION_CONFIG.badgeDefinitions.quickResponder;
  await GamificationProfile.updateOne({ user: helperId }, { $push: { badges: { key: 'quickResponder', name: badge.name, earnedAt: new Date() } } });
  await notifyUsers([helperId], { type: 'BADGE_EARNED', answer: answerId, message: `Badge earned: ${badge.name}`, href: '/badges', dedupeKey: `badge:${helperId}:quickResponder` });
  return true;
}

export async function updateChallengeProgress(userId, challengeKey, increment = 1) {
  await connectDB();
  const weekKey = getWeekKey();
  const target = challengeKey.startsWith('answerOpen') ? 3 : 5;
  const progress = await ChallengeProgress.findOneAndUpdate(
    { user: userId, weekKey, challengeKey },
    { $setOnInsert: { user: userId, weekKey, challengeKey, target }, $inc: { progress: increment } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  if (progress.progress >= target && !progress.completed) {
    await ChallengeProgress.updateOne(
      { _id: progress._id, completed: false },
      { $set: { completed: true, completedAt: new Date(), bonusAwarded: true } }
    );
    await awardLedger({ userId, eventType: 'CHALLENGE_COMPLETED', referenceId: `${weekKey}:${challengeKey}`, points: 25 });
    await notifyUsers([userId], {
      type: 'CHALLENGE_COMPLETED',
      message: 'Weekly challenge completed. A 25-point bonus was added.',
      href: '/challenges',
      dedupeKey: `challenge:${userId}:${weekKey}:${challengeKey}`,
    });
  }
  return progress;
}

export async function attachBountyToStuckDoubts() {
  await connectDB();
  const cutoff = new Date(Date.now() - GAMIFICATION_CONFIG.bountyHours * 60 * 60 * 1000);
  const result = await Doubt.updateMany(
    { $and: [
      { status: 'OPEN' },
      { $or: [{ assignedHelper: { $exists: false } }, { assignedHelper: null }] },
      { createdAt: { $lte: cutoff } },
      { $or: [{ bountyPoints: { $lte: 0 } }, { bountyPoints: { $exists: false } }] },
    ] },
    { $set: { bountyPoints: GAMIFICATION_CONFIG.points.stuckDoubtBounty, bountyAttachedAt: new Date() } }
  );
  return result.modifiedCount || 0;
}

export async function computeWeeklyHallOfFame() {
  await connectDB();
  const now = new Date();
  const weekKey = getWeekKey(now);
  const since = new Date(now);
  since.setUTCDate(since.getUTCDate() - 7);
  const winners = await PointsLedger.aggregate([
    { $match: { eventType: 'ANSWER_VERIFIED', courseId: { $nin: ['', null] }, createdAt: { $gte: since } } },
    { $group: { _id: { course: '$courseId', user: '$userId' }, verifiedCount: { $sum: 1 }, points: { $sum: '$points' } } },
    { $sort: { '_id.course': 1, verifiedCount: -1, points: -1 } },
  ]);
  const seen = new Set();
  let count = 0;
  for (const winner of winners) {
    const course = winner._id.course;
    if (seen.has(course)) continue;
    seen.add(course);
    await HallOfFame.updateOne(
      { course, weekKey },
      { $setOnInsert: { course, weekKey, user: winner._id.user, verifiedCount: winner.verifiedCount, points: winner.points } },
      { upsert: true }
    );
    await notifyUsers([winner._id.user], {
      type: 'HELPER_OF_WEEK',
      message: `You are Helper of the Week for ${course}.`,
      href: '/leaderboard',
      dedupeKey: `helper-week:${course}:${weekKey}:${winner._id.user}`,
    });
    count += 1;
  }
  return count;
}

export async function gamificationSafe(action, label) {
  try {
    return await action();
  } catch (error) {
    console.error('GAMIFICATION_EVENT_FAILED', { label, name: error?.name || 'Error', code: error?.code || 'UNKNOWN' });
    return null;
  }
}
