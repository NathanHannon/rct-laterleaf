/**
 * Check if user has Pro access.
 */
export const hasProAccess = (isPro: boolean): boolean => {
    return Boolean(isPro);
};

/**
 * Get human-readable tier display name.
 */
export const getTierDisplayName = (isPro: boolean): string => {
    return isPro ? 'Pro' : 'Free';
};
