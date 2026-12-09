import KnowledgeBrowser from '@/components/knowledge/KnowledgeBrowser';
import { redirect } from 'next/navigation';
import { requirePageAccess } from '@/lib/page-access';
import { hasPermission } from '@/lib/auth/roles.mjs';
export const metadata = { title: 'Knowledge library' };
export default async function Page({ searchParams }) {
    const { user, error, status } = await requirePageAccess('/knowledge');
    if (error) redirect(status === 401 ? '/login' : '/access-denied');
    const params = await searchParams;
    const value = (key) => typeof params?.[key] === 'string' ? params[key] : '';
    return <KnowledgeBrowser canSave={hasPermission(user, 'canUseStudentFeatures')} initialFilters={{ q: value('q'), course: value('course'), topic: value('topic'), unitNumber: value('unitNumber'), faculty: value('faculty') }} initialSort={value('sort') || 'newest'} initialPage={value('page')} />;
}
