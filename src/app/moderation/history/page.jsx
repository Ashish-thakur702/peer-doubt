import ModerationHistory from '@/components/moderation/ModerationHistory';
import { redirect } from 'next/navigation';
import { requirePageAccess } from '@/lib/page-access';
export const metadata = { title: 'Moderation history' };
export default async function Page() {
    const { error, status } = await requirePageAccess('/moderation/history');
    if (error) redirect(status === 401 ? '/login' : '/access-denied');
    return <ModerationHistory />;
}
