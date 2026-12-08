import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faXmark, faArrowUpRightFromSquare } from '@fortawesome/free-solid-svg-icons';
import AddArticleForm from '../AddArticleForm/AddArticleForm';
import './AddContentFallbackModal.scss';

interface AddContentFallbackModalProps {
    isOpen: boolean;
    onClose: () => void;
    userArticleId: string;
    articleUrl?: string;
    articleTitle?: string;
    initialMode?: 'text' | 'pdf';
    onUpgraded: (savedArticle: { id?: string }) => void;
}

const AddContentFallbackModal: React.FC<AddContentFallbackModalProps> = ({
    isOpen,
    onClose,
    userArticleId,
    articleUrl,
    articleTitle,
    initialMode = 'text',
    onUpgraded,
}) => {
    useEffect(() => {
        if (!isOpen) return;
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                onClose();
            }
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    const cleanInitialTitle =
        articleTitle && articleTitle !== articleUrl ? articleTitle : '';

    return createPortal(
        <div
            className="content-fallback-modal-overlay"
            role="dialog"
            aria-modal="true"
            aria-labelledby="content-fallback-modal-title"
            onClick={onClose}
        >
            <div
                className="content-fallback-modal"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="content-fallback-modal__header">
                    <div>
                        <h2 id="content-fallback-modal-title">Add full text or PDF</h2>
                        <p className="content-fallback-modal__subtitle">
                            Paste the article text or upload a PDF to read it in Clean Reader with highlights, summaries, and audio.
                        </p>
                    </div>
                    <button
                        type="button"
                        className="content-fallback-modal__close"
                        onClick={onClose}
                        aria-label="Close"
                    >
                        <FontAwesomeIcon icon={faXmark} />
                    </button>
                </div>

                {articleUrl && /^https?:\/\//i.test(articleUrl) && (
                    <a
                        href={articleUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="content-fallback-modal__source"
                    >
                        <span>Open original page to copy text or print to PDF</span>
                        <FontAwesomeIcon icon={faArrowUpRightFromSquare} />
                    </a>
                )}

                <AddArticleForm
                    key={`${userArticleId}-${initialMode}`}
                    initialMode={initialMode}
                    initialTitle={cleanInitialTitle}
                    replaceUserArticleId={userArticleId}
                    replacingUrl={articleUrl}
                    hideUrlMode
                    embedded
                    onArticleAdded={() => {}}
                    onSavedArticle={(data) => {
                        onUpgraded(data);
                        onClose();
                    }}
                />
            </div>
        </div>,
        document.body
    );
};

export default AddContentFallbackModal;
