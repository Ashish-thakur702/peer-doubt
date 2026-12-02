import { withApiErrors } from '@/lib/api-errors';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import connectDB from '@/lib/db';
import User from '@/models/User';
import { publicRegistrationFields } from '@/lib/auth/public-registration.mjs';
import { validateRegistrationPolicy } from '@/lib/auth/registration.mjs';
import { consumeRateLimit } from '@/lib/rate-limit';
import { RATE_LIMITS } from '@/lib/security-constants.mjs';

const schema = z.object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email().transform((value) => value.toLowerCase()),
    password: z.string().min(8).refine((value) => Buffer.byteLength(value, 'utf8') <= 72, {
        message: 'Password must be 72 UTF-8 bytes or fewer.',
    }),
    registrationNumber: z.string().trim().max(40).optional().default(''),
    programme: z.string().trim().max(120).optional().default(''),
    section: z.string().trim().max(20).optional().default(''),
    semester: z.union([z.coerce.number().int().min(1).max(12), z.literal('')]).optional(),
});

async function handlePOST(req) {
    try {
        const limited = await consumeRateLimit(req, RATE_LIMITS.registration);
        if (limited) return limited;
        let body;
        try {
            body = await req.json();
        } catch {
            return Response.json({ msg: 'Request body must be valid JSON' }, { status: 400 });
        }
        const parsed = schema.safeParse(body);
        if (!parsed.success)
            return Response.json({ msg: parsed.error.issues[0].message }, { status: 400 });

        const { name, email, password, registrationNumber, programme, section, semester } = parsed.data;
        const normalizedEmail = email.trim().toLowerCase();
        const policyError = validateRegistrationPolicy({ email: normalizedEmail, registrationNumber });
        if (policyError) return Response.json({ msg: policyError }, { status: 400 });
        await connectDB();

        if (await User.findOne({ email: normalizedEmail }))
            return Response.json({ msg: 'Email already registered' }, { status: 409 });

        const passwordHash = await bcrypt.hash(password, 10);
        await User.create(publicRegistrationFields({
            name,
            email: normalizedEmail,
            passwordHash,
            registrationNumber,
            programme,
            section,
            semester: semester === '' ? undefined : semester,
        }));
        return Response.json({ msg: 'Registered' }, { status: 201 });
    } catch (err) {
        if (err?.code === 11000)
            return Response.json({ msg: 'Email already registered' }, { status: 409 });
        console.error('REGISTER_FAILED', { name: err?.name || 'Error', code: err?.code || 'UNKNOWN' });
        return Response.json({ msg: 'Registration could not be completed. Check the application database configuration and try again.' }, { status: 500 });
    }
}

export const POST = withApiErrors(handlePOST, { route: '/api/auth/register', method: 'POST' });
