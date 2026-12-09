export function getHelperCourses(user) {
    return user?.courses?.length ? user.courses : user?.helperProfile?.courses || [];
}

export function getHelperTopics(user) {
    return user?.helperProfile?.topics || [];
}

export function isHelperEnabled(user) {
    return Boolean(user?.isHelper || user?.helperProfile?.isHelper || user?.helperProfile?.isWilling);
}

export function isHelperAvailable(user) {
    return Boolean(
        isHelperEnabled(user)
        && (user?.availability || user?.helperProfile?.availability || user?.helperProfile?.isWilling)
        && getHelperCourses(user).length,
    );
}

export function helperProfileResponse(user) {
    const courses = getHelperCourses(user);
    const availability = Boolean(user?.availability || user?.helperProfile?.availability || user?.helperProfile?.isWilling);
    return {
        ...(user?.helperProfile || {}),
        courses,
        topics: getHelperTopics(user),
        isHelper: isHelperEnabled(user) || availability,
        availability,
        isWilling: availability,
    };
}
