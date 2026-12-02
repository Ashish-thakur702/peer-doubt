import HelperWorkspace from '@/components/helper/HelperWorkspace';
import { redirect } from 'next/navigation';
import { requirePageAccess } from '@/lib/page-access';

export const metadata = { title: 'Help classmates' };

export default async function HelperPage() {
    const { error, status } = await requirePageAccess('/helper');
    if (error) redirect(status === 401 ? '/login' : '/access-denied');

    return <HelperWorkspace />;
}
