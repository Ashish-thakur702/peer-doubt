import { withApiErrors } from '@/lib/api-errors';
import { z } from 'zod';
import connectDB from '@/lib/db';
import User from '@/models/User';
import { requirePermission } from '@/lib/session';
import { COURSES } from '@/lib/courses';
import { hasPermission, ROLES } from '@/lib/auth/roles.mjs';
import { helperProfileResponse } from '@/lib/helper-profile';

const schema = z.object({
    courses: z.array(z.string().trim()).max(Object.keys(COURSES).length).refine((items) => new Set(items).size === items.length, 'Choose each course once'),
    topics: z.array(z.string().trim()).max(Object.values(COURSES).flat().length).refine((items) => new Set(items).size === items.length, 'Choose each topic once'),
    isWilling: z.boolean(),
});

async function getHelperProfileSession() {
    const result = await requirePermission('canUseStudentFeatures');
    if (result.error) return result;
    if (!hasPermission(result.session.user, 'canManageHelperProfile') && !hasPermission(result.session.user, 'canOptIntoHelper')) {
        return { error: 'Only students can manage a helper profile', status: 403 };
    }
    return result;
}

async function handleGET() {
    const { session, error, status } = await getHelperProfileSession();
    if (error) return Response.json({ msg: error }, { status });

    await connectDB();
    const user = await User.findById(session.user.id).select('helperProfile isHelper courses availability').lean();
    return Response.json(helperProfileResponse(user));
}

async function handlePATCH(req) {
    const { session, error, status } = await getHelperProfileSession();
    if (error) return Response.json({ msg: error }, { status });

    let body;
    try {
        body = await req.json();
    } catch {
        return Response.json({ msg: 'Request body must be valid JSON' }, { status: 400 });
    }
    const parsed = schema.safeParse(body);
    if (!parsed.success) return Response.json({ msg: 'Invalid profile' }, { status: 400 });

    const { courses, topics, isWilling } = parsed.data;
    if (courses.some((course) => !COURSES[course])) {
        return Response.json({ msg: 'Choose a course from the available list' }, { status: 400 });
    }
    if (topics.some((topic) => !courses.some((course) => COURSES[course].includes(topic)))) {
        return Response.json({ msg: 'Choose topics from your selected courses' }, { status: 400 });
    }
    if (isWilling && courses.length === 0) {
        return Response.json({ msg: 'Choose at least one course before becoming available' }, { status: 400 });
    }

    await connectDB();
    const existingUser = await User.findById(session.user.id).select('role roles').lean();
    const baseRole = existingUser?.role && existingUser.role !== ROLES.HELPER
        ? existingUser.role
        : (existingUser?.roles || []).find((role) => role !== ROLES.HELPER) || ROLES.STUDENT;
    const update = {
        $set: {
            isHelper: isWilling,
            courses,
            availability: isWilling,
            'helperProfile.courses': courses,
            'helperProfile.topics': topics,
            'helperProfile.isWilling': isWilling,
            'helperProfile.isHelper': isWilling,
            'helperProfile.availability': isWilling,
            // Helper access is an additive capability. Keep the user's base account role.
            role: baseRole,
        },
    };
    if (isWilling) update.$addToSet = { roles: { $each: [ROLES.STUDENT, ROLES.HELPER] } };
    else update.$pull = { roles: ROLES.HELPER };

    const user = await User.findByIdAndUpdate(session.user.id, update, { new: true })
        .select('role roles helperProfile isHelper availability')
        .lean();
    return Response.json({ msg: 'Saved', helperEnabled: Boolean(user?.isHelper && user?.availability), roles: user?.roles || [] });
}

export const GET = withApiErrors(handleGET, { route: '/api/users/helper-profile', method: 'GET' });
export const PATCH = withApiErrors(handlePATCH, { route: '/api/users/helper-profile', method: 'PATCH' });
