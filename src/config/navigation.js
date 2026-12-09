const studentLearn = [
    { href: '/doubts/mine', label: 'My doubts' },
    { href: '/doubts/new', label: 'Ask a doubt' },
    { href: '/courses', label: 'Courses' },
    { href: '/knowledge', label: 'Knowledge library' },
    { href: '/knowledge/exam-prep', label: 'Exam preparation' },
    { href: '/knowledge/saved', label: 'Saved knowledge' },
    { href: '/leaderboard', label: 'Leaderboard' },
    { href: '/challenges', label: 'Challenges' },
    { href: '/badges', label: 'Badges' },
    { href: '/certificate', label: 'Contribution certificate' },
];

const studentWithHelperOnboarding = [...studentLearn, { href: '/helper/profile', label: 'Become a helper' }];
const helperLearn = [...studentLearn, { href: '/helper/profile', label: 'Helper profile' }];

const navigation = {
    roles: {
        student: [
            { heading: 'Learn', items: studentWithHelperOnboarding },
        ],
        helper: [
            { heading: 'Learn', items: helperLearn },
            { heading: 'Review', items: [{ href: '/helper', label: 'Help classmates' }] },
        ],
        cr: [
            { heading: 'Learn', items: studentLearn },
            { heading: 'Review', items: [{ href: '/moderation', label: 'Moderation' }] },
        ],
        faculty: [
            { heading: 'Review', items: [
                { href: '/moderation', label: 'Moderation' },
                { href: '/faculty/insights', label: 'Course insights' },
            ] },
            { heading: 'Learn', items: [
                { href: '/faculty/courses', label: 'My courses' },
                { href: '/knowledge', label: 'Knowledge library' },
                { href: '/knowledge/exam-prep', label: 'Exam preparation' },
            ] },
            { heading: 'Administration', items: [{ href: '/faculty/profile', label: 'Faculty profile' }] },
        ],
        admin: [
            { heading: 'Learn', items: [
                { href: '/admin/analytics', label: 'Analytics' },
                { href: '/courses', label: 'Courses' },
                { href: '/admin/knowledge', label: 'Knowledge library' },
            ] },
            { heading: 'Review', items: [{ href: '/moderation', label: 'Reports and moderation overview' }] },
            { heading: 'Administration', items: [
                { href: '/admin/users', label: 'User access' },
                { href: '/admin/audit', label: 'Audit log' },
            ] },
        ],
    },
    pageAccess: [
        { path: '/admin', roles: ['admin'] },
        { path: '/faculty', roles: ['faculty'] },
        { path: '/moderation/flagged', roles: ['faculty'] },
        { path: '/moderation/history', roles: ['faculty'] },
        { path: '/moderation/duplicates', roles: ['faculty'] },
        { path: '/moderation/reports', roles: ['faculty', 'admin'] },
        { path: '/moderation/answers', roles: ['cr', 'faculty'] },
        { path: '/moderation', roles: ['cr', 'faculty', 'admin'] },
        { path: '/helper/profile', roles: ['student', 'helper'] },
        { path: '/helper', roles: ['helper'] },
        { path: '/doubts', roles: ['student', 'helper', 'cr'] },
        { path: '/courses', roles: ['student', 'helper', 'cr', 'admin'] },
        { path: '/knowledge/saved', roles: ['student', 'helper', 'cr'] },
        { path: '/knowledge/exam-prep', roles: ['student', 'helper', 'cr', 'faculty'] },
        { path: '/knowledge/revision-pack', roles: ['student', 'helper', 'cr', 'faculty'] },
        { path: '/knowledge', roles: ['student', 'helper', 'cr', 'faculty'] },
        { path: '/notifications', roles: ['student', 'helper', 'cr', 'faculty', 'admin'] },
        { path: '/profile', roles: ['student', 'helper', 'cr', 'faculty', 'admin'] },
        { path: '/leaderboard', roles: ['student', 'helper', 'cr', 'faculty', 'admin'] },
        { path: '/challenges', roles: ['student', 'helper', 'cr', 'faculty', 'admin'] },
        { path: '/badges', roles: ['student', 'helper', 'cr', 'faculty', 'admin'] },
        { path: '/certificate', roles: ['student', 'helper', 'cr', 'faculty', 'admin'] },
    ],
};

module.exports = Object.freeze(navigation);
