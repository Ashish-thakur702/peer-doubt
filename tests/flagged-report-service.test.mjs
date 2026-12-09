import assert from 'node:assert/strict';
import test from 'node:test';
import { getOpenVerifiedAnswerReportSummary } from '../src/lib/flagged-report-service.mjs';

test('open reports on verified answers are the flag source of truth', async () => {
    const answerId = 'verified-answer';
    let answerFilter;
    let reportFilter;
    const summary = await getOpenVerifiedAnswerReportSummary({
        user: { role: 'admin', roles: ['admin'] },
        Answer: {
            distinct: async (_field, filter) => {
                answerFilter = filter;
                return [answerId];
            },
        },
        Doubt: {},
        Report: {
            countDocuments: async (filter) => {
                reportFilter = filter;
                return 2;
            },
            distinct: async (_field, filter) => {
                reportFilter = filter;
                return [answerId];
            },
        },
    });

    assert.deepEqual(answerFilter, { status: 'VERIFIED' });
    assert.deepEqual(reportFilter, {
        targetType: 'answer',
        target: { $in: [answerId] },
        status: 'OPEN',
    });
    assert.equal(summary.reportCount, 2);
    assert.deepEqual(summary.answerIds, [answerId]);
});
