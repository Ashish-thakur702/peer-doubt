import { Suspense } from 'react';
import KnowledgeDetail from '@/components/knowledge/KnowledgeDetail';
import { redirect } from 'next/navigation';
import { requirePageAccess } from '@/lib/page-access';
import { hasPermission } from '@/lib/auth/roles.mjs';
export const metadata = { title: 'Verified answer' };

async function KnowledgeContent({ params, canSave }) {
    const { id } = await params;
    return <KnowledgeDetail id={id} canSave={canSave} />;
}

export default async function Page({ params }) {
    const { user, error, status } = await requirePageAccess('/knowledge');
    if (error) redirect(status === 401 ? '/login' : '/access-denied');
    const canSave = hasPermission(user, 'canUseStudentFeatures');
    return <Suspense fallback={<div className="card mx-auto mt-8 h-96 max-w-4xl animate-pulse" aria-label="Loading knowledge entry" />}><KnowledgeContent params={params} canSave={canSave} /></Suspense>;
}
