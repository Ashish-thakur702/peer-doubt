import mongoose from 'mongoose';

const unitSchema = new mongoose.Schema({
    unitNumber: { type: Number, required: true, min: 1 },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    topics: { type: [{ type: String, trim: true, maxlength: 120 }], default: [] },
    resources: { type: [{
        type: { type: String, enum: ['playlist'], required: true },
        title: { type: String, trim: true, required: true, maxlength: 120 },
        url: { type: String, trim: true, required: true, maxlength: 500 },
    }], default: [] },
}, { _id: false });

const courseSchema = new mongoose.Schema({
    code: { type: String, required: true, trim: true, uppercase: true, unique: true, maxlength: 20 },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    department: { type: String, required: true, trim: true, maxlength: 120 },
    semester: { type: Number, min: 1, max: 12 },
    units: { type: [unitSchema], default: [] },
    assignedFaculty: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    active: { type: Boolean, default: true, index: true },
    isDemoData: { type: Boolean, default: false, index: true },
    demoKey: { type: String, trim: true, unique: true, sparse: true },
}, { timestamps: true });

courseSchema.index({ active: 1, code: 1 });

export default mongoose.models.Course || mongoose.model('Course', courseSchema);
