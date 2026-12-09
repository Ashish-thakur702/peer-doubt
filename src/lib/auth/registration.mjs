export const DEFAULT_REGISTRATION_NUMBER_PATTERN = '^[A-Za-z0-9/-]{4,24}$';

const REGISTRATION_NUMBER_MAX_LENGTH = 40;

export function validateRegistrationPolicy({ email, registrationNumber = '' }) {
    const allowedDomains = String(process.env.ALLOWED_EMAIL_DOMAINS || '')
        .split(',')
        .map((domain) => domain.trim().toLowerCase().replace(/^@/, ''))
        .filter(Boolean);
    const emailDomain = String(email || '').trim().toLowerCase().split('@').at(-1);

    if (allowedDomains.length && !allowedDomains.includes(emailDomain)) {
        return 'Use an email address from an approved university domain.';
    }

    if (!registrationNumber) return null;
    if (registrationNumber.length > REGISTRATION_NUMBER_MAX_LENGTH) {
        return 'Registration number must be 40 characters or fewer.';
    }

    const patternText = process.env.REGISTRATION_NUMBER_PATTERN?.trim()
        || DEFAULT_REGISTRATION_NUMBER_PATTERN;
    if (patternText.length > 128) {
        return 'Registration-number validation is not configured correctly.';
    }

    try {
        if (!new RegExp(patternText).test(registrationNumber)) {
            return 'Registration number format is not valid.';
        }
    } catch {
        return 'Registration-number validation is not configured correctly.';
    }

    return null;
}
