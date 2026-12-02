import mongoose from 'mongoose';

const knowledgeReviewSchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    entry: { type: mongoose.Schema.Types.ObjectId, ref: 'KnowledgeEntry', required: true },
    course: { type: String, required: true, uppercase: true, trim: true },
    unitNumber: { type: Number, required: true, min: 1, max: 20 },
    status: { type: String, enum: ['KNOWN', 'NEEDS_REVISION'], required: true },
}, { timestamps: true });

knowledgeReviewSchema.index({ user: 1, entry: 1 }, { unique: true });
knowledgeReviewSchema.index({ user: 1, course: 1, unitNumber: 1, status: 1 });

export default mongoose.models.KnowledgeReview || mongoose.model('KnowledgeReview', knowledgeReviewSchema);
