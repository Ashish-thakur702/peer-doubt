import mongoose from 'mongoose';

const badgeSchema = new mongoose.Schema({
  key: { type: String, required: true },
  name: { type: String, required: true },
  earnedAt: { type: Date, default: Date.now },
}, { _id: false });

const gamificationProfileSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
  leaderboardVisible: { type: Boolean, default: true },
  badges: { type: [badgeSchema], default: [] },
  streakCurrent: { type: Number, default: 0, min: 0 },
  streakBest: { type: Number, default: 0, min: 0 },
  lastActiveDate: { type: String, default: '' },
  freezeWeek: { type: String, default: '' },
  freezeUsed: { type: Boolean, default: false },
  studyGoals: { type: [{ course: String, target: Number, unitNumber: Number }], default: [] },
  signOffBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  signOffAt: Date,
}, { timestamps: true });

gamificationProfileSchema.index({ leaderboardVisible: 1, user: 1 });

export default mongoose.models.GamificationProfile || mongoose.model('GamificationProfile', gamificationProfileSchema);
