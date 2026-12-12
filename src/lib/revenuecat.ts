import {
    ErrorCode,
    Purchases,
    PurchasesError,
    ReservedCustomerAttribute,
    type CustomerInfo,
    type Offerings,
    type Package,
    type PurchaseResult,
} from '@revenuecat/purchases-js';

export const REVENUECAT_WEB_API_KEY =
    (import.meta.env.VITE_REVENUECAT_WEB_API_KEY as string | undefined)?.trim() || '';

export const REVENUECAT_PRO_ENTITLEMENT_ID =
    (import.meta.env.VITE_REVENUECAT_PRO_ENTITLEMENT_ID as string | undefined)?.trim() ||
    'pro';

let anonymousBrowseUserId: string | null = null;

export function isRevenueCatConfigured(): boolean {
    return Boolean(REVENUECAT_WEB_API_KEY);
}

/**
 * Configures (or switches user on) the RevenueCat Web Billing SDK.
 * Always pass LaterLeaf's internal Postgres `users.id` UUID as `appUserId` so
 * subscriptions remain independent of the authentication provider.
 */
export async function getRevenueCatInstance(
    appUserId: string,
    attributes?: { email?: string | null; displayName?: string | null },
): Promise<Purchases> {
    if (!REVENUECAT_WEB_API_KEY) {
        throw new Error('RevenueCat Web Billing API key is not configured.');
    }

    let instance: Purchases;
    if (Purchases.isConfigured()) {
        instance = Purchases.getSharedInstance();
        if (instance.getAppUserId() !== appUserId) {
            await instance.changeUser(appUserId);
        }
    } else {
        instance = Purchases.configure({
            apiKey: REVENUECAT_WEB_API_KEY,
            appUserId,
        });
    }

    if (attributes?.email || attributes?.displayName) {
        const attrPayload: Record<string, string | null> = {};
        if (attributes.email) attrPayload[ReservedCustomerAttribute.Email] = attributes.email;
        if (attributes.displayName) {
            attrPayload[ReservedCustomerAttribute.DisplayName] = attributes.displayName;
        }
        // Best-effort subscriber enrichment (never block checkout on attribute errors)
        void instance.setAttributes(attrPayload).catch(() => undefined);
    }

    return instance;
}

export async function fetchPublicRevenueCatOfferings(): Promise<Offerings> {
    if (!REVENUECAT_WEB_API_KEY) {
        throw new Error('RevenueCat Web Billing API key is not configured.');
    }

    const instance = Purchases.isConfigured()
        ? Purchases.getSharedInstance()
        : Purchases.configure({
              apiKey: REVENUECAT_WEB_API_KEY,
              appUserId: (anonymousBrowseUserId ??= Purchases.generateRevenueCatAnonymousAppUserId()),
          });

    return instance.getOfferings();
}

export async function fetchRevenueCatOfferings(
    appUserId: string,
    attributes?: { email?: string | null; displayName?: string | null },
): Promise<{ offerings: Offerings; customerInfo: CustomerInfo }> {
    const purchases = await getRevenueCatInstance(appUserId, attributes);
    const [offerings, customerInfo] = await Promise.all([
        purchases.getOfferings(),
        purchases.getCustomerInfo(),
    ]);
    return { offerings, customerInfo };
}

export async function purchaseRevenueCatPackage(
    appUserId: string,
    rcPackage: Package,
    customerEmail?: string | null,
): Promise<PurchaseResult> {
    const purchases = await getRevenueCatInstance(appUserId, { email: customerEmail });
    return purchases.purchase({
        rcPackage,
        ...(customerEmail ? { customerEmail } : {}),
    });
}

export function isUserCancelledPurchaseError(error: unknown): boolean {
    return error instanceof PurchasesError && error.errorCode === ErrorCode.UserCancelledError;
}

export interface RevenueCatSubscriptionInfo {
    managementUrl: string | null;
    hasActiveSubscription: boolean;
}

export async function getRevenueCatSubscriptionInfo(
    appUserId: string,
): Promise<RevenueCatSubscriptionInfo | null> {
    if (!REVENUECAT_WEB_API_KEY) return null;
    try {
        const purchases = await getRevenueCatInstance(appUserId);
        const info = await purchases.getCustomerInfo();
        const managementUrl = info.managementURL ?? null;
        return {
            managementUrl,
            hasActiveSubscription: info.activeSubscriptions.size > 0 || Boolean(managementUrl),
        };
    } catch {
        return null;
    }
}

export async function getRevenueCatManagementUrl(appUserId: string): Promise<string | null> {
    const info = await getRevenueCatSubscriptionInfo(appUserId);
    return info?.managementUrl ?? null;
}
