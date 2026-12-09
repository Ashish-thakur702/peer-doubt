import mongoose from 'mongoose';

const challengeProgressSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  weekKey: { type: String, required: true, index: true },
  challengeKey: { type: String, required: true },
  progress: { type: Number, default: 0, min: 0 },
  target: { type: Number, required: true, min: 1 },
  completed: { type: Boolean, default: false },
  completedAt: Date,
  bonusAwarded: { type: Boolean, default: false },
}, { timestamps: true });

challengeProgressSchema.index({ user: 1, weekKey: 1, challengeKey: 1 }, { unique: true });
challengeProgressSchema.index({ weekKey: 1, challengeKey: 1, completed: 1 });

export default mongoose.models.ChallengeProgress || mongoose.model('ChallengeProgress', challengeProgressSchema);
