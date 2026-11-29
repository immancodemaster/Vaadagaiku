import 'server-only';
import crypto from 'crypto';

// Cashfree PG v2023-08-01. Set CASHFREE_ENV=sandbox while testing.
const ENV = process.env.CASHFREE_ENV === 'production' ? 'production' : 'sandbox';
const BASE_URL = ENV === 'production' ? 'https://api.cashfree.com/pg' : 'https://sandbox.cashfree.com/pg';
const API_VERSION = '2023-08-01';

function credentials() {
  const appId = process.env.CASHFREE_APP_ID;
  const secret = process.env.CASHFREE_SECRET_KEY;
  if (!appId || !secret) throw new Error('CASHFREE_APP_ID / CASHFREE_SECRET_KEY not configured');
  return { appId, secret };
}

function headers() {
  const { appId, secret } = credentials();
  return {
    'Content-Type': 'application/json',
    'x-api-version': API_VERSION,
    'x-client-id': appId,
    'x-client-secret': secret,
  };
}

export interface CashfreeOrder {
  order_id: string;
  order_amount: number;
  order_currency: string;
  order_status: 'ACTIVE' | 'PAID' | 'EXPIRED' | 'TERMINATED' | 'TERMINATION_REQUESTED';
  payment_session_id: string;
  customer_details?: { customer_id?: string };
}

export async function createOrder(input: {
  orderId: string;
  amount: number;
  customerId: string;
  customerPhone: string;
  note: string;
}): Promise<CashfreeOrder> {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const res = await fetch(`${BASE_URL}/orders`, {
    method: 'POST',
    headers: { ...headers(), 'x-request-id': input.orderId },
    body: JSON.stringify({
      order_id: input.orderId,
      order_amount: input.amount,
      order_currency: 'INR',
      customer_details: {
        customer_id: input.customerId,
        customer_phone: input.customerPhone,
      },
      order_meta: {
        return_url: `${appUrl}/tenant?order_id={order_id}`,
        // Cashfree rejects non-https notify URLs, so skip it on localhost.
        ...(appUrl.startsWith('https://') ? { notify_url: `${appUrl}/api/cashfree/webhook` } : {}),
      },
      order_note: input.note,
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    console.error('[cashfree] create order failed', res.status, data);
    throw new Error('Could not start payment');
  }
  return data as CashfreeOrder;
}

/** Source of truth for whether an order is paid — always ask Cashfree, never the client. */
export async function getOrder(orderId: string): Promise<CashfreeOrder> {
  const res = await fetch(`${BASE_URL}/orders/${encodeURIComponent(orderId)}`, {
    method: 'GET',
    headers: headers(),
    cache: 'no-store',
  });
  const data = await res.json();
  if (!res.ok) {
    console.error('[cashfree] get order failed', res.status, data);
    throw new Error('Could not check payment status');
  }
  return data as CashfreeOrder;
}

/**
 * Webhook signature: base64(HMAC-SHA256(timestamp + rawBody, secretKey)),
 * sent in x-webhook-signature / x-webhook-timestamp headers.
 */
export function verifyWebhookSignature(rawBody: string, timestamp: string, signature: string): boolean {
  if (!rawBody || !timestamp || !signature) return false;
  const { secret } = credentials();
  const expected = crypto.createHmac('sha256', secret).update(timestamp + rawBody).digest('base64');
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
