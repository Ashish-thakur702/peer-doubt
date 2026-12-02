import SavedKnowledge from '@/components/knowledge/SavedKnowledge';
import { redirect } from 'next/navigation';
import { requirePageAccess } from '@/lib/page-access';

export const metadata = { title: 'Saved knowledge' };
export default async function SavedKnowledgePage() {
    const { error, status } = await requirePageAccess('/knowledge/saved');
    if (error) redirect(status === 401 ? '/login' : '/access-denied');
    return <SavedKnowledge />;
}
