import ReportQueue from '@/components/moderation/ReportQueue';
import { redirect } from 'next/navigation';
import { requirePageAccess } from '@/lib/page-access';
export const metadata = { title: 'Reported content' };
export default async function Page() {
    const { error, status } = await requirePageAccess('/moderation/reports');
    if (error) redirect(status === 401 ? '/login' : '/access-denied');
    return <ReportQueue />;
}
