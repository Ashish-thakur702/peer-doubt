import Answer from '@/models/Answer';
import Course from '@/models/Course';
import Doubt from '@/models/Doubt';
import KnowledgeEntry from '@/models/KnowledgeEntry';
import Report from '@/models/Report';
import User from '@/models/User';
import { getPrimaryRole, roleLabel } from './auth/roles.mjs';

function idOf(value) {
    return value?._id?.toString?.() || value?.toString?.() || '';
}

function uniqueIds(values) {
    return [...new Set(values.map(idOf).filter(Boolean))];
}

function roleOf(user) {
    return user ? roleLabel(getPrimaryRole(user)) : 'Role unavailable';
}

function noReference() {
    return {
        title: 'Item no longer available',
        course: '',
        unit: '',
        personName: '',
        personRole: '',
    };
}

export async function resolveAuditReferences(items) {
    const idsByType = Object.fromEntries(
        ['answer', 'doubt', 'report', 'knowledge', 'user', 'course'].map((type) => [type, []]),
    );
    for (const item of items) {
        if (idsByType[item.entityType]) idsByType[item.entityType].push(item.entityId);
    }

    const [reports, directDoubts, knowledge, directUsers, directCourses] = await Promise.all([
        idsByType.report.length ? Report.find({ _id: { $in: idsByType.report } }).select('targetType target').lean() : [],
        idsByType.doubt.length ? Doubt.find({ _id: { $in: idsByType.doubt } }).select('title course unitNumber author').lean() : [],
        idsByType.knowledge.length ? KnowledgeEntry.find({ _id: { $in: idsByType.knowledge } }).select('title question course unitNumber doubt verifiedBy').lean() : [],
        idsByType.user.length ? User.find({ _id: { $in: idsByType.user } }).select('name role roles').lean() : [],
        idsByType.course.length ? Course.find({ _id: { $in: idsByType.course } }).select('title code units assignedFaculty').lean() : [],
    ]);

    const answerIds = uniqueIds([
        ...idsByType.answer,
        ...reports.filter((report) => report.targetType === 'answer').map((report) => report.target),
    ]);
    const [answers] = await Promise.all([
        answerIds.length ? Answer.find({ _id: { $in: answerIds } }).select('doubt helper').lean() : [],
    ]);
    const doubtIds = uniqueIds([
        ...idsByType.doubt,
        ...answers.map((answer) => answer.doubt),
        ...reports.filter((report) => report.targetType === 'doubt').map((report) => report.target),
        ...knowledge.map((entry) => entry.doubt),
    ]);
    const [relatedDoubts] = await Promise.all([
        doubtIds.length ? Doubt.find({ _id: { $in: doubtIds } }).select('title course topic unitNumber author').lean() : [],
    ]);
    const allDoubts = new Map([...directDoubts, ...relatedDoubts].map((doubt) => [idOf(doubt), doubt]));
    const courseCodes = [...new Set([
        ...[...allDoubts.values()].map((doubt) => doubt.course),
        ...knowledge.map((entry) => entry.course),
    ].filter(Boolean))];
    const [courses] = await Promise.all([
        courseCodes.length ? Course.find({ code: { $in: courseCodes } }).select('code title units').lean() : [],
    ]);
    const courseByCode = new Map(courses.map((course) => [course.code, course]));
    const userIds = uniqueIds([
        ...idsByType.user,
        ...items.map((item) => item.actor || item.moderator),
        ...answers.map((answer) => answer.helper),
        ...[...allDoubts.values()].map((doubt) => doubt.author),
        ...knowledge.map((entry) => entry.verifiedBy),
        ...directCourses.flatMap((course) => course.assignedFaculty || []),
    ]);
    const [users] = await Promise.all([
        userIds.length ? User.find({ _id: { $in: userIds } }).select('name role roles').lean() : [],
    ]);

    const answerById = new Map(answers.map((answer) => [idOf(answer), answer]));
    const reportById = new Map(reports.map((report) => [idOf(report), report]));
    const knowledgeById = new Map(knowledge.map((entry) => [idOf(entry), entry]));
    const userById = new Map([...directUsers, ...users].map((user) => [idOf(user), user]));
    const courseById = new Map(directCourses.map((course) => [idOf(course), course]));
    const getCourseName = (courseCode) => {
        if (!courseCode) return '';
        const course = courseByCode.get(courseCode);
        return course ? `${course.title} (${course.code})` : courseCode;
    };
    const getUnitName = (courseCode, unitNumber) => {
        if (!unitNumber) return '';
        const unit = courseByCode.get(courseCode)?.units?.find((candidate) => candidate.unitNumber === unitNumber);
        return unit ? `Unit ${unitNumber}: ${unit.title}` : `Unit ${unitNumber}`;
    };
    const referenceForDoubt = (doubt) => {
        if (!doubt) return noReference();
        const author = userById.get(idOf(doubt.author));
        return {
            title: doubt.title || 'Item no longer available',
            course: getCourseName(doubt.course),
            unit: getUnitName(doubt.course, doubt.unitNumber),
            personName: author?.name || 'Unknown person',
            personRole: roleOf(author),
        };
    };
    const referenceForAnswer = (answer) => {
        if (!answer) return noReference();
        const doubt = allDoubts.get(idOf(answer.doubt));
        const reference = referenceForDoubt(doubt);
        const helper = userById.get(idOf(answer.helper));
        return {
            ...reference,
            personName: helper?.name || reference.personName,
            personRole: helper ? roleOf(helper) : reference.personRole,
        };
    };

    return items.map((item) => {
        let reference;
        if (item.entityType === 'answer') reference = referenceForAnswer(answerById.get(idOf(item.entityId)));
        else if (item.entityType === 'doubt') reference = referenceForDoubt(allDoubts.get(idOf(item.entityId)));
        else if (item.entityType === 'report') {
            const report = reportById.get(idOf(item.entityId));
            reference = !report ? noReference() : report.targetType === 'answer'
                ? referenceForAnswer(answerById.get(idOf(report.target)))
                : referenceForDoubt(allDoubts.get(idOf(report.target)));
        } else if (item.entityType === 'knowledge') {
            const entry = knowledgeById.get(idOf(item.entityId));
            if (!entry) reference = noReference();
            else {
                const doubtReference = referenceForDoubt(allDoubts.get(idOf(entry.doubt)));
                const verifiedBy = userById.get(idOf(entry.verifiedBy));
                reference = {
                    ...doubtReference,
                    title: entry.title || entry.question || doubtReference.title,
                    course: getCourseName(entry.course) || doubtReference.course,
                    unit: getUnitName(entry.course, entry.unitNumber) || doubtReference.unit,
                    personName: verifiedBy?.name || doubtReference.personName,
                    personRole: verifiedBy ? roleOf(verifiedBy) : doubtReference.personRole,
                };
            }
        } else if (item.entityType === 'user') {
            const person = userById.get(idOf(item.entityId));
            reference = person ? {
                title: person.name || 'Item no longer available',
                course: '',
                unit: '',
                personName: person.name || 'Unknown person',
                personRole: roleOf(person),
            } : noReference();
        } else if (item.entityType === 'course') {
            const course = courseById.get(idOf(item.entityId));
            const faculty = course?.assignedFaculty?.map(idOf).map((id) => userById.get(id)).find(Boolean);
            reference = course ? {
                title: course.title || course.code,
                course: getCourseName(course.code),
                unit: '',
                personName: faculty?.name || '',
                personRole: faculty ? roleOf(faculty) : '',
            } : noReference();
        } else reference = noReference();

        const actorId = idOf(item.actor || item.moderator);
        const actor = userById.get(actorId);
        return {
            ...item,
            reference,
            ...(item.actor ? { actor: actor ? { _id: actor._id, name: actor.name } : null } : {}),
            ...(item.moderator ? { moderator: actor ? { _id: actor._id, name: actor.name } : null } : {}),
        };
    });
}

export async function resolveAuditLogItems(items) {
    return resolveAuditReferences(items);
}
