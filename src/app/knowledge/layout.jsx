import { redirect } from 'next/navigation';
import { requirePageAccess } from '@/lib/page-access';

export default async function KnowledgeLayout({ children }) {
    const { error, status } = await requirePageAccess('/knowledge');
    if (error) redirect(status === 401 ? '/login' : '/access-denied');
    return children;
}
