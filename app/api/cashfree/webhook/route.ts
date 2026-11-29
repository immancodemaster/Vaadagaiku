import { verifyWebhookSignature } from '@/lib/server/cashfree';
import { activatePassIfPaid } from '@/lib/server/pass';

export const dynamic = 'force-dynamic';

/**
 * Cashfree payment webhook (set in Cashfree dashboard → Developers → Webhooks).
 * Backup path: if the tenant closes the app right after paying, the pass still activates.
 * We only use the webhook as a trigger — activatePassIfPaid re-checks the order with Cashfree.
 */
export async function POST(req: Request) {
  const rawBody = await req.text();
  const signature = req.headers.get('x-webhook-signature') ?? '';
  const timestamp = req.headers.get('x-webhook-timestamp') ?? '';

  if (!verifyWebhookSignature(rawBody, timestamp, signature)) {
    console.warn('[webhook] invalid Cashfree signature');
    return Response.json({ success: false }, { status: 401 });
  }

  try {
    const body = JSON.parse(rawBody);
    const orderId: string | undefined = body?.data?.order?.order_id;
    if (body?.type === 'PAYMENT_SUCCESS_WEBHOOK' && orderId?.startsWith('pass_')) {
      await activatePassIfPaid(orderId);
    }
    return Response.json({ success: true });
  } catch (err) {
    console.error('[webhook] processing failed', err);
    // 500 makes Cashfree retry later.
    return Response.json({ success: false }, { status: 500 });
  }
}
