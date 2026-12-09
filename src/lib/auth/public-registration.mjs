import { ROLES } from './roles.mjs';

export function publicRegistrationFields({
    name,
    email,
    passwordHash,
    registrationNumber = '',
    programme = '',
    section = '',
    semester,
}) {
    return {
        name,
        email,
        passwordHash,
        registrationNumber,
        programme,
        section,
        ...(semester ? { semester } : {}),
        role: ROLES.STUDENT,
        roles: [ROLES.STUDENT],
        status: 'active',
    };
}
