import mongoose from 'mongoose';

const knowledgeViewSchema = new mongoose.Schema({
    entry: { type: mongoose.Schema.Types.ObjectId, ref: 'KnowledgeEntry', required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    isDemoData: { type: Boolean, default: false, index: true },
    demoKey: { type: String, trim: true, unique: true, sparse: true },
}, { timestamps: true });

knowledgeViewSchema.index({ entry: 1, user: 1 }, { unique: true });
knowledgeViewSchema.index({ entry: 1, createdAt: -1 });

export default mongoose.models.KnowledgeView || mongoose.model('KnowledgeView', knowledgeViewSchema);
