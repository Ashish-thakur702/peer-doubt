export const KNOWLEDGE_SEARCH_FIELDS = Object.freeze(['title', 'question', 'topic', 'tags', 'answerContent']);

export function normalizeExamPrepUnit(value) {
    const unit = String(value || '').trim();
    return unit.toLowerCase() === 'all' ? '' : unit;
}

export function escapeSearchRegex(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function buildKnowledgeSearchFilter(query) {
    const expression = new RegExp(escapeSearchRegex(query), 'i');
    return {
        $or: KNOWLEDGE_SEARCH_FIELDS.map((field) => ({ [field]: expression })),
    };
}

export function buildExamPrepQuizMatch(courseCode, unitNumber) {
    return {
        course: courseCode,
        unitNumber,
        published: { $ne: false },
        $or: [{ status: 'ACTIVE' }, { status: { $exists: false } }],
    };
}
