import Notification from '../models/Notification.js';
import NotificationPreference from '../models/NotificationPreference.js';
import User from '../models/User.js';
import { sendDigestEmail } from './notification-email.js';

const MAX_DIGEST_ITEMS = 50;

export async function sendDailyDigests(now = new Date()) {
    const preferences = await NotificationPreference.find({ digest: true }).select('user').lean();
    let emailsSent = 0;
    let notificationsSent = 0;
    let skippedRecipients = 0;

    for (const preference of preferences) {
        const user = await User.findById(preference.user).select('name email').lean();
        if (!user?.email) {
            skippedRecipients += 1;
            continue;
        }
        const notifications = await Notification.find({
            recipient: preference.user,
            digestEligible: true,
            digestSentAt: null,
            createdAt: { $lte: now },
        }).sort({ createdAt: 1 }).limit(MAX_DIGEST_ITEMS).lean();
        if (!notifications.length) continue;

        const sent = await sendDigestEmail({ to: user.email, displayName: user.name, notifications });
        if (!sent) {
            skippedRecipients += 1;
            continue;
        }
        const notificationIds = notifications.map(({ _id }) => _id);
        await Notification.updateMany(
            { _id: { $in: notificationIds }, recipient: preference.user, digestSentAt: null },
            { $set: { digestSentAt: now, emailSentAt: now } },
        );
        emailsSent += 1;
        notificationsSent += notificationIds.length;
    }

    return { recipientsChecked: preferences.length, emailsSent, notificationsSent, skippedRecipients };
}
