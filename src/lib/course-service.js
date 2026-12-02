import 'server-only';
import connectDB from '@/lib/db';
import Course from '@/models/Course';
import { COURSE_BY_CODE, COURSE_CATALOG } from '@/lib/courses';

function toCourseView(course) {
    return {
        _id: course._id?.toString(),
        code: course.code,
        title: course.title,
        department: course.department,
        semester: course.semester,
        units: (course.units || []).map((unit) => ({
            unitNumber: unit.unitNumber,
            title: unit.title,
            topics: unit.topics || [],
            resources: unit.resources || [],
        })),
        assignedFaculty: (course.assignedFaculty || []).map((faculty) => faculty?._id?.toString?.() || faculty?.toString?.()),
    };
}

export async function listActiveCourses() {
    await connectDB();
    const storedCourses = await Course.find({ active: true })
        .select('code title department semester units assignedFaculty')
        .sort({ code: 1 })
        .lean();
    return storedCourses.length ? storedCourses.map(toCourseView) : COURSE_CATALOG;
}

export async function findActiveCourse(code) {
    await connectDB();
    const storedCourse = await Course.findOne({ code, active: true })
        .select('code title department semester units assignedFaculty')
        .lean();
    if (storedCourse) return toCourseView(storedCourse);
    return COURSE_BY_CODE[code] || null;
}

export async function isValidCourseSelection(code, topic, unitNumber) {
    const course = await findActiveCourse(code);
    if (!course || !course.units?.length) return false;
    const selectedUnit = unitNumber === undefined || unitNumber === null || unitNumber === ''
        ? null
        : course.units.find((unit) => Number(unit.unitNumber) === Number(unitNumber));
    if (unitNumber !== undefined && unitNumber !== null && unitNumber !== '' && !selectedUnit) return false;
    return selectedUnit
        ? selectedUnit.topics.includes(topic)
        : course.units.some((unit) => unit.topics.includes(topic));
}
