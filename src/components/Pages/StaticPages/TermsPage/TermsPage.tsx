import React from 'react';
import StaticPage from '../StaticPage';

const TermsPage: React.FC = () => {
    return (
        <StaticPage className="terms-page" title="Terms of service." eyebrow="Using LaterLeaf">

            <div className="last-updated">
                <p><strong>Last Updated:</strong> December 5, 2026</p>
            </div>

            <section className="intro">
                <p>
                    Welcome to LaterLeaf. By accessing or using our website, browser extension, MCP endpoint,
                    or related services, you agree to be bound by these Terms of Service and our Privacy Policy.
                    If you disagree with any part of these terms, please do not use the service.
                </p>
            </section>

            <section className="section">
                <h2>1. Use of Service</h2>
                <ul>
                    <li><strong>Eligibility:</strong> You must be at least 13 years old to use LaterLeaf.</li>
                    <li><strong>License:</strong> We grant you a limited, non-exclusive, non-transferable license to use LaterLeaf for personal, non-commercial reading and research.</li>
                    <li><strong>Account &amp; Token Security:</strong> You are responsible for keeping your account credentials, personal MCP Bearer tokens, and Private Podcast RSS URLs confidential, and for all activity under your account.</li>
                </ul>
            </section>

            <section className="section">
                <h2>2. User Content, Uploads &amp; Conduct</h2>
                <ul>
                    <li><strong>Saved Content &amp; Uploads:</strong> LaterLeaf lets you save web articles, RSS items, pasted text, and PDF files for personal reading and archiving. You represent that you have the right to upload or save any files or text you submit.</li>
                    <li><strong>Copyright Respect:</strong> You agree not to use LaterLeaf to infringe upon the intellectual property rights of authors or publishers, or to redistribute copyrighted works publicly.</li>
                    <li><strong>Prohibited Actions:</strong> You may not use LaterLeaf to:
                        <ul>
                            <li>Violate any applicable laws or regulations.</li>
                            <li>Upload malware, malicious files, or illegal content.</li>
                            <li>Attempt to bypass rate limits, paywalls, authentication, or security controls.</li>
                            <li>Use automated scripts or abusive agent loops to overload the service.</li>
                        </ul>
                    </li>
                </ul>
            </section>

            <section className="section">
                <h2>3. Subscriptions, Billing &amp; Cancellations</h2>
                <ul>
                    <li><strong>LaterLeaf Pro:</strong> Paid plans unlock Pro features (such as Audio Overviews, Morning Briefings, Private Podcast RSS, Collection Synthesis, and Article Chat) and are billed on a recurring cycle through our billing provider (RevenueCat / Stripe or your mobile app store).</li>
                    <li><strong>Auto-Renewal &amp; Cancellation:</strong> Subscriptions renew automatically until canceled. You can manage or cancel your subscription at any time from Account Management in Settings; access continues through the end of your current billing period.</li>
                    <li><strong>Refunds:</strong> Except where required by applicable law, subscription fees are non-refundable once a billing period has started. If you believe you were billed in error, email us at <a href="mailto:hello@laterleaf.com?subject=Billing%20Support">hello@laterleaf.com</a>.</li>
                </ul>
            </section>

            <section className="section">
                <h2>4. Optional AI Features</h2>
                <ul>
                    <li><strong>Accuracy:</strong> LaterLeaf offers optional AI features (summaries, inline explanations, translations, chat, synthesis, and audio overviews). AI outputs may occasionally contain errors or omissions and should not be relied upon as legal, medical, or financial advice.</li>
                    <li><strong>Fair Use &amp; Limits:</strong> AI, MCP, and inbound newsletter features are subject to reasonable fair-use caps, rate limits, and tier entitlements to prevent automated abuse and ensure fair availability for all users.</li>
                </ul>
            </section>

            <section className="section">
                <h2>5. Intellectual Property</h2>
                <p>
                    The LaterLeaf platform, branding, and software remain the exclusive property of LaterLeaf and its licensors.
                    You retain ownership of your original notes, highlights, and uploaded documents.
                </p>
            </section>

            <section className="section">
                <h2>6. Termination</h2>
                <p>
                    You may delete your account at any time. We may suspend or terminate accounts that violate these Terms,
                    abuse platform resources, or engage in unlawful activity.
                </p>
            </section>

            <section className="section">
                <h2>7. Disclaimer of Warranties &amp; Limitation of Liability</h2>
                <p>
                    LaterLeaf is provided on an &ldquo;AS IS&rdquo; and &ldquo;AS AVAILABLE&rdquo; basis without warranties of any kind,
                    whether express or implied, including merchantability, fitness for a particular purpose, or uninterrupted availability.
                </p>
                <p>
                    To the maximum extent permitted by law, LaterLeaf shall not be liable for any indirect, incidental,
                    special, consequential, or punitive damages, or any loss of data, profits, or goodwill arising from
                    your use of or inability to use the service.
                </p>
            </section>

            <section className="section">
                <h2>8. Changes to Terms</h2>
                <p>
                    We may update these Terms from time to time. We will post updated Terms on this page with a new
                    &ldquo;Last Updated&rdquo; date. Continued use of LaterLeaf after changes take effect constitutes acceptance of the revised Terms.
                </p>
            </section>

            <section className="section">
                <h2>Contact Us</h2>
                <p>If you have any questions about these Terms, contact us at:</p>
                <div className="contact-info">
                    <p><strong>Email:</strong> <a href="mailto:hello@laterleaf.com?subject=Terms%20Inquiry">hello@laterleaf.com</a></p>
                </div>
            </section>
        </StaticPage>
    );
};

export default TermsPage;
