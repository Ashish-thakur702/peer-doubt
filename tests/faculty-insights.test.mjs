import assert from 'node:assert/strict';
import test from 'node:test';
import { getFacultyCourseInsights, scopeFacultyCourseCodes } from '../src/lib/faculty-insights.js';

test('faculty course scope accepts only assigned courses', () => {
    const assigned = ['CS101', 'DAA'];
    assert.deepEqual(scopeFacultyCourseCodes(assigned), ['CS101', 'DAA']);
    assert.deepEqual(scopeFacultyCourseCodes(assigned, 'daa'), ['DAA']);
    assert.equal(scopeFacultyCourseCodes(assigned, 'OS'), null);
});

test('empty faculty assignments never broaden to all courses', () => {
    assert.deepEqual(scopeFacultyCourseCodes([]), []);
    assert.equal(scopeFacultyCourseCodes([], 'DAA'), null);
});

test('a requested course assigned to another faculty member is rejected before aggregations run', async () => {
    const facultyId = '507f1f77bcf86cd799439011';
    const facultyCourses = [{ code: 'DAA', title: 'Algorithms', units: [], assignedFaculty: [facultyId] }];
    const query = {
        select() { return this; },
        sort() { return this; },
        async lean() { return facultyCourses; },
    };
    const result = await getFacultyCourseInsights({
        user: { _id: facultyId, role: 'faculty', roles: ['faculty'], assignedCourses: ['DAA'] },
        Course: { find: () => query },
        Doubt: { aggregate: async () => { throw new Error('Out-of-scope query executed'); } },
        Answer: { aggregate: async () => { throw new Error('Out-of-scope query executed'); } },
        Report: {},
        KnowledgeEntry: { aggregate: async () => { throw new Error('Out-of-scope query executed'); } },
        courseCode: 'OS',
    });
    assert.deepEqual(result, { unauthorized: true });
});
