import Notification from '@/models/Notification';
import NotificationPreference from '@/models/NotificationPreference';
import User from '@/models/User';
import { sendNotificationEmail } from '@/lib/notification-email';

const DEFAULT_PREFERENCES = { inApp: true, email: false, digest: false };

export async function notifyUsers(recipients, notification) {
    const ids = [...new Set((recipients || []).filter(Boolean).map(String))];
    if (!ids.length) return;
    const content = { ...notification, message: String(notification.message || '').trim().slice(0, 240) };
    const [preferenceDocs, userDocs] = await Promise.all([
        NotificationPreference.find({ user: { $in: ids } }).lean(),
        User.find({ _id: { $in: ids } }).select('name email').lean(),
    ]);
    const preferences = new Map(preferenceDocs.map((item) => [item.user.toString(), item]));
    const users = new Map(userDocs.map((item) => [item._id.toString(), item]));

    await Promise.all(ids.map(async (recipient) => {
        const preference = { ...DEFAULT_PREFERENCES, ...preferences.get(recipient) };
        if (!preference.inApp && !preference.email && !preference.digest) return;
        const dedupeKey = content.dedupeKey ? `${content.dedupeKey}:${recipient}` : undefined;
        const demoKey = content.demoKey ? `${content.demoKey}:${recipient}` : undefined;
        const result = await Notification.updateOne(
            { recipient, ...(dedupeKey ? { dedupeKey } : { _id: { $exists: false } }) },
            { $setOnInsert: {
                ...content,
                ...(demoKey ? { isDemoData: true, demoKey } : {}),
                recipient,
                ...(dedupeKey ? { dedupeKey } : {}),
                inAppVisible: preference.inApp,
                digestEligible: preference.digest,
            } },
            { upsert: true },
        );
        if (!result.upsertedCount) return;

        const user = users.get(recipient);
        if (preference.email && user?.email) {
            const sent = await sendNotificationEmail({ to: user.email, displayName: user.name, notification: content });
            if (sent) await Notification.updateOne({ recipient, ...(dedupeKey ? { dedupeKey } : {}), ...(demoKey ? { demoKey } : {}) }, { $set: { emailSentAt: new Date() } });
        }
    }));
}
