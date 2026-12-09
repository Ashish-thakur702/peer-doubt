import { redirect } from 'next/navigation';
import { requirePageAccess } from '@/lib/page-access';

export default async function HelperProfileLayout({ children }) {
    const { error, status } = await requirePageAccess('/helper/profile');
    if (error) redirect(status === 401 ? '/login' : '/access-denied');
    return children;
}
