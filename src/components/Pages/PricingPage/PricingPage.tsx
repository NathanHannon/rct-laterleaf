import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { PackageType, type Package } from '@revenuecat/purchases-js';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCheck, faExternalLinkAlt, faGem, faSpinner } from '@fortawesome/free-solid-svg-icons';
import { useAuth } from '../../../auth';
import { useUserStatus } from '../../../hooks/useUserStatus';
import { useToast } from '../../../context/toastContext';
import { apiUrl } from '../../../constants/api';
import {
    fetchPublicRevenueCatOfferings,
    fetchRevenueCatOfferings,
    getRevenueCatManagementUrl,
    isRevenueCatConfigured,
    isUserCancelledPurchaseError,
    purchaseRevenueCatPackage,
} from '../../../lib/revenuecat';
import './PricingPage.scss';

const FREE_FEATURES = [
    'Save unlimited web articles, PDFs, and notes',
    'Clean distraction-free reader with custom fonts & themes',
    'Collections, favorites, tags, and margin highlights',
    'Browser extension for Chrome, Firefox, and Safari',
    'Monthly starter AI summary credits',
];

const PRO_FEATURES = [
    'Unlimited AI summaries and Concept Search',
    'AI Audio Overviews & daily Morning Briefings',
    'Private Podcast RSS feed for your audio episodes',
    'Article Chat & multi-article Collection Synthesis',
    'Pro remote MCP tools for AI assistants',
];

function getPackageIntervalLabel(pkg: Package): string {
    switch (pkg.packageType) {
        case PackageType.Annual:
            return '/ year';
        case PackageType.Monthly:
            return '/ month';
        case PackageType.Weekly:
            return '/ week';
        case PackageType.Lifetime:
            return 'one-time';
        default: {
            const unit = pkg.webBillingProduct?.period?.unit;
            return unit ? `/ ${unit}` : '';
        }
    }
}

export default function PricingScreen() {
    const { isLoaded, isSignedIn, user, getToken, signIn } = useAuth();
    const {
        internalUserId,
        isPro,
        hasManagedSubscription,
        isLoading: isStatusLoading,
    } = useUserStatus();
    const { showError, showSuccess } = useToast();
    const navigate = useNavigate();

    const [packages, setPackages] = useState<Package[]>([]);
    const [selectedPackageId, setSelectedPackageId] = useState<string>('');
    const [loadingOfferings, setLoadingOfferings] = useState(false);
    const [offeringsError, setOfferingsError] = useState<string | null>(null);
    const [purchasing, setPurchasing] = useState(false);
    const [openingPortal, setOpeningPortal] = useState(false);
    const [managementUrl, setManagementUrl] = useState<string | null>(null);
    const [rcHasActiveSubscription, setRcHasActiveSubscription] = useState<boolean | null>(null);

    const rcConfigured = isRevenueCatConfigured();
    const userEmail = user?.email ?? null;
    const userFullName = user?.fullName ?? null;

    useEffect(() => {
        if (!isLoaded || !rcConfigured) {
            return;
        }
        if (isSignedIn && !internalUserId) {
            return;
        }

        let isCancelled = false;
        setLoadingOfferings(true);
        setOfferingsError(null);

        const loadOfferings = async () => {
            try {
                let offerings;
                if (isSignedIn && internalUserId) {
                    const result = await fetchRevenueCatOfferings(internalUserId, {
                        email: userEmail,
                        displayName: userFullName,
                    });
                    offerings = result.offerings;
                    if (!isCancelled) {
                        const url = result.customerInfo.managementURL ?? null;
                        setManagementUrl(url);
                        setRcHasActiveSubscription(
                            result.customerInfo.activeSubscriptions.size > 0 || Boolean(url),
                        );
                    }
                } else {
                    offerings = await fetchPublicRevenueCatOfferings();
                    if (!isCancelled) {
                        setManagementUrl(null);
                        setRcHasActiveSubscription(null);
                    }
                }

                if (isCancelled) return;

                const activeOffering =
                    (offerings.current?.availablePackages?.length ?? 0) > 0
                        ? offerings.current
                        : Object.values(offerings.all ?? {}).find(
                              (offering) => (offering?.availablePackages?.length ?? 0) > 0,
                          ) ?? null;

                const available = activeOffering?.availablePackages ?? [];
                setPackages(available);

                if (available.length === 0) {
                    console.warn(
                        'RevenueCat Web Billing returned 0 available packages. Ensure your Current Offering has packages attached to Web Billing products (not Stripe/mobile-only products).',
                        { current: offerings.current, all: Object.keys(offerings.all ?? {}) },
                    );
                    setOfferingsError(
                        'No web subscription plans were returned by RevenueCat. Confirm your Current Offering includes products from your Web Billing app.',
                    );
                    return;
                }

                const preferred =
                    available.find((p) => p.packageType === PackageType.Annual) ??
                    available.find((p) => p.packageType === PackageType.Monthly) ??
                    available[0];
                if (preferred) {
                    setSelectedPackageId(preferred.identifier);
                }
            } catch (err) {
                if (isCancelled) return;
                console.error('Failed to load RevenueCat offerings:', err);
                setOfferingsError('Unable to load live pricing options right now. Please try again.');
            } finally {
                if (!isCancelled) {
                    setLoadingOfferings(false);
                }
            }
        };

        void loadOfferings();
        return () => {
            isCancelled = true;
        };
    }, [isLoaded, isSignedIn, internalUserId, userEmail, userFullName, rcConfigured]);

    const selectedPackage = useMemo(
        () => packages.find((pkg) => pkg.identifier === selectedPackageId) ?? packages[0] ?? null,
        [packages, selectedPackageId],
    );

    const handleUpgrade = async () => {
        if (!isSignedIn) {
            await signIn({ state: { returnTo: '/pricing' } });
            return;
        }

        if (!internalUserId || !selectedPackage) {
            showError('Billing Unavailable', 'Subscription plans are not configured yet.');
            return;
        }

        setPurchasing(true);
        try {
            await purchaseRevenueCatPackage(internalUserId, selectedPackage, userEmail);
            showSuccess('Welcome to Pro', 'Finalizing your subscription...');
            navigate('/billing/return?source=checkout');
        } catch (err) {
            if (!isUserCancelledPurchaseError(err)) {
                console.error('RevenueCat purchase failed:', err);
                showError(
                    'Checkout Failed',
                    (err as Error)?.message || 'We could not complete checkout. Please try again.',
                );
            }
        } finally {
            setPurchasing(false);
        }
    };

    const handleManageSubscription = async () => {
        setOpeningPortal(true);
        try {
            if (managementUrl) {
                window.open(managementUrl, '_blank', 'noopener,noreferrer');
                return;
            }

            if (internalUserId) {
                const sdkUrl = await getRevenueCatManagementUrl(internalUserId);
                if (sdkUrl) {
                    window.open(sdkUrl, '_blank', 'noopener,noreferrer');
                    return;
                }
            }

            const token = await getToken();
            if (!token) {
                throw new Error('Missing authentication token.');
            }
            const response = await fetch(apiUrl('/portal'), {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!response.ok) {
                const errBody = (await response.json().catch(() => null)) as { message?: string } | null;
                throw new Error(errBody?.message || 'Subscription portal is currently unavailable.');
            }
            const data = (await response.json()) as { url?: string };
            if (!data?.url) {
                throw new Error('No management URL returned.');
            }
            window.open(data.url, '_blank', 'noopener,noreferrer');
        } catch (err) {
            console.error('Failed to open subscription portal:', err);
            showError(
                'Portal Unavailable',
                (err as Error)?.message || 'Could not open subscription management.',
            );
        } finally {
            setOpeningPortal(false);
        }
    };

    const proPriceText = selectedPackage?.webBillingProduct?.price?.formattedPrice ?? null;
    const proIntervalText = selectedPackage ? getPackageIntervalLabel(selectedPackage) : '';
    const canManageSubscription =
        isPro &&
        (Boolean(managementUrl) ||
            rcHasActiveSubscription === true ||
            (rcHasActiveSubscription === null && hasManagedSubscription));

    return (
        <motion.div
            className="pricing-page-container"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: [0.23, 1, 0.32, 1] }}
        >
            <header className="plan-page-header pricing-header">
                <p className="page-eyebrow">A little more room</p>
                <h1>Make room for good reads.</h1>
                <p>Choose the plan that fits the way you save, read, and explore.</p>
            </header>

            {packages.length > 1 && (
                <div className="billing-interval-toggle" role="group" aria-label="Billing interval">
                    {packages.map((pkg) => {
                        const isSelected = pkg.identifier === (selectedPackage?.identifier ?? '');
                        const label =
                            pkg.packageType === PackageType.Annual
                                ? 'Annual'
                                : pkg.packageType === PackageType.Monthly
                                    ? 'Monthly'
                                    : pkg.webBillingProduct?.title || pkg.identifier;
                        return (
                            <button
                                key={pkg.identifier}
                                type="button"
                                className={`interval-option ${isSelected ? 'is-active' : ''}`}
                                aria-pressed={isSelected}
                                onClick={() => setSelectedPackageId(pkg.identifier)}
                            >
                                {label}
                            </button>
                        );
                    })}
                </div>
            )}

            <div className="pricing-cards-wrapper">
                <section className="pricing-card">
                    <h2>Free</h2>
                    <div className="price-tag">
                        <span className="price-amount">$0</span> / forever
                    </div>
                    <p className="card-description">
                        Everything you need to collect and read articles without distraction.
                    </p>
                    <ul className="features-list">
                        {FREE_FEATURES.map((feature) => (
                            <li key={feature}>
                                <FontAwesomeIcon icon={faCheck} className="fa-check" aria-hidden="true" />
                                <span>{feature}</span>
                            </li>
                        ))}
                    </ul>
                    {isSignedIn ? (
                        <button
                            type="button"
                            className="pricing-button pricing-button--secondary"
                            disabled={!isPro}
                            onClick={() => navigate('/articles')}
                        >
                            {isPro ? 'Included in Pro' : 'Current Plan'}
                        </button>
                    ) : (
                        <button
                            type="button"
                            className="pricing-button pricing-button--secondary"
                            onClick={() => void signIn({ state: { returnTo: '/articles' } })}
                        >
                            Start for Free
                        </button>
                    )}
                </section>

                <section className="pricing-card pro">
                    <div className="pro-badge">
                        <FontAwesomeIcon icon={faGem} aria-hidden="true" />
                        <span>LaterLeaf Pro</span>
                    </div>
                    <h2>Pro</h2>
                    <div className="price-tag">
                        {loadingOfferings || (isSignedIn && isStatusLoading) ? (
                            <span className="price-loading">
                                <FontAwesomeIcon icon={faSpinner} spin /> Loading price…
                            </span>
                        ) : proPriceText ? (
                            <>
                                <span className="price-amount">{proPriceText}</span>{' '}
                                <span>{proIntervalText}</span>
                            </>
                        ) : (
                            <span className="price-amount">Pro Plan</span>
                        )}
                    </div>
                    <p className="card-description">
                        Deep AI synthesis, audio briefings, and semantic search across your entire library.
                    </p>
                    <ul className="features-list">
                        {PRO_FEATURES.map((feature) => (
                            <li key={feature}>
                                <FontAwesomeIcon icon={faCheck} className="fa-check" aria-hidden="true" />
                                <span>{feature}</span>
                            </li>
                        ))}
                    </ul>

                    {offeringsError && (
                        <p className="pricing-inline-notice">{offeringsError}</p>
                    )}

                    {isSignedIn && !isStatusLoading && !internalUserId && !isPro && (
                        <p className="pricing-inline-notice">
                            Could not load your LaterLeaf account profile from the API. Make sure the backend is running and reload this page.
                        </p>
                    )}

                    {!rcConfigured && (
                        <p className="pricing-inline-notice">
                            Web checkout requires <code>VITE_REVENUECAT_WEB_API_KEY</code>.
                        </p>
                    )}

                    {isPro ? (
                        canManageSubscription ? (
                            <button
                                type="button"
                                className="pricing-button pricing-button--primary"
                                disabled={openingPortal}
                                onClick={() => void handleManageSubscription()}
                            >
                                {openingPortal ? (
                                    <>
                                        <FontAwesomeIcon icon={faSpinner} spin /> Opening Portal…
                                    </>
                                ) : (
                                    <>
                                        Manage Subscription <FontAwesomeIcon icon={faExternalLinkAlt} />
                                    </>
                                )}
                            </button>
                        ) : (
                            <button
                                type="button"
                                className="pricing-button pricing-button--secondary"
                                disabled
                            >
                                <FontAwesomeIcon icon={faGem} aria-hidden="true" /> Pro Active (Complimentary)
                            </button>
                        )
                    ) : !isSignedIn ? (
                        <button
                            type="button"
                            className="pricing-button pricing-button--primary"
                            onClick={() => void signIn({ state: { returnTo: '/pricing' } })}
                        >
                            Sign In to Upgrade
                        </button>
                    ) : (
                        <button
                            type="button"
                            className="pricing-button pricing-button--primary"
                            disabled={purchasing || loadingOfferings || !selectedPackage || !internalUserId}
                            onClick={() => void handleUpgrade()}
                        >
                            {purchasing ? (
                                <>
                                    <FontAwesomeIcon icon={faSpinner} spin /> Starting Checkout…
                                </>
                            ) : (
                                'Upgrade to Pro'
                            )}
                        </button>
                    )}
                </section>
            </div>

            <footer className="pricing-footer">
                <p>
                    Subscriptions are securely billed via RevenueCat and Stripe. Questions?{' '}
                    <Link to="/faq">Read the FAQ</Link> or <Link to="/contact">contact us</Link>.
                </p>
            </footer>
        </motion.div>
    );
}
