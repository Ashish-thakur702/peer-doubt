export type Role = 'student' | 'helper' | 'cr' | 'faculty' | 'admin';
export type Permission =
    | 'canModerate'
    | 'canViewModerationDesk'
    | 'canViewModerationOverview'
    | 'canReviewQueue'
    | 'canViewModerationHistory'
    | 'canAccessFlagged'
    | 'canVerifyAnswer'
    | 'canRejectAnswer'
    | 'canForwardAnswer'
    | 'canReviewReports'
    | 'canViewReports'
    | 'canMergeDuplicates'
    | 'canMarkDuplicate'
    | 'canArchiveKnowledge'
    | 'canReconsiderRejected'
    | 'canManageUsers'
    | 'canAnswerDoubts'
    | 'canViewOwnAnswers'
    | 'canViewHelperAnalytics'
    | 'canManageHelperProfile'
    | 'canManageFacultyProfile'
    | 'canOptIntoHelper'
    | 'canUseStudentFeatures'
    | 'canAskQuestion'
    | 'canViewNotifications';

export const ROLES: Readonly<Record<'STUDENT' | 'HELPER' | 'CR' | 'FACULTY' | 'ADMIN', Role>>;
export const ROLE_VALUES: readonly Role[];
export const ROLE_HIERARCHY: readonly Role[];
export const PERMISSIONS: Readonly<Record<Permission, readonly Role[]>>;
export function normalizeRoles(userOrRoles: unknown): Role[];
export function getPrimaryRole(userOrRoles: unknown): Role;
export function hasRole(userOrRoles: unknown, role: Role): boolean;
export function hasPermission(userOrRoles: unknown, permission: Permission): boolean;
export function roleLabel(role: Role): string;
