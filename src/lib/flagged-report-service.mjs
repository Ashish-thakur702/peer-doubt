import { getModerationDoubtIds } from './auth/scope.mjs';

export async function getOpenVerifiedAnswerReportSummary({ user, Answer, Doubt, Report }) {
    const doubtIds = await getModerationDoubtIds(user, Doubt);
    if (doubtIds !== null && !doubtIds.length) {
        return { reportFilter: null, reportCount: 0, answerIds: [] };
    }

    const answerFilter = {
        status: 'VERIFIED',
        ...(doubtIds === null ? {} : { doubt: { $in: doubtIds } }),
    };
    const verifiedAnswerIds = await Answer.distinct('_id', answerFilter);
    if (!verifiedAnswerIds.length) {
        return { reportFilter: null, reportCount: 0, answerIds: [] };
    }

    const reportFilter = {
        targetType: 'answer',
        target: { $in: verifiedAnswerIds },
        status: 'OPEN',
    };
    const [reportCount, answerIds] = await Promise.all([
        Report.countDocuments(reportFilter),
        Report.distinct('target', reportFilter),
    ]);
    return { reportFilter, reportCount, answerIds };
}

export async function getOpenVerifiedFlaggedAnswers({ user, Answer, Doubt, Report, skip, limit }) {
    const summary = await getOpenVerifiedAnswerReportSummary({ user, Answer, Doubt, Report });
    if (!summary.answerIds.length) return { ...summary, items: [], total: 0 };

    const allReports = await Report.find(summary.reportFilter).select('target createdAt').sort({ createdAt: -1 }).lean();
    const orderedAnswerIds = [...new Set(allReports.map(({ target }) => target.toString()))];
    const pageAnswerIds = orderedAnswerIds.slice(skip, skip + limit);
    const [answers, reports] = await Promise.all([
        Answer.find({ _id: { $in: pageAnswerIds }, status: 'VERIFIED' })
            .populate('doubt', 'title description course topic unitNumber')
            .populate('helper', 'name role roles isHelper')
            .populate('verifiedBy', 'name')
            .lean(),
        Report.find({ ...summary.reportFilter, target: { $in: pageAnswerIds } })
            .populate('reporter', 'name role roles')
            .sort({ createdAt: -1 })
            .lean(),
    ]);
    const answerById = new Map(answers.map((answer) => [answer._id.toString(), answer]));
    const reportsByAnswer = new Map();
    for (const report of reports) {
        const key = report.target.toString();
        reportsByAnswer.set(key, [...(reportsByAnswer.get(key) || []), report]);
    }
    const items = pageAnswerIds.map((id) => {
        const answer = answerById.get(id);
        const answerReports = reportsByAnswer.get(id) || [];
        return answer ? {
            ...answer,
            reports: answerReports,
            latestReport: answerReports[0] || null,
        } : null;
    }).filter(Boolean);

    return { ...summary, items, total: orderedAnswerIds.length };
}
