import { apiUrl } from '../../../constants/api';
import { useState, useEffect } from 'react';
import { useAuth, useClerk } from "@clerk/react";
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { useUserCredits } from '../../../hooks/useUserCredits';
import { useUserStatus } from '../../../hooks/useUserStatus';
import { useReadingPreferences } from '../../../hooks/useReadingPreferences';
import { useTheme } from '../../../hooks/useTheme';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCopy, faPodcast, faGem, faCoins, faCheckCircle, faTimesCircle, faUserShield, faWaveSquare, faBook, faCheck, faSwatchbook, faSun, faMoon, faDesktop, faPalette, faKeyboard, faEnvelope, faWandMagicSparkles, faSpinner, faPlug, faTrash, faExternalLinkAlt, faEye, faEyeSlash, faKey } from '@fortawesome/free-solid-svg-icons';
import { useToast } from '../../../context/toastContext';
import {
    getRevenueCatManagementUrl,
    getRevenueCatSubscriptionInfo,
    type RevenueCatSubscriptionInfo,
} from '../../../lib/revenuecat';
import { OfflineModelSettings } from './OfflineModelSettings';
import './Settings.scss';

const Settings = () => {
    const { getToken } = useAuth();
    const { openUserProfile } = useClerk();
    const navigate = useNavigate();
    const { credits, fetchCredits, loading } = useUserCredits();
    const { internalUserId, isPro, hasManagedSubscription, aiEnabled, setAiEnabled } = useUserStatus();
    const [portalBusy, setPortalBusy] = useState(false);
    const [rcSubscriptionInfo, setRcSubscriptionInfo] = useState<RevenueCatSubscriptionInfo | null>(null);
    const { appearance, setAppearance, theme, setTheme, activeAppearance } = useTheme();
    const { readingFont, readingTheme, setReadingFont, setReadingTheme, fontOptions } = useReadingPreferences();

    const { showSuccess, showError } = useToast();
    const [activeTab, setActiveTab] = useState('account');
    const [podcastFeedUrl, setPodcastFeedUrl] = useState('');
    const [podcastEpisodeCount, setPodcastEpisodeCount] = useState<number | null>(null);
    const [copiedFeedUrl, setCopiedFeedUrl] = useState(false);
    const [isGeneratingBriefing, setIsGeneratingBriefing] = useState(false);
    const [newsletterInfo, setNewsletterInfo] = useState<{
        address: string;
        weeklyUsed: number;
        weeklyLimit: number | null;
    } | null>(null);
    const [copiedNewsletter, setCopiedNewsletter] = useState(false);
    const [mcpConfigured, setMcpConfigured] = useState(false);
    const [mcpEndpointUrl, setMcpEndpointUrl] = useState('');
    const [mcpToken, setMcpToken] = useState<string | null>(null);
    const [mcpBusy, setMcpBusy] = useState(false);
    const [aiToggleBusy, setAiToggleBusy] = useState(false);
    const [unindexedCount, setUnindexedCount] = useState<number>(0);
    const [isBackfillingAi, setIsBackfillingAi] = useState(false);
    const [backfillQueued, setBackfillQueued] = useState(false);
    const [copiedMcpToken, setCopiedMcpToken] = useState(false);
    const [showMcpToken, setShowMcpToken] = useState(true);
    const [copiedMcpConfig, setCopiedMcpConfig] = useState(false);
    const [copiedMcpPrompt, setCopiedMcpPrompt] = useState(false);
    const [showWaveform, setShowWaveform] = useState(() => {
        const saved = localStorage.getItem('laterleaf_show_waveform');
        return saved !== null ? JSON.parse(saved) : true;
    });

    const handleToggleWaveform = () => {
        const newValue = !showWaveform;
        setShowWaveform(newValue);
        localStorage.setItem('laterleaf_show_waveform', JSON.stringify(newValue));
        // Dispatch a custom event so other components can react
        window.dispatchEvent(new Event('laterleaf_waveform_settings_changed'));
    };

    useEffect(() => {
        fetchCredits();
    }, []);

    useEffect(() => {
        if (!aiEnabled) {
            setUnindexedCount(0);
            setBackfillQueued(false);
            return;
        }
        let isCancelled = false;
        const loadIndexingStatus = async () => {
            try {
                const token = await getToken();
                if (!token) return;
                const response = await fetch(apiUrl('/users/me/ai-indexing-status'), {
                    headers: { Authorization: `Bearer ${token}` },
                });
                if (!response.ok) return;
                const data = await response.json();
                if (!isCancelled) {
                    setUnindexedCount(typeof data?.unindexedCount === 'number' ? data.unindexedCount : 0);
                }
            } catch (err) {
                console.error('Failed to load AI indexing status:', err);
            }
        };
        void loadIndexingStatus();
        return () => {
            isCancelled = true;
        };
    }, [aiEnabled, getToken]);

    const handleToggleAi = async () => {
        setAiToggleBusy(true);
        const nextValue = !aiEnabled;
        try {
            await setAiEnabled(nextValue);
            setBackfillQueued(false);
            showSuccess(
                nextValue ? 'Cloud AI Enabled' : 'Pure Reader Mode Enabled',
                nextValue
                    ? 'AI features are now active for new saves and on-demand actions.'
                    : 'Cloud AI features are hidden and no articles, PDFs, or notes will be sent to AI.',
            );
        } catch {
            showError('Update Failed', 'Could not update your AI preference. Please try again.');
        } finally {
            setAiToggleBusy(false);
        }
    };

    const handleTriggerBackfill = async () => {
        setIsBackfillingAi(true);
        try {
            const token = await getToken();
            const response = await fetch(apiUrl('/users/me/ai-index-backfill'), {
                method: 'POST',
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!response.ok) {
                throw new Error('Failed to start indexing.');
            }
            setBackfillQueued(true);
            showSuccess(
                'Concept Search Indexing Started',
                'Your previously saved items are being added to Concept Search in the background.',
            );
        } catch (err) {
            showError('Indexing Failed', (err as Error).message || 'Could not queue indexing.');
        } finally {
            setIsBackfillingAi(false);
        }
    };

    useEffect(() => {
        let isCancelled = false;

        const loadFeedUrl = async () => {
            if (!isPro) {
                setPodcastFeedUrl('');
                setPodcastEpisodeCount(null);
                return;
            }

            try {
                const token = await getToken();
                const response = await fetch(apiUrl('/podcasts/me/feed'), {
                    headers: { Authorization: `Bearer ${token}` },
                });

                if (!response.ok) {
                    throw new Error('Failed to load podcast feed URL.');
                }

                const data = await response.json();
                if (!isCancelled) {
                    setPodcastFeedUrl(data.feedUrl || data.url || '');
                    setPodcastEpisodeCount(typeof data.episodeCount === 'number' ? data.episodeCount : null);
                }
            } catch (error) {
                console.error('Failed to fetch podcast feed URL:', error);
                if (!isCancelled) {
                    setPodcastFeedUrl('');
                    setPodcastEpisodeCount(null);
                }
            }
        };

        void loadFeedUrl();

        return () => {
            isCancelled = true;
        };
    }, [getToken, isPro]);

    useEffect(() => {
        if (!isPro || !internalUserId) {
            setRcSubscriptionInfo(null);
            return;
        }
        let isCancelled = false;
        void getRevenueCatSubscriptionInfo(internalUserId).then((info) => {
            if (!isCancelled) {
                setRcSubscriptionInfo(info);
            }
        });
        return () => {
            isCancelled = true;
        };
    }, [isPro, internalUserId]);

    const canManageSubscription =
        isPro &&
        (Boolean(rcSubscriptionInfo?.managementUrl) ||
            rcSubscriptionInfo?.hasActiveSubscription === true ||
            (rcSubscriptionInfo === null && hasManagedSubscription));

    const NEWSLETTER_INBOX_ENABLED = import.meta.env.VITE_NEWSLETTER_INBOX_ENABLED === 'true';

    useEffect(() => {
        if (!NEWSLETTER_INBOX_ENABLED) return;
        let isCancelled = false;
        const loadNewsletterAddress = async () => {
            try {
                const token = await getToken();
                const response = await fetch(apiUrl('/webhooks/newsletter/address'), {
                    headers: { Authorization: `Bearer ${token}` },
                });
                if (!response.ok) return;
                const data = await response.json();
                if (!isCancelled && data?.address) {
                    setNewsletterInfo({
                        address: data.address,
                        weeklyUsed: data.weeklyUsed ?? 0,
                        weeklyLimit: data.weeklyLimit ?? null,
                    });
                }
            } catch {
                // Non-critical
            }
        };
        void loadNewsletterAddress();
        return () => { isCancelled = true; };
    }, [getToken]);

    useEffect(() => {
        let isCancelled = false;
        const loadMcpStatus = async () => {
            try {
                const token = await getToken();
                const response = await fetch(apiUrl('/mcp/status'), {
                    headers: { Authorization: `Bearer ${token}` },
                });
                if (!response.ok) return;
                const data = await response.json();
                if (!isCancelled) {
                    setMcpConfigured(Boolean(data?.configured));
                    if (data?.endpointUrl) setMcpEndpointUrl(data.endpointUrl);
                }
            } catch {
                // Non-critical
            }
        };
        void loadMcpStatus();
        return () => { isCancelled = true; };
    }, [getToken]);

    const handleRotateMcpToken = async () => {
        if (mcpBusy) return;
        setMcpBusy(true);
        try {
            const token = await getToken();
            const response = await fetch(apiUrl('/mcp/token'), {
                method: 'POST',
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!response.ok) {
                throw new Error('Could not generate MCP token.');
            }
            const data = await response.json();
            setMcpToken(data.token);
            setShowMcpToken(true);
            setCopiedMcpToken(false);
            setMcpEndpointUrl(data.endpointUrl || mcpEndpointUrl);
            setMcpConfigured(true);
            showSuccess('MCP Token Generated', 'Copy your token or config snippet below — this token is shown only once.');
        } catch (err) {
            showError('MCP Error', err instanceof Error ? err.message : 'Failed to generate token.');
        } finally {
            setMcpBusy(false);
        }
    };

    const handleRevokeMcpToken = async () => {
        if (mcpBusy) return;
        setMcpBusy(true);
        try {
            const token = await getToken();
            const response = await fetch(apiUrl('/mcp/token'), {
                method: 'DELETE',
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!response.ok) {
                throw new Error('Could not revoke MCP token.');
            }
            setMcpConfigured(false);
            setMcpToken(null);
            setCopiedMcpToken(false);
            showSuccess('MCP Token Revoked', 'Existing AI clients can no longer access your library.');
        } catch (err) {
            showError('MCP Error', err instanceof Error ? err.message : 'Failed to revoke token.');
        } finally {
            setMcpBusy(false);
        }
    };

    const mcpResolvedUrl = mcpEndpointUrl || apiUrl('/mcp');
    const mcpSkillUrl = import.meta.env.VITE_MCP_SKILL_URL || `${mcpResolvedUrl.replace(/\/+$/, '')}/skill.md`;
    const mcpDisplayToken = mcpToken || '<YOUR_LATERLEAF_MCP_TOKEN>';

    const mcpConfigSnippet = (mcpConfigured || mcpToken)
        ? JSON.stringify(
            {
                mcpServers: {
                    laterleaf: {
                        url: mcpResolvedUrl,
                        headers: {
                            Authorization: `Bearer ${mcpDisplayToken}`,
                        },
                    },
                },
            },
            null,
            2,
        )
        : '';

    const mcpAgentPrompt = (mcpConfigured || mcpToken)
        ? [
            'Connect my LaterLeaf library via MCP so you can search my saved articles, PDFs, highlights, and collections.',
            '',
            `1. Read the LaterLeaf skill guide at: ${mcpSkillUrl}`,
            '   (Optional: save it locally as a `laterleaf` SKILL.md so you remember how to use these tools across sessions.)',
            '2. Add this Streamable HTTP MCP server to my MCP config (e.g. mcp_config.json, .cursor/mcp.json, or claude_desktop_config.json):',
            '```json',
            mcpConfigSnippet,
            '```',
            ...(mcpToken ? [] : ['   (Replace `<YOUR_LATERLEAF_MCP_TOKEN>` with my saved LaterLeaf MCP token.)']),
            '3. Verify the connection by calling `list_library` with `limit: 3`.',
        ].join('\n')
        : '';

    const handleGenerateBriefing = async () => {
        if (isGeneratingBriefing) return;
        setIsGeneratingBriefing(true);
        try {
            const token = await getToken();
            const response = await fetch(apiUrl('/podcasts/me/briefing'), {
                method: 'POST',
                headers: { Authorization: `Bearer ${token}` },
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                throw new Error(data.message || 'Could not generate Morning Briefing.');
            }
            setPodcastEpisodeCount((prev) => (prev !== null ? prev + 1 : 1));
            showSuccess(
                'Morning Briefing Ready!',
                `"${data.title}" (${data.articleCount} stories) has been added to your library and podcast feed.`,
            );
        } catch (err) {
            showError('Briefing Failed', (err as Error).message || 'Could not generate Morning Briefing.');
        } finally {
            setIsGeneratingBriefing(false);
        }
    };

    const currentFontOption = fontOptions.find(f => f.id === readingFont) || fontOptions[0];

    if (loading) {
        return <div className="settings-page loading">Loading settings...</div>;
    }

    return (
        <div className="settings-page">
            <motion.header
                className="premium-header"
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, ease: [0.23, 1, 0.32, 1] }}
            >
                <div className="header-eyebrow">Preferences</div>
                <h1 className="header-title">Settings & Account</h1>
                <div className="header-mesh"></div>

                <div className="settings-tabs">
                    <button
                        className={`tab-btn ${activeTab === 'account' ? 'active' : ''}`}
                        onClick={() => setActiveTab('account')}
                    >
                        <FontAwesomeIcon icon={faUserShield} />
                        <span>Account</span>
                    </button>
                    <button
                        className={`tab-btn ${activeTab === 'appearance' ? 'active' : ''}`}
                        onClick={() => setActiveTab('appearance')}
                    >
                        <FontAwesomeIcon icon={faPalette} />
                        <span>Appearance</span>
                    </button>
                    <button
                        className={`tab-btn ${activeTab === 'reading' ? 'active' : ''}`}
                        onClick={() => setActiveTab('reading')}
                    >
                        <FontAwesomeIcon icon={faBook} />
                        <span>Reading</span>
                    </button>
                </div>
            </motion.header>

            <motion.div
                className="settings-grid"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1, duration: 0.6, ease: [0.23, 1, 0.32, 1] }}
            >
                {activeTab === 'account' && (
                    <div className="settings-column account-layout">
                        <div className="account-column">
                            <div className="settings-section preferences-section">
                                <h2><FontAwesomeIcon icon={faWandMagicSparkles} /> AI &amp; Privacy</h2>
                                <p className="section-desc">
                                    Control whether LaterLeaf uses cloud AI for summaries, podcasts, chat, translation, and semantic search. Paid API requests are never used to train models.
                                </p>
                                <div className="preference-item no-border">
                                    <div className="preference-info">
                                        <div className="pref-title">
                                            <span>Cloud AI Features</span>
                                        </div>
                                        <p>
                                            {aiEnabled
                                                ? 'Enabled — summaries, podcasts, and chat run only when you click them; saved items are indexed for semantic search.'
                                                : 'Disabled (Pure Reader mode) — AI UI is hidden and nothing you save or upload is sent to cloud AI.'}
                                        </p>
                                    </div>
                                    <div className="preference-control">
                                        <button
                                            type="button"
                                            className={`toggle-btn ${aiEnabled ? 'active' : ''}`}
                                            onClick={() => { void handleToggleAi(); }}
                                            disabled={aiToggleBusy}
                                        >
                                            {aiToggleBusy ? 'Saving...' : (aiEnabled ? 'Enabled' : 'Disabled')}
                                        </button>
                                    </div>
                                </div>

                                {aiEnabled && unindexedCount > 0 && (
                                    <div
                                        style={{
                                            marginTop: '12px',
                                            padding: '12px 14px',
                                            borderRadius: '8px',
                                            border: '1px solid var(--card-border)',
                                            background: 'var(--bg-secondary, rgba(255,255,255,0.03))',
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            alignItems: 'center',
                                            gap: '12px',
                                            flexWrap: 'wrap',
                                        }}
                                    >
                                        <div style={{ fontSize: '0.88rem', color: 'var(--text-color-secondary)' }}>
                                            {backfillQueued
                                                ? `Adding ${unindexedCount} item${unindexedCount === 1 ? '' : 's'} to Concept Search in the background.`
                                                : `You have ${unindexedCount} item${unindexedCount === 1 ? '' : 's'} saved while AI was off. Add them to Concept Search to find them by topic or meaning (exact keyword search already works).`}
                                        </div>
                                        {!backfillQueued && (
                                            <button
                                                type="button"
                                                onClick={() => { void handleTriggerBackfill(); }}
                                                disabled={isBackfillingAi}
                                                style={{
                                                    padding: '6px 12px',
                                                    background: 'var(--primary-color)',
                                                    color: 'var(--button-text, #052e16)',
                                                    border: 'none',
                                                    borderRadius: '6px',
                                                    fontWeight: 600,
                                                    fontSize: '0.84rem',
                                                    cursor: isBackfillingAi ? 'wait' : 'pointer',
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    gap: '6px',
                                                }}
                                            >
                                                <FontAwesomeIcon icon={isBackfillingAi ? faSpinner : faWandMagicSparkles} spin={isBackfillingAi} />
                                                {isBackfillingAi ? 'Starting...' : 'Add to Concept Search'}
                                            </button>
                                        )}
                                    </div>
                                )}
                            </div>

                            {credits && aiEnabled && (
                                <div className="settings-section credits-section">
                                    <h2>Usage & Credits</h2>
                                    <p className="section-desc">Your monthly credit usage for AI features.</p>
                                    <div className="credits-grid">
                                        <div className="credit-card">
                                            <div className="credit-header">
                                                <FontAwesomeIcon icon={faCoins} className="icon-basic" />
                                                <span>Basic Summaries</span>
                                            </div>
                                            <div className="credit-value">
                                                {credits.basicCreditsLimit === -1 ? (
                                                    <span className="current">Unlimited</span>
                                                ) : (
                                                    <span className="current">{credits.basicCreditsRemaining} / {credits.basicCreditsLimit}</span>
                                                )}
                                            </div>
                                        </div>
                                        <div className="credit-card">
                                            <div className="credit-header">
                                                <FontAwesomeIcon icon={faGem} className="icon-pro" />
                                                <span>Pro Content</span>
                                            </div>
                                            <div className="credit-value">
                                                <span className="current">{credits.proCreditsRemaining} / {credits.proCreditsLimit}</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            <div className="settings-section subscription-section combined-section">
                                <h2>Subscription & Feature Status</h2>
                                <div className={`plan-card ${isPro ? 'pro' : 'free'}`}>
                                    <div className="plan-header">
                                        <div className="plan-icon">
                                            <FontAwesomeIcon icon={faGem} />
                                        </div>
                                        <div className="plan-info">
                                            <h3>{isPro ? 'LaterLeaf Pro' : 'Free Plan'}</h3>
                                            <p>{isPro ? 'You have access to all premium features.' : 'Upgrade to unlock unlimited AI summaries and more.'}</p>
                                        </div>
                                        {isPro && <div className="status-badge">Active</div>}
                                    </div>

                                    {!isPro && (
                                        <button className="upgrade-button" onClick={() => navigate('/pricing')}>
                                            Upgrade to Pro
                                        </button>
                                    )}
                                </div>

                                <div className="features-list grid-layout combined-features-list">
                                    <div className="feature-item">
                                        <FontAwesomeIcon icon={faCheckCircle} className="text-success" />
                                        <span>Unlimited Bookmarks &amp; Offline Reader</span>
                                    </div>
                                    <div className="feature-item">
                                        <FontAwesomeIcon icon={faCheckCircle} className="text-success" />
                                        <span>Highlights &amp; Markdown Export</span>
                                    </div>
                                    <div className="feature-item">
                                        <FontAwesomeIcon icon={faCheckCircle} className="text-success" />
                                        <span>Semantic Search &amp; Time Filters</span>
                                    </div>
                                    {NEWSLETTER_INBOX_ENABLED && (
                                        <div className="feature-item">
                                            <FontAwesomeIcon icon={faCheckCircle} className="text-success" />
                                            <span>
                                                Newsletter Inbox {isPro ? <span className="pro-badge">Unlimited</span> : '(10/wk)'}
                                            </span>
                                        </div>
                                    )}
                                    <div className="feature-item">
                                        <FontAwesomeIcon icon={isPro ? faCheckCircle : faTimesCircle} className={isPro ? "text-success" : "text-muted"} />
                                        <span>Unlimited AI Summaries <span className="pro-badge">Pro</span></span>
                                    </div>
                                    <div className="feature-item">
                                        <FontAwesomeIcon icon={isPro ? faCheckCircle : faTimesCircle} className={isPro ? "text-success" : "text-muted"} />
                                        <span>Private Podcast &amp; Morning Briefing <span className="pro-badge">Pro</span></span>
                                    </div>
                                    <div className="feature-item">
                                        <FontAwesomeIcon icon={isPro ? faCheckCircle : faTimesCircle} className={isPro ? "text-success" : "text-muted"} />
                                        <span>Collection Synthesis Briefs <span className="pro-badge">Pro</span></span>
                                    </div>
                                    <div className="feature-item">
                                        <FontAwesomeIcon icon={isPro ? faCheckCircle : faTimesCircle} className={isPro ? "text-success" : "text-muted"} />
                                        <span>Article Chat &amp; Research <span className="pro-badge">Pro</span></span>
                                    </div>
                                </div>
                            </div>

                            <div className="settings-section integrations-section">
                                <h2><FontAwesomeIcon icon={faPlug} /> Connect to AI (MCP)</h2>
                                <p className="section-desc">
                                    Connect your LaterLeaf library, PDFs, highlights, and semantic search directly to Claude Desktop, Cursor, ChatGPT, or Antigravity via MCP.
                                    {mcpConfigured ? ' (Token active)' : ' (Not connected)'}
                                </p>
                                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '12px' }}>
                                    <button
                                        type="button"
                                        onClick={() => { void handleRotateMcpToken(); }}
                                        disabled={mcpBusy}
                                        style={{
                                            padding: '8px 14px',
                                            background: 'var(--primary-color)',
                                            color: 'var(--button-text, #052e16)',
                                            border: 'none',
                                            borderRadius: '6px',
                                            fontWeight: 600,
                                            cursor: mcpBusy ? 'wait' : 'pointer',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '6px',
                                        }}
                                    >
                                        <FontAwesomeIcon icon={mcpBusy ? faSpinner : faPlug} spin={mcpBusy} />
                                        {mcpConfigured ? 'Regenerate Token' : 'Generate MCP Token'}
                                    </button>
                                    {mcpConfigured && (
                                        <button
                                            type="button"
                                            onClick={() => { void handleRevokeMcpToken(); }}
                                            disabled={mcpBusy}
                                            style={{
                                                padding: '8px 12px',
                                                background: 'transparent',
                                                color: 'var(--text-color-secondary)',
                                                border: '1px solid var(--card-border)',
                                                borderRadius: '6px',
                                                fontWeight: 500,
                                                cursor: mcpBusy ? 'wait' : 'pointer',
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '6px',
                                            }}
                                        >
                                            <FontAwesomeIcon icon={faTrash} />
                                            Revoke
                                        </button>
                                    )}
                                </div>
                                {mcpToken && (
                                    <div style={{ marginTop: '12px' }}>
                                        <small style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-color)', fontWeight: 600, marginBottom: '6px' }}>
                                            <FontAwesomeIcon icon={faKey} style={{ color: 'var(--primary-color)' }} />
                                            Your MCP Token (shown only once — copy and save it now):
                                        </small>
                                        <div className="feed-url-container" style={{ display: 'flex', gap: '8px', alignItems: 'stretch' }}>
                                            <input
                                                type={showMcpToken ? 'text' : 'password'}
                                                readOnly
                                                value={mcpToken}
                                                aria-label="MCP Token"
                                                onFocus={(e) => e.currentTarget.select()}
                                                style={{
                                                    flex: 1,
                                                    minWidth: 0,
                                                    padding: '8px 12px',
                                                    background: 'var(--background-color)',
                                                    border: '1px solid var(--card-border)',
                                                    borderRadius: '6px',
                                                    color: 'var(--text-color)',
                                                    fontFamily: 'monospace',
                                                    fontSize: '0.82rem',
                                                }}
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setShowMcpToken((prev) => !prev)}
                                                aria-label={showMcpToken ? 'Hide MCP token' : 'Show MCP token'}
                                                title={showMcpToken ? 'Hide token' : 'Show token'}
                                                style={{
                                                    padding: '8px 10px',
                                                    background: 'var(--background-color)',
                                                    color: 'var(--text-color)',
                                                    border: '1px solid var(--card-border)',
                                                    borderRadius: '6px',
                                                    cursor: 'pointer',
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                }}
                                            >
                                                <FontAwesomeIcon icon={showMcpToken ? faEyeSlash : faEye} />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    navigator.clipboard.writeText(mcpToken);
                                                    setCopiedMcpToken(true);
                                                    setTimeout(() => setCopiedMcpToken(false), 1800);
                                                }}
                                                style={{
                                                    padding: '8px 12px',
                                                    background: 'var(--primary-color)',
                                                    color: 'var(--button-text, #052e16)',
                                                    border: 'none',
                                                    borderRadius: '6px',
                                                    fontSize: '0.82rem',
                                                    fontWeight: 600,
                                                    cursor: 'pointer',
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    gap: '6px',
                                                    whiteSpace: 'nowrap',
                                                }}
                                            >
                                                <FontAwesomeIcon icon={copiedMcpToken ? faCheck : faCopy} />
                                                {copiedMcpToken ? 'Copied' : 'Copy Token'}
                                            </button>
                                        </div>
                                    </div>
                                )}
                                {mcpConfigSnippet && (
                                    <div style={{ marginTop: '12px' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
                                            <small style={{ color: 'var(--text-color-secondary)' }}>
                                                {mcpToken
                                                    ? 'Copy now — this token is shown only once:'
                                                    : 'Connecting another agent? Reuse your saved token in place of <YOUR_LATERLEAF_MCP_TOKEN>, or regenerate to issue a new one:'}
                                            </small>
                                            <div style={{ display: 'inline-flex', gap: '6px', flexWrap: 'wrap' }}>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        navigator.clipboard.writeText(mcpAgentPrompt);
                                                        setCopiedMcpPrompt(true);
                                                        setTimeout(() => setCopiedMcpPrompt(false), 1800);
                                                    }}
                                                    style={{
                                                        padding: '4px 10px',
                                                        background: 'var(--primary-color)',
                                                        color: 'var(--button-text, #052e16)',
                                                        border: 'none',
                                                        borderRadius: '5px',
                                                        fontSize: '0.78rem',
                                                        fontWeight: 600,
                                                        cursor: 'pointer',
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        gap: '5px',
                                                    }}
                                                >
                                                    <FontAwesomeIcon icon={copiedMcpPrompt ? faCheck : faWandMagicSparkles} />
                                                    {copiedMcpPrompt ? 'Prompt Copied' : 'Copy Agent Prompt'}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        navigator.clipboard.writeText(mcpConfigSnippet);
                                                        setCopiedMcpConfig(true);
                                                        setTimeout(() => setCopiedMcpConfig(false), 1800);
                                                    }}
                                                    style={{
                                                        padding: '4px 10px',
                                                        background: 'var(--background-color)',
                                                        color: 'var(--text-color)',
                                                        border: '1px solid var(--card-border)',
                                                        borderRadius: '5px',
                                                        fontSize: '0.78rem',
                                                        fontWeight: 600,
                                                        cursor: 'pointer',
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        gap: '5px',
                                                    }}
                                                >
                                                    <FontAwesomeIcon icon={copiedMcpConfig ? faCheck : faCopy} />
                                                    {copiedMcpConfig ? 'Copied' : 'Copy JSON'}
                                                </button>
                                            </div>
                                        </div>
                                        <pre
                                            style={{
                                                margin: 0,
                                                padding: '10px 12px',
                                                background: 'var(--background-color)',
                                                border: '1px solid var(--card-border)',
                                                borderRadius: '6px',
                                                color: 'var(--text-color)',
                                                fontSize: '0.76rem',
                                                lineHeight: 1.45,
                                                maxWidth: '100%',
                                                overflowX: 'auto',
                                                whiteSpace: 'pre-wrap',
                                                wordBreak: 'break-all',
                                            }}
                                        >
                                            {mcpConfigSnippet}
                                        </pre>
                                        <div style={{ marginTop: '8px', fontSize: '0.78rem', color: 'var(--text-color-secondary)', display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                                            <span>
                                                Skill guide:{' '}
                                                <a
                                                    href={mcpSkillUrl}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    style={{ color: 'var(--primary-color)', textDecoration: 'underline' }}
                                                >
                                                    {mcpSkillUrl}
                                                </a>
                                            </span>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="account-column">
                            <div className="settings-section account-section">
                                <h2>Account &amp; Billing</h2>
                                <p className="section-desc">Manage your profile, security, and subscription.</p>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '12px' }}>
                                    <button type="button" className="manage-account-button" onClick={() => openUserProfile()}>
                                        <FontAwesomeIcon icon={faUserShield} />
                                        <span>Manage Account &amp; Security</span>
                                    </button>
                                    {isPro ? (
                                        canManageSubscription ? (
                                            <button
                                                type="button"
                                                className="manage-account-button"
                                                disabled={portalBusy}
                                                onClick={async () => {
                                                    setPortalBusy(true);
                                                    try {
                                                        const cachedUrl = rcSubscriptionInfo?.managementUrl;
                                                        if (cachedUrl) {
                                                            window.open(cachedUrl, '_blank', 'noopener,noreferrer');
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
                                                        const response = await fetch(apiUrl('/portal'), {
                                                            headers: { Authorization: `Bearer ${token}` },
                                                        });
                                                        if (!response.ok) {
                                                            const errBody = (await response.json().catch(() => null)) as { message?: string } | null;
                                                            throw new Error(errBody?.message || 'Could not open subscription portal.');
                                                        }
                                                        const data = (await response.json()) as { url?: string };
                                                        if (data?.url) {
                                                            window.open(data.url, '_blank', 'noopener,noreferrer');
                                                        }
                                                    } catch (err) {
                                                        showError('Billing Portal', (err as Error)?.message || 'Unable to open subscription portal.');
                                                    } finally {
                                                        setPortalBusy(false);
                                                    }
                                                }}
                                            >
                                                <FontAwesomeIcon icon={portalBusy ? faSpinner : faExternalLinkAlt} spin={portalBusy} />
                                                <span>Manage Subscription</span>
                                            </button>
                                        ) : (
                                            <button type="button" className="manage-account-button" disabled>
                                                <FontAwesomeIcon icon={faGem} />
                                                <span>Pro Active (Complimentary)</span>
                                            </button>
                                        )
                                    ) : (
                                        <button
                                            type="button"
                                            className="manage-account-button"
                                            onClick={() => navigate('/pricing')}
                                        >
                                            <FontAwesomeIcon icon={faGem} />
                                            <span>Upgrade to Pro</span>
                                        </button>
                                    )}
                                </div>
                            </div>

                            <div className="settings-section shortcuts-section">
                                <h2><FontAwesomeIcon icon={faKeyboard} /> Keyboard Shortcuts</h2>
                                <p className="section-desc">Quick actions available anywhere in the app.</p>
                                <div className="shortcuts-list">
                                    <div className="shortcut-item">
                                        <span className="shortcut-label">Command Palette</span>
                                        <kbd>{navigator.userAgent.includes('Mac') ? '⌘' : 'Ctrl'} + K</kbd>
                                    </div>
                                    <div className="shortcut-item">
                                        <span className="shortcut-label">Navigate Library</span>
                                        <kbd>J / K</kbd>
                                    </div>
                                    <div className="shortcut-item">
                                        <span className="shortcut-label">Bookmark / Archive</span>
                                        <kbd>B / E</kbd>
                                    </div>
                                </div>
                            </div>

                            {NEWSLETTER_INBOX_ENABLED && (
                                <div className="settings-section integrations-section">
                                    <h2><FontAwesomeIcon icon={faEnvelope} /> Newsletter-to-LaterLeaf</h2>
                                    <p className="section-desc">
                                        Forward Substack or email newsletters to your private address—they land straight in your library.
                                        {newsletterInfo && (
                                            newsletterInfo.weeklyLimit !== null
                                                ? ` (${newsletterInfo.weeklyUsed}/${newsletterInfo.weeklyLimit} used this week)`
                                                : ' (Pro · up to 100/day)'
                                        )}
                                    </p>
                                    <div className="feed-url-container" style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
                                        <input
                                            type="text"
                                            readOnly
                                            value={newsletterInfo?.address || 'Loading your inbox address...'}
                                            style={{
                                                flex: 1,
                                                minWidth: 0,
                                                padding: '8px 12px',
                                                background: 'var(--background-color)',
                                                border: '1px solid var(--card-border)',
                                                borderRadius: '6px',
                                                color: 'var(--text-color)',
                                                fontFamily: 'monospace',
                                                fontSize: '0.82rem',
                                            }}
                                        />
                                        <button
                                            onClick={() => {
                                                if (newsletterInfo?.address) {
                                                    navigator.clipboard.writeText(newsletterInfo.address);
                                                    setCopiedNewsletter(true);
                                                    setTimeout(() => setCopiedNewsletter(false), 1800);
                                                }
                                            }}
                                            disabled={!newsletterInfo?.address}
                                            style={{
                                                padding: '8px 14px',
                                                background: 'var(--primary-color)',
                                                color: 'var(--button-text, #052e16)',
                                                border: 'none',
                                                borderRadius: '6px',
                                                fontWeight: 600,
                                                cursor: 'pointer',
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '6px',
                                                flexShrink: 0,
                                            }}
                                        >
                                            <FontAwesomeIcon icon={copiedNewsletter ? faCheck : faCopy} />
                                            {copiedNewsletter ? 'Copied' : 'Copy'}
                                        </button>
                                    </div>
                                </div>
                            )}

                            <div className="settings-section integrations-section">
                                <h2>
                                    <FontAwesomeIcon icon={faPodcast} /> Private Podcast Feed
                                    {!isPro && <span className="pro-pill" style={{ marginLeft: '8px', fontSize: '0.7rem', padding: '2px 8px', borderRadius: '999px', background: 'rgba(var(--primary-color-rgb, 22, 163, 74), 0.14)', color: 'var(--primary-color)', verticalAlign: 'middle' }}>PRO</span>}
                                </h2>
                                {isPro ? (
                                    <>
                                        <p className="section-desc">
                                            Subscribe to your generated audio overviews in Apple Podcasts, Pocket Casts, or Overcast.
                                            {podcastEpisodeCount !== null && ` (${podcastEpisodeCount} ${podcastEpisodeCount === 1 ? 'episode' : 'episodes'} ready)`}
                                        </p>
                                        <div className="feed-url-container" style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
                                            <input
                                                type="text"
                                                readOnly
                                                value={podcastFeedUrl || 'Generating secure feed URL...'}
                                                style={{
                                                    flex: 1,
                                                    minWidth: 0,
                                                    padding: '8px 12px',
                                                    background: 'var(--background-color)',
                                                    border: '1px solid var(--card-border)',
                                                    borderRadius: '6px',
                                                    color: 'var(--text-color)',
                                                    fontFamily: 'monospace',
                                                    fontSize: '0.82rem',
                                                }}
                                            />
                                            <button
                                                onClick={() => {
                                                    if (podcastFeedUrl) {
                                                        navigator.clipboard.writeText(podcastFeedUrl);
                                                        setCopiedFeedUrl(true);
                                                        setTimeout(() => setCopiedFeedUrl(false), 1800);
                                                    }
                                                }}
                                                disabled={!podcastFeedUrl}
                                                style={{
                                                    padding: '8px 14px',
                                                    background: 'var(--primary-color)',
                                                    color: 'var(--button-text, #052e16)',
                                                    border: 'none',
                                                    borderRadius: '6px',
                                                    fontWeight: 600,
                                                    cursor: 'pointer',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: '6px',
                                                    flexShrink: 0,
                                                }}
                                            >
                                                <FontAwesomeIcon icon={copiedFeedUrl ? faCheck : faCopy} />
                                                {copiedFeedUrl ? 'Copied' : 'Copy'}
                                            </button>
                                        </div>
                                        <button
                                            className="manage-account-button"
                                            onClick={() => { void handleGenerateBriefing(); }}
                                            disabled={isGeneratingBriefing}
                                            style={{ marginTop: '12px' }}
                                        >
                                            <FontAwesomeIcon
                                                icon={isGeneratingBriefing ? faSpinner : faWandMagicSparkles}
                                                spin={isGeneratingBriefing}
                                            />
                                            <span>{isGeneratingBriefing ? 'Generating Morning Briefing…' : 'Generate Morning Briefing'}</span>
                                        </button>
                                    </>
                                ) : (
                                    <>
                                        <p className="section-desc">
                                            Stream your AI audio overviews directly in Apple Podcasts, Pocket Casts, or Overcast with a private RSS feed.
                                        </p>
                                        <button
                                            className="manage-account-button"
                                            onClick={() => navigate('/pricing')}
                                        >
                                            <FontAwesomeIcon icon={faGem} />
                                            <span>Upgrade to Pro</span>
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {activeTab === 'appearance' && (
                    <div className="settings-column appearance-layout">
                        <div className="settings-section appearance-section">
                            <h2><FontAwesomeIcon icon={faPalette} /> Mode</h2>
                            <p className="section-desc">Choose between light, dark, or system appearance.</p>

                            <div className="appearance-modes">
                                <button
                                    className={`mode-btn ${appearance === 'light' ? 'active' : ''}`}
                                    onClick={() => setAppearance('light')}
                                >
                                    <FontAwesomeIcon icon={faSun} />
                                    <span>Light</span>
                                </button>
                                <button
                                    className={`mode-btn ${appearance === 'dark' ? 'active' : ''}`}
                                    onClick={() => setAppearance('dark')}
                                >
                                    <FontAwesomeIcon icon={faMoon} />
                                    <span>Dark</span>
                                </button>
                                <button
                                    className={`mode-btn ${appearance === 'system' ? 'active' : ''}`}
                                    onClick={() => setAppearance('system')}
                                >
                                    <FontAwesomeIcon icon={faDesktop} />
                                    <span>System</span>
                                </button>
                            </div>
                        </div>

                        <div className="settings-section preferences-section">
                            <h2>Player Preferences</h2>
                            <p className="section-desc">Customize visual effects in the audio player.</p>
                            <div className="preference-item">
                                <div className="preference-info">
                                    <div className="pref-title">
                                        <FontAwesomeIcon icon={faWaveSquare} />
                                        <span>Audio Waveform Animation</span>
                                    </div>
                                    <p>Show the animated background threads in audio players.</p>
                                </div>
                                <div className="preference-control">
                                    <button
                                        className={`toggle-btn ${showWaveform ? 'active' : ''}`}
                                        onClick={handleToggleWaveform}
                                    >
                                        {showWaveform ? 'Enabled' : 'Disabled'}
                                    </button>
                                </div>
                            </div>
                        </div>

                        <div className="settings-section appearance-section span-full">
                            <h2><FontAwesomeIcon icon={faSwatchbook} /> Theme</h2>
                            <p className="section-desc">Pick a colour palette for the entire app.</p>

                            <div className="theme-selection-grid">
                                <button
                                    className={`theme-selection-card default ${theme === 'default' ? 'active' : ''}`}
                                    onClick={() => setTheme('default')}
                                >
                                    <div className="theme-swatch default-swatch"></div>
                                    <span>Default Leaf</span>
                                </button>
                                <button
                                    className={`theme-selection-card cherry ${theme === 'cherry-blossom' ? 'active' : ''}`}
                                    onClick={() => setTheme('cherry-blossom')}
                                >
                                    <div className="theme-swatch cherry-swatch"></div>
                                    <span>Cherry Blossom</span>
                                </button>
                                <button
                                    className={`theme-selection-card midnight ${theme === 'midnight-ocean' ? 'active' : ''}`}
                                    onClick={() => setTheme('midnight-ocean')}
                                >
                                    <div className="theme-swatch midnight-swatch"></div>
                                    <span>Midnight Ocean</span>
                                </button>
                                <button
                                    className={`theme-selection-card forest ${theme === 'forest-moss' ? 'active' : ''}`}
                                    onClick={() => setTheme('forest-moss')}
                                >
                                    <div className="theme-swatch forest-swatch"></div>
                                    <span>Forest Moss</span>
                                </button>
                                <button
                                    className={`theme-selection-card nord ${theme === 'nord-arctic' ? 'active' : ''}`}
                                    onClick={() => setTheme('nord-arctic')}
                                >
                                    <div className="theme-swatch nord-swatch"></div>
                                    <span>Nord Arctic</span>
                                </button>
                                <button
                                    className={`theme-selection-card neon ${theme === 'neon-nights' ? 'active' : ''}`}
                                    onClick={() => setTheme('neon-nights')}
                                >
                                    <div className="theme-swatch neon-swatch"></div>
                                    <span>Neon Nights</span>
                                </button>
                                <button
                                    className={`theme-selection-card coffee ${theme === 'dark-coffee' ? 'active' : ''}`}
                                    onClick={() => setTheme('dark-coffee')}
                                >
                                    <div className="theme-swatch coffee-swatch"></div>
                                    <span>Dark Coffee</span>
                                </button>
                                <button
                                    className={`theme-selection-card berry ${theme === 'berry-red' ? 'active' : ''}`}
                                    onClick={() => setTheme('berry-red')}
                                >
                                    <div className="theme-swatch berry-swatch"></div>
                                    <span>Berry Red</span>
                                </button>
                                <button
                                    className={`theme-selection-card strawberry ${theme === 'wild-strawberry' ? 'active' : ''}`}
                                    onClick={() => setTheme('wild-strawberry')}
                                >
                                    <div className="theme-swatch strawberry-swatch"></div>
                                    <span>Wild Strawberry</span>
                                </button>

                            </div>
                        </div>
                    </div>
                )}

                {activeTab === 'reading' && (
                    <div className="settings-column">
                        <div className="settings-section reading-section">
                            <h2><FontAwesomeIcon icon={faBook} /> Font</h2>
                            <p className="section-desc">Choose your preferred reading font. Changes apply to article content only.</p>

                            <div className="font-grid">
                                {fontOptions.map(font => (
                                    <button
                                        key={font.id}
                                        className={`font-card ${readingFont === font.id ? 'active' : ''}`}
                                        onClick={() => setReadingFont(font.id)}
                                    >
                                        <span className="font-sample" style={{ fontFamily: font.cssFamily }}>
                                            Aa
                                        </span>
                                        <span className="font-name">{font.name}</span>
                                        <span className="font-category">{font.category}</span>
                                        {readingFont === font.id && (
                                            <span className="font-check"><FontAwesomeIcon icon={faCheck} /></span>
                                        )}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="reading-side-column">
                            <div className="settings-section reading-section">
                                <h2>Colour Theme</h2>
                                <p className="section-desc">Pick a background colour for article reading.</p>

                                <div className="theme-grid">
                                    <button
                                        className={`theme-card default ${readingTheme === 'default' ? 'active' : ''}`}
                                        onClick={() => setReadingTheme('default')}
                                    >
                                        <div className="theme-preview default-preview">
                                            <div className="preview-line" /><div className="preview-line short" /><div className="preview-line" />
                                        </div>
                                        <span>Default</span>
                                    </button>
                                    {activeAppearance === 'light' && (
                                        <button
                                            className={`theme-card sepia ${readingTheme === 'sepia' ? 'active' : ''}`}
                                            onClick={() => setReadingTheme('sepia')}
                                        >
                                            <div className="theme-preview sepia-preview">
                                                <div className="preview-line" /><div className="preview-line short" /><div className="preview-line" />
                                            </div>
                                            <span>Sepia</span>
                                        </button>
                                    )}
                                    {activeAppearance === 'dark' && (
                                        <button
                                            className={`theme-card black ${readingTheme === 'black' ? 'active' : ''}`}
                                            onClick={() => setReadingTheme('black')}
                                        >
                                            <div className="theme-preview black-preview">
                                                <div className="preview-line" /><div className="preview-line short" /><div className="preview-line" />
                                            </div>
                                            <span>Black</span>
                                        </button>
                                    )}
                                </div>
                            </div>

                            <div className="settings-section reading-section">
                                <h2>Preview</h2>
                                <div className={`reading-preview theme-${readingTheme}`}>
                                    <p style={{ fontFamily: currentFontOption.cssFamily }}>
                                        The quick brown fox jumps over the lazy dog. Reading should be comfortable and enjoyable — choose a font that feels right for you.
                                        Longer passages become effortless when the typeface matches your preference, whether that&apos;s a clean sans-serif, an elegant serif, or something designed for accessibility.
                                    </p>
                                </div>
                                <p className="preview-meta">
                                    Currently using <strong>{currentFontOption.name}</strong> — {currentFontOption.description}
                                </p>
                            </div>
                        </div>

                        <OfflineModelSettings />
                    </div>
                )}

            </motion.div>
        </div>
    );
};

export default Settings;
