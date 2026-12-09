import connectDB from '../src/lib/db.js';
import User from '../src/models/User.js';
import Course from '../src/models/Course.js';
import Doubt from '../src/models/Doubt.js';
import Answer from '../src/models/Answer.js';
import KnowledgeReview from '../src/models/KnowledgeReview.js';
import PointsLedger from '../src/models/PointsLedger.js';
import GamificationProfile from '../src/models/GamificationProfile.js';
import ChallengeProgress from '../src/models/ChallengeProgress.js';
import HallOfFame from '../src/models/HallOfFame.js';
import { GAMIFICATION_CONFIG, getRank } from '../src/lib/gamification/config.js';
import mongoose from 'mongoose';

const MARKER = 'gamification-demo';
const APPLY = process.argv.includes('--apply');
const HELPER_EMAIL = getOption('--helper-email');
const STUDENT_EMAIL = getOption('--student-email');
const FACULTY_EMAIL = getOption('--faculty-email');
const now = new Date();
const dateKey = now.toISOString().slice(0, 10);
const weekKey = getWeekKey(now);

function getOption(name) {
  const inlineOption = process.argv.find((argument) => argument.startsWith(`${name}=`));
  const optionIndex = process.argv.indexOf(name);
  const value = inlineOption
    ? inlineOption.slice(name.length + 1)
    : optionIndex >= 0 ? process.argv[optionIndex + 1] : '';
  return value && !value.startsWith('--') ? value.trim().toLowerCase() : '';
}

function getWeekKey(date) {
  const day = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  day.setUTCDate(day.getUTCDate() + 4 - (day.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(day.getUTCFullYear(), 0, 1));
  const week = Math.ceil((((day - yearStart) / 86400000) + 1) / 7);
  return `${day.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

function id(value) {
  return value?._id ? String(value._id) : null;
}

async function findExistingRole(role, exceptId, email = '') {
  const filter = { $or: [{ role }, { roles: role }, ...(role === 'helper' ? [{ isHelper: true }] : [])] };
  if (exceptId) filter._id = { $ne: exceptId };
  if (email) filter.email = email;
  return User.findOne(filter).sort({ _id: 1 }).select('_id email role roles isHelper').lean();
}

async function planSeed() {
  await connectDB();
  const helper = await findExistingRole('helper', null, HELPER_EMAIL);
  const student = await findExistingRole('student', helper?._id, STUDENT_EMAIL);
  const faculty = await findExistingRole('faculty', null, FACULTY_EMAIL);
  const selectedCourse = await Course.findOne({ code: 'DAA', active: { $ne: false } }).select('_id code title').lean()
    || await Course.findOne({ active: { $ne: false } }).sort({ code: 1 }).select('_id code title').lean();

  const missing = [];
  if (!helper) missing.push(HELPER_EMAIL ? `existing helper user matching ${HELPER_EMAIL}` : 'existing helper user');
  if (!student) missing.push(STUDENT_EMAIL ? `existing student user matching ${STUDENT_EMAIL} distinct from helper` : 'existing student user distinct from helper');
  if (!faculty) missing.push(FACULTY_EMAIL ? `existing faculty user matching ${FACULTY_EMAIL}` : 'existing faculty user');
  if (!selectedCourse) missing.push('existing course');
  if (missing.length) {
    return { missing, items: [], conflicts: [] };
  }

  const existingSeedDoubt = await Doubt.collection.findOne({ seed: MARKER, seedKey: 'bounty-doubt' });
  let doubt = existingSeedDoubt
    ? { _id: existingSeedDoubt._id, title: existingSeedDoubt.title, course: existingSeedDoubt.course, bountyPoints: existingSeedDoubt.bountyPoints, seeded: true }
    : null;
  if (!doubt) {
    const unansweredDoubts = await Doubt.find({
      course: selectedCourse.code,
      status: 'OPEN',
      $and: [{ $or: [{ assignedHelper: null }, { assignedHelper: { $exists: false } }] }],
    }).sort({ createdAt: 1 }).select('_id title course bountyPoints').lean();
    const answeredIds = new Set((await Answer.distinct('doubt', { doubt: { $in: unansweredDoubts.map((item) => item._id) } })).map(String));
    doubt = unansweredDoubts.find((candidate) => !answeredIds.has(id(candidate)) && !(candidate.bountyPoints > 0)) || null;
  }
  if (!doubt) missing.push(`existing unanswered, unclaimed ${selectedCourse.code} doubt without a bounty`);

  const fixed = {
    ledger: { userId: helper._id, eventType: 'ANSWER_VERIFIED', referenceId: `${MARKER}:verified-answer` },
    helperProfile: { user: helper._id, seedKey: 'helper-profile' },
    studentProfile: { user: student._id, seedKey: 'student-profile' },
    challenge: { user: helper._id, weekKey, challengeKey: `answerOpen${selectedCourse.code}` },
    hallOfFame: { course: selectedCourse.code, weekKey },
  };
  const [ledger, helperProfile, studentProfile, challenge, hallOfFame] = await Promise.all([
    PointsLedger.collection.findOne({ userId: fixed.ledger.userId, eventType: fixed.ledger.eventType, referenceId: fixed.ledger.referenceId }),
    GamificationProfile.collection.findOne({ user: fixed.helperProfile.user }),
    GamificationProfile.collection.findOne({ user: fixed.studentProfile.user }),
    ChallengeProgress.collection.findOne({ user: fixed.challenge.user, weekKey, challengeKey: fixed.challenge.challengeKey }),
    HallOfFame.collection.findOne({ course: selectedCourse.code, weekKey }),
  ]);
  const conflicts = [];
  if (ledger && (ledger.seed !== MARKER || ledger.seedKey !== 'verified-answer')) conflicts.push('points ledger identity already exists without the expected seed marker');
  const otherLedgerCount = await PointsLedger.collection.countDocuments({
    userId: helper._id,
    $nor: [{ eventType: 'ANSWER_VERIFIED', referenceId: `${MARKER}:verified-answer`, seed: MARKER, seedKey: 'verified-answer' }],
  });
  if (otherLedgerCount) conflicts.push('selected helper already has points ledger entries; refusing to alter the one-record rank result');
  const recentCourseLedgerCount = await PointsLedger.collection.countDocuments({
    courseId: selectedCourse.code,
    eventType: 'ANSWER_VERIFIED',
    points: { $gt: 0 },
    createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
    $nor: [{ userId: helper._id, referenceId: `${MARKER}:verified-answer`, seed: MARKER, seedKey: 'verified-answer' }],
  });
  if (recentCourseLedgerCount) conflicts.push('course already has recent verified-answer ledger rows; refusing a seed that would not yield exactly one leaderboard row');
  if (helperProfile && (helperProfile.seed !== MARKER || helperProfile.seedKey !== 'helper-profile')) conflicts.push('helper already has a gamification profile; refusing to modify it');
  if (studentProfile && (studentProfile.seed !== MARKER || studentProfile.seedKey !== 'student-profile')) conflicts.push('student already has a gamification profile; refusing to modify it');
  const priorStudentReviews = await KnowledgeReview.countDocuments({ user: student._id, course: selectedCourse.code });
  if (priorStudentReviews) conflicts.push('selected student already has revision reviews; refusing a study goal that would not begin at 0/20');
  if (challenge && (challenge.seed !== MARKER || challenge.seedKey !== 'weekly-challenge')) conflicts.push('weekly challenge identity already exists without the expected seed marker');
  if (hallOfFame && (hallOfFame.seed !== MARKER || hallOfFame.seedKey !== 'helper-of-week')) conflicts.push('course/week hall-of-fame identity already exists without the expected seed marker');
  if (doubt && !doubt.seeded) {
    const storedDoubt = await Doubt.collection.findOne({ _id: doubt._id });
    if (storedDoubt?.seed !== undefined && storedDoubt.seed !== MARKER) conflicts.push('selected doubt already has a different seed marker');
    if (storedDoubt?.bountyPoints > 0 && storedDoubt.seed !== MARKER) conflicts.push('selected doubt already has a bounty');
  }

  const items = [
    { type: 'points ledger', key: fixed.ledger.referenceId, state: ledger?.seed === MARKER ? 'already seeded (no-op)' : 'insert', userId: id(helper), course: selectedCourse.code, eventType: 'ANSWER_VERIFIED', points: GAMIFICATION_CONFIG.points.verifiedAnswer },
    { type: 'helper badge', key: 'helper-profile / firstVerified', state: helperProfile?.seed === MARKER ? 'already seeded (no-op)' : 'insert', userId: id(helper), badge: 'First Verified Answer' },
    { type: 'derived helper rank', state: 'derived from the ledger above', rank: getRank(GAMIFICATION_CONFIG.points.verifiedAnswer).name },
    { type: 'student streak', key: 'student-profile / streak', state: studentProfile?.seed === MARKER ? 'already seeded (no-op)' : 'insert', userId: id(student), current: 1, freezeAvailable: true },
    { type: 'weekly challenge', key: `${weekKey}:answerOpen${selectedCourse.code}`, state: challenge?.seed === MARKER && challenge?.seedKey === 'weekly-challenge' ? 'already seeded (no-op)' : 'insert', userId: id(helper), title: `Answer 3 open ${selectedCourse.code} doubts`, progress: '0/3', weekKey },
    { type: 'helper of the week', key: `${selectedCourse.code}:${weekKey}`, state: hallOfFame?.seed === MARKER && hallOfFame?.seedKey === 'helper-of-week' ? 'already seeded (no-op)' : 'insert', userId: id(helper), course: selectedCourse.code, weekKey },
    { type: 'doubt bounty', key: doubt ? id(doubt) : 'not available', state: doubt?.seeded ? 'already seeded (no-op)' : doubt ? 'set bountyPoints plus required seed marker fields only' : 'missing', setFields: ['bountyPoints', 'seed', 'seedKey'], doubtId: doubt ? id(doubt) : null, title: doubt?.title || null, course: selectedCourse.code, points: GAMIFICATION_CONFIG.points.stuckDoubtBounty },
    { type: 'contribution certificate', state: 'no seed; renders from helper ledger/profile' },
    { type: 'student study goal', key: 'student-profile / studyGoals', state: studentProfile?.seed === MARKER ? 'already seeded (no-op)' : 'insert', userId: id(student), course: selectedCourse.code, title: 'Revise 20 entries before exams', progress: '0/20' },
    { type: 'leaderboard', state: 'no seed; one ledger entry should produce one row' },
  ];

  return {
    missing,
    conflicts,
    context: {
      helperId: id(helper),
      helperEmail: helper.email,
      studentId: id(student),
      studentEmail: student.email,
      facultyId: id(faculty),
      facultyEmail: faculty.email,
      course: selectedCourse.code,
      challengeKey: fixed.challenge.challengeKey,
      weekKey,
      doubtId: id(doubt),
    },
    items,
    alreadySeeded: { ledger: Boolean(ledger?.seed === MARKER), helperProfile: Boolean(helperProfile?.seed === MARKER), studentProfile: Boolean(studentProfile?.seed === MARKER), challenge: Boolean(challenge?.seed === MARKER), hallOfFame: Boolean(hallOfFame?.seed === MARKER) },
  };
}

async function applySeed(plan) {
  const { context } = plan;
  if (!mongoose.isValidObjectId(context.doubtId)) throw new Error('The selected doubt ID is invalid.');
  const helperId = (await User.findById(context.helperId).select('_id').lean())._id;
  const studentId = (await User.findById(context.studentId).select('_id').lean())._id;
  const doubtId = new mongoose.Types.ObjectId(context.doubtId);
  const createdAt = new Date();
  const models = [
    [PointsLedger, { userId: helperId, eventType: 'ANSWER_VERIFIED', referenceId: `${MARKER}:verified-answer`, seed: MARKER, seedKey: 'verified-answer' }, {
      userId: helperId, courseId: context.course, eventType: 'ANSWER_VERIFIED', referenceId: `${MARKER}:verified-answer`,
      points: GAMIFICATION_CONFIG.points.verifiedAnswer, createdAt, seed: MARKER, seedKey: 'verified-answer',
    }],
    [GamificationProfile, { user: helperId, seed: MARKER, seedKey: 'helper-profile' }, {
      user: helperId, leaderboardVisible: true, badges: [{ key: 'firstVerified', name: GAMIFICATION_CONFIG.badgeDefinitions.firstVerified.name, earnedAt: createdAt, seed: MARKER, seedKey: 'firstVerified' }],
      seed: MARKER, seedKey: 'helper-profile', createdAt, updatedAt: createdAt,
    }],
    [GamificationProfile, { user: studentId, seed: MARKER, seedKey: 'student-profile' }, {
      user: studentId, leaderboardVisible: true, streakCurrent: 1, streakBest: 1, lastActiveDate: dateKey, freezeUsed: false, freezeWeek: '',
      studyGoals: [{ course: context.course, target: 20, progress: 0, label: 'Revise 20 entries before exams', seed: MARKER, seedKey: 'study-goal' }],
      seed: MARKER, seedKey: 'student-profile', createdAt, updatedAt: createdAt,
    }],
    [ChallengeProgress, { user: helperId, weekKey, challengeKey: context.challengeKey, seed: MARKER, seedKey: 'weekly-challenge' }, {
      user: helperId, weekKey, challengeKey: context.challengeKey, progress: 0, target: 3, completed: false, bonusAwarded: false,
      seed: MARKER, seedKey: 'weekly-challenge', createdAt, updatedAt: createdAt,
    }],
    [HallOfFame, { course: context.course, weekKey, seed: MARKER, seedKey: 'helper-of-week' }, {
      course: context.course, weekKey, user: helperId, verifiedCount: 1, points: GAMIFICATION_CONFIG.points.verifiedAnswer,
      seed: MARKER, seedKey: 'helper-of-week', createdAt, updatedAt: createdAt,
    }],
  ];
  for (const [model, filter, document] of models) {
    await model.collection.updateOne(filter, { $setOnInsert: document }, { upsert: true });
  }
  const seededDoubt = await Doubt.collection.findOne({ _id: doubtId, seed: MARKER, seedKey: 'bounty-doubt' });
  if (!seededDoubt) {
    const result = await Doubt.collection.updateOne(
      { _id: doubtId, status: 'OPEN', $and: [{ $or: [{ assignedHelper: null }, { assignedHelper: { $exists: false } }] }, { $or: [{ bountyPoints: { $exists: false } }, { bountyPoints: 0 }] }] },
      { $set: { bountyPoints: GAMIFICATION_CONFIG.points.stuckDoubtBounty, seed: MARKER, seedKey: 'bounty-doubt' } }
    );
    if (result.matchedCount !== 1 || result.modifiedCount !== 1) {
      throw new Error('The selected doubt changed after the seed plan; its bounty was not updated.');
    }
  }
}

async function main() {
  try {
    const plan = await planSeed();
    console.log(JSON.stringify({ mode: APPLY ? 'APPLY' : 'DRY RUN', marker: MARKER, plan }, null, 2));
    if (plan.missing?.length || plan.conflicts?.length) {
      console.error('Seed stopped: required existing records are missing or a target conflicts. No writes were made.');
      process.exitCode = 2;
      return;
    }
    if (APPLY) {
      await applySeed(plan);
      console.log('Seed applied. Reruns are idempotent; no existing unmarked records were updated.');
    } else {
      console.log('Dry run only. No documents were written. Use --apply only after approving this exact plan.');
    }
  } finally {
    await (await import('mongoose')).default.disconnect();
  }
}

main().catch((error) => {
  console.error('Gamification demo seed failed:', error?.message || error);
  process.exitCode = 1;
});
