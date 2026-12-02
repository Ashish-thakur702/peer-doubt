import { withApiErrors } from '@/lib/api-errors';
import mongoose from 'mongoose';
import connectDB from '@/lib/db';
import KnowledgeEntry from '@/models/KnowledgeEntry';
import KnowledgeBookmark from '@/models/KnowledgeBookmark';
import User from '@/models/User';
import { COURSES } from '@/lib/courses';
import { parsePagination, validObjectId } from '@/lib/moderation';
import { requirePermission } from '@/lib/session';
import { ROLES } from '@/lib/auth/roles.mjs';

async function handleGET(req) {
    const { session, error, status } = await requirePermission('canBrowseKnowledge');
    if (error) return Response.json({ msg: error }, { status });
    try {
    await connectDB();

    const url = new URL(req.url);
    const { page, limit, skip } = parsePagination(url.searchParams);
    const course = url.searchParams.get('course')?.trim();
    const topic = url.searchParams.get('topic')?.trim();
    const unitValue = url.searchParams.get('unitNumber')?.trim();
    const unitNumber = unitValue && /^\d{1,2}$/.test(unitValue) ? Number(unitValue) : undefined;
    const query = url.searchParams.get('q')?.trim().slice(0, 100);
    const facultyId = url.searchParams.get('faculty')?.trim();
    if (facultyId && !validObjectId(facultyId)) return Response.json({ msg: 'Unknown faculty filter' }, { status: 400 });
    const conditions = [{ published: { $ne: false } }, { $or: [{ status: 'ACTIVE' }, { status: { $exists: false } }] }];
    if (course) conditions.push({ course });
    if (topic) conditions.push({ topic });
    if (unitNumber) conditions.push({ unitNumber });
    if (facultyId) conditions.push({ verifiedBy: new mongoose.Types.ObjectId(facultyId) });
    if (query) {
        const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        conditions.push({ $or: [
            { $text: { $search: query } },
            { tags: { $elemMatch: { $regex: escaped, $options: 'i' } } },
        ] });
    }
    const filter = { $and: conditions };
    const sortBy = url.searchParams.get('sort') || 'newest';
    if (!['relevance', 'newest', 'helpful', 'views'].includes(sortBy)) return Response.json({ msg: 'Unknown sort order' }, { status: 400 });
    const sort = sortBy === 'relevance' && query ? { score: { $meta: 'textScore' }, verifiedAt: -1 } : sortBy === 'helpful'
        ? { helpfulCount: -1, verifiedAt: -1 } : sortBy === 'views' ? { viewCount: -1, verifiedAt: -1 } : { verifiedAt: -1 };
    const pipeline = [
        { $match: filter },
        { $lookup: { from: 'answers', let: { answerId: '$answer' }, pipeline: [
            { $match: { $expr: { $and: [{ $eq: ['$_id', '$$answerId'] }, { $eq: ['$status', 'VERIFIED'] }, { $ne: ['$flaggedForReview', true] }] } } },
            { $project: { _id: 1, helper: 1 } },
        ], as: 'eligibleAnswer' } },
        { $lookup: { from: 'doubts', let: { doubtId: '$doubt' }, pipeline: [
            { $match: { $expr: { $and: [{ $eq: ['$_id', '$$doubtId'] }, { $ne: ['$flaggedForReview', true] }, { $not: [{ $in: ['$status', ['DUPLICATE', 'REJECTED']] }] }] } } },
            { $project: { _id: 1, ratingAverage: 1, ratingCount: 1 } },
        ], as: 'eligibleDoubt' } },
        { $match: { 'eligibleAnswer.0': { $exists: true }, 'eligibleDoubt.0': { $exists: true } } },
        { $facet: {
            items: [
                { $sort: sort }, { $skip: skip }, { $limit: limit },
                { $set: {
                    helperId: { $arrayElemAt: ['$eligibleAnswer.helper', 0] },
                    ratingAverage: { $ifNull: [{ $arrayElemAt: ['$eligibleDoubt.ratingAverage', 0] }, 0] },
                    ratingCount: { $ifNull: [{ $arrayElemAt: ['$eligibleDoubt.ratingCount', 0] }, 0] },
                } },
                { $lookup: { from: 'users', localField: 'verifiedBy', foreignField: '_id', pipeline: [{ $project: { name: 1 } }], as: 'verifiedByUser' } },
                { $lookup: { from: 'users', localField: 'helperId', foreignField: '_id', pipeline: [{ $project: { name: 1 } }], as: 'helperUser' } },
                { $set: {
                    verifiedBy: { $arrayElemAt: ['$verifiedByUser', 0] },
                    helper: { $arrayElemAt: ['$helperUser', 0] },
                } },
                { $project: { eligibleAnswer: 0, eligibleDoubt: 0, verifiedByUser: 0, helperUser: 0, helperId: 0, score: 0 } },
            ],
            total: [{ $count: 'value' }],
        } },
    ];
    const [result] = await KnowledgeEntry.aggregate(pipeline);
    const items = result.items || [];
    const entryIds = items.map((item) => item._id);
    const bookmarks = await KnowledgeBookmark.find({ user: session.user.id, entry: { $in: entryIds } }).select('entry').lean();
    const bookmarked = new Set(bookmarks.map((item) => item.entry.toString()));
    const total = result.total?.[0]?.value || 0;
    const available = { published: { $ne: false }, $or: [{ status: 'ACTIVE' }, { status: { $exists: false } }] };
    const [courses, topics, units, reviewerIds] = await Promise.all([
        KnowledgeEntry.distinct('course', available),
        KnowledgeEntry.distinct('topic', course ? { ...available, course } : available),
        KnowledgeEntry.distinct('unitNumber', course ? { ...available, course, unitNumber: { $type: 'number' } } : { ...available, unitNumber: { $type: 'number' } }),
        KnowledgeEntry.distinct('verifiedBy', available),
    ]);
    const faculty = await User.find({ _id: { $in: reviewerIds }, roles: ROLES.FACULTY, status: 'active' }).select('name').sort({ name: 1 }).lean();
    return Response.json({ items: items.map((item) => ({ ...item, bookmarked: bookmarked.has(item._id.toString()) })), pagination: { page, limit, total, pages: Math.ceil(total / limit) }, filters: { courses: courses.length ? courses : Object.keys(COURSES), topics: topics.length ? topics : (course ? COURSES[course] || [] : [...new Set(Object.values(COURSES).flat())]), units: units.filter(Number.isFinite).sort((a, b) => a - b), faculty: faculty.map(({ _id, name }) => ({ id: _id.toString(), name })) } });
    } catch (error) {
        console.error('KNOWLEDGE_SEARCH_FAILED', { name: error?.name || 'Error', code: error?.code || 'UNKNOWN' });
        return Response.json({ msg: 'Could not search verified knowledge. Please try again.' }, { status: 500 });
    }
}

export const GET = withApiErrors(handleGET, { route: '/api/knowledge', method: 'GET' });
