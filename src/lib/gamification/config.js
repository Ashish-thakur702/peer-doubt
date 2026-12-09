export const GAMIFICATION_CONFIG = Object.freeze({
  points: Object.freeze({
    verifiedAnswer: 50,
    acceptedAnswer: 10,
    helpfulVote: 5,
    stuckDoubtBounty: 15,
    bountyMultiplier: 1,
  }),
  badgeDefinitions: Object.freeze({
    firstVerified: { name: 'First Verified Answer', threshold: 1, description: 'Earned a first faculty-verified answer.' },
    tenVerified: { name: '10 Verified Answers', threshold: 10, description: 'Reached 10 faculty-verified answers.' },
    revisionMaster: { name: 'Revision Master', threshold: 1, description: 'Fixed an answer after feedback.' },
    quickResponder: { name: 'Quick Responder', threshold: 60 * 60 * 1000, description: 'Answered within 60 minutes of a doubt being asked.' },
    courseExpert: { name: 'Course Expert', threshold: 5, description: 'Earned 5 verified answers in one course.' },
  }),
  ranks: Object.freeze([
    { name: 'Newcomer', minPoints: 0 },
    { name: 'Helper', minPoints: 50 },
    { name: 'Mentor', minPoints: 200 },
    { name: 'Course Champion', minPoints: 500 },
  ]),
  bountyHours: 24,
  freezePerWeek: 1,
  challengeResetDay: 1,
  examWeeks: [],
});

export function getExamWeeks() {
  try {
    const configured = JSON.parse(process.env.GAMIFICATION_EXAM_WEEKS || '[]');
    return Array.isArray(configured) ? configured : GAMIFICATION_CONFIG.examWeeks;
  } catch {
    return GAMIFICATION_CONFIG.examWeeks;
  }
}

export function getRank(points) {
  return [...GAMIFICATION_CONFIG.ranks].reverse().find((rank) => points >= rank.minPoints) || GAMIFICATION_CONFIG.ranks[0];
}
