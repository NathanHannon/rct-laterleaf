import React from 'react';
import { Link } from 'react-router-dom';
import StaticPage from '../StaticPage';

const ContactPage: React.FC = () => {
    return (
        <StaticPage className="contact-page" title="Get in touch." eyebrow="Contact LaterLeaf">

            <section className="intro">
                <p>
                    Have a question, found a bug, or want to share feedback? Reach out directly and we&apos;ll get back to you.
                </p>
            </section>

            <div className="contact-methods">
                <div className="contact-card">
                    <h2>General &amp; Billing Support</h2>
                    <p>Questions about your account, LaterLeaf Pro, or general feedback:</p>
                    <a href="mailto:hello@laterleaf.com?subject=LaterLeaf%20Support" className="contact-email">
                        hello@laterleaf.com
                    </a>
                </div>

                <div className="contact-card">
                    <h2>Technical Issues &amp; Bugs</h2>
                    <p>Something broken or an article didn&apos;t extract cleanly? Let us know:</p>
                    <a href="mailto:hello@laterleaf.com?subject=Bug%20Report" className="contact-email">
                        hello@laterleaf.com
                    </a>
                </div>

                <div className="contact-card">
                    <h2>Privacy &amp; Data Requests</h2>
                    <p>Privacy questions, account data exports, or deletion requests:</p>
                    <a href="mailto:hello@laterleaf.com?subject=Privacy%20Inquiry" className="contact-email">
                        hello@laterleaf.com
                    </a>
                </div>

                <div className="contact-card">
                    <h2>Report Abuse or DMCA</h2>
                    <p>Report inappropriate content, security issues, or copyright notices:</p>
                    <a href="mailto:hello@laterleaf.com?subject=Abuse%20Report" className="contact-email">
                        hello@laterleaf.com
                    </a>
                    <Link className="report-guidance" to="/report-abuse">What to include in a report →</Link>
                </div>
            </div>

            <section className="response-time">
                <h2>Response Times</h2>
                <div className="response-info">
                    <div className="response-item">
                        <strong>General &amp; Technical Support:</strong> Typically within 1–2 business days
                    </div>
                    <div className="response-item">
                        <strong>Security, Abuse &amp; DMCA Notices:</strong> Prioritized and reviewed as quickly as possible
                    </div>
                </div>
            </section>

            <section className="tips">
                <h2>Before You Contact Us</h2>
                <ul>
                    <li>Check our <Link to="/faq">FAQ section</Link> for quick answers to common questions</li>
                    <li>For technical issues, include your browser and operating system</li>
                    <li>Include a screenshot or URL if reporting a visual or extraction issue</li>
                </ul>
            </section>
        </StaticPage>
    );
};

export default ContactPage;
