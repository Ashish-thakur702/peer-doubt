export const RATE_LIMIT_RETENTION_MS = 24 * 60 * 60 * 1000;

export const RATE_LIMITS = Object.freeze({
    loginIp: { name: 'login-ip', requests: 30, windowMs: 15 * 60 * 1000 },
    loginIdentity: { name: 'login-identity', requests: 8, windowMs: 15 * 60 * 1000 },
    registration: { name: 'registration', requests: 4, windowMs: 60 * 60 * 1000 },
    doubtSubmission: { name: 'doubt-submission', requests: 6, windowMs: 60 * 60 * 1000 },
    answerSubmission: { name: 'answer-submission', requests: 8, windowMs: 60 * 60 * 1000 },
    reportSubmission: { name: 'report-submission', requests: 6, windowMs: 15 * 60 * 1000 },
});

export const ABUSE_FILTER_MESSAGE = 'Please remove profanity or promotional spam and try again.';
export const DEFAULT_ABUSE_WORDS = Object.freeze([
    'fuck', 'shit', 'bitch', 'asshole', 'cunt', 'buy followers', 'free crypto', 'click here to win',
]);
