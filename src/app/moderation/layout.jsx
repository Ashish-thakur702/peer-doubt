import ModerationNav from '@/components/moderation/ModerationNav';
import { redirect } from 'next/navigation';
import { requireAuth } from '@/lib/session';
import { isPageAllowedForRole } from '@/lib/navigation.mjs';

export default async function ModerationLayout({ children }) {
    const { user, error, status } = await requireAuth();
    if (error) redirect(status === 401 ? '/login' : '/access-denied');
    if (!isPageAllowedForRole(user.roles, '/moderation') && !isPageAllowedForRole(user.roles, '/moderation/answers')) {
        redirect('/access-denied');
    }

    return (
        <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
                <div>
                    <p className="text-xs font-bold uppercase tracking-[0.16em] text-pencil">Academic quality</p>
                    <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Moderation desk</h1>
                </div>
                <p className="text-sm text-graphite">Course representative, faculty, and admin workspace</p>
            </div>
            <ModerationNav />
            <div className="pt-6">{children}</div>
        </div>
    );
}
