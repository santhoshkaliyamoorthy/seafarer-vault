/**
 * Subscription entitlement rules (pure).
 *
 * Brief §18: a lapsed subscription never blocks viewing, sharing, exporting,
 * backing up or deleting the user's existing documents. Only the listed Pro
 * features are gated, and only when subscriptions are configured in the build.
 *
 * The Pro feature list is a proposal awaiting the product owner's sign-off.
 */
export type Feature =
  | 'VIEW_DOCUMENTS'
  | 'ADD_DOCUMENTS'
  | 'SHARE_DOCUMENT'
  | 'BACKUP_RESTORE'
  | 'DELETE_ALL'
  | 'SEA_TIME'
  | 'EXPIRY_REMINDERS'
  | 'CAREER_CHECKS'
  | 'OCR_SCAN'
  | 'JOINING_PACK'
  | 'RENEWAL_PLANNER';

export const ALWAYS_FREE: readonly Feature[] = ['VIEW_DOCUMENTS', 'ADD_DOCUMENTS', 'SHARE_DOCUMENT', 'BACKUP_RESTORE', 'DELETE_ALL', 'SEA_TIME', 'EXPIRY_REMINDERS', 'CAREER_CHECKS'];
export const PRO_FEATURES: readonly Feature[] = ['OCR_SCAN', 'JOINING_PACK', 'RENEWAL_PLANNER'];

/** Days a cached Pro entitlement keeps working offline after it was last confirmed by the server. */
export const OFFLINE_GRACE_DAYS = 7;

export interface EntitlementState {
  /** False when the build has no store keys (development, or before launch): nothing is gated. */
  configured: boolean;
  /** From the last successful server check. */
  proActive: boolean;
  /** When the entitlement ends (null = lifetime or unknown). */
  expiresAt: string | null;
  /** When the server last confirmed the state. */
  lastVerifiedAt: string | null;
}

const DAY = 86_400_000;

export function isPro(s: EntitlementState, now: Date): boolean {
  if (!s.configured) return true;
  if (!s.proActive || !s.lastVerifiedAt) return false;
  if (s.expiresAt && Date.parse(s.expiresAt) <= now.getTime()) return false;
  // A cached state is trusted for a limited time when the server can't be reached.
  return now.getTime() - Date.parse(s.lastVerifiedAt) <= OFFLINE_GRACE_DAYS * DAY;
}

export function canUse(feature: Feature, s: EntitlementState, now: Date): boolean {
  if (ALWAYS_FREE.includes(feature)) return true;
  return isPro(s, now);
}
