import nodemailer from 'nodemailer';

const NOTIFICATION_SUBJECTS = {
    ANSWER_VERIFIED: 'Your answer was verified',
    ANSWER_REJECTED: 'Your answer needs a revision',
    REVISION_REQUESTED: 'Your answer needs improvement',
    FOLLOWED_COURSE_ANSWER: 'A new verified answer is available',
    ANSWER_FLAGGED: 'A verified answer was reported for review',
};

let transporter;
let smtpMissingLogged = false;

function smtpConfig() {
    const host = process.env.SMTP_HOST?.trim();
    const port = Number(process.env.SMTP_PORT || 587);
    const from = process.env.SMTP_FROM_EMAIL?.trim() || process.env.SMTP_USER?.trim();
    if (!host || !from || !Number.isInteger(port) || port < 1 || port > 65535) return null;
    return {
        host,
        port,
        from,
        secure: process.env.SMTP_SECURE?.toLowerCase() === 'true' || port === 465,
        user: process.env.SMTP_USER?.trim(),
        password: process.env.SMTP_PASSWORD,
    };
}

function getTransport(config) {
    if (!transporter) {
        transporter = nodemailer.createTransport({
            host: config.host,
            port: config.port,
            secure: config.secure,
            ...(config.user && config.password ? { auth: { user: config.user, pass: config.password } } : {}),
        });
    }
    return transporter;
}

function escapeHtml(value) {
    return String(value || '').replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}

function absoluteHref(href) {
    const base = process.env.APP_URL?.trim() || process.env.NEXTAUTH_URL?.trim() || 'http://localhost:3000';
    try { return new URL(href, base).toString(); } catch { return `${base.replace(/\/$/, '')}/notifications`; }
}

function notificationContent(notification) {
    return {
        subject: NOTIFICATION_SUBJECTS[notification.type] || 'A new unStuck update',
        message: String(notification.message || 'There is a new update for your class.'),
        href: absoluteHref(notification.href || '/notifications'),
    };
}

async function deliverMail({ to, subject, text, html }) {
    const config = smtpConfig();
    if (!config) {
        if (!smtpMissingLogged) {
            console.warn('SMTP_NOT_CONFIGURED: email notifications are skipped until SMTP_HOST and SMTP_FROM_EMAIL are set.');
            smtpMissingLogged = true;
        }
        return false;
    }
    try {
        await getTransport(config).sendMail({ from: config.from, to, subject, text, html });
        return true;
    } catch (error) {
        console.error('SMTP_DELIVERY_FAILED', { name: error?.name || 'Error', code: error?.code || 'UNKNOWN' });
        return false;
    }
}

export async function sendNotificationEmail({ to, displayName, notification }) {
    if (!to) return false;
    const content = notificationContent(notification);
    const greeting = displayName ? `Hello ${displayName},` : 'Hello,';
    const text = `${greeting}\n\n${content.message}\n\nOpen update: ${content.href}\n\nLovely Professional University · unStuck`;
    const html = `<main style="font-family:Arial,sans-serif;line-height:1.6;color:#20251e;max-width:600px;margin:auto"><p>${escapeHtml(greeting)}</p><p>${escapeHtml(content.message)}</p><p><a href="${escapeHtml(content.href)}">Open update</a></p><hr><p style="font-size:12px;color:#62685f">Lovely Professional University · unStuck</p></main>`;
    return deliverMail({ to, subject: content.subject, text, html });
}

export async function sendDigestEmail({ to, displayName, notifications }) {
    if (!to || !notifications.length) return false;
    const entries = notifications.map((notification) => ({ ...notificationContent(notification), date: new Date(notification.createdAt).toLocaleString('en-IN') }));
    const greeting = displayName ? `Hello ${displayName},` : 'Hello,';
    const text = `${greeting}\n\nHere are your recent unStuck updates:\n\n${entries.map((entry) => `• ${entry.message} (${entry.date})\n  ${entry.href}`).join('\n')}\n\nLovely Professional University · unStuck`;
    const list = entries.map((entry) => `<li style="margin:0 0 16px"><p>${escapeHtml(entry.message)}</p><p style="font-size:12px;color:#62685f">${escapeHtml(entry.date)}</p><a href="${escapeHtml(entry.href)}">Open update</a></li>`).join('');
    const html = `<main style="font-family:Arial,sans-serif;line-height:1.6;color:#20251e;max-width:600px;margin:auto"><p>${escapeHtml(greeting)}</p><p>Here are your recent unStuck updates:</p><ol>${list}</ol><hr><p style="font-size:12px;color:#62685f">Lovely Professional University · unStuck</p></main>`;
    return deliverMail({ to, subject: `Your unStuck daily digest (${entries.length} updates)`, text, html });
}
