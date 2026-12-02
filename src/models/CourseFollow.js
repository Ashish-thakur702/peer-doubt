import mongoose from 'mongoose';

const courseFollowSchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course' },
    courseCode: { type: String, required: true, trim: true, uppercase: true },
    isDemoData: { type: Boolean, default: false, index: true },
    demoKey: { type: String, trim: true, unique: true, sparse: true },
}, { timestamps: true });

courseFollowSchema.index({ user: 1, courseCode: 1 }, { unique: true });
courseFollowSchema.index({ courseCode: 1, createdAt: -1 });

export default mongoose.models.CourseFollow || mongoose.model('CourseFollow', courseFollowSchema);
