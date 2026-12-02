import { redirect } from 'next/navigation';
import FacultyProfile from '@/components/FacultyProfile';
import { requirePageAccess } from '@/lib/page-access';

export const metadata = { title: 'Faculty profile' };

export default async function FacultyProfilePage() {
    const { error, status } = await requirePageAccess('/faculty/profile');
    if (error) redirect(status === 401 ? '/login' : '/access-denied');
    return <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8"><FacultyProfile /></div>;
}
