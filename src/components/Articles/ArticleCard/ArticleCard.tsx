import React, { useState, useEffect } from 'react';
import './ArticleCard.scss';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useQueryClient } from '@tanstack/react-query';
import { faArchive, faTrash, faEllipsisV, faFolderPlus, faPlus, faExternalLinkAlt, faShieldAlt, faStarHalfStroke, faPodcast, faClipboard, faFilePdf } from '@fortawesome/free-solid-svg-icons';
import BookmarkLeafIcon from '../../Common/LaterLeafLogo/BookmarkLeafIcon';
import CollectionSelector from '../../Collections/CollectionSelector/CollectionSelector';
import AddContentFallbackModal from '../AddContentFallbackModal/AddContentFallbackModal';
import { extractUrlMetadata, getDomainColor } from '../../../utils/urlMetadata';
import { getReadingProgress } from '../../../utils/readingProgress';
import type { ArticleCardProps } from '../../../interfaces/props/article-card-props';

const ArticleCard: React.FC<ArticleCardProps> = ({
    article,
    onDelete,
    onArchive,
    onToggleBookmark,
    onAddToLibrary,
    isActionPending = false,
}) => {
    // Destructure both standard and metadata fields
    const {
        id, userArticleId, imageUrl, title, excerpt, isBookmarked, isArchived, isUrlOnly, isPastedText, hasContent, url,
        // Rich metadata fields
        siteName, siteIcon, ogImage, ogDescription, themeColor
    } = article;
    const queryClient = useQueryClient();
    const [isBookmarkAnimating, setIsBookmarkAnimating] = useState(false);
    const [showDropdown, setShowDropdown] = useState(false);
    const [showCollectionSelector, setShowCollectionSelector] = useState(false);
    const [fallbackModalMode, setFallbackModalMode] = useState<'text' | 'pdf' | null>(null);
    const canAddFallbackContent = Boolean(userArticleId && (isUrlOnly || hasContent === false));
    const hasCoverImage = Boolean(ogImage || imageUrl);
    const currentBookmarkState = isBookmarked;
    const savedProgress = getReadingProgress(id)?.progress ?? 0;

    // Only celebrate a favorite once its confirmed state arrives from the library.
    useEffect(() => {
        if (!isBookmarked) return;
        setIsBookmarkAnimating(true);
        const timer = setTimeout(() => setIsBookmarkAnimating(false), 600);
        return () => clearTimeout(timer);
    }, [isBookmarked]);

    const handleActionClick = (e: React.MouseEvent) => {
        e.stopPropagation();
        e.preventDefault();
    };

    const handleBookmarkClick = () => {
        if (!id || isActionPending) return;
        onToggleBookmark(id);
    };

    const handleDropdownAction = (action: () => void) => {
        action();
        setShowDropdown(false);
    };

    // Close dropdown when collection modal opens to prevent flickering
    useEffect(() => {
        if (showCollectionSelector) {
            setShowDropdown(false);
        }
    }, [showCollectionSelector]);

    return (
        <>
            <motion.div
                className={`article-card-wrapper ${isArchived ? 'archived' : ''}`}
                initial={{ opacity: 0, y: 20 }}
                animate={{
                    opacity: 1,
                    y: 0,
                    scale: isBookmarkAnimating ? [1, 1.02, 1] : 1,
                    rotateY: isBookmarkAnimating ? [0, 5, 0] : 0
                }}
                transition={{
                    duration: 0.5,
                    ease: [0.23, 1, 0.32, 1]
                }}
            >
                <AnimatePresence>
                    {currentBookmarkState && (
                        <motion.div
                            className="favorite-indicator"
                            initial={{ y: -20, opacity: 0, rotateZ: -10, scale: 0.8 }}
                            animate={{
                                y: 0,
                                opacity: 1,
                                rotateZ: 0,
                                scale: 1,
                            }}
                            exit={{ y: -20, opacity: 0, rotateZ: -10, scale: 0.8 }}
                            transition={{
                                type: 'spring',
                                stiffness: 360,
                                damping: 22,
                            }}
                        >
                            <BookmarkLeafIcon filled size={28} />
                        </motion.div>
                    )}
                </AnimatePresence>

                {isUrlOnly ? (
                    <a href={url} target="_blank" rel="noopener noreferrer" className="article-card-link url-only-link">
                        <div className="rich-preview-container">
                            {/* Hero Image Area */}
                            <div className="preview-image-section">
                                {(ogImage || imageUrl) ? (
                                    <img src={ogImage || imageUrl} alt={title} className="preview-image" loading="lazy" />
                                ) : (
                                    <div
                                        className="preview-placeholder"
                                        style={{
                                            background: themeColor
                                                ? `linear-gradient(135deg, ${themeColor} 0%, ${themeColor}88 100%)`
                                                : `linear-gradient(135deg, ${getDomainColor(url)} 0%, ${getDomainColor(url + 'gradient')} 100%)`
                                        }}
                                    >
                                        <BookmarkLeafIcon filled={false} size={44} animateVein={false} className="preview-icon" />
                                    </div>
                                )}
                                <div className="preview-overlay external-link-overlay">
                                    <FontAwesomeIcon icon={faExternalLinkAlt} className="external-link-icon" />
                                </div>
                            </div>

                            {/* Content Section */}
                            <div className="preview-content">
                                <h2 className="preview-title">
                                    {title || 'Click to view original article'}
                                </h2>

                                <p className="preview-description">
                                    {ogDescription || excerpt || 'Saved as a link only. Open the original article, or paste text / upload a PDF to read in Clean Reader.'}
                                </p>

                                <div className="preview-footer">
                                    <div className="preview-source">
                                        <img
                                            src={siteIcon || extractUrlMetadata(url).favicon}
                                            alt=""
                                            className="source-favicon"
                                            onError={(e) => {
                                                const target = e.target as HTMLImageElement;
                                                target.style.display = 'none';
                                            }}
                                        />
                                        <span className="source-name">{siteName || extractUrlMetadata(url).siteName}</span>
                                        {extractUrlMetadata(url).isSecure && (
                                            <FontAwesomeIcon icon={faShieldAlt} className="secure-icon" title="Secure connection" />
                                        )}
                                    </div>
                                    <span className="read-original-badge">Read Original</span>
                                </div>
                            </div>
                        </div>
                    </a>
                ) : (
                    <Link viewTransition to={`/article/${id}`} className={`article-card-link ${!hasCoverImage ? 'typographic-card' : ''}`}>
                        {hasCoverImage && (
                            <div className="card-image-container">
                                <img src={ogImage || imageUrl} alt={title} className="card-image" loading="lazy" />
                            </div>
                        )}
                        <div className="card-content">
                            {!hasCoverImage && (
                                <span className="typographic-eyebrow">
                                    {isPastedText ? (siteName || 'Saved Note') : (siteName || extractUrlMetadata(url).siteName)}
                                </span>
                            )}
                            <h2 className="card-title">{title}</h2>
                            <p className="card-description">{ogDescription || excerpt}</p>

                            <div className="card-footer">
                                <div className="source-info">
                                    {siteIcon && (
                                        <img
                                            src={siteIcon}
                                            alt=""
                                            className="source-favicon"
                                            onError={(e) => {
                                                const target = e.target as HTMLImageElement;
                                                target.style.display = 'none';
                                            }}
                                        />
                                    )}
                                    <span className="source-name">{siteName || extractUrlMetadata(url).siteName}</span>
                                </div>
                                <div className="status-indicators">
                                    {article.summary && (
                                        <FontAwesomeIcon
                                            icon={faStarHalfStroke}
                                            className="indicator-summary"
                                            title="AI Summary Available"
                                        />
                                    )}
                                    {article.audioLocation && (
                                        <FontAwesomeIcon
                                            icon={faPodcast}
                                            className="indicator-audio"
                                            title="Audio Overview Available"
                                        />
                                    )}
                                </div>
                            </div>
                        </div>
                    </Link>
                )}

                {/* Inline fallback bar for link-only / restricted cards on both desktop and mobile */}
                {canAddFallbackContent && !onAddToLibrary && (
                    <div className="url-only-fallback-bar" onClick={handleActionClick}>
                        <button
                            type="button"
                            className="url-only-fallback-btn"
                            onClick={() => setFallbackModalMode('text')}
                        >
                            <FontAwesomeIcon icon={faClipboard} />
                            <span>Paste text</span>
                        </button>
                        <button
                            type="button"
                            className="url-only-fallback-btn"
                            onClick={() => setFallbackModalMode('pdf')}
                        >
                            <FontAwesomeIcon icon={faFilePdf} />
                            <span>Upload PDF</span>
                        </button>
                    </div>
                )}

                {/* Updated Actions with Dropdown */}
                <div className="article-card-actions" onClick={handleActionClick}>
                    {onAddToLibrary ? (
                        <button
                            onClick={() => onAddToLibrary(id!)}
                            className="button-add-to-library"
                        >
                            <FontAwesomeIcon icon={faPlus} />
                            <span>Add to Library</span>
                        </button>
                    ) : (
                        <>
                            <motion.button
                                onClick={handleBookmarkClick}
                                disabled={isActionPending}
                                aria-pressed={currentBookmarkState}
                                aria-label={currentBookmarkState ? "Remove from favorites" : "Add to favorites"}
                                className={`button-favorite ${currentBookmarkState ? 'favorited' : ''}`}
                                whileTap={{ scale: 0.92 }}
                                animate={isBookmarkAnimating ? {
                                    scale: [1, 1.16, 1],
                                    rotateZ: [0, -8, 6, 0]
                                } : {}}
                                transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
                            >
                                <BookmarkLeafIcon filled={Boolean(currentBookmarkState)} size={20} />
                            </motion.button>

                            <div className="actions-dropdown">
                                <button
                                    onClick={() => setShowDropdown(!showDropdown)}
                                    className="dropdown-toggle"
                                    disabled={isActionPending}
                                    aria-label="Article actions"
                                >
                                    <FontAwesomeIcon icon={faEllipsisV} />
                                </button>

                                <AnimatePresence>
                                    {showDropdown && (
                                        <motion.div
                                            className="dropdown-menu"
                                            initial={{ opacity: 0, scale: 0.95, y: -10 }}
                                            animate={{ opacity: 1, scale: 1, y: 0 }}
                                            exit={{ opacity: 0, scale: 0.95, y: -10 }}
                                            transition={{ duration: 0.15 }}
                                        >
                                            {canAddFallbackContent && (
                                                <button
                                                    onClick={() => {
                                                        setFallbackModalMode('text');
                                                        setTimeout(() => setShowDropdown(false), 50);
                                                    }}
                                                    className="dropdown-item"
                                                >
                                                    <FontAwesomeIcon icon={faClipboard} />
                                                    <span>Add text or PDF</span>
                                                </button>
                                            )}
                                            {!isPastedText && <button
                                                onClick={() => {
                                                    setShowCollectionSelector(true);
                                                    setTimeout(() => setShowDropdown(false), 50);
                                                }}
                                                className="dropdown-item collection-item"
                                            >
                                                <FontAwesomeIcon icon={faFolderPlus} />
                                                <span>Add to Collection</span>
                                            </button>}
                                            <button
                                                onClick={() => handleDropdownAction(() => id && onArchive(id))}
                                                disabled={isActionPending}
                                                className="dropdown-item archive-item"
                                            >
                                                <FontAwesomeIcon icon={faArchive} />
                                                <span>{isArchived ? 'Unarchive' : 'Archive'}</span>
                                            </button>
                                            <button
                                                onClick={() => handleDropdownAction(() => id && onDelete(id))}
                                                disabled={isActionPending}
                                                className="dropdown-item delete-item"
                                            >
                                                <FontAwesomeIcon icon={faTrash} />
                                                <span>Delete</span>
                                            </button>
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </div>
                        </>
                    )}
                </div>

                {savedProgress > 2 && (
                    <div
                        className="card-reading-progress"
                        title={`${savedProgress}% read`}
                        aria-label={`${savedProgress}% read`}
                    >
                        <div className="card-reading-progress__fill" style={{ width: `${savedProgress}%` }} />
                    </div>
                )}
            </motion.div>

            {!isPastedText && <CollectionSelector
                isOpen={showCollectionSelector}
                onClose={() => setShowCollectionSelector(false)}
                articleId={id ?? ''}
            />}

            {canAddFallbackContent && fallbackModalMode && (
                <AddContentFallbackModal
                    isOpen={Boolean(fallbackModalMode)}
                    onClose={() => setFallbackModalMode(null)}
                    userArticleId={userArticleId}
                    articleUrl={url}
                    articleTitle={title}
                    initialMode={fallbackModalMode}
                    onUpgraded={() => {
                        void queryClient.invalidateQueries({ queryKey: ['articles'] });
                    }}
                />
            )}
        </>
    );
};

export default ArticleCard;
