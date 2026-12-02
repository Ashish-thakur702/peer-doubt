import CourseOverview from '@/components/CourseOverview';
import { redirect } from 'next/navigation';
import { requirePageAccess } from '@/lib/page-access';

export const metadata = { title: 'Course' };

export default async function CoursePage({ params }) {
    const { error, status } = await requirePageAccess('/courses');
    if (error) redirect(status === 401 ? '/login' : '/access-denied');
    const { code } = await params;
    return <CourseOverview code={String(code || '').toUpperCase()} />;
}
