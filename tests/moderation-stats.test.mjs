import assert from 'node:assert/strict';
import test from 'node:test';
import { getModerationStats } from '../src/lib/moderation-stats.js';

test('moderation badge counts agree with the corresponding list totals', async () => {
    const pending = [
        { status: 'PENDING' },
        { status: 'SUBMITTED' },
        { status: 'PENDING_REVIEW' },
    ];
    const openReports = [{}, {}, {}, {}];
    const flaggedAnswerIds = ['answer-1', 'answer-2'];
    const verifiedThisWeek = [{}, {}];
    const Answer = {
        countDocuments: async (filter) => {
            if (filter.status === 'VERIFIED' && filter.moderationHistory) return verifiedThisWeek.length;
            if (filter.status === 'VERIFIED') return 5;
            if (Array.isArray(filter.status?.$in)) return pending.filter((answer) => filter.status.$in.includes(answer.status)).length;
            return 0;
        },
        aggregate: async () => [],
        distinct: async () => ['answer-1', 'answer-2', 'answer-3'],
    };
    const Report = {
        countDocuments: async (filter) => filter.status === 'OPEN' && filter.targetType ? 3 : filter.status === 'OPEN' ? openReports.length : 0,
        distinct: async () => flaggedAnswerIds,
    };
    const stats = await getModerationStats({
        user: { role: 'admin', roles: ['admin'] },
        Answer,
        Doubt: {},
        Report,
    });

    assert.equal(stats.pendingReviews, pending.length);
    assert.equal(stats.openReports, openReports.length);
    assert.equal(stats.flaggedReports, flaggedAnswerIds.length);
    assert.equal(stats.verifiedThisWeek, verifiedThisWeek.length);
});
