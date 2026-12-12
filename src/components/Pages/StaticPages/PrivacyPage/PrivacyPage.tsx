import React from 'react';
import StaticPage from '../StaticPage';

const PrivacyPage: React.FC = () => {
    return (
        <StaticPage className="privacy-page" title="Privacy policy." eyebrow="Your information">

            <div className="last-updated">
                <p><strong>Last Updated:</strong> December 5, 2026</p>
            </div>

            <section className="intro">
                <p>
                    At LaterLeaf, we take your privacy seriously. This Privacy Policy explains how we collect,
                    use, disclose, and safeguard your information when you use the LaterLeaf web application,
                    browser extension, MCP integration, and related services.
                </p>
            </section>

            <section className="section">
                <h2>1. Information We Collect</h2>

                <h3>Account &amp; Library Information</h3>
                <ul>
                    <li><strong>Account Information:</strong> Email address, name, and authentication identifiers managed via WorkOS AuthKit.</li>
                    <li><strong>Saved Content:</strong> Web articles, RSS feeds, pasted text, uploaded PDFs, highlights, margin notes, tags, collections, and AI-generated summaries, translations, chat messages, or audio overviews you choose to create.</li>
                    <li><strong>Preferences:</strong> Appearance, reading theme, typography, and reading progress.</li>
                </ul>

                <h3>Automatically Collected Information</h3>
                <ul>
                    <li><strong>Technical &amp; Security Data:</strong> IP address, browser type, device type, and bot-protection signals (via Cloudflare Turnstile and WorkOS) used for security and rate limiting.</li>
                    <li><strong>Essential Cookies:</strong> Authentication cookies strictly necessary for login and session management (via WorkOS AuthKit).</li>
                    <li><strong>Cookieless Product Analytics:</strong> Basic, privacy-respecting usage analytics via PostHog configured in memory-only mode (no persistent tracking cookies or cross-site ad tracking).</li>
                </ul>
            </section>

            <section className="section">
                <h2>2. How We Use Your Information</h2>
                <ul>
                    <li>Provide, store, and sync your reading library, PDFs, highlights, and collections.</li>
                    <li>Run optional, user-initiated AI features (summaries, inline explanations, translations, semantic search, chat, collection synthesis, and audio/podcast generation).</li>
                    <li>Process subscriptions and manage LaterLeaf Pro entitlements.</li>
                    <li>Maintain security, enforce rate limits, and prevent spam or abuse.</li>
                    <li>Respond to support requests and send essential account notifications.</li>
                </ul>
            </section>

            <section className="section">
                <h2>3. Service Providers &amp; AI Processing</h2>
                <p>We do not sell, trade, or rent your personal information. We rely on the following trusted infrastructure and service providers to operate LaterLeaf:</p>
                <ul>
                    <li><strong>WorkOS (AuthKit):</strong> Authentication, login sessions, and identity management.</li>
                    <li><strong>RevenueCat:</strong> Subscription entitlement synchronization (including mobile subscriptions where applicable).</li>
                    <li><strong>DigitalOcean:</strong> Application hosting and managed PostgreSQL database storage.</li>
                    <li><strong>Cloudflare:</strong> DNS, R2 object storage (for generated audio and uploaded PDFs), and Turnstile bot protection.</li>
                    <li><strong>Google (Gemini API &amp; Cloud Text-to-Speech) and OpenAI:</strong> Optional AI text, embedding, moderation, and audio generation triggered when you use AI features. Paid API calls are not used to train third-party foundation models.</li>
                    <li><strong>PostHog:</strong> Cookieless, in-memory product analytics.</li>
                </ul>
            </section>

            <section className="section">
                <h2>4. Uploaded PDFs, MCP Tokens &amp; Private Podcast Feeds</h2>
                <ul>
                    <li><strong>Uploaded PDFs:</strong> PDFs you upload are private to your account, extracted into text for your Clean Reader, and stored in cloud object storage. Deleting a PDF from your library deletes both the database entry and the stored PDF file.</li>
                    <li><strong>MCP Tokens:</strong> If you generate a personal MCP Bearer token in Settings, LaterLeaf stores only a cryptographic SHA-256 hash of the token. Any AI client you give that token to can access your library according to your plan until you revoke or regenerate the token in Settings.</li>
                    <li><strong>Private Podcast RSS Feed:</strong> Pro users receive a private tokenized RSS URL for podcast apps. Treat this URL as private; anyone with the link can access episodes in your feed.</li>
                </ul>
            </section>

            <section className="section">
                <h2>5. Data Security &amp; Retention</h2>
                <p>
                    We protect your data using HTTPS encryption in transit, access controls, hashed API tokens,
                    and strict per-user data isolation. We retain your library and account data while your account
                    is active. When you delete your account, your user record, saved articles, collections, and
                    associated library data are deleted from our database.
                </p>
            </section>

            <section className="section">
                <h2>6. Your Rights &amp; Choices</h2>
                <ul>
                    <li><strong>Access &amp; Export:</strong> View, update, or export your saved articles, collections, and highlights at any time.</li>
                    <li><strong>Deletion:</strong> Delete individual articles, PDFs, highlights, or your entire account at any time.</li>
                    <li><strong>Token Revocation:</strong> Revoke or regenerate your MCP token immediately in Settings.</li>
                    <li><strong>Optional AI:</strong> All AI features in LaterLeaf are opt-in; you can use LaterLeaf as a reader without invoking AI tools.</li>
                </ul>
            </section>

            <section className="section">
                <h2>7. Children&apos;s Privacy</h2>
                <p>
                    LaterLeaf is not intended for children under 13 (or the minimum digital consent age in your jurisdiction).
                    We do not knowingly collect personal information from children under 13 and will promptly delete any such
                    information if discovered.
                </p>
            </section>

            <section className="section">
                <h2>8. International Data Transfers &amp; Changes</h2>
                <p>
                    Your data may be processed in the United States, Canada, or other jurisdictions where our
                    infrastructure providers operate. We may update this Privacy Policy from time to time and will
                    update the &ldquo;Last Updated&rdquo; date above when changes are posted.
                </p>
            </section>

            <section className="section">
                <h2>Contact Us</h2>
                <p>
                    If you have any questions about this Privacy Policy or want to make a data request, contact us at:
                </p>
                <div className="contact-info">
                    <p><strong>Email:</strong> <a href="mailto:hello@laterleaf.com?subject=Privacy%20Inquiry">hello@laterleaf.com</a></p>
                </div>
            </section>
        </StaticPage>
    );
};

export default PrivacyPage;
