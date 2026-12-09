import { withApiErrors } from '@/lib/api-errors';
import { attachBountyToStuckDoubts, computeWeeklyHallOfFame, gamificationSafe } from '@/lib/gamification/service';

async function handlePOST(req) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return Response.json({ msg: 'Cron is not configured.' }, { status: 503 });
  const authorization = req.headers.get('authorization') || '';
  if (authorization !== `Bearer ${secret}`) return Response.json({ msg: 'Unauthorized.' }, { status: 401 });
  const attached = await gamificationSafe(() => attachBountyToStuckDoubts(), 'attach-bounties');
  const winners = await gamificationSafe(() => computeWeeklyHallOfFame(), 'weekly-hall-of-fame');
  return Response.json({ ok: true, attached: attached || 0, winners: winners || 0 });
}

export const POST = withApiErrors(handlePOST, { route: '/api/cron/gamification', method: 'POST' });
