/**
 * RevenueCat adapter. Inert unless the build has public SDK keys
 * (EXPO_PUBLIC_REVENUECAT_IOS_KEY / EXPO_PUBLIC_REVENUECAT_ANDROID_KEY), so no
 * paywall or purchase button appears in builds without a configured store.
 *
 * Sent to RevenueCat: an anonymous app user ID and store receipts only. No
 * documents, names or certificate data (ARCHITECTURE §7).
 */
import type { SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';
import Purchases, { type CustomerInfo, type PurchasesPackage } from 'react-native-purchases';

import type { EntitlementState } from '@/src/domain/subscription/entitlements';

export const ENTITLEMENT_ID = 'pro';

const apiKey = (Platform.OS === 'ios' ? process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY : process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY) ?? '';
export const subscriptionsConfigured = apiKey.length > 0;

let started = false;
function start() {
  if (!subscriptionsConfigured || started) return;
  Purchases.configure({ apiKey });
  started = true;
}

async function cache(db: SQLiteDatabase, info: CustomerInfo): Promise<EntitlementState> {
  const e = info.entitlements.active[ENTITLEMENT_ID];
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM subscription_entitlements');
    await db.runAsync(
      'INSERT INTO subscription_entitlements (id, product_id, platform, status, expires_at, last_verified_at) VALUES (?, ?, ?, ?, ?, ?)',
      'current', e?.productIdentifier ?? '-', Platform.OS, e?.isActive ? 'ACTIVE' : 'INACTIVE', e?.expirationDate ?? null, now,
    );
  });
  return { configured: true, proActive: !!e?.isActive, expiresAt: e?.expirationDate ?? null, lastVerifiedAt: now };
}

export async function cachedEntitlement(db: SQLiteDatabase): Promise<EntitlementState> {
  if (!subscriptionsConfigured) return { configured: false, proActive: false, expiresAt: null, lastVerifiedAt: null };
  const r = await db.getFirstAsync<{ status: string; expires_at: string | null; last_verified_at: string | null }>(
    'SELECT status, expires_at, last_verified_at FROM subscription_entitlements WHERE id = ?', 'current');
  return { configured: true, proActive: r?.status === 'ACTIVE', expiresAt: r?.expires_at ?? null, lastVerifiedAt: r?.last_verified_at ?? null };
}

/** Refreshes from RevenueCat; falls back to the cache when offline. */
export async function refreshEntitlement(db: SQLiteDatabase): Promise<EntitlementState> {
  if (!subscriptionsConfigured) return cachedEntitlement(db);
  start();
  try {
    return await cache(db, await Purchases.getCustomerInfo());
  } catch {
    return cachedEntitlement(db);
  }
}

export async function proPackages(): Promise<PurchasesPackage[]> {
  if (!subscriptionsConfigured) return [];
  start();
  const o = await Purchases.getOfferings();
  return o.current?.availablePackages ?? [];
}

export async function buy(db: SQLiteDatabase, p: PurchasesPackage): Promise<EntitlementState | null> {
  start();
  try {
    const r = await Purchases.purchasePackage(p);
    return cache(db, r.customerInfo);
  } catch (e) {
    if ((e as { userCancelled?: boolean }).userCancelled) return null;
    throw e;
  }
}

export async function restore(db: SQLiteDatabase): Promise<EntitlementState> {
  start();
  return cache(db, await Purchases.restorePurchases());
}

export async function manageSubscription(): Promise<void> {
  start();
  await Purchases.showManageSubscriptions();
}
