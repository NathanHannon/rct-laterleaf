import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../auth';
import { useQuery } from '@tanstack/react-query';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faQuoteLeft, faCopy, faCheck, faTimes } from '@fortawesome/free-solid-svg-icons';
import { apiUrl } from '../../../constants/api';
import './HighlightResurface.scss';

interface ResurfacedItem {
    articleId: string;
    articleTitle: string;
    articleUrl?: string;
    highlight: {
        id: string;
        text: string;
        note?: string;
        color?: string;
        createdAt?: string;
    };
}

function formatSingleHighlightMarkdown(item: ResurfacedItem): string {
    const lines = [`> ${item.highlight.text.trim()}`];
    if (item.highlight.note?.trim()) {
        lines.push(`> — *Note: ${item.highlight.note.trim()}*`);
    }
    const source = item.articleUrl
        ? `[${item.articleTitle}](${item.articleUrl})`
        : item.articleTitle;
    lines.push('', `Source: ${source}`);
    return lines.join('\n');
}

const HighlightResurface: React.FC = () => {
    const { getToken, isLoaded, isSignedIn, userId } = useAuth();
    const [dismissed, setDismissed] = useState(false);
    const [copiedId, setCopiedId] = useState<string | null>(null);

    const { data: highlights = [] } = useQuery({
        queryKey: ['highlights', 'resurface', userId],
        enabled: isLoaded && !!isSignedIn && !dismissed,
        staleTime: 1000 * 60 * 15,
        queryFn: async () => {
            const token = await getToken();
            const res = await fetch(apiUrl('/articles/highlights/resurface'), {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!res.ok) return [];
            const data = await res.json();
            return (Array.isArray(data?.highlights) ? data.highlights : []) as ResurfacedItem[];
        },
    });

    if (dismissed || highlights.length === 0) return null;

    const handleCopy = (item: ResurfacedItem) => {
        navigator.clipboard?.writeText(formatSingleHighlightMarkdown(item));
        setCopiedId(item.highlight.id);
        setTimeout(() => setCopiedId((prev) => (prev === item.highlight.id ? null : prev)), 1600);
    };

    return (
        <section className="highlight-resurface" aria-label="Highlights from your past reads">
            <div className="highlight-resurface__header">
                <div className="highlight-resurface__title">
                    <FontAwesomeIcon icon={faQuoteLeft} />
                    <span>From your past reads</span>
                </div>
                <button
                    type="button"
                    className="highlight-resurface__dismiss"
                    onClick={() => setDismissed(true)}
                    aria-label="Hide past highlights"
                    title="Hide for now"
                >
                    <FontAwesomeIcon icon={faTimes} />
                </button>
            </div>

            <div className="highlight-resurface__grid">
                {highlights.map((item) => (
                    <article
                        key={item.highlight.id}
                        className={`resurface-card resurface-card--${item.highlight.color || 'yellow'}`}
                    >
                        <blockquote className="resurface-card__quote">
                            “{item.highlight.text}”
                        </blockquote>
                        {item.highlight.note && (
                            <p className="resurface-card__note">{item.highlight.note}</p>
                        )}
                        <div className="resurface-card__footer">
                            <Link to={`/article/${item.articleId}`} className="resurface-card__source">
                                {item.articleTitle}
                            </Link>
                            <button
                                type="button"
                                className="resurface-card__copy"
                                onClick={() => handleCopy(item)}
                                title="Copy as Markdown"
                                aria-label="Copy highlight as Markdown"
                            >
                                <FontAwesomeIcon icon={copiedId === item.highlight.id ? faCheck : faCopy} />
                            </button>
                        </div>
                    </article>
                ))}
            </div>
        </section>
    );
};

export default HighlightResurface;
