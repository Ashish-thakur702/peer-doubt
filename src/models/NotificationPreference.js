import mongoose from 'mongoose';

const notificationPreferenceSchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    inApp: { type: Boolean, default: true },
    email: { type: Boolean, default: false },
    digest: { type: Boolean, default: false },
}, { timestamps: true });

export default mongoose.models.NotificationPreference || mongoose.model('NotificationPreference', notificationPreferenceSchema);
