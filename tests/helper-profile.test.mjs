import assert from 'node:assert/strict';
import test from 'node:test';
import { getHelperCourses, getHelperTopics, helperProfileResponse, isHelperAvailable, isHelperEnabled } from '../src/lib/helper-profile.js';

test('helper capability is derived from the existing profile fields', () => {
    const user = {
        courses: [],
        helperProfile: { courses: ['DAA'], topics: ['Dynamic Programming'], isWilling: true, isHelper: true, availability: true },
    };
    assert.deepEqual(getHelperCourses(user), ['DAA']);
    assert.deepEqual(getHelperTopics(user), ['Dynamic Programming']);
    assert.equal(isHelperEnabled(user), true);
    assert.equal(isHelperAvailable(user), true);
    assert.deepEqual(helperProfileResponse(user), {
        courses: ['DAA'], topics: ['Dynamic Programming'], isWilling: true, isHelper: true, availability: true,
    });
});

test('an opted-out helper cannot claim even when preferences remain saved', () => {
    const user = { courses: ['OS'], isHelper: false, availability: false, helperProfile: { courses: ['OS'], topics: [], isWilling: false, isHelper: false, availability: false } };
    assert.equal(isHelperEnabled(user), false);
    assert.equal(isHelperAvailable(user), false);
    assert.deepEqual(getHelperCourses(user), ['OS']);
});
