import mongoose from 'mongoose';

const rateLimitBucketSchema = new mongoose.Schema({
    keyHash: { type: String, required: true, unique: true },
    count: { type: Number, required: true },
    expiresAt: { type: Date, required: true },
}, { timestamps: true });

rateLimitBucketSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.models.RateLimitBucket || mongoose.model('RateLimitBucket', rateLimitBucketSchema);
