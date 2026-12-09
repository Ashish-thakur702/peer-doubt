import { redirect } from 'next/navigation';
import { requirePermission } from '@/lib/session';

export default async function Layout({ children }) {
    const { error, status } = await requirePermission('canAnswerDoubts');
    if (error) redirect(status === 401 ? '/login' : '/access-denied');
    return <div className="mx-auto max-w-4xl px-5 py-8">{children}</div>;
}
