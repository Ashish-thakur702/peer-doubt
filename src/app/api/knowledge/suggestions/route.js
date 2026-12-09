import { withApiErrors } from '@/lib/api-errors';
import connectDB from '@/lib/db';
import KnowledgeEntry from '@/models/KnowledgeEntry';
import { requirePermission } from '@/lib/session';

const MAX_SAMPLED_ENTRIES = 300;
const MAX_SUGGESTIONS = 6;

function normalize(value) {
    return String(value || '').normalize('NFKC').toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function editDistance(left, right, maximum) {
    if (Math.abs(left.length - right.length) > maximum) return maximum + 1;
    let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
    for (let row = 1; row <= left.length; row += 1) {
        const current = [row];
        let rowMinimum = row;
        for (let column = 1; column <= right.length; column += 1) {
            const cost = left[row - 1] === right[column - 1] ? 0 : 1;
            current[column] = Math.min(current[column - 1] + 1, previous[column] + 1, previous[column - 1] + cost);
            rowMinimum = Math.min(rowMinimum, current[column]);
        }
        if (rowMinimum > maximum) return maximum + 1;
        previous = current;
    }
    return previous[right.length];
}

async function handleGET(req) {
    const { error, status } = await requirePermission('canUseStudentFeatures');
    if (error) return Response.json({ msg: error }, { status });
    const query = new URL(req.url).searchParams.get('q')?.trim().slice(0, 100) || '';
    const normalizedQuery = normalize(query);
    if (normalizedQuery.length < 2) return Response.json({ suggestions: [], didYouMean: null });

    await connectDB();
    const entries = await KnowledgeEntry.aggregate([
        { $match: { published: { $ne: false }, $or: [{ status: 'ACTIVE' }, { status: { $exists: false } }] } },
        { $sort: { verifiedAt: -1 } },
        { $limit: MAX_SAMPLED_ENTRIES },
        { $lookup: { from: 'answers', localField: 'answer', foreignField: '_id', as: 'answerRecord' } },
        { $match: { 'answerRecord.status': 'VERIFIED', 'answerRecord.flaggedForReview': { $ne: true } } },
        { $lookup: { from: 'doubts', localField: 'doubt', foreignField: '_id', as: 'doubtRecord' } },
        { $match: { 'doubtRecord.flaggedForReview': { $ne: true }, 'doubtRecord.status': { $nin: ['DUPLICATE', 'REJECTED'] } } },
        { $project: { title: 1, tags: 1 } },
    ]);
    const candidates = [...new Set(entries.flatMap((entry) => [entry.title, ...(entry.tags || [])]).filter(Boolean))];
    const lastToken = normalizedQuery.split(' ').at(-1);
    const suggestions = candidates
        .filter((value) => {
            const normalized = normalize(value);
            return normalized.startsWith(normalizedQuery) || normalized.split(' ').some((token) => token.startsWith(lastToken));
        })
        .sort((left, right) => left.length - right.length || left.localeCompare(right))
        .slice(0, MAX_SUGGESTIONS)
        .map((value) => ({ value }));

    let didYouMean = null;
    if (!suggestions.length && lastToken.length >= 3) {
        const maximum = Math.max(1, Math.min(2, Math.floor(lastToken.length * 0.25)));
        const words = [...new Set(candidates.flatMap((value) => normalize(value).split(' ')))];
        const nearest = words
            .filter((word) => word !== lastToken && Math.abs(word.length - lastToken.length) <= maximum)
            .map((word) => ({ word, distance: editDistance(lastToken, word, maximum) }))
            .filter(({ distance }) => distance <= maximum)
            .sort((left, right) => left.distance - right.distance || left.word.localeCompare(right.word))[0];
        didYouMean = nearest?.word || null;
    }
    return Response.json({ suggestions, didYouMean });
}

export const GET = withApiErrors(handleGET, { route: '/api/knowledge/suggestions', method: 'GET' });
