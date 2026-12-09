import 'server-only';
import KnowledgeEntry from '@/models/KnowledgeEntry';
import KnowledgeView from '@/models/KnowledgeView';
import { EXAM_PREP_RANK_WEIGHTS } from '@/lib/knowledge-constants';
import { buildExamPrepQuizMatch } from '@/lib/knowledge-search.mjs';

export async function recordUniqueKnowledgeView(entryId, userId) {
    try {
        const viewResult = await KnowledgeView.updateOne(
            { entry: entryId, user: userId },
            { $setOnInsert: { entry: entryId, user: userId } },
            { upsert: true },
        );
        if (viewResult.upsertedCount) {
            await KnowledgeEntry.updateOne(
                { _id: entryId, published: { $ne: false }, $or: [{ status: 'ACTIVE' }, { status: { $exists: false } }] },
                { $inc: { viewCount: 1 } },
            );
        }
    } catch (error) {
        if (error?.code !== 11000) throw error;
    }
    return KnowledgeEntry.findById(entryId).select('viewCount').lean();
}

function eligibleKnowledgePipeline(match) {
    return [
        { $match: { $and: [match, { published: { $ne: false } }] } },
        { $lookup: { from: 'answers', localField: 'answer', foreignField: '_id', as: 'answerRecord' } },
        { $match: { 'answerRecord.status': 'VERIFIED', 'answerRecord.flaggedForReview': { $ne: true } } },
        { $lookup: { from: 'doubts', localField: 'doubt', foreignField: '_id', as: 'doubtRecord' } },
        { $match: { 'doubtRecord.flaggedForReview': { $ne: true }, 'doubtRecord.status': { $nin: ['DUPLICATE', 'REJECTED'] } } },
        { $set: {
            duplicateClusterSize: { $ifNull: [{ $arrayElemAt: ['$doubtRecord.duplicateLinkCount', 0] }, 0] },
        } },
        { $set: {
            examPrepScore: { $add: [
                { $multiply: [{ $ln: { $add: [{ $ifNull: ['$viewCount', 0] }, 1] } }, EXAM_PREP_RANK_WEIGHTS.views] },
                { $multiply: [{ $ln: { $add: [{ $ifNull: ['$helpfulCount', 0] }, 1] } }, EXAM_PREP_RANK_WEIGHTS.helpfulVotes] },
                { $multiply: [{ $ln: { $add: ['$duplicateClusterSize', 1] } }, EXAM_PREP_RANK_WEIGHTS.duplicateCluster] },
            ] },
        } },
    ];
}

export async function getExamPrepEntries({ match, skip, limit, sortMode = 'mostAsked' }) {
    const sort = sortMode === 'newest'
        ? { verifiedAt: -1, _id: -1 }
        : sortMode === 'mostHelpful'
            ? { helpfulCount: -1, verifiedAt: -1, _id: -1 }
            : { examPrepScore: -1, duplicateClusterSize: -1, viewCount: -1, verifiedAt: -1 };
    const [result] = await KnowledgeEntry.aggregate([
        ...eligibleKnowledgePipeline(match),
        { $facet: {
            items: [
                { $sort: sort },
                { $skip: skip },
                { $limit: limit },
                { $project: {
                    _id: 1,
                    title: 1,
                    course: 1,
                    topic: 1,
                    unitNumber: 1,
                    question: 1,
                    difficulty: 1,
                    marks: 1,
                    viewCount: 1,
                    helpfulCount: 1,
                    verifiedAt: 1,
                } },
            ],
            total: [{ $count: 'value' }],
        } },
    ]);
    return { items: result?.items || [], total: result?.total?.[0]?.value || 0 };
}

export async function getExamPrepUnitCounts(match) {
    return KnowledgeEntry.aggregate([
        ...eligibleKnowledgePipeline(match),
        { $group: { _id: { courseCode: '$course', unitNumber: '$unitNumber' }, verifiedCount: { $sum: 1 } } },
        { $project: { _id: 0, courseCode: '$_id.courseCode', unitNumber: '$_id.unitNumber', verifiedCount: 1 } },
    ]);
}

export async function getExamPrepQuizEntries({ courseCode, unitNumber }) {
    const match = buildExamPrepQuizMatch(courseCode, unitNumber);
    return KnowledgeEntry.aggregate([
        ...eligibleKnowledgePipeline(match),
        { $sort: { verifiedAt: -1, _id: 1 } },
        { $limit: 20 },
        { $project: { title: 1, topic: 1, question: 1, answerContent: 1, difficulty: 1, marks: 1, course: 1, unitNumber: 1, viewCount: 1, helpfulCount: 1 } },
    ]);
}
