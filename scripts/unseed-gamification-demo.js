import connectDB from '../src/lib/db.js';
import PointsLedger from '../src/models/PointsLedger.js';
import GamificationProfile from '../src/models/GamificationProfile.js';
import ChallengeProgress from '../src/models/ChallengeProgress.js';
import HallOfFame from '../src/models/HallOfFame.js';
import Doubt from '../src/models/Doubt.js';
import mongoose from 'mongoose';

const MARKER = 'gamification-demo';
const APPLY = process.argv.includes('--apply');

async function main() {
  try {
    await connectDB();
    const bountyDoubts = await Doubt.collection.find({ seed: MARKER, seedKey: 'bounty-doubt' }, { projection: { _id: 1, bountyPoints: 1, title: 1 } }).toArray();
    const operations = [
      { collection: PointsLedger.collection.collectionName, filter: { seed: MARKER } },
      { collection: GamificationProfile.collection.collectionName, filter: { seed: MARKER } },
      { collection: ChallengeProgress.collection.collectionName, filter: { seed: MARKER } },
      { collection: HallOfFame.collection.collectionName, filter: { seed: MARKER } },
      { collection: Doubt.collection.collectionName, filter: { seed: MARKER, seedKey: 'bounty-doubt' }, bountyDoubts },
    ];
    const counts = [];
    for (const operation of operations) {
      const collection = mongoose.connection.db.collection(operation.collection);
      counts.push({ collection: operation.collection, matchingDocuments: await collection.countDocuments(operation.filter), ...(operation.bountyDoubts ? { bountyDoubts: operation.bountyDoubts } : {}) });
    }
    console.log(JSON.stringify({ mode: APPLY ? 'APPLY' : 'DRY RUN', marker: MARKER, operations, counts }, null, 2));
    if (!APPLY) {
      console.log('Dry run only. No documents were changed. Use --apply to remove only marked demo documents and clear the seeded doubt bounty fields.');
      return;
    }
    for (const operation of operations.slice(0, 4)) {
      await mongoose.connection.db.collection(operation.collection).deleteMany(operation.filter);
    }
    await Doubt.collection.updateMany(
      { seed: MARKER, seedKey: 'bounty-doubt' },
      { $unset: { bountyPoints: '', seed: '', seedKey: '' } }
    );
    console.log('Unseed complete. Only marked gamification demo records and the marked doubt bounty fields were removed.');
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error('Gamification demo unseed failed:', error?.message || error);
  process.exitCode = 1;
});
