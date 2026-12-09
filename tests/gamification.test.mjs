import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { GAMIFICATION_CONFIG, getRank } from '../src/lib/gamification/config.js';

test('gamification points and rank thresholds are centralized', () => {
  assert.equal(GAMIFICATION_CONFIG.points.verifiedAnswer, 50);
  assert.equal(GAMIFICATION_CONFIG.points.acceptedAnswer, 10);
  assert.equal(GAMIFICATION_CONFIG.points.helpfulVote, 5);
  assert.equal(getRank(499).name, 'Mentor');
  assert.equal(getRank(500).name, 'Course Champion');
});

test('core moderation and quality events are wired to gamification safely', () => {
  const moderation = readFileSync(new URL('../src/lib/answer-moderation.js', import.meta.url), 'utf8');
  const accept = readFileSync(new URL('../src/app/api/answers/[id]/accept/route.js', import.meta.url), 'utf8');
  const feedback = readFileSync(new URL('../src/app/api/answers/[id]/feedback/route.js', import.meta.url), 'utf8');
  assert.match(moderation, /awardVerifiedAnswer/);
  assert.match(moderation, /gamificationSafe/);
  assert.match(accept, /awardAcceptedAnswer/);
  assert.match(feedback, /awardHelpfulVote/);
});

test('points ledger and reversal use unique event references', () => {
  const ledger = readFileSync(new URL('../src/models/PointsLedger.js', import.meta.url), 'utf8');
  const service = readFileSync(new URL('../src/lib/gamification/service.js', import.meta.url), 'utf8');
  assert.match(ledger, /userId: 1, eventType: 1, referenceId: 1/);
  assert.match(service, /ANSWER_VERIFIED_REVERSED/);
  assert.match(service, /gamificationSafe/);
});
