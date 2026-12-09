import KnowledgeExamPrep from '@/components/KnowledgeExamPrep';
import { normalizeExamPrepUnit } from '@/lib/knowledge-search.mjs';
import { redirect } from 'next/navigation';
import { requirePageAccess } from '@/lib/page-access';

export const metadata = { title: 'Exam preparation' };

export default async function ExamPrepPage({ searchParams }) {
    const { error, status } = await requirePageAccess('/knowledge/exam-prep');
    if (error) redirect(status === 401 ? '/login' : '/access-denied');
    const params = await searchParams;
    const value = (key) => typeof params?.[key] === 'string' ? params[key] : '';
    return <KnowledgeExamPrep
        initialCourse={params && Object.hasOwn(params, 'course') ? value('course') : 'DAA'}
        initialUnitNumber={normalizeExamPrepUnit(value('unit') || value('unitNumber'))}
        initialQuery={value('q')}
        initialDifficulty={value('difficulty')}
        initialMarks={value('marks')}
        initialSort={value('sort') || 'mostAsked'}
        initialNeedsRevision={['1', 'true'].includes(value('needsRevision').toLowerCase())}
    />;
}
