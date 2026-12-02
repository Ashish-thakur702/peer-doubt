import { withApiErrors } from '@/lib/api-errors';
import connectDB from '@/lib/db';
import { getAdminAnalyticsMetrics, getAdminAnalyticsReport, getAdminAnalyticsSummary } from '@/lib/admin-analytics';
import Answer from '@/models/Answer';
import Doubt from '@/models/Doubt';
import Report from '@/models/Report';
import ModerationLog from '@/models/ModerationLog';
import {
    ADMIN_ANALYTICS_CSV_COLUMNS,
    ADMIN_ANALYTICS_DEFAULT_LIMIT,
    ADMIN_ANALYTICS_EXPORT_MAX_LIMIT,
    ADMIN_ANALYTICS_MAX_LIMIT,
    ADMIN_ANALYTICS_REPORTS,
    ADMIN_UNANSWERED_DEFAULT_HOURS,
    ADMIN_UNANSWERED_MAX_HOURS,
} from '@/lib/admin-analytics-constants.mjs';
import { requirePermission } from '@/lib/session';

function csvCell(value) {
    const text = value instanceof Date ? value.toISOString() : String(value ?? '');
    const safeText = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
    return `"${safeText.replaceAll('"', '""')}"`;
}

function createCsv(report, items) {
    const columns = ADMIN_ANALYTICS_CSV_COLUMNS[report];
    return [columns.map(csvCell).join(','), ...items.map((item) => columns.map((column) => csvCell(item[column])).join(','))].join('\r\n');
}

async function handleGET(req) {
    const { user, error, status } = await requirePermission('canManageUsers');
    if (error) return Response.json({ msg: error }, { status });
    const url = new URL(req.url);
    const report = url.searchParams.get('report') || 'course';
    if (!ADMIN_ANALYTICS_REPORTS.includes(report)) return Response.json({ msg: 'Unknown analytics report' }, { status: 400 });
    const hoursValue = url.searchParams.get('hours');
    const hours = hoursValue ? Number(hoursValue) : ADMIN_UNANSWERED_DEFAULT_HOURS;
    if (!Number.isInteger(hours) || hours < 1 || hours > ADMIN_UNANSWERED_MAX_HOURS)
        return Response.json({ msg: `Choose a threshold between 1 and ${ADMIN_UNANSWERED_MAX_HOURS} hours` }, { status: 400 });
    const page = Math.max(1, Number.parseInt(url.searchParams.get('page') || '1', 10) || 1);
    const format = url.searchParams.get('format') || 'json';
    if (!['json', 'csv'].includes(format)) return Response.json({ msg: 'Unknown response format' }, { status: 400 });
    const maxLimit = format === 'csv' ? ADMIN_ANALYTICS_EXPORT_MAX_LIMIT : ADMIN_ANALYTICS_MAX_LIMIT;
    const requestedLimit = Number.parseInt(url.searchParams.get('limit') || String(ADMIN_ANALYTICS_DEFAULT_LIMIT), 10) || ADMIN_ANALYTICS_DEFAULT_LIMIT;
    const limit = Math.min(maxLimit, Math.max(1, requestedLimit));

    await connectDB();
    const [metrics, result, summary] = await Promise.all([
        getAdminAnalyticsMetrics(hours),
        getAdminAnalyticsReport(report, { skip: (page - 1) * limit, limit, hours }),
        getAdminAnalyticsSummary({ Answer, Doubt, Report, ModerationLog, user }),
    ]);
    const stats = summary.moderationStats;
    const items = report === 'verification'
        ? [{ verifiedAnswers: stats.verifiedAnswers, averageVerificationHours: stats.averageReviewHours }]
        : result.items;
    const pagination = { page, limit, total: report === 'verification' ? 1 : result.total, pages: Math.ceil((report === 'verification' ? 1 : result.total) / limit) };
    const dashboardMetrics = {
        ...metrics,
        ...stats,
        averageVerificationHours: stats.averageReviewHours,
        usersByRole: summary.usersByRole,
        topHelpers: summary.topHelpers,
        facultyActivity: summary.facultyActivity,
        crActivity: summary.crActivity,
    };
    if (format === 'csv') {
        return new Response(createCsv(report, items), {
            headers: {
                'Content-Type': 'text/csv; charset=utf-8',
                'Content-Disposition': `attachment; filename="unstuck-${report}-report-page-${page}.csv"`,
                'Cache-Control': 'private, no-store',
            },
        });
    }
    return Response.json({ report, hours, metrics: dashboardMetrics, items, pagination });
}

export const GET = withApiErrors(handleGET, { route: '/api/admin/analytics', method: 'GET' });
