import { apiUrl } from '../../../constants/api';
import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faGrip, faList, faShuffle, faClock, faLayerGroup } from '@fortawesome/free-solid-svg-icons';
import { useAuth } from '../../../auth';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearch } from '../../../hooks/searchHook';
import { useDebounce } from '../../../hooks/useDebounce';
import { useArticleActions } from '../../../hooks/useArticleActions';
import type { Article } from '../../../interfaces/article';
import ArticleCard from '../ArticleCard/ArticleCard';
import SortDropdown from '../SortDropdown/SortDropdown';
import ConfirmationDialog from '../../Common/ConfirmationDialog/ConfirmationDialog';
import LoadingSpinner from '../../Common/LoadingSpinner/LoadingSpinner';
import type { SortOption } from '../../../interfaces/sort';
import AddArticleForm from '../AddArticleForm/AddArticleForm';
import HighlightResurface from '../HighlightResurface/HighlightResurface';
import { sortArticles } from '../../../utils/sortUtils';
import { useToastContext } from '../../../context/toastContextUtils';
import { TIP_STORAGE_KEYS, getKeyboardShortcutLabel, hasSeenTip, markTipSeen, notificationTips } from '../../../constants/notificationTips';
import './ArticleList.scss';

type ReadingTimeFilter = 'all' | 'quick' | 'medium' | 'deep';
type ContentTypeFilter = 'all' | 'web' | 'pdf' | 'paste' | 'newsletter';

function getArticleSourceType(article: Article): Exclude<ContentTypeFilter, 'all'> {
    if (article.sourceType) return article.sourceType;
    if (article.url?.startsWith('pdf:') || article.siteName === 'PDF Document') return 'pdf';
    if (article.url?.startsWith('newsletter:')) return 'newsletter';
    if (article.isPastedText) return 'paste';
    return 'web';
}

function matchesContentType(article: Article, filter: ContentTypeFilter): boolean {
    if (filter === 'all') return true;
    return getArticleSourceType(article) === filter;
}

function estimateReadingTime(article: Article): number | null {
    if (typeof article.readingTime === 'number' && article.readingTime > 0) {
        return article.readingTime;
    }
    if (article.content) {
        const words = article.content.trim().split(/\s+/).filter(Boolean).length;
        if (words > 0) return Math.max(1, Math.round(words / 220));
    }
    return null;
}

function matchesTimeBudget(article: Article, filter: ReadingTimeFilter): boolean {
    if (filter === 'all') return true;
    const mins = estimateReadingTime(article);
    if (mins === null) return false;
    if (filter === 'quick') return mins <= 5;
    if (filter === 'medium') return mins > 5 && mins <= 15;
    return mins > 15;
}

const ArticleList = () => {
    const navigate = useNavigate();
    const { getToken, isLoaded, isSignedIn, userId } = useAuth();
    const { searchTerm, setSearchTerm, searchMode } = useSearch();
    const queryClient = useQueryClient();
    const debouncedSearchTerm = useDebounce(searchTerm, 400).trim();
    const isSearch = searchTerm.trim().length > 0;
    const isShortSearch = searchTerm.trim().length === 1;
    const isSearchSettling = searchTerm.trim() !== debouncedSearchTerm;
    const actionMutation = useArticleActions();
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [focusedIndex, setFocusedIndex] = useState<number>(-1);
    const cardRefs = useRef<(HTMLDivElement | null)[]>([]);

    const { data: articles = [], isLoading, isFetching, isError, refetch } = useQuery({
        queryKey: ['articles', 'library', userId, debouncedSearchTerm, searchMode],
        enabled: isLoaded && !!isSignedIn,
        queryFn: async ({ signal }) => {
            if (debouncedSearchTerm.length === 1) return [];
            const token = await getToken();
            const searching = debouncedSearchTerm.length >= 2;
            const url = searching
                ? apiUrl(`/search?q=${encodeURIComponent(debouncedSearchTerm)}&mode=${searchMode}`)
                : apiUrl('/articles');
            const response = await fetch(url, { signal, headers: { Authorization: `Bearer ${token}` } });
            if (!response.ok) throw new Error('Unable to load your library.');
            const data = await response.json();
            const results = searching ? data?.results : data;
            if (!Array.isArray(results)) throw new Error('Unexpected library response.');
            return results as Article[];
        },
    });

    const [sortBy, setSortBy] = useState<SortOption>(() => {
        const saved = localStorage.getItem('articleSortPreference');
        const valid: SortOption[] = ['newest-first', 'oldest-first', 'alphabetical', 'alphabetical-reverse', 'bookmarks-first'];
        return valid.includes(saved as SortOption) ? saved as SortOption : 'newest-first';
    });
    const [isSortDropdownOpen, setIsSortDropdownOpen] = useState(false);
    const [viewMode, setViewMode] = useState<'grid' | 'list'>(() => {
        const saved = localStorage.getItem('articleViewMode');
        return saved === 'list' ? 'list' : 'grid';
    });
    const [timeFilter, setTimeFilter] = useState<ReadingTimeFilter>('all');
    const [typeFilter, setTypeFilter] = useState<ContentTypeFilter>('all');
    const { showInfo } = useToastContext();

    const handleViewModeChange = (mode: 'grid' | 'list') => {
        setViewMode(mode);
        localStorage.setItem('articleViewMode', mode);
    };

    useEffect(() => {
        if (!isLoaded || !isSignedIn || hasSeenTip(TIP_STORAGE_KEYS.commandPalette)) return;
        const visitKey = 'laterleaf_visit_count';
        const visits = parseInt(localStorage.getItem(visitKey) || '0', 10) + 1;
        localStorage.setItem(visitKey, String(visits));
        if (visits >= 3) {
            showInfo(notificationTips.commandPalette.title, notificationTips.commandPalette.message(getKeyboardShortcutLabel()), 8000);
            markTipSeen(TIP_STORAGE_KEYS.commandPalette);
        }
    }, [isLoaded, isSignedIn, showInfo]);

    useEffect(() => {
        if (!isSortDropdownOpen) return;
        const handleOutside = (event: MouseEvent) => {
            if (!(event.target as Element).closest('.sort-dropdown')) setIsSortDropdownOpen(false);
        };
        const handleEscape = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setIsSortDropdownOpen(false);
        };
        document.addEventListener('mousedown', handleOutside);
        document.addEventListener('keydown', handleEscape);
        return () => {
            document.removeEventListener('mousedown', handleOutside);
            document.removeEventListener('keydown', handleEscape);
        };
    }, [isSortDropdownOpen]);

    const confirmDelete = () => {
        if (!deletingId || actionMutation.isPending) return;
        actionMutation.mutate({ articleId: deletingId, action: 'delete' }, { onSuccess: () => setDeletingId(null) });
    };

    const allActiveArticles = sortArticles(articles.filter(article => article.id && !article.isArchived), sortBy);
    const hasNewsletters = allActiveArticles.some(article => getArticleSourceType(article) === 'newsletter');
    const showNewsletterFilter = import.meta.env.VITE_NEWSLETTER_INBOX_ENABLED === 'true' || hasNewsletters;
    const typeCounts = allActiveArticles.reduce<Record<Exclude<ContentTypeFilter, 'all'>, number>>(
        (acc, article) => {
            const type = getArticleSourceType(article);
            acc[type] += 1;
            return acc;
        },
        { web: 0, pdf: 0, paste: 0, newsletter: 0 },
    );
    const sortedArticles = allActiveArticles.filter(
        article => matchesContentType(article, typeFilter) && matchesTimeBudget(article, timeFilter),
    );

    const handleSurpriseMe = () => {
        const pool = sortedArticles.length > 0 ? sortedArticles : allActiveArticles;
        if (pool.length === 0) return;
        const pick = pool[Math.floor(Math.random() * pool.length)];
        if (pick.isUrlOnly && pick.url) {
            window.open(pick.url, '_blank', 'noopener,noreferrer');
        } else if (pick.id) {
            navigate(`/article/${pick.id}`);
        }
    };

    // Keyboard-first library triage: j/k to navigate, b to bookmark, e to archive, Enter to open
    useEffect(() => {
        if (deletingId !== null || sortedArticles.length === 0) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.metaKey || e.ctrlKey || e.altKey) return;
            const target = e.target as HTMLElement | null;
            if (
                target &&
                (target.tagName === 'INPUT' ||
                    target.tagName === 'TEXTAREA' ||
                    target.tagName === 'SELECT' ||
                    target.isContentEditable)
            ) {
                return;
            }

            if (e.key === 'j' || e.key === 'ArrowDown') {
                e.preventDefault();
                setFocusedIndex((prev) => {
                    const next = Math.min(prev + 1, sortedArticles.length - 1);
                    cardRefs.current[next]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                    return next;
                });
            } else if (e.key === 'k' || e.key === 'ArrowUp') {
                e.preventDefault();
                setFocusedIndex((prev) => {
                    const next = prev <= 0 ? 0 : prev - 1;
                    cardRefs.current[next]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                    return next;
                });
            } else if (e.key === 'Escape' && focusedIndex >= 0) {
                setFocusedIndex(-1);
            } else if (focusedIndex >= 0 && focusedIndex < sortedArticles.length) {
                const current = sortedArticles[focusedIndex];
                if (!current?.id) return;

                if (e.key === 'b') {
                    e.preventDefault();
                    actionMutation.mutate({ articleId: current.id, action: 'bookmark' });
                } else if (e.key === 'e') {
                    e.preventDefault();
                    actionMutation.mutate({ articleId: current.id, action: 'archive' });
                } else if (e.key === 'Enter') {
                    e.preventDefault();
                    if (current.isUrlOnly && current.url) {
                        window.open(current.url, '_blank', 'noopener,noreferrer');
                    } else {
                        navigate(`/article/${current.id}`);
                    }
                }
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [sortedArticles, focusedIndex, deletingId, actionMutation, navigate]);

    if (!isLoaded) return <LoadingSpinner size="large" label="Loading your library..." />;
    if (!isSignedIn) return <p>Please sign in to see your library.</p>;

    const busy = isLoading || isSearchSettling;
    const canShowEmpty = !busy && !isError && sortedArticles.length === 0;

    return (
        <div className="article-list-container">
            <header className="list-header-premium">
                <div className="header-top">
                    <div className="header-left"><p className="library-eyebrow">A little space for a good read</p><h1 className="list-title">Your library</h1></div>
                    {!busy && sortedArticles.length > 0 && (
                        <div className="header-right">
                            <div className="view-mode-toggle" role="group" aria-label="Library view mode">
                                <button
                                    type="button"
                                    className={viewMode === 'grid' ? 'active' : ''}
                                    onClick={() => handleViewModeChange('grid')}
                                    aria-label="Grid view"
                                    aria-pressed={viewMode === 'grid'}
                                    title="Grid view"
                                >
                                    <FontAwesomeIcon icon={faGrip} />
                                </button>
                                <button
                                    type="button"
                                    className={viewMode === 'list' ? 'active' : ''}
                                    onClick={() => handleViewModeChange('list')}
                                    aria-label="Compact list view"
                                    aria-pressed={viewMode === 'list'}
                                    title="Compact list view"
                                >
                                    <FontAwesomeIcon icon={faList} />
                                </button>
                            </div>
                            <SortDropdown sortBy={sortBy} onSortChange={(value) => { setSortBy(value); localStorage.setItem('articleSortPreference', value); }} isOpen={isSortDropdownOpen} onToggle={() => setIsSortDropdownOpen(!isSortDropdownOpen)} />
                        </div>
                    )}
                </div>
                <p className="list-subtitle">Everything you saved, ready when you are.</p>
            </header>
            <AddArticleForm onArticleAdded={() => { void queryClient.invalidateQueries({ queryKey: ['articles'] }); }} />
            {!isSearch && <HighlightResurface />}
            {isError && <section className="library-state library-state--error" role="alert"><h2>{isSearch ? 'Search is taking a moment.' : 'We couldn’t load your library.'}</h2><p>Please check your connection and try again.</p><button onClick={() => { void refetch(); }} disabled={isFetching}>{isFetching ? 'Trying again…' : 'Try again'}</button></section>}
            {busy && <LoadingSpinner size="large" label={isSearch ? 'Searching your library...' : 'Loading your library...'} />}
            {!busy && isShortSearch && <section className="library-state" role="status"><h2>Keep typing to search.</h2><p>Enter at least two characters to find an article.</p><button onClick={() => setSearchTerm('')}>Back to your library</button></section>}
            {canShowEmpty && !isShortSearch && (isSearch
                ? <section className="library-state" role="status"><p className="library-eyebrow">No matches this time</p><h2>No articles found for “{debouncedSearchTerm}”.</h2><p>Try a title, an author, or a different word from the article.</p><button onClick={() => setSearchTerm('')}>Clear search</button></section>
                : <section className="library-state library-state--welcome"><span className="library-leaf" aria-hidden="true">❧</span><p className="library-eyebrow">Your reading starts here</p><h2>Start with something that caught your eye.</h2><p>Paste an article link above. Then open it for a quiet read, or start with the key points.</p><button onClick={() => document.getElementById('save-article-url')?.focus()}>Save your first article <span aria-hidden="true">↑</span></button><ol className="library-first-steps"><li><strong>01 / Save</strong><span>Give a good article a home.</span></li><li><strong>02 / Read</strong><span>Make a moment for the full story.</span></li><li><strong>03 / Return</strong><span>Favorite it or add it to a collection.</span></li></ol><Link to="/import">Already have a reading list? Import your articles</Link></section>
            )}
            {!busy && !isShortSearch && allActiveArticles.length > 0 && (
                <div className="time-budget-bar" role="group" aria-label="Filter library">
                    <div className="time-budget-pills" role="group" aria-label="Filter by content type">
                        <span className="time-budget-label">
                            <FontAwesomeIcon icon={faLayerGroup} />
                            <span>Type:</span>
                        </span>
                        {([
                            { id: 'all' as const, label: 'All', count: allActiveArticles.length },
                            { id: 'web' as const, label: 'Articles', count: typeCounts.web },
                            { id: 'pdf' as const, label: 'PDFs', count: typeCounts.pdf },
                            { id: 'paste' as const, label: 'Notes', count: typeCounts.paste },
                            ...(showNewsletterFilter
                                ? [{ id: 'newsletter' as const, label: 'Newsletters', count: typeCounts.newsletter }]
                                : []),
                        ]).map((pill) => (
                            <button
                                key={pill.id}
                                type="button"
                                className={`time-pill ${typeFilter === pill.id ? 'active' : ''}`}
                                aria-pressed={typeFilter === pill.id}
                                onClick={() => {
                                    setTypeFilter(pill.id);
                                    setFocusedIndex(-1);
                                }}
                            >
                                {pill.id === 'all' || pill.count === 0 ? pill.label : `${pill.label} (${pill.count})`}
                            </button>
                        ))}
                    </div>
                    <div className="time-budget-pills" role="group" aria-label="Filter by reading time">
                        <span className="time-budget-label">
                            <FontAwesomeIcon icon={faClock} />
                            <span>Time:</span>
                        </span>
                        {([
                            { id: 'all', label: 'All' },
                            { id: 'quick', label: 'Quick · ≤ 5m' },
                            { id: 'medium', label: 'Medium · 6–15m' },
                            { id: 'deep', label: 'Deep · 15m+' },
                        ] as const).map((pill) => (
                            <button
                                key={pill.id}
                                type="button"
                                className={`time-pill ${timeFilter === pill.id ? 'active' : ''}`}
                                aria-pressed={timeFilter === pill.id}
                                onClick={() => {
                                    setTimeFilter(pill.id);
                                    setFocusedIndex(-1);
                                }}
                            >
                                {pill.label}
                            </button>
                        ))}
                    </div>
                    <button
                        type="button"
                        className="surprise-me-btn"
                        onClick={handleSurpriseMe}
                        disabled={sortedArticles.length === 0}
                        title="Open a random item matching your current filters"
                    >
                        <FontAwesomeIcon icon={faShuffle} />
                        <span>Pick one for me</span>
                    </button>
                </div>
            )}
            {!busy && !isShortSearch && allActiveArticles.length > 0 && sortedArticles.length === 0 && (
                <section className="library-state" role="status">
                    <p className="library-eyebrow">No matches for these filters</p>
                    <h2>Nothing matches your current filters.</h2>
                    <p>Try a different type or reading time filter, or view your full library.</p>
                    <button onClick={() => { setTypeFilter('all'); setTimeFilter('all'); }}>Show all items</button>
                </section>
            )}
            {!busy && !isShortSearch && sortedArticles.length > 0 && <><p className="library-results" role="status">{sortedArticles.length} {isSearch ? (sortedArticles.length === 1 ? 'result' : 'results') : (sortedArticles.length === 1 ? 'article' : 'articles')}{isFetching ? ' · Updating…' : ''}<span className="keyboard-triage-hint" aria-hidden="true"> · j/k navigate · b bookmark · e archive</span></p><div className={`article-grid ${viewMode === 'list' ? 'article-grid--list' : ''}`}>{sortedArticles.map((article, index) => <div key={article.id} ref={(el) => { cardRefs.current[index] = el; }} className={`article-card-slot ${focusedIndex === index ? 'article-card-slot--focused' : ''}`}><ArticleCard article={article} onDelete={setDeletingId} onArchive={(articleId) => actionMutation.mutate({ articleId, action: 'archive' })} onToggleBookmark={(articleId) => actionMutation.mutate({ articleId, action: 'bookmark' })} isActionPending={actionMutation.isPending} /></div>)}</div></>}
            <ConfirmationDialog isOpen={deletingId !== null} title="Delete article?" message="This removes the article from your library. This action cannot be undone." confirmText={actionMutation.isPending ? 'Deleting…' : 'Delete article'} variant="danger" isPending={actionMutation.isPending} onConfirm={confirmDelete} onCancel={() => setDeletingId(null)} />
        </div>
    );
};

export default ArticleList;
