import { apiUrl } from '../../../constants/api';
import { useState, useRef } from 'react';
import { useAuth } from '../../../auth';
import { motion, AnimatePresence } from 'motion/react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faFileImport,
    faCloudArrowUp,
    faSpinner,
    faCheck,
    faXmark,
    faCircleExclamation,
    faStop,
} from '@fortawesome/free-solid-svg-icons';
import './ImportPage.scss';

interface ParsedBookmark {
    url: string;
    title?: string;
    tags?: string[];
    dateAdded?: string;
}

type ImportStatus = 'idle' | 'parsing' | 'parsed' | 'importing';

interface ImportResult {
    url: string;
    title?: string;
    status: 'pending' | 'success' | 'duplicate' | 'error';
    message?: string;
}

function safeHostname(url: string): string {
    try {
        return new URL(url).hostname;
    } catch {
        return url;
    }
}

const ImportPage = () => {
    const { getToken } = useAuth();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const cancelRef = useRef(false);

    const [status, setStatus] = useState<ImportStatus>('idle');
    const [isDragging, setIsDragging] = useState(false);
    const [source, setSource] = useState('');
    const [bookmarks, setBookmarks] = useState<ParsedBookmark[]>([]);
    const [results, setResults] = useState<ImportResult[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [importProgress, setImportProgress] = useState({ done: 0, total: 0 });
    const [wasCancelled, setWasCancelled] = useState(false);

    const detectFormat = (filename: string, content: string): 'html' | 'csv' | 'json' => {
        const ext = filename.split('.').pop()?.toLowerCase();
        if (ext === 'csv') return 'csv';
        if (ext === 'json') return 'json';
        if (ext === 'html' || ext === 'htm') return 'html';
        const trimmed = content.trimStart();
        if (trimmed.startsWith('{') || trimmed.startsWith('[')) return 'json';
        if (trimmed.startsWith('<!') || trimmed.startsWith('<')) return 'html';
        return 'csv';
    };

    const processFile = async (file: File) => {
        setError(null);
        setStatus('parsing');
        setResults([]);
        setWasCancelled(false);

        try {
            const content = await file.text();
            const format = detectFormat(file.name, content);

            const token = await getToken();
            const res = await fetch(apiUrl('/import/parse'), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`,
                },
                body: JSON.stringify({ content, format }),
            });

            if (!res.ok) {
                const errData = await res.json().catch(() => ({ message: res.statusText }));
                throw new Error(errData.message || errData.error?.message || 'Failed to parse file');
            }

            const data = await res.json();
            if (!data.bookmarks?.length) {
                throw new Error('No valid web links were found in this file.');
            }
            setBookmarks(data.bookmarks);
            setSource(data.source);
            setStatus('parsed');
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to parse file');
            setStatus('idle');
        }

        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        await processFile(file);
    };

    const handleStartImport = async () => {
        cancelRef.current = false;
        setWasCancelled(false);
        setStatus('importing');
        setImportProgress({ done: 0, total: bookmarks.length });
        setResults(bookmarks.map((b) => ({
            url: b.url,
            title: b.title,
            status: 'pending',
        })));

        for (let i = 0; i < bookmarks.length; i++) {
            if (cancelRef.current) {
                setWasCancelled(true);
                break;
            }

            const bookmark = bookmarks[i];
            try {
                const token = await getToken();
                const res = await fetch(apiUrl('/import/item'), {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`,
                    },
                    body: JSON.stringify({ url: bookmark.url, title: bookmark.title }),
                });

                if (res.ok) {
                    const data = await res.json();
                    if (data.status === 'duplicate') {
                        setResults((prev) => prev.map((r, idx) =>
                            idx === i ? { ...r, status: 'duplicate', message: 'Already in library' } : r
                        ));
                    } else if (data.status === 'link_only') {
                        setResults((prev) => prev.map((r, idx) =>
                            idx === i ? { ...r, status: 'success', message: 'Saved as link' } : r
                        ));
                    } else {
                        setResults((prev) => prev.map((r, idx) =>
                            idx === i ? { ...r, status: 'success' } : r
                        ));
                    }
                } else {
                    const errData = await res.json().catch(() => ({ message: 'Import failed' }));
                    setResults((prev) => prev.map((r, idx) =>
                        idx === i ? { ...r, status: 'error', message: errData.message || errData.error?.message || 'Failed' } : r
                    ));
                }
            } catch {
                setResults((prev) => prev.map((r, idx) =>
                    idx === i ? { ...r, status: 'error', message: 'Network error' } : r
                ));
            }

            setImportProgress({ done: i + 1, total: bookmarks.length });

            if (i < bookmarks.length - 1 && !cancelRef.current) {
                await new Promise((r) => setTimeout(r, 450));
            }
        }
    };

    const successCount = results.filter((r) => r.status === 'success').length;
    const duplicateCount = results.filter((r) => r.status === 'duplicate').length;
    const errorCount = results.filter((r) => r.status === 'error').length;
    const isFinished = importProgress.done === importProgress.total || wasCancelled;

    return (
        <div className="import-page">
            <div className="page-container">
                <motion.header
                    className="premium-header"
                    initial={{ opacity: 0, y: -20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.8, ease: [0.23, 1, 0.32, 1] }}
                >
                    <div className="header-eyebrow">Data &amp; Portability</div>
                    <h1 className="header-title">Import Articles</h1>
                    <p className="header-subtitle">
                        Bring your saved library from Pocket, Omnivore, Instapaper, Readwise Reader, or browser bookmarks in one click
                    </p>
                    <div className="header-mesh"></div>
                </motion.header>

                <AnimatePresence mode="wait">
                    {status === 'idle' && (
                        <motion.div
                            key="upload"
                            className="upload-section"
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -10 }}
                        >
                            <div
                                className={`upload-zone ${isDragging ? 'is-dragging' : ''}`}
                                onClick={() => fileInputRef.current?.click()}
                                onDragOver={(e) => {
                                    e.preventDefault();
                                    setIsDragging(true);
                                }}
                                onDragLeave={() => setIsDragging(false)}
                                onDrop={(e) => {
                                    e.preventDefault();
                                    setIsDragging(false);
                                    const dropped = e.dataTransfer.files?.[0];
                                    if (dropped) void processFile(dropped);
                                }}
                            >
                                <FontAwesomeIcon icon={faCloudArrowUp} className="upload-icon" />
                                <p className="upload-title">Drop your export file or click to browse</p>
                                <p className="upload-formats">Supports HTML, CSV, and JSON exports (auto-detected)</p>
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept=".html,.htm,.csv,.json"
                                    onChange={handleFileUpload}
                                    hidden
                                />
                            </div>

                            <div className="source-cards">
                                <div className="source-card">
                                    <h3>Pocket</h3>
                                    <p>Upload your Pocket HTML or CSV export (tags &amp; timestamps preserved)</p>
                                </div>
                                <div className="source-card">
                                    <h3>Omnivore</h3>
                                    <p>Upload your Omnivore JSON or CSV export (labels preserved)</p>
                                </div>
                                <div className="source-card">
                                    <h3>Instapaper &amp; Readwise</h3>
                                    <p>Settings → Export → Download CSV or HTML</p>
                                </div>
                                <div className="source-card">
                                    <h3>Browser Bookmarks</h3>
                                    <p>Export bookmarks as HTML from Chrome, Firefox, Arc, or Safari</p>
                                </div>
                            </div>

                            {error && (
                                <div className="error-banner">
                                    <FontAwesomeIcon icon={faCircleExclamation} />
                                    {error}
                                </div>
                            )}
                        </motion.div>
                    )}

                    {status === 'parsing' && (
                        <motion.div
                            key="parsing"
                            className="parsing-section"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                        >
                            <FontAwesomeIcon icon={faSpinner} spin className="parsing-spinner" />
                            <p>Parsing your export file...</p>
                        </motion.div>
                    )}

                    {status === 'parsed' && (
                        <motion.div
                            key="parsed"
                            className="parsed-section"
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                        >
                            <div className="parsed-summary">
                                <FontAwesomeIcon icon={faFileImport} className="summary-icon" />
                                <div>
                                    <h2>Found {bookmarks.length} articles from {source}</h2>
                                    <p>Already-saved links are skipped automatically; unreachable pages are kept as link-only bookmarks.</p>
                                </div>
                            </div>

                            <div className="bookmark-preview">
                                {bookmarks.slice(0, 10).map((b, i) => (
                                    <div key={i} className="bookmark-row">
                                        <span className="bookmark-title">{b.title || b.url}</span>
                                        <span className="bookmark-url">{safeHostname(b.url)}</span>
                                    </div>
                                ))}
                                {bookmarks.length > 10 && (
                                    <div className="bookmark-more">
                                        +{bookmarks.length - 10} more articles
                                    </div>
                                )}
                            </div>

                            <div className="parsed-actions">
                                <button className="btn-secondary" onClick={() => { setStatus('idle'); setBookmarks([]); }}>
                                    Cancel
                                </button>
                                <button className="btn-primary" onClick={() => { void handleStartImport(); }}>
                                    <FontAwesomeIcon icon={faFileImport} />
                                    Import {bookmarks.length} Articles
                                </button>
                            </div>
                        </motion.div>
                    )}

                    {status === 'importing' && (
                        <motion.div
                            key="importing"
                            className="importing-section"
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                        >
                            <div className="progress-header">
                                <h2>{isFinished ? (wasCancelled ? 'Import Stopped' : 'Import Complete') : 'Importing articles...'}</h2>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                    <span className="progress-count">
                                        {importProgress.done} / {importProgress.total}
                                    </span>
                                    {!isFinished && (
                                        <button
                                            type="button"
                                            className="btn-secondary"
                                            onClick={() => { cancelRef.current = true; }}
                                            style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                                        >
                                            <FontAwesomeIcon icon={faStop} /> Stop
                                        </button>
                                    )}
                                </div>
                            </div>

                            <div className="progress-bar-track">
                                <motion.div
                                    className="progress-bar-fill"
                                    animate={{ width: `${importProgress.total ? (importProgress.done / importProgress.total) * 100 : 0}%` }}
                                    transition={{ duration: 0.3 }}
                                />
                            </div>

                            {isFinished && (
                                <div className="import-complete">
                                    <h3>{wasCancelled ? 'Import Stopped' : 'Import Complete'}</h3>
                                    <p>
                                        <strong>{successCount}</strong> imported
                                        {duplicateCount > 0 && <>, <strong>{duplicateCount}</strong> already in library</>}
                                        {errorCount > 0 && <>, <strong>{errorCount}</strong> failed</>}
                                    </p>
                                    <button className="btn-primary" onClick={() => { setStatus('idle'); setBookmarks([]); setResults([]); }}>
                                        Import More
                                    </button>
                                </div>
                            )}

                            <div className="results-list">
                                {results.map((r, i) => (
                                    <div key={i} className={`result-row ${r.status}`}>
                                        <span className="result-icon">
                                            {r.status === 'pending' && <FontAwesomeIcon icon={faSpinner} spin />}
                                            {(r.status === 'success' || r.status === 'duplicate') && <FontAwesomeIcon icon={faCheck} />}
                                            {r.status === 'error' && <FontAwesomeIcon icon={faXmark} />}
                                        </span>
                                        <span className="result-title">{r.title || r.url}</span>
                                        {r.message && <span className="result-message">{r.message}</span>}
                                    </div>
                                ))}
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </div>
    );
};

export default ImportPage;
