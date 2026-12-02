import ModerationDashboard from '@/components/moderation/ModerationDashboard';
import { redirect } from 'next/navigation';
import { requireAuth } from '@/lib/session';
import { hasPermission } from '@/lib/auth/roles.mjs';
import { isPageAllowedForRole } from '@/lib/navigation.mjs';

export const metadata = { title: 'Moderation overview' };

export default async function ModerationPage() {
    const { user, error, status } = await requireAuth();
    if (error) redirect(status === 401 ? '/login' : '/access-denied');
    if (!isPageAllowedForRole(user.roles, '/moderation')) redirect('/access-denied');
    if (!hasPermission(user, 'canViewModerationOverview')) redirect('/moderation/answers');
    return <ModerationDashboard />;
}
