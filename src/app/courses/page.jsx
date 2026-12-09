import Link from 'next/link';
import { redirect } from 'next/navigation';
import { listActiveCourses } from '@/lib/course-service';
import { requirePageAccess } from '@/lib/page-access';

export const metadata = { title: 'Courses' };

export default async function CoursesPage() {
    const { error, status } = await requirePageAccess('/courses');
    if (error) redirect(status === 401 ? '/login' : '/access-denied');
    const courses = await listActiveCourses();

    return (
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
            <header className="mb-7 max-w-3xl"><p className="text-xs font-bold uppercase tracking-[0.16em] text-pencil">Course catalog</p><h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Learn by course</h1><p className="mt-3 text-sm leading-6 text-graphite">Browse unit-wise verified explanations and current questions from your classes.</p></header>
            {courses.length ? <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {courses.map((course) => <li key={course.code}>
                    <Link href={`/courses/${encodeURIComponent(course.code)}`} className="card block h-full p-5 transition hover:border-pencil/40 hover:shadow-[var(--ui-shadow)]">
                        <p className="text-xs font-bold uppercase tracking-wide text-pencil">{course.code} · {course.department}</p>
                        <h2 className="mt-2 text-lg font-bold">{course.title}</h2>
                        <p className="mt-2 text-sm text-graphite">{course.units.length} units{course.semester ? ` · Semester ${course.semester}` : ''}</p>
                        <span className="mt-5 inline-flex text-sm font-semibold text-pencil">Open course <span className="ml-1" aria-hidden="true">→</span></span>
                    </Link>
                </li>)}
            </ul> : <p className="card p-6 text-sm text-graphite">No active courses are available yet.</p>}
        </div>
    );
}
