import { hasPermission } from './roles.mjs';
import { COURSE_BY_CODE } from '../courses.mjs';

export function getModerationCourses(user, courseMap) {
    if (hasPermission(user, 'canManageUsers')) return null;
    if (hasPermission(user, 'canVerifyAnswer') || hasPermission(user, 'canForwardAnswer')) {
        return [...new Set((user.assignedCourses || []).filter((course) => courseMap[course]))];
    }
    return [];
}

export function hasModerationCourseAccess(user, course, courseMap) {
    const courses = getModerationCourses(user, courseMap);
    return courses === null || courses.includes(course);
}
