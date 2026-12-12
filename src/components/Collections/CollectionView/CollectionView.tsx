import { apiUrl } from '../../../constants/api';
import React, { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../../auth';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import ReactMarkdown from 'react-markdown';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faSpinner, faArrowLeft, faPlus, faTrash, faWandMagicSparkles, faCopy, faCheck, faTimes } from '@fortawesome/free-solid-svg-icons';
import { motion, AnimatePresence } from 'motion/react';
import { useCollectionAnimation } from '../../../hooks/useCollectionAnimation';
import { useUserStatus } from '../../../hooks/useUserStatus';
import { hasProAccess } from '../../../utils/tierUtils';
import { useToast } from '../../../context/toastContext';
import ArticleCard from '../../Articles/ArticleCard/ArticleCard';
import ConfirmationDialog from '../../Common/ConfirmationDialog/ConfirmationDialog';
import type { Article } from '../../../interfaces/article';
import './CollectionView.scss';
import type { Collection } from '../../../interfaces/collection';

const CollectionView: React.FC = () => {
    const { collectionId } = useParams<{ collectionId: string }>();
    const { getToken, isLoaded, isSignedIn } = useAuth();
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { triggerImplode } = useCollectionAnimation();
    const { isPro, aiEnabled } = useUserStatus();
    const userHasPro = hasProAccess(isPro);
    const { showError, showSuccess } = useToast();
    const [showAddModal, setShowAddModal] = useState(false);
    const [synthesisResult, setSynthesisResult] = useState<{
        collectionName: string;
        articleCount: number;
        synthesis: string;
        sources: Array<{ id: string; title: string; url?: string }>;
    } | null>(null);
    const [copiedSynthesis, setCopiedSynthesis] = useState(false);
    const [removeConfirm, setRemoveConfirm] = useState<{ show: boolean; articleId: string; articleTitle: string }>({
        show: false, articleId: '', articleTitle: ''
    });
    const [deleteConfirm, setDeleteConfirm] = useState<{ show: boolean; articleId: string; articleTitle: string }>({
        show: false, articleId: '', articleTitle: ''
    });

    const { data: collection = null } = useQuery({
        queryKey: ['collection', collectionId],
        queryFn: async () => {
            const token = await getToken();
            const response = await fetch(apiUrl(`/collections/${collectionId}`), {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (!response.ok) throw new Error('Failed to fetch collection');
            return response.json() as Promise<Collection>;
        },
        enabled: isLoaded && !!isSignedIn && !!collectionId,
    });

    const { data: articles = [], isLoading: loadingArticles } = useQuery({
        queryKey: ['collection-articles', collectionId],
        queryFn: async () => {
            const token = await getToken();
            const articlesResponse = await fetch(apiUrl(`/collections/${collectionId}/articles`), {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (!articlesResponse.ok) throw new Error('Failed to fetch collection articles');
            const articlesData = await articlesResponse.json();

            const statusResponse = await fetch(apiUrl('/articles?filter=') + encodeURIComponent(JSON.stringify({
                where: { id: { inq: articlesData.map((a: Article) => a.id) } }
            })), {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            const userArticlesData = await statusResponse.json();

            const statusMap = new Map();
            userArticlesData.forEach((article: Article) => {
                statusMap.set(article.id, {
                    isBookmarked: article.isBookmarked,
                    isArchived: article.isArchived
                });
            });

            return articlesData.map((article: Article) => ({
                ...article,
                isBookmarked: statusMap.get(article.id)?.isBookmarked || false,
                isArchived: statusMap.get(article.id)?.isArchived || false
            })) as Article[];
        },
        enabled: isLoaded && !!isSignedIn && !!collectionId,
    });

    const { data: allUserArticles = [] } = useQuery({
        queryKey: ['articles', 'all'],
        queryFn: async () => {
            const token = await getToken();
            const response = await fetch(apiUrl('/articles'), {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (!response.ok) throw new Error('Failed to fetch user articles');
            return response.json() as Promise<Article[]>;
        },
        enabled: isLoaded && !!isSignedIn && showAddModal,
    });

    const loading = loadingArticles;

    const addArticleMutation = useMutation({
        mutationFn: async (articleId: string) => {
            const token = await getToken();
            const response = await fetch(apiUrl(`/collections/${collectionId}/link-article`), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                body: JSON.stringify({ articleId })
            });
            if (!response.ok) throw new Error('Failed to add article to collection');
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['collection-articles', collectionId] });
        },
    });

    const removeArticleMutation = useMutation({
        mutationFn: async (articleId: string) => {
            const token = await getToken();
            const response = await fetch(apiUrl(`/collections/${collectionId}/unlink-article/${articleId}`), {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (!response.ok) throw new Error('Failed to remove article from collection');
        },
        onSuccess: (_data, articleId) => {
            queryClient.setQueryData(['collection-articles', collectionId], (old: Article[] | undefined) =>
                old ? old.filter(a => a.id !== articleId) : []
            );
            setRemoveConfirm({ show: false, articleId: '', articleTitle: '' });
        },
        onError: () => {
            setRemoveConfirm({ show: false, articleId: '', articleTitle: '' });
        },
    });

    const articleActionMutation = useMutation({
        mutationFn: async ({ articleId, endpoint, method = 'POST' }: { articleId: string; endpoint: string; method?: 'POST' | 'DELETE' }) => {
            const token = await getToken();
            const url = endpoint ? apiUrl(`/articles/${articleId}/${endpoint}`) : apiUrl(`/articles/${articleId}`);
            const response = await fetch(url, { method, headers: { 'Authorization': `Bearer ${token}` } });
            if (!response.ok) throw new Error(`Action failed: ${endpoint}`);
        },
    });

    const handleAddArticleToCollection = (articleId: string) => {
        addArticleMutation.mutate(articleId);
    };

    const handleRemoveArticleFromCollection = (articleId: string) => {
        const article = articles.find(a => a.id === articleId);
        setRemoveConfirm({
            show: true,
            articleId,
            articleTitle: article?.title || 'this article'
        });
    };

    const confirmRemoveArticle = () => {
        if (!removeConfirm.articleId) return;
        removeArticleMutation.mutate(removeConfirm.articleId);
    };

    const handleDelete = (articleId: string) => {
        const article = articles.find(a => a.id === articleId);
        setDeleteConfirm({
            show: true,
            articleId,
            articleTitle: article?.title || 'this article'
        });
    };

    const confirmDeleteArticle = () => {
        if (!deleteConfirm.articleId) return;
        articleActionMutation.mutate(
            { articleId: deleteConfirm.articleId, endpoint: '', method: 'DELETE' },
            {
                onSuccess: () => {
                    queryClient.setQueryData(['collection-articles', collectionId], (old: Article[] | undefined) =>
                        old ? old.filter(a => a.id !== deleteConfirm.articleId) : []
                    );
                },
            }
        );
        setDeleteConfirm({ show: false, articleId: '', articleTitle: '' });
    };

    const handleArchive = (articleId: string) => {
        articleActionMutation.mutate(
            { articleId, endpoint: 'archive' },
            {
                onSuccess: () => {
                    queryClient.setQueryData(['collection-articles', collectionId], (old: Article[] | undefined) =>
                        old ? old.map(a => a.id === articleId ? { ...a, isArchived: !a.isArchived } : a) : []
                    );
                },
            }
        );
    };

    const handleToggleBookmark = (articleId: string) => {
        articleActionMutation.mutate(
            { articleId, endpoint: 'bookmark' },
            {
                onSuccess: () => {
                    queryClient.setQueryData(['collection-articles', collectionId], (old: Article[] | undefined) =>
                        old ? old.map(a => a.id === articleId ? { ...a, isBookmarked: !a.isBookmarked } : a) : []
                    );
                },
            }
        );
    };

    const synthesizeMutation = useMutation({
        mutationFn: async () => {
            const token = await getToken();
            const response = await fetch(apiUrl(`/collections/${collectionId}/synthesize`), {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` },
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                throw new Error(data.message || 'Could not synthesize this collection.');
            }
            return data as {
                collectionName: string;
                articleCount: number;
                synthesis: string;
                sources: Array<{ id: string; title: string; url?: string }>;
            };
        },
        onSuccess: (data) => {
            setSynthesisResult(data);
        },
        onError: (err: Error) => {
            showError('Synthesis failed', err.message || 'Could not synthesize this collection.');
        },
    });

    const handleSynthesizeClick = () => {
        if (!userHasPro) {
            navigate('/pricing');
            return;
        }
        synthesizeMutation.mutate();
    };

    const handleCopySynthesis = () => {
        if (!synthesisResult) return;
        navigator.clipboard?.writeText(`# ${synthesisResult.collectionName} — Synthesis\n\n${synthesisResult.synthesis}`);
        setCopiedSynthesis(true);
        showSuccess('Brief copied!', 'Copied collection synthesis as Markdown.');
        setTimeout(() => setCopiedSynthesis(false), 1800);
    };

    // Get articles not in this collection
    const availableArticles = allUserArticles.filter(article =>
        !articles.some(collectionArticle => collectionArticle.id === article.id)
    );

    const handleBackToCollections = () => {
        triggerImplode();
        setTimeout(() => {
            navigate('/collections');
        }, 400);
    };

    if (!isLoaded || loading) {
        return (
            <div className="loading-container">
                <FontAwesomeIcon icon={faSpinner} spin size="3x" />
            </div>
        );
    }

    if (!isSignedIn) {
        return <div>Please sign in to view your collections.</div>;
    }

    if (!collection) {
        return <div>Collection not found.</div>;
    }

    return (
        <div className="collection-view-container">
            <div className="collection-header">
                <button onClick={handleBackToCollections} className="back-button">
                    <FontAwesomeIcon icon={faArrowLeft} />
                    Back to Collections
                </button>
                <div className="collection-info">
                    <motion.h1
                        layoutId={`collection-title-${collectionId}`}
                    >
                        {collection.emoji && <span className="collection-emoji">{collection.emoji}</span>}
                        {collection.name}
                    </motion.h1>
                    {collection.description && (
                        <motion.p
                            className="collection-description"
                            layoutId={`collection-description-${collectionId}`}
                        >
                            {collection.description}
                        </motion.p>
                    )}
                    <motion.span
                        className="article-count"
                        layoutId={`collection-count-${collectionId}`}
                    >
                        {articles.length} articles
                    </motion.span>
                </div>
                <div className="collection-header-actions">
                    {aiEnabled && <button
                        onClick={handleSynthesizeClick}
                        className="synthesize-btn"
                        disabled={synthesizeMutation.isPending || (userHasPro && articles.length < 2)}
                        title={
                            !userHasPro
                                ? 'Upgrade to Pro to synthesize collections'
                                : articles.length < 2
                                    ? 'Add at least 2 articles to synthesize'
                                    : 'Synthesize themes and takeaways across this collection'
                        }
                    >
                        <FontAwesomeIcon
                            icon={synthesizeMutation.isPending ? faSpinner : faWandMagicSparkles}
                            spin={synthesizeMutation.isPending}
                        />
                        <span>{synthesizeMutation.isPending ? 'Synthesizing…' : 'Synthesize Brief'}</span>
                        {!userHasPro && <span className="synthesize-pro-tag">PRO</span>}
                    </button>}
                    <button
                        onClick={() => setShowAddModal(true)}
                        className="add-article-btn"
                        disabled={availableArticles.length === 0}
                    >
                        <FontAwesomeIcon icon={faPlus} />
                        Add Articles
                    </button>
                </div>
            </div>

            {synthesisResult && (
                <section className="collection-synthesis-panel" aria-label="Collection research brief">
                    <div className="collection-synthesis-panel__header">
                        <div className="collection-synthesis-panel__title">
                            <FontAwesomeIcon icon={faWandMagicSparkles} />
                            <span>Research Brief · {synthesisResult.articleCount} articles</span>
                        </div>
                        <div className="collection-synthesis-panel__controls">
                            <button type="button" onClick={handleCopySynthesis} className="synthesis-action-btn">
                                <FontAwesomeIcon icon={copiedSynthesis ? faCheck : faCopy} />
                                <span>{copiedSynthesis ? 'Copied' : 'Copy Markdown'}</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setSynthesisResult(null)}
                                className="synthesis-close-btn"
                                aria-label="Close synthesis brief"
                            >
                                <FontAwesomeIcon icon={faTimes} />
                            </button>
                        </div>
                    </div>
                    <div className="collection-synthesis-panel__body">
                        <ReactMarkdown>{synthesisResult.synthesis}</ReactMarkdown>
                    </div>
                    {synthesisResult.sources.length > 0 && (
                        <div className="collection-synthesis-panel__sources">
                            {synthesisResult.sources.map((src, idx) => (
                                <Link key={src.id} to={`/article/${src.id}`} className="synthesis-source-pill">
                                    <span>[{idx + 1}]</span> {src.title}
                                </Link>
                            ))}
                        </div>
                    )}
                </section>
            )}

            <motion.div
                className="articles-grid"
                layout
            >
                {articles.map((article) => (
                    <motion.div
                        key={article.id}
                        className="collection-article-wrapper"
                        layoutId={`article-${article.id}-full`}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{
                            duration: 0.5,
                            delay: articles.indexOf(article) * 0.1
                        }}
                    >
                        <ArticleCard
                            article={article}
                            onDelete={handleDelete}
                            onArchive={handleArchive}
                            onToggleBookmark={handleToggleBookmark}
                        />
                        <button
                            onClick={() => handleRemoveArticleFromCollection(article.id!)}
                            className="remove-from-collection-btn"
                            title="Remove from collection"
                        >
                            <FontAwesomeIcon icon={faTrash} />
                        </button>
                    </motion.div>
                ))}
            </motion.div>

            {articles.length === 0 && (
                <div className="empty-collection">
                    <h3>This collection is empty</h3>
                    <p>Add some articles to get started!</p>
                    <button onClick={() => setShowAddModal(true)} className="add-article-btn">
                        <FontAwesomeIcon icon={faPlus} />
                        Add Articles
                    </button>
                </div>
            )}

            {/* Add Articles Modal */}
            <AnimatePresence>
                {showAddModal && (
                    <motion.div
                        className="modal-overlay"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => setShowAddModal(false)}
                    >
                        <motion.div
                            className="modal-content add-articles-modal"
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.9 }}
                            onClick={(e) => e.stopPropagation()}
                        >
                            <h2>Add Articles to Collection</h2>
                            <div className="available-articles">
                                {availableArticles.length === 0 ? (
                                    <p>No additional articles available to add.</p>
                                ) : (
                                    availableArticles.map((article) => (
                                        <div key={article.id} className="article-option">
                                            <div className="article-info">
                                                <h4>{article.title}</h4>
                                                <p>{article.excerpt}</p>
                                            </div>
                                            <button
                                                onClick={() => {
                                                    handleAddArticleToCollection(article.id!);
                                                    setShowAddModal(false);
                                                }}
                                                className="add-btn"
                                            >
                                                Add
                                            </button>
                                        </div>
                                    ))
                                )}
                            </div>
                            <div className="modal-actions">
                                <button onClick={() => setShowAddModal(false)}>Close</button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            <ConfirmationDialog
                isOpen={removeConfirm.show}
                onConfirm={confirmRemoveArticle}
                onCancel={() => setRemoveConfirm({ show: false, articleId: '', articleTitle: '' })}
                title="Remove Article"
                message={`Remove "${removeConfirm.articleTitle}" from this collection?`}
                variant="warning"
            />

            <ConfirmationDialog
                isOpen={deleteConfirm.show}
                onConfirm={confirmDeleteArticle}
                onCancel={() => setDeleteConfirm({ show: false, articleId: '', articleTitle: '' })}
                title="Delete Article"
                message={`Are you sure you want to delete "${deleteConfirm.articleTitle}"? This will delete the article entirely.`}
                variant="danger"
            />
        </div>
    );
};

export default CollectionView;