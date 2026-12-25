// Admin-controlled app settings, stored in Firestore at settings/app.
// Everyone can read it; only admins can write it (see firestore.rules).
// If the doc is missing, the safe default is: Tenant Pass required.

export interface AppSettings {
  /** true = tenants must buy the ₹50 Tenant Pass. false = free mode (launch offer). */
  tenantPassRequired: boolean;
  /** Free mode: max owner contacts one tenant can open per day (anti-scraping). */
  freeDailyLimit: number;
  /** Optional end date of the launch offer (ms since epoch). After this, the pass is required again. */
  freeUntil: number | null;
  /** Reserved for later: owner-side paid features (₹99 Boost). */
  ownerPaymentsEnabled: boolean;
  /** Days before the "Add to home screen" card shows again after a tenant closes it (0 = next visit). */
  homeCardDays: number;
}

export const DEFAULT_SETTINGS: AppSettings = {
  tenantPassRequired: true,
  freeDailyLimit: 5,
  freeUntil: null,
  ownerPaymentsEnabled: false,
  homeCardDays: 14,
};

export function parseSettings(data: Record<string, unknown> | undefined | null): AppSettings {
  if (!data) return DEFAULT_SETTINGS;
  const freeUntil = data.freeUntil as { toMillis?: () => number } | number | null | undefined;
  return {
    tenantPassRequired: data.tenantPassRequired !== false,
    freeDailyLimit: typeof data.freeDailyLimit === 'number' && data.freeDailyLimit > 0 ? data.freeDailyLimit : 5,
    freeUntil:
      typeof freeUntil === 'number' ? freeUntil :
      freeUntil && typeof freeUntil.toMillis === 'function' ? freeUntil.toMillis() : null,
    ownerPaymentsEnabled: data.ownerPaymentsEnabled === true,
    homeCardDays: typeof data.homeCardDays === 'number' && data.homeCardDays >= 0 ? Math.min(365, Math.round(data.homeCardDays)) : 14,
  };
}

/** Free mode is on when the admin switched the pass off and the offer end date (if any) hasn't passed. */
export function isFreeMode(s: AppSettings, now = Date.now()): boolean {
  if (s.tenantPassRequired) return false;
  return s.freeUntil === null || now < s.freeUntil;
}
