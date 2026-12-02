import NextAuth from 'next-auth';
import { authOptions } from '@/lib/auth';
import { consumeRateLimit } from '@/lib/rate-limit';
import { RATE_LIMITS } from '@/lib/security-constants.mjs';

const handler = NextAuth(authOptions);
export const GET = handler;

export async function POST(request, context) {
    if (new URL(request.url).pathname.endsWith('/callback/credentials')) {
        try {
            const ipLimit = await consumeRateLimit(request, RATE_LIMITS.loginIp);
            if (ipLimit) return ipLimit;
            const form = await request.clone().formData().catch(() => null);
            const email = form?.get('email');
            if (typeof email === 'string' && email.trim()) {
                const identityLimit = await consumeRateLimit(request, RATE_LIMITS.loginIdentity, email.trim().toLowerCase());
                if (identityLimit) return identityLimit;
            }
        } catch (error) {
            console.error('AUTH_RATE_LIMIT_FAILED', { name: error?.name || 'Error', code: error?.code || 'UNKNOWN' });
            return Response.json({ msg: 'Sign-in is temporarily unavailable. Please try again.', code: 'AUTH_LIMITER_UNAVAILABLE' }, { status: 503 });
        }
    }
    return handler(request, context);
}
