import mongoose from 'mongoose';

const hallOfFameSchema = new mongoose.Schema({
  course: { type: String, required: true, index: true },
  weekKey: { type: String, required: true, index: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  verifiedCount: { type: Number, required: true, min: 1 },
  points: { type: Number, required: true, min: 0 },
}, { timestamps: true });

hallOfFameSchema.index({ course: 1, weekKey: 1 }, { unique: true });
hallOfFameSchema.index({ weekKey: 1, course: 1 });

export default mongoose.models.HallOfFame || mongoose.model('HallOfFame', hallOfFameSchema);
