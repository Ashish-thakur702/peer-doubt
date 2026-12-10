import assert from 'node:assert/strict';
import test from 'node:test';
import { getLandingRoute, getNavigationLinks, getPageAccessRules, isPageAllowedForRole } from '../src/lib/navigation.mjs';

function routesFor(roles) {
    return getNavigationLinks(roles).map(({ href }) => href);
}

test('student navigation has the requested learning links and hides protected staff routes', () => {
    const routes = routesFor(['student']);
    assert.deepEqual(routes, ['/doubts/mine', '/doubts/new', '/courses', '/knowledge', '/knowledge/exam-prep', '/knowledge/saved', '/leaderboard', '/challenges', '/badges', '/certificate', '/helper/profile']);
    assert.equal(isPageAllowedForRole(['student'], '/admin/users'), false);
    assert.equal(isPageAllowedForRole(['student'], '/moderation/history'), false);
});

test('helper navigation adds Help classmates to the student links', () => {
    const routes = routesFor(['student', 'helper']);
    assert.deepEqual(routes, ['/doubts/mine', '/doubts/new', '/courses', '/knowledge', '/knowledge/exam-prep', '/knowledge/saved', '/leaderboard', '/challenges', '/badges', '/certificate', '/helper/profile', '/helper']);
    assert.equal(isPageAllowedForRole(['helper'], '/doubts/new'), true);
    assert.equal(isPageAllowedForRole(['helper'], '/faculty/insights'), false);
});

test('CR navigation adds only first-level Moderation access', () => {
    const crRoutes = routesFor(['cr']);
    assert.deepEqual(crRoutes, ['/doubts/mine', '/doubts/new', '/courses', '/knowledge', '/knowledge/exam-prep', '/knowledge/saved', '/leaderboard', '/challenges', '/badges', '/certificate', '/moderation']);
    assert.equal(isPageAllowedForRole(['cr'], '/moderation/answers'), true);
    assert.equal(isPageAllowedForRole(['cr'], '/moderation'), true);
    assert.equal(isPageAllowedForRole(['cr'], '/moderation/history'), false);
    assert.equal(isPageAllowedForRole(['cr'], '/moderation/flagged'), false);
});

test('faculty navigation is scoped to faculty work and blocks student-only routes', () => {
    const facultyRoutes = routesFor(['faculty']);
    assert.deepEqual(facultyRoutes, ['/moderation', '/faculty/insights', '/faculty/courses', '/knowledge', '/knowledge/exam-prep', '/faculty/profile']);
    assert.equal(isPageAllowedForRole(['faculty'], '/doubts/new'), false);
    assert.equal(isPageAllowedForRole(['faculty'], '/knowledge/saved'), false);
    assert.equal(isPageAllowedForRole(['faculty'], '/faculty/insights'), true);
});

test('admin navigation excludes learning roles and grants read-only moderation pages', () => {
    assert.deepEqual(routesFor(['admin']), ['/admin/analytics', '/courses', '/admin/knowledge', '/moderation', '/admin/users', '/admin/audit']);
    assert.equal(isPageAllowedForRole(['admin'], '/doubts/mine'), false);
    assert.equal(isPageAllowedForRole(['admin'], '/faculty/profile'), false);
    assert.equal(isPageAllowedForRole(['admin'], '/moderation/reports'), true);
    assert.equal(isPageAllowedForRole(['admin'], '/moderation/answers'), false);
    assert.equal(getLandingRoute(['admin']), '/admin/analytics');
    assert.equal(isPageAllowedForRole(['cr'], '/moderation/reports'), false);
});

test('every configured page route is allowed only for the role groups declared by the config', () => {
    const roles = ['student', 'helper', 'cr', 'faculty', 'admin'];
    for (const role of roles) {
        for (const { path, roles: allowedRoles } of getPageAccessRules()) {
            assert.equal(isPageAllowedForRole([role], path), allowedRoles.includes(role), `${role} ${path}`);
        }
    }
});
