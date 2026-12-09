export const ACTION_LABELS = Object.freeze({
    VERIFIED: 'Answer verified',
    REJECTED: 'Answer rejected',
    REVISION_REQUESTED: 'Revision requested',
    NEEDS_IMPROVEMENT: 'Improvement requested',
    RECONSIDERED: 'Answer reconsidered',
    FORWARDED_TO_FACULTY: 'Forwarded to faculty',
    ANSWER_FLAG_DISMISSED: 'Answer flag dismissed',
    ANSWER_SENT_BACK_FOR_REVISION: 'Answer sent back for revision',
    SENT_BACK_FOR_REVISION: 'Sent back for revision',
    RESOLVED: 'Report resolved',
    DISMISSED: 'Report dismissed',
    FLAGGED: 'Flagged for review',
    REPORT_FLAGGED_FOR_REVIEW: 'Report flagged for review',
    CONTENT_REPORTED: 'Content reported',
    VERIFIED_ANSWER_REPORTED: 'Verified answer reported',
    DUPLICATE_CONFIRMED: 'Duplicate confirmed',
    DUPLICATE_DISMISSED: 'Duplicate dismissed',
    KNOWLEDGE_ARCHIVED: 'Knowledge archived',
    KNOWLEDGE_UNPUBLISHED: 'Knowledge unpublished',
    KNOWLEDGE_RESTORED: 'Knowledge restored',
    USER_ACCESS_UPDATED: 'User access updated',
    USER_ROLE_CHANGED: 'Role changed',
    USER_COURSES_ASSIGNED: 'Courses assigned',
    USER_DEPARTMENT_UPDATED: 'Department updated',
    USER_SUSPENDED: 'User suspended',
    USER_REACTIVATED: 'User reactivated',
});

export const STATUS_LABELS = Object.freeze({
    OPEN: 'Open',
    CLAIMED: 'Being answered',
    ANSWERED: 'Answered',
    PENDING: 'Awaiting review',
    SUBMITTED: 'Awaiting review',
    PENDING_REVIEW: 'Awaiting review',
    ACCEPTED: 'Accepted by asker',
    FACULTY_PENDING: 'Awaiting faculty verification',
    REVISION_REQUESTED: 'Correction requested',
    VERIFIED: 'Verified',
    RESOLVED: 'Resolved',
    DISMISSED: 'Dismissed',
    DUPLICATE: 'Duplicate',
    REJECTED: 'Rejected',
    ACTIVE: 'Published',
    ARCHIVED: 'Archived',
    FLAGGED: 'Flagged for review',
});

export const MODERATION_ACTIONS = Object.freeze(Object.keys(ACTION_LABELS));

export function getActionLabel(action) {
    return ACTION_LABELS[action] || String(action || 'Unknown action').replaceAll('_', ' ').toLowerCase();
}

export function getStatusLabel(status) {
    return STATUS_LABELS[status] || 'Status unavailable';
}
