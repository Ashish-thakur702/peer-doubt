export default function CourseFields({ courses, course, unitNumber, topic, onCourseChange, onUnitChange, onTopicChange }) {
    const selectedCourse = courses.find((item) => item.code === course);
    const units = selectedCourse?.units || [];
    const selectedUnit = units.find((unit) => String(unit.unitNumber) === String(unitNumber));

    return (
        <div className="grid gap-3 sm:grid-cols-3">
            <label className="space-y-1.5 text-sm font-semibold">Course
                <select className="field mt-1.5" value={course} onChange={(event) => onCourseChange(event.target.value)} required>
                    <option value="">Choose a course</option>
                    {courses.map((item) => <option key={item.code} value={item.code}>{item.code} · {item.title}</option>)}
                </select>
            </label>
            <label className="space-y-1.5 text-sm font-semibold">Unit
                <select className="field mt-1.5" value={unitNumber} onChange={(event) => onUnitChange(event.target.value)} disabled={!units.length} required>
                    <option value="">Choose a unit</option>
                    {units.map((unit) => <option key={unit.unitNumber} value={unit.unitNumber}>Unit {unit.unitNumber}: {unit.title}</option>)}
                </select>
            </label>
            <label className="space-y-1.5 text-sm font-semibold">Topic
                <select className="field mt-1.5" value={topic} onChange={(event) => onTopicChange(event.target.value)} disabled={!selectedUnit} required>
                    <option value="">Choose a topic</option>
                    {(selectedUnit?.topics || []).map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
            </label>
        </div>
    );
}
