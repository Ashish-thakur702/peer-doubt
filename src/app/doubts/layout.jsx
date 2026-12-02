import { redirect } from 'next/navigation';
import { requirePageAccess } from '@/lib/page-access';

export default async function Layout({ children }) {
    const { error, status } = await requirePageAccess('/doubts/mine');
    if (error) redirect(status === 401 ? '/login' : '/access-denied');
    return <div className="mx-auto max-w-4xl px-5 py-8">{children}</div>;
}
