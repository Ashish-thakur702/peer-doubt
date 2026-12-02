import { getCurrentUser } from '@/lib/session';
import { isPageAllowedForRole } from '@/lib/navigation.mjs';

export async function requirePageAccess(pathname) {
    const result = await getCurrentUser();
    if (result.error) return result;
    if (!isPageAllowedForRole(result.user.roles, pathname)) {
        return { ...result, error: 'Forbidden', status: 403 };
    }
    return result;
}
