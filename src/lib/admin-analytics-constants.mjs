export const ADMIN_UNANSWERED_DEFAULT_HOURS = 48;
export const ADMIN_UNANSWERED_MAX_HOURS = 720;
export const ADMIN_ANALYTICS_WEEKS = 12;
export const ADMIN_ANALYTICS_DEFAULT_LIMIT = 25;
export const ADMIN_ANALYTICS_MAX_LIMIT = 50;
export const ADMIN_ANALYTICS_EXPORT_MAX_LIMIT = 5000;

export const ADMIN_ANALYTICS_REPORTS = Object.freeze([
    'course', 'section', 'weekly', 'unanswered', 'verification', 'duplicates', 'faculty', 'cr',
]);

export const ADMIN_ANALYTICS_CSV_COLUMNS = Object.freeze({
    course: ['course', 'totalDoubts', 'duplicateDoubts'],
    section: ['section', 'totalDoubts', 'duplicateDoubts'],
    weekly: ['weekStarting', 'totalDoubts', 'duplicateDoubts'],
    unanswered: ['_id', 'title', 'course', 'status', 'section', 'authorName', 'createdAt'],
    verification: ['verifiedAnswers', 'averageVerificationHours'],
    duplicates: ['totalDoubts', 'duplicateDoubts', 'duplicateRatePercent'],
    faculty: ['userId', 'name', 'totalActions', 'verified', 'rejected', 'revisionRequests', 'lastActionAt'],
    cr: ['userId', 'name', 'totalActions', 'reviewed', 'forwarded', 'rejected', 'lastActionAt'],
});

export const FACULTY_ANALYTICS_ACTIONS = Object.freeze([
    'VERIFIED', 'REJECTED', 'REVISION_REQUESTED', 'ANSWER_FLAG_DISMISSED', 'ANSWER_SENT_BACK_FOR_REVISION',
]);

export const CR_ANALYTICS_ACTIONS = Object.freeze(['FORWARDED_TO_FACULTY', 'REJECTED']);
