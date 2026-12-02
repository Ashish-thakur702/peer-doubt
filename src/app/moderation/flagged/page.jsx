import { redirect } from 'next/navigation';
import { requirePageAccess } from '@/lib/page-access';
import FlaggedAnswers from '@/components/moderation/FlaggedAnswers';

export const metadata = { title: 'Flagged answers' };

export default async function FlaggedAnswersPage() {
    const { error, status } = await requirePageAccess('/moderation/flagged');
    if (error) redirect(status === 401 ? '/login' : '/access-denied');
    return <FlaggedAnswers />;
}
