import config from '../config/navigation.js';
import { getPrimaryRole, normalizeRoles } from './auth/roles.mjs';

export function getNavigationLinks(roles = []) {
    return getNavigationGroups(roles).flatMap(({ items }) => items);
}

export function getLandingRoute(roles = []) {
    return getNavigationLinks(roles)[0]?.href || '/login';
}

export function getNavigationGroups(roles = []) {
    const role = getPrimaryRole(normalizeRoles(roles));
    return config.roles[role] || [];
}

export function isPageAllowedForRole(roles, pathname) {
    const role = getPrimaryRole(normalizeRoles(roles));
    const rule = [...config.pageAccess]
        .sort((left, right) => right.path.length - left.path.length)
        .find(({ path }) => pathname === path || pathname.startsWith(`${path}/`));
    return !rule || rule.roles.includes(role);
}

export function getPageAccessRules() {
    return config.pageAccess;
}
