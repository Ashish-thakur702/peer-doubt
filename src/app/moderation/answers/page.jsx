import AnswerQueue from '@/components/moderation/AnswerQueue';
import { redirect } from 'next/navigation';
import { requirePageAccess } from '@/lib/page-access';
export const metadata = { title: 'Answer review' };
export default async function Page({ searchParams }) {
    const { error, status } = await requirePageAccess('/moderation/answers');
    if (error) redirect(status === 401 ? '/login' : '/access-denied');
    const params = await searchParams;
    const value = (key) => typeof params?.[key] === 'string' ? params[key] : '';
    return <AnswerQueue initialStatus={value('status')} initialPage={value('page')} initialFocusId={value('focus')} initialFilters={{ q: value('q'), course: value('course'), topic: value('topic'), from: value('from'), to: value('to') }} />;
}
