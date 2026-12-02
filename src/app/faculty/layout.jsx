import { redirect } from 'next/navigation';
import { requirePageAccess } from '@/lib/page-access';

export default async function FacultyLayout({ children }) {
    const { error, status } = await requirePageAccess('/faculty');
    if (error) redirect(status === 401 ? '/login' : '/access-denied');
    return children;
}
