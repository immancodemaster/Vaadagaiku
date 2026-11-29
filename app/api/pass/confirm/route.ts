import { requireUser, errorResponse, HttpError } from '@/lib/server/auth';
import { activatePassIfPaid } from '@/lib/server/pass';

export const dynamic = 'force-dynamic';

/** POST /api/pass/confirm { orderId } — called after checkout; verifies with Cashfree and activates the pass. */
export async function POST(req: Request) {
  try {
    const { uid } = await requireUser(req);
    const { orderId } = await req.json().catch(() => ({}));
    if (typeof orderId !== 'string' || !orderId) throw new HttpError(400, 'orderId is required');

    const result = await activatePassIfPaid(orderId, uid);
    return Response.json({ success: result.status === 'completed', ...result });
  } catch (err) {
    return errorResponse(err);
  }
}
