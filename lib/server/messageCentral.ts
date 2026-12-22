import 'server-only';

// Message Central VerifyNow: SMS OTP for Indian numbers without our own DLT setup.
// Env: MC_CUSTOMER_ID, MC_PASSWORD (the account password; the API wants it base64-encoded).
const BASE = 'https://cpaas.messagecentral.com';

export function messageCentralEnabled(): boolean {
  return Boolean(process.env.MC_CUSTOMER_ID && process.env.MC_PASSWORD);
}

let cached: { token: string; at: number } | null = null;
const TOKEN_TTL_MS = 30 * 60 * 1000; // lifetime isn't documented; refresh often to be safe.

async function getToken(force = false): Promise<string> {
  if (!force && cached && Date.now() - cached.at < TOKEN_TTL_MS) return cached.token;
  const customerId = process.env.MC_CUSTOMER_ID!;
  const key = Buffer.from(process.env.MC_PASSWORD!, 'utf8').toString('base64');
  const url = `${BASE}/auth/v1/authentication/token?customerId=${encodeURIComponent(customerId)}`
    + `&key=${encodeURIComponent(key)}&scope=NEW&country=91`;
  const res = await fetch(url, { headers: { accept: '*/*' }, cache: 'no-store' });
  const body: any = await res.json().catch(() => ({}));
  const token = body?.token ?? body?.data?.authToken;
  if (!res.ok || !token) throw new Error(`Message Central token failed (${res.status})`);
  cached = { token, at: Date.now() };
  return token;
}

async function call(method: 'GET' | 'POST', path: string, params: Record<string, string>): Promise<any> {
  const qs = new URLSearchParams({ customerId: process.env.MC_CUSTOMER_ID!, ...params }).toString();
  for (let attempt = 0; attempt < 2; attempt++) {
    const token = await getToken(attempt > 0);
    const res = await fetch(`${BASE}${path}?${qs}`, { method, headers: { authToken: token }, cache: 'no-store' });
    if (res.status === 401 && attempt === 0) continue; // stale token: fetch a new one once
    const text = await res.text().catch(() => '');
    let body: any = {};
    try { body = JSON.parse(text); } catch {}
    // verificationId is a Long: read its exact digits from the raw text, not the parsed number.
    const m = text.match(/"verificationId"\s*:\s*"?(\d+)"?/);
    if (m && body?.data) body.data.verificationId = m[1];
    return body;
  }
  return {};
}

/** Sends a 6-digit OTP by SMS to an Indian 10-digit number. Returns the verificationId. */
export async function sendOtp(digits: string): Promise<{ verificationId: string } | { error: string; code?: number }> {
  const body = await call('POST', '/verification/v3/send', {
    countryCode: '91', mobileNumber: digits, flowType: 'SMS', otpLength: '6',
  });
  const id = body?.data?.verificationId;
  if (body?.responseCode === 200 && id) return { verificationId: String(id) };
  return { error: body?.message || body?.data?.errorMessage || 'SEND_FAILED', code: Number(body?.responseCode) || undefined };
}

/** Returns 'ok', 'wrong', 'expired' or 'error'. */
export async function checkOtp(digits: string, verificationId: string, code: string): Promise<'ok' | 'wrong' | 'expired' | 'error'> {
  const body = await call('GET', '/verification/v3/validateOtp', {
    countryCode: '91', mobileNumber: digits, verificationId, code,
  });
  const rc = Number(body?.responseCode);
  if (rc === 200 && body?.data?.verificationStatus === 'VERIFICATION_COMPLETED') return 'ok';
  // Logged without the phone number or code, so failures can be diagnosed.
  console.warn('[otp] validate not ok', rc, body?.message, body?.data?.verificationStatus, body?.data?.responseCode);
  if (rc === 702) return 'wrong';
  if (rc === 705 || rc === 505) return 'expired';
  return 'error';
}
