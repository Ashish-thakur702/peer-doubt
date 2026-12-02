import mongoose from 'mongoose';
import connectDB from '../src/lib/db.js';
import { sendDailyDigests } from '../src/lib/daily-digest.js';

try {
    await connectDB();
    const result = await sendDailyDigests();
    console.table([result]);
} catch (error) {
    console.error('DAILY_DIGEST_FAILED', { name: error?.name || 'Error', code: error?.code || 'UNKNOWN' });
    process.exitCode = 1;
} finally {
    await mongoose.disconnect();
}
