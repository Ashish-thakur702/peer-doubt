import { redirect } from 'next/navigation';
import { requireAuth } from '@/lib/session';
import { roleLabel, getPrimaryRole } from '@/lib/auth/roles.mjs';
import GamificationSummary from '@/components/GamificationSummary';
import StudyGoalsCard from '@/components/StudyGoalsCard';

export const metadata = { title: 'My profile' };

const PROFILE_FIELDS = [
    ['Registration number', 'registrationNumber'],
    ['Programme', 'programme'],
    ['Section', 'section'],
    ['Semester', 'semester'],
];

export default async function ProfilePage() {
    const { user, error, status } = await requireAuth();
    if (status === 401) redirect('/login');
    if (status === 403) redirect('/access-denied');

    if (!user) {
        return <div className="mx-auto max-w-3xl px-4 py-10"><section className="card p-6" role="alert"><h1 className="text-xl font-bold">Profile unavailable</h1><p className="mt-2 text-sm text-graphite">{error || 'Your profile could not be loaded. Try again shortly.'}</p></section></div>;
    }

    const primaryRole = getPrimaryRole(user.roles || [user.role]);

    return (
        <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
            <header className="mb-6">
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-pencil">Account</p>
                <h1 className="mt-2 text-3xl font-bold tracking-tight">My profile</h1>
                <p className="mt-2 text-sm text-graphite">Your account and student details.</p>
            </header>
            <section className="card p-5 sm:p-7" aria-labelledby="profile-details-heading">
                <h2 id="profile-details-heading" className="text-lg font-bold">Profile details</h2>
                <dl className="mt-5 grid gap-4 sm:grid-cols-2">
                    <div><dt className="text-xs font-semibold text-graphite">Name</dt><dd className="mt-1 break-words text-sm">{user.name}</dd></div>
                    <div><dt className="text-xs font-semibold text-graphite">Email</dt><dd className="mt-1 break-words text-sm">{user.email}</dd></div>
                    <div><dt className="text-xs font-semibold text-graphite">Account role</dt><dd className="mt-1 text-sm">{roleLabel(primaryRole)}</dd></div>
                    {PROFILE_FIELDS.map(([label, field]) => user[field] !== undefined && user[field] !== '' && (
                        <div key={field}><dt className="text-xs font-semibold text-graphite">{label}</dt><dd className="mt-1 break-words text-sm">{user[field]}</dd></div>
                    ))}
                </dl>
            </section>
            <div className="mt-6"><GamificationSummary /></div>
            <StudyGoalsCard />
        </div>
    );
}
