import { getStatusLabel } from '@/lib/display-labels.mjs';

const MAP = {
    OPEN: 'bg-marker text-ink',
    CLAIMED: 'bg-pencil/10 text-pencil',
    ANSWERED: 'bg-ink/10 text-ink',
    PENDING: 'bg-marker text-ink',
    SUBMITTED: 'bg-marker text-ink',
    PENDING_REVIEW: 'bg-marker text-ink',
    ACCEPTED: 'bg-verified/10 text-verified',
    FACULTY_PENDING: 'bg-marker text-ink',
    REVISION_REQUESTED: 'bg-marker text-ink',
    VERIFIED: 'bg-verified/10 text-verified',
    RESOLVED: 'bg-verified/10 text-verified',
    DISMISSED: 'bg-rule text-graphite',
    DUPLICATE: 'bg-rule text-graphite',
    REJECTED: 'bg-margin/10 text-margin',
};

export default function StatusBadge({ status }) {
    const label = getStatusLabel(status);
    const cls = MAP[status] ?? 'bg-rule text-graphite';
    return (
        <span data-status={status || 'UNKNOWN'} className={`status-badge inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${cls}`}>
            {status === 'VERIFIED' && (
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                    <path d="M2 6.5l2.5 2.5L10 3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
            )}
            {label}
        </span>
    );
}
