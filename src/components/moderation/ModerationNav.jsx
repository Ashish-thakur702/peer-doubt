'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useEffect, useState } from 'react';
import { fetchWithTimeout } from '@/lib/client-fetch';
import { hasPermission } from '@/lib/auth/roles.mjs';
import { isPageAllowedForRole } from '@/lib/navigation.mjs';

const ITEMS = [
    { href: '/moderation', label: 'Overview', permission: 'canViewModerationDesk' },
    { href: '/moderation/answers', label: 'Review queue', permission: 'canReviewQueue', metric: 'pendingReviews' },
    { href: '/moderation/flagged', label: 'Flagged', permission: 'canAccessFlagged', metric: 'flaggedReports' },
    { href: '/moderation/duplicates', label: 'Duplicate merge', permission: 'canMergeDuplicates' },
    { href: '/moderation/reports', label: 'Reports', permission: 'canViewReports', metric: 'openReports' },
    { href: '/moderation/history', label: 'History', permission: 'canViewModerationHistory' },
];

export default function ModerationNav() {
    const pathname = usePathname();
    const { data: session } = useSession();
    const roles = session?.user?.roles || (session?.user?.role ? [session.user.role] : []);
    const roleKey = roles.join(',');
    const canReviewQueue = hasPermission(roles, 'canReviewQueue');
    const canViewOverview = hasPermission(roles, 'canViewModerationOverview');
    const [counts, setCounts] = useState(null);
    const items = ITEMS.filter((item) => hasPermission(roles, item.permission) && isPageAllowedForRole(roles, item.href));

    useEffect(() => {
        if (!canReviewQueue) return undefined;
        let active = true;
        fetchWithTimeout(canViewOverview
            ? '/api/moderation/stats'
            : '/api/moderation/queue?type=answers&status=PENDING&page=1&limit=1')
            .then(async (response) => {
                const data = await response.json();
                if (!response.ok) throw new Error(data.msg || 'Could not load navigation counts.');
                if (active) setCounts(canViewOverview ? data.stats || {} : { pendingReviews: data.pagination?.total || 0 });
            })
            .catch(() => {
                if (active) setCounts(null);
            });
        return () => { active = false; };
    }, [session?.user?.id, roleKey, canReviewQueue, canViewOverview]);

    return (
        <nav aria-label="Moderation navigation" className="sticky z-40 -mx-1 flex gap-1 overflow-x-auto border-b border-rule bg-paper px-1 pb-3 pt-2" style={{ top: 'var(--app-topbar-height)' }}>
            {items.map((item) => {
                const active = item.href === '/moderation' ? pathname === item.href : pathname.startsWith(item.href);
                const count = item.metric && counts ? counts[item.metric] : null;
                const label = Number.isSafeInteger(count) ? `${item.label} ${count}` : item.label;
                return <Link key={item.href} href={item.href} aria-current={active ? 'page' : undefined}
                    className={`shrink-0 rounded-lg px-3 py-2 text-sm font-semibold transition ${active ? 'bg-ink text-paper' : 'text-graphite hover:bg-sheet hover:text-ink'}`}>
                    {label}
                </Link>;
            })}
        </nav>
    );
}
