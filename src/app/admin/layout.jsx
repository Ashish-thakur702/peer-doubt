import { redirect } from 'next/navigation';
import { requirePageAccess } from '@/lib/page-access';

export default async function AdminLayout({ children }) {
    const { error, status } = await requirePageAccess('/admin');
    if (error) redirect(status === 401 ? '/login' : '/access-denied');
    return <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">{children}</div>;
}
