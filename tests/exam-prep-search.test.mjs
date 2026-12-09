import assert from 'node:assert/strict';
import test from 'node:test';
import {
    buildExamPrepQuizMatch,
    buildKnowledgeSearchFilter,
    KNOWLEDGE_SEARCH_FIELDS,
    normalizeExamPrepUnit,
} from '../src/lib/knowledge-search.mjs';

test('exam-prep search covers question, topic, tags, title, and answer text case-insensitively', () => {
    const filter = buildKnowledgeSearchFilter('Graph');
    assert.deepEqual(filter.$or.map((condition) => Object.keys(condition)[0]), KNOWLEDGE_SEARCH_FIELDS);
    for (const condition of filter.$or) {
        assert.equal(condition[Object.keys(condition)[0]].flags, 'i');
        assert.equal(condition[Object.keys(condition)[0]].test('graph'), true);
    }
});

test('exam-prep search treats user input as a literal string, not a regular expression', () => {
    const filter = buildKnowledgeSearchFilter('graph.*[v]');
    const expression = filter.$or[0].title;
    assert.equal(expression.test('graph.*[v]'), true);
    assert.equal(expression.test('graph and v'), false);
});

test('all-units query values normalize to the unfiltered unit scope', () => {
    assert.equal(normalizeExamPrepUnit('all'), '');
    assert.equal(normalizeExamPrepUnit(' ALL '), '');
    assert.equal(normalizeExamPrepUnit('4'), '4');
});

test('quiz match is constrained to one course and unit', () => {
    assert.deepEqual(buildExamPrepQuizMatch('DAA', 4), {
        course: 'DAA',
        unitNumber: 4,
        published: { $ne: false },
        $or: [{ status: 'ACTIVE' }, { status: { $exists: false } }],
    });

});
