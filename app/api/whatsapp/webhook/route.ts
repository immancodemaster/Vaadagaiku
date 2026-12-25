import crypto from 'crypto';
import { db, admin } from '@/lib/firebase-admin';
import { indianDigitsFromWaId, uidForPhone, createLoginLink } from '@/lib/server/loginLink';

export const dynamic = 'force-dynamic';

/**
 * WhatsApp Cloud API webhook (Meta).
 * GET  = Meta's one-time verification (hub.verify_token must equal WHATSAPP_VERIFY_TOKEN).
 * POST = incoming messages. A text with a pending 6-digit login code marks that code verified
 *        with the sender's WhatsApp number. Incoming messages cost nothing.
 * Optional reply (WHATSAPP_SEND_REPLY=true + token + phone number id): sends a one-time login
 * link back in the same chat. Meta gives 1,000 free service messages a month per number;
 * after that each reply is charged, so it stays off unless turned on.
 */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const expected = process.env.WHATSAPP_VERIFY_TOKEN;
  if (expected && u.searchParams.get('hub.mode') === 'subscribe' && u.searchParams.get('hub.verify_token') === expected) {
    return new Response(u.searchParams.get('hub.challenge') ?? '', { status: 200 });
  }
  return new Response('Forbidden', { status: 403 });
}

function validSignature(raw: string, header: string | null): boolean {
  const secret = process.env.META_APP_SECRET;
  if (!secret || !header?.startsWith('sha256=')) return false;
  const expected = crypto.createHmac('sha256', secret).update(raw).digest('hex');
  const got = header.slice(7);
  return got.length === expected.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(expected));
}

async function sendReply(to: string, text: string) {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (process.env.WHATSAPP_SEND_REPLY !== 'true' || !token || !phoneId) return;
  const res = await fetch(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', to, type: 'text', text: { body: text, preview_url: false } }),
  });
  if (!res.ok) console.error('[wa-webhook] reply failed', res.status, (await res.text()).slice(0, 300));
}

export async function POST(req: Request) {
  const raw = await req.text();
  if (!validSignature(raw, req.headers.get('x-hub-signature-256'))) {
    console.warn('[wa-webhook] bad or missing signature');
    return new Response('Forbidden', { status: 403 });
  }
  let body: any;
  try { body = JSON.parse(raw); } catch { return new Response('ok'); }

  const origin = new URL(req.url).origin;
  const messages: any[] = [];
  for (const entry of body?.entry ?? []) {
    for (const change of entry?.changes ?? []) {
      for (const m of change?.value?.messages ?? []) messages.push(m);
    }
  }

  for (const m of messages) {
    try {
      const text: string = m?.text?.body ?? m?.button?.text ?? '';
      const code = text.match(/\b(\d{6})\b/)?.[1];
      if (!code) continue;
      const digits = indianDigitsFromWaId(m?.from);
      if (!digits) {
        console.warn('[wa-webhook] login code from a non-Indian number, ignored');
        continue;
      }
      const ref = db.collection('waLogins').doc(code);
      let next = '/';
      const ok = await db.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        const d = snap.data();
        if (!d || d.status !== 'pending' || Date.now() > d.expiresAt) return false;
        next = typeof d.next === 'string' ? d.next : '/';
        tx.update(ref, { status: 'verified', phone: digits, verifiedAt: admin.firestore.FieldValue.serverTimestamp() });
        return true;
      });
      if (!ok) {
        await sendReply(m.from, 'Intha code expire aagiduchu. Vaadagaiku login page la "WhatsApp la login" thirumba press pannunga.');
        continue;
      }
      // Backup link, in case the browser tab closed while WhatsApp was open.
      if (process.env.WHATSAPP_SEND_REPLY === 'true') {
        const uid = await uidForPhone(digits);
        const token = await createLoginLink({ uid, phone: digits, next, ttlMs: 15 * 60 * 1000, by: 'whatsapp' });
        await sendReply(
          m.from,
          `✅ Login aagiduchu! Vaadagaiku page ku thirumbi ponga.\nPage close aagiducha? Intha link tap pannunga (15 nimisham, oru thadava mattum):\n${origin}/l/${token}`,
        );
      }
    } catch (err) {
      console.error('[wa-webhook] message error', err);
    }
  }
  return new Response('ok');
}
