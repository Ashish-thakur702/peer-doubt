import mongoose from 'mongoose';

const pointsLedgerSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  courseId: { type: String, trim: true, default: '', index: true },
  eventType: { type: String, required: true, index: true },
  referenceId: { type: String, required: true },
  points: { type: Number, required: true },
}, { timestamps: { createdAt: true, updatedAt: false } });

pointsLedgerSchema.index({ userId: 1, eventType: 1, referenceId: 1 }, { unique: true });
pointsLedgerSchema.index({ userId: 1, createdAt: -1 });
pointsLedgerSchema.index({ courseId: 1, eventType: 1, createdAt: -1 });

export default mongoose.models.PointsLedger || mongoose.model('PointsLedger', pointsLedgerSchema);
