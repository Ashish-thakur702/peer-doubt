import { createHash } from 'node:crypto';
import connectDB from '@/lib/db';
import RateLimitBucket from '@/models/RateLimitBucket';
import { RATE_LIMIT_RETENTION_MS } from '@/lib/security-constants.mjs';

function requestAddress(request) {
    return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
        || request.headers.get('x-real-ip')?.trim()
        || request.headers.get('cf-connecting-ip')?.trim()
        || 'unknown';
}

function bucketHash(policy, identity, windowStart) {
    return createHash('sha256').update(`${policy.name}:${identity}:${windowStart}`).digest('hex');
}

export async function consumeRateLimit(request, policy, identity) {
    const now = Date.now();
    const windowStart = Math.floor(now / policy.windowMs) * policy.windowMs;
    const identityKey = String(identity || requestAddress(request)).trim().toLowerCase().slice(0, 254);
    const keyHash = bucketHash(policy, identityKey || 'unknown', windowStart);
    const expiresAt = new Date(windowStart + policy.windowMs + RATE_LIMIT_RETENTION_MS);
    await connectDB();

    let bucket;
    try {
        bucket = await RateLimitBucket.findOneAndUpdate(
            { keyHash },
            { $inc: { count: 1 }, $setOnInsert: { keyHash, expiresAt } },
            { upsert: true, new: true, setDefaultsOnInsert: false },
        ).select('count').lean();
    } catch (error) {
        if (error?.code !== 11000) throw error;
        bucket = await RateLimitBucket.findOneAndUpdate({ keyHash }, { $inc: { count: 1 } }, { new: true }).select('count').lean();
        if (!bucket) throw error;
    }

    if (bucket.count <= policy.requests) return null;
    const retryAfter = Math.max(1, Math.ceil((windowStart + policy.windowMs - now) / 1000));
    return Response.json({ msg: 'Too many requests. Please wait and try again.', code: 'RATE_LIMITED' }, {
        status: 429,
        headers: { 'Retry-After': String(retryAfter), 'Cache-Control': 'no-store' },
    });
}
