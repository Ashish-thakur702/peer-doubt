import NotificationCenter from '@/components/NotificationCenter';
import { redirect } from 'next/navigation';
import { requirePageAccess } from '@/lib/page-access';

export default async function NotificationsPage() {
    const { error, status } = await requirePageAccess('/notifications');
    if (error) redirect(status === 401 ? '/login' : '/access-denied');
    return <NotificationCenter />;
}
