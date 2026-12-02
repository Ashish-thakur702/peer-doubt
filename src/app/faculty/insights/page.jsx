import FacultyInsights from '@/components/faculty/FacultyInsights';

export const metadata = { title: 'Course insights' };

export default async function FacultyInsightsPage({ searchParams }) {
    const params = await searchParams;
    const initialCourse = typeof params?.course === 'string' ? params.course.trim().toUpperCase() : '';
    return <FacultyInsights initialCourse={initialCourse} />;
}
