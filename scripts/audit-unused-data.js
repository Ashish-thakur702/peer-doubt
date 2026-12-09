import dns from 'node:dns';
import mongoose from 'mongoose';

const dryRun = !process.argv.includes('--execute');
if (process.argv.includes('--execute')) {
  console.error('Refusing to execute: this audit is read-only and MongoDB data will not be deleted.');
  process.exit(2);
}

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error('Set MONGODB_URI with --env-file=.env.local');
  process.exit(1);
}

async function main() {
  try {
    dns.setServers((process.env.MONGODB_DNS_SERVERS || '8.8.8.8,1.1.1.1').split(',').map((item) => item.trim()).filter(Boolean));
  } catch {}
  await mongoose.connect(uri, { dbName: process.env.MONGODB_DB || undefined });
  const db = mongoose.connection.db;
  const collections = await db.listCollections().toArray();
  const knownCollections = new Set([
    'answers', 'answerfeedbacks', 'doubts', 'knowledgebookmarks', 'knowledgeentries',
    'knowledgereviews', 'knowledgeunitprogresses', 'knowledgeviews', 'moderationlogs',
    'notifications', 'notificationpreferences', 'users', 'courses', 'coursefollows',
    'reports', 'auditlogs', 'rate_limit_buckets', 'pointsledgers', 'gamificationprofiles',
    'challengeprogresses', 'halloffames',
  ]);
  const report = [];
  for (const collection of collections) {
    const name = collection.name;
    const count = await db.collection(name).countDocuments();
    if (count === 0) {
      report.push({ collection: name, count, status: 'empty', sampleIds: [] });
      continue;
    }
    if (!knownCollections.has(name)) {
      const samples = await db.collection(name).find({}, { projection: { _id: 1 } }).limit(5).toArray();
      report.push({ collection: name, count, status: 'not-found-in-current-model-map', sampleIds: samples.map((item) => String(item._id)) });
    }
  }
  const orphanAnswerFeedback = await db.collection('answerfeedbacks').countDocuments({
    $or: [
      { answer: { $nin: await db.collection('answers').distinct('_id') } },
      { user: { $nin: await db.collection('users').distinct('_id') } },
    ],
  }).catch(() => null);
  const orphanBookmarks = await db.collection('knowledgebookmarks').countDocuments({
    $or: [
      { entry: { $nin: await db.collection('knowledgeentries').distinct('_id') } },
      { user: { $nin: await db.collection('users').distinct('_id') } },
    ],
  }).catch(() => null);
  console.log(JSON.stringify({ dryRun, mode: 'read-only', collections: report, orphanCandidates: { answerFeedbacks: orphanAnswerFeedback, knowledgeBookmarks: orphanBookmarks }, proposedCleanup: 'No data cleanup has been proposed or executed. User approval is required.' }, null, 2));
  await mongoose.disconnect();
}

main().catch((error) => {
  console.error(error?.message || error);
  process.exit(1);
});
