import React, { useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowLeft } from '@fortawesome/free-solid-svg-icons';
import AddArticleForm from '../../Articles/AddArticleForm/AddArticleForm';
import './ShareTargetPage.scss';

const URL_REGEX = /https?:\/\/[^\s<>"{}|\\^`[\]]+/i;

function parseSharedPayload(params: URLSearchParams): {
    mode: 'url' | 'text';
    url: string;
    text: string;
    title: string;
} {
    const rawUrl = params.get('url')?.trim() || '';
    const rawText = params.get('text')?.trim() || '';
    const rawTitle = params.get('title')?.trim() || '';

    if (rawUrl && /^https?:\/\//i.test(rawUrl)) {
        return { mode: 'url', url: rawUrl, text: '', title: rawTitle };
    }

    if (rawText) {
        const match = rawText.match(URL_REGEX);
        if (match) {
            const remainder = rawText.replace(match[0], '').trim();
            // Android Chrome often shares URLs in `text` (sometimes with the page title prefixed).
            if (remainder.length <= 140 && !remainder.includes('\n')) {
                return {
                    mode: 'url',
                    url: match[0],
                    text: '',
                    title: rawTitle || remainder,
                };
            }
        }
        return { mode: 'text', url: '', text: rawText, title: rawTitle };
    }

    return { mode: 'url', url: '', text: '', title: rawTitle };
}

const ShareTargetPage: React.FC = () => {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    const shared = useMemo(() => parseSharedPayload(searchParams), [searchParams]);

    return (
        <div className="share-target-page">
            <div className="share-target-header">
                <Link to="/articles" className="share-target-back">
                    <FontAwesomeIcon icon={faArrowLeft} />
                    <span>Back to Library</span>
                </Link>
                <h1>Save to LaterLeaf</h1>
                <p>
                    {shared.mode === 'url' && shared.url
                        ? 'Review the shared link below to save it to your library. If the site blocks extraction, you can paste the text or upload a PDF right here.'
                        : shared.mode === 'text' && shared.text
                            ? 'Review the shared text below to save it into Clean Reader.'
                            : 'Save a shared link, copied text, or PDF to your LaterLeaf library.'}
                </p>
            </div>

            <AddArticleForm
                key={`${shared.mode}:${shared.url}:${shared.text.slice(0, 32)}`}
                initialMode={shared.mode}
                initialUrl={shared.url}
                initialText={shared.text}
                initialTitle={shared.title}
                onArticleAdded={() => {
                    void queryClient.invalidateQueries({ queryKey: ['articles'] });
                }}
                onSavedArticle={(data) => {
                    // Stay on the page if extraction failed so the user can use the Paste / PDF fallback.
                    if (data?.success === false) return;
                    if (data?.id) {
                        navigate(`/article/${data.id}`, { replace: true });
                    } else {
                        navigate('/articles', { replace: true });
                    }
                }}
            />
        </div>
    );
};

export default ShareTargetPage;
