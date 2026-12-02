import mongoose from 'mongoose';

const knowledgeUnitProgressSchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    course: { type: String, required: true, uppercase: true, trim: true },
    unitNumber: { type: Number, required: true, min: 1, max: 20 },
    isRevised: { type: Boolean, default: false },
}, { timestamps: true });

knowledgeUnitProgressSchema.index({ user: 1, course: 1, unitNumber: 1 }, { unique: true });

export default mongoose.models.KnowledgeUnitProgress || mongoose.model('KnowledgeUnitProgress', knowledgeUnitProgressSchema);
