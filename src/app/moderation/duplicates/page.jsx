import DuplicateQueue from '@/components/moderation/DuplicateQueue';
import { redirect } from 'next/navigation';
import { requirePageAccess } from '@/lib/page-access';
export const metadata = { title: 'Duplicate doubts' };
export default async function Page() {
    const { error, status } = await requirePageAccess('/moderation/duplicates');
    if (error) redirect(status === 401 ? '/login' : '/access-denied');
    return <DuplicateQueue />;
}
