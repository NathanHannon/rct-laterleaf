import { apiUrl } from '../../../constants/api';
import React, { useMemo, useRef, useState } from 'react';
import { useAuth } from '../../../auth';
import { useMutation } from '@tanstack/react-query';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faPlus, faSpinner, faPuzzlePiece, faClipboard, faXmark, faFilePdf, faCloudArrowUp, faTriangleExclamation, faArrowUpRightFromSquare, faCircleInfo } from '@fortawesome/free-solid-svg-icons';
import { useToastContext } from '../../../context/toastContextUtils';
import { useApiErrorHandler } from '../../../hooks/useApiErrorHandler';
import { useUserStatus } from '../../../hooks/useUserStatus';
import { TIP_STORAGE_KEYS, hasSeenTip, markTipSeen, notificationTips } from '../../../constants/notificationTips';
import TurnstileWidget, { type TurnstileWidgetHandle } from '../../TurnstileWidget/TurnstileWidget';
import './AddArticleForm.scss';

const MAX_PASTED_BYTES = 65_536;
const MAX_PDF_BYTES = 15 * 1024 * 1024;

function looksLikeUrl(text: string): boolean {
    const trimmed = text.trim();
    if (!trimmed || /\s/.test(trimmed)) return false;
    return /^https?:\/\/.+/i.test(trimmed);
}

function deriveFallbackTitle(text: string): string {
    const firstLine = text
        .split(/\r?\n/)
        .map((line) => line.trim())
        .find(Boolean);
    if (!firstLine) return '';
    return firstLine.length > 72 ? `${firstLine.slice(0, 72).trimEnd()}…` : firstLine;
}

function formatHost(url?: string): string {
    if (!url) return '';
    try {
        return new URL(url).hostname.replace(/^www\./, '');
    } catch {
        return url;
    }
}

interface AddArticleFormProps {
    onArticleAdded: () => void;
    initialMode?: 'url' | 'text' | 'pdf';
    initialUrl?: string;
    initialText?: string;
    initialTitle?: string;
    replaceUserArticleId?: string;
    replacingUrl?: string;
    hideUrlMode?: boolean;
    embedded?: boolean;
    onSavedArticle?: (data: { id?: string; success?: boolean; userArticleId?: string }) => void;
}

interface FailedExtractionState {
    url: string;
    userArticleId?: string;
    message?: string;
}

const AddArticleForm: React.FC<AddArticleFormProps> = ({
    onArticleAdded,
    initialMode = 'url',
    initialUrl = '',
    initialText = '',
    initialTitle = '',
    replaceUserArticleId,
    replacingUrl,
    hideUrlMode = false,
    embedded = false,
    onSavedArticle,
}) => {
    const { getToken } = useAuth();
    const { aiEnabled } = useUserStatus();
    const { showSuccess, showWarning, showInfo } = useToastContext();
    const { handleApiError, handleGenericError } = useApiErrorHandler();
    const [inputMode, setInputMode] = useState<'url' | 'text' | 'pdf'>(
        hideUrlMode && initialMode === 'url' ? 'text' : initialMode
    );
    const [newLink, setNewLink] = useState(initialUrl);
    const [pastedText, setPastedText] = useState(initialText);
    const [pastedTitle, setPastedTitle] = useState(initialTitle);
    const [pdfFile, setPdfFile] = useState<File | null>(null);
    const [pdfTitle, setPdfTitle] = useState(initialTitle);
    const [indexForAi, setIndexForAi] = useState(true);
    const [isDraggingPdf, setIsDraggingPdf] = useState(false);
    const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
    const [failedExtraction, setFailedExtraction] = useState<FailedExtractionState | null>(null);
    const [inlineReplace, setInlineReplace] = useState<{ userArticleId: string; url: string } | null>(null);
    const turnstileRef = useRef<TurnstileWidgetHandle>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const activeReplaceId = replaceUserArticleId || inlineReplace?.userArticleId;
    const activeReplaceUrl = replacingUrl || inlineReplace?.url;

    const importMutation = useMutation({
        mutationFn: async ({
            mode,
            value,
            title,
            file,
            cfTurnstileResponse,
            replaceId,
        }: {
            mode: 'url' | 'text' | 'pdf';
            value?: string;
            title?: string;
            file?: File;
            cfTurnstileResponse: string;
            replaceId?: string;
        }) => {
            const token = await getToken();

            if (mode === 'pdf') {
                if (!file) return null;
                const formData = new FormData();
                formData.append('file', file);
                if (title) {
                    formData.append('title', title);
                }
                if (replaceId) {
                    formData.append('replaceUserArticleId', replaceId);
                }
                formData.append('indexForAi', String(aiEnabled && indexForAi));

                const response = await fetch(apiUrl('/articles/upload-pdf'), {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'x-turnstile-response': cfTurnstileResponse,
                    },
                    body: formData,
                });

                if (!response.ok) {
                    await handleApiError(response, 'PDF Upload Failed');
                    return null;
                }

                return { data: await response.json(), submittedUrl: value, wasReplace: Boolean(replaceId) };
            }

            const isPastedText = mode === 'text';
            const response = await fetch(apiUrl(isPastedText ? '/articles/paste' : '/articles/import'), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(
                    isPastedText
                        ? {
                            content: value,
                            title,
                            replaceUserArticleId: replaceId || undefined,
                            indexForAi: aiEnabled && indexForAi,
                            'cf-turnstile-response': cfTurnstileResponse,
                        }
                        : { url: value, 'cf-turnstile-response': cfTurnstileResponse }
                )
            });

            if (!response.ok) {
                await handleApiError(response, 'Save Failed');
                return null;
            }

            return { data: await response.json(), submittedUrl: value, wasReplace: Boolean(replaceId) };
        },
        onSuccess: (result) => {
            if (result === null) return; // Error was already handled
            const { data, submittedUrl, wasReplace } = result;
            setNewLink('');
            setPastedText('');
            setPastedTitle('');
            setPdfFile(null);
            setPdfTitle('');
            setInlineReplace(null);
            if (fileInputRef.current) {
                fileInputRef.current.value = '';
            }
            onArticleAdded();
            onSavedArticle?.(data);

            if (data.sourceType === 'pdf') {
                setFailedExtraction(null);
                showSuccess(
                    wasReplace ? 'Article updated with PDF!' : 'PDF saved!',
                    'Text extracted and ready in Clean Reader.'
                );
                return;
            }

            if (data.isPastedText) {
                setFailedExtraction(null);
                showSuccess(
                    wasReplace ? 'Article updated with pasted text!' : 'Text saved!',
                    'Your text is ready to read and summarize.'
                );
                return;
            }

            if (data.success === false) {
                setFailedExtraction({
                    url: submittedUrl || '',
                    userArticleId: data.userArticleId,
                    message: data.message,
                });
                showWarning(
                    'Saved Link Only',
                    "We couldn't extract the full text. You can paste the article text or upload a PDF below."
                );
            } else {
                setFailedExtraction(null);
                showSuccess('Article Saved!', 'The article has been successfully added to your list.');

                if (!hasSeenTip(TIP_STORAGE_KEYS.extensionImport)) {
                    showInfo(
                        notificationTips.extensionImport.title,
                        notificationTips.extensionImport.message,
                        8000,
                    );
                    markTipSeen(TIP_STORAGE_KEYS.extensionImport);
                }
            }
        },
        onError: (err) => {
            handleGenericError(err, 'Import Failed');
        },
        onSettled: () => {
            turnstileRef.current?.reset();
        },
    });

    const isImporting = importMutation.isPending;
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    const pastedStats = useMemo(() => {
        const bytes = new TextEncoder().encode(pastedText).length;
        const trimmed = pastedText.trim();
        const words = trimmed ? trimmed.split(/\s+/).length : 0;
        const readMinutes = words > 0 ? Math.max(1, Math.round(words / 220)) : 0;
        const fallbackTitle = deriveFallbackTitle(pastedText);
        return {
            bytes,
            words,
            readMinutes,
            fallbackTitle,
            isNearLimit: bytes > MAX_PASTED_BYTES * 0.75,
            isOverLimit: bytes > MAX_PASTED_BYTES,
        };
    }, [pastedText]);

    const handleSelectPdfFile = (file: File | null) => {
        if (!file) return;
        const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
        if (!isPdf) {
            showWarning('Invalid file', 'Please select a PDF (.pdf) document.');
            return;
        }
        if (file.size > MAX_PDF_BYTES) {
            showWarning('File too large', 'PDF files must be 15 MB or smaller.');
            return;
        }
        setPdfFile(file);
        if (!pdfTitle.trim()) {
            const derived = file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim();
            setPdfTitle(derived.slice(0, 120));
        }
    };

    const submitCurrentInput = () => {
        if (isImporting || !turnstileToken) return;
        if (inputMode === 'pdf') {
            if (!pdfFile) return;
            importMutation.mutate({
                mode: 'pdf',
                file: pdfFile,
                title: pdfTitle.trim() || undefined,
                cfTurnstileResponse: turnstileToken,
                replaceId: activeReplaceId,
            });
            return;
        }
        const value = inputMode === 'url' ? newLink.trim() : pastedText.trim();
        if (!value) return;
        if (inputMode === 'text' && pastedStats.isOverLimit) return;
        importMutation.mutate({
            mode: inputMode,
            value,
            title: inputMode === 'text' ? pastedTitle.trim() : undefined,
            cfTurnstileResponse: turnstileToken,
            replaceId: inputMode === 'text' ? activeReplaceId : undefined,
        });
    };

    const startFallbackFromFailure = (targetMode: 'text' | 'pdf') => {
        if (!failedExtraction) return;
        if (failedExtraction.userArticleId) {
            setInlineReplace({
                userArticleId: failedExtraction.userArticleId,
                url: failedExtraction.url,
            });
        }
        setFailedExtraction(null);
        setInputMode(targetMode);
        if (targetMode === 'text') {
            requestAnimationFrame(() => textareaRef.current?.focus());
        }
    };

    const handleImportArticle = (e: React.FormEvent) => {
        e.preventDefault();
        submitCurrentInput();
    };

    const handleUrlPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
        const pasted = e.clipboardData.getData('text');
        if (!pasted) return;
        if (!looksLikeUrl(pasted) && (pasted.includes('\n') || pasted.trim().length > 120)) {
            e.preventDefault();
            setPastedText(pasted);
            setInputMode('text');
            showInfo('Switched to Copied text', 'Looks like you pasted text instead of a link.');
            requestAnimationFrame(() => textareaRef.current?.focus());
        }
    };

    const handlePasteFromClipboard = async () => {
        try {
            const clip = await navigator.clipboard.readText();
            if (clip) {
                setPastedText(clip);
                textareaRef.current?.focus();
            }
        } catch {
            textareaRef.current?.focus();
            showInfo('Paste directly', 'Press Ctrl+V (or ⌘+V) inside the text box to paste.');
        }
    };

    const handleTextareaKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
            e.preventDefault();
            submitCurrentInput();
        }
    };

    return (
        <div className={`add-article-wrapper ${embedded ? 'is-embedded' : ''}`}>
            <div className="add-article-mode" role="group" aria-label="What would you like to save?">
                {!hideUrlMode && (
                    <button type="button" className={inputMode === 'url' ? 'active' : ''} aria-pressed={inputMode === 'url'} onClick={() => setInputMode('url')}>Link</button>
                )}
                <button type="button" className={inputMode === 'text' ? 'active' : ''} aria-pressed={inputMode === 'text'} onClick={() => setInputMode('text')}>Copied text</button>
                <button type="button" className={inputMode === 'pdf' ? 'active' : ''} aria-pressed={inputMode === 'pdf'} onClick={() => setInputMode('pdf')}>PDF</button>
            </div>
            {activeReplaceId && inputMode !== 'url' && (
                <div className="upgrade-context-pill">
                    <span>
                        Adding full text for <strong>{formatHost(activeReplaceUrl) || 'saved link'}</strong>
                    </span>
                    {!replaceUserArticleId && (
                        <button
                            type="button"
                            className="upgrade-context-clear"
                            onClick={() => setInlineReplace(null)}
                            aria-label="Save as a separate item instead"
                        >
                            <FontAwesomeIcon icon={faXmark} />
                        </button>
                    )}
                </div>
            )}
            <label className="save-article-label" htmlFor={inputMode === 'url' ? 'save-article-url' : inputMode === 'text' ? 'save-article-text' : 'save-article-pdf'}>
                {inputMode === 'url' ? 'Save an article link' : inputMode === 'text' ? 'Save copied text' : 'Upload a PDF document'}
            </label>
            <form className="add-article-form" onSubmit={handleImportArticle}>
                {inputMode === 'url' ? (
                    <div className="input-wrapper">
                        <input
                            id="save-article-url"
                            type="url"
                            required
                            autoComplete="url"
                            aria-describedby="save-article-help"
                            placeholder="Paste an article link…"
                            value={newLink}
                            onChange={(e) => setNewLink(e.target.value)}
                            onPaste={handleUrlPaste}
                            disabled={isImporting}
                        />
                        <button type="submit" className="save-link-button" disabled={!newLink.trim() || isImporting || !turnstileToken}>
                            {isImporting ? <FontAwesomeIcon icon={faSpinner} spin /> : <FontAwesomeIcon icon={faPlus} />}
                            <span>{isImporting ? 'Saving…' : 'Save'}</span>
                        </button>
                    </div>
                ) : inputMode === 'pdf' ? (
                    <div className="pasted-composer">
                        <input
                            id="save-pdf-title"
                            className="pasted-title-input"
                            type="text"
                            aria-label="Title (optional)"
                            maxLength={120}
                            placeholder="Title (optional — defaults to filename)"
                            value={pdfTitle}
                            onChange={(e) => setPdfTitle(e.target.value)}
                            disabled={isImporting}
                        />
                        <div
                            className={`pdf-dropzone ${isDraggingPdf ? 'is-dragging' : ''} ${pdfFile ? 'has-file' : ''}`}
                            onDragOver={(e) => {
                                e.preventDefault();
                                setIsDraggingPdf(true);
                            }}
                            onDragLeave={() => setIsDraggingPdf(false)}
                            onDrop={(e) => {
                                e.preventDefault();
                                setIsDraggingPdf(false);
                                const dropped = e.dataTransfer.files?.[0] || null;
                                handleSelectPdfFile(dropped);
                            }}
                            onClick={() => {
                                if (!isImporting) fileInputRef.current?.click();
                            }}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                                if ((e.key === 'Enter' || e.key === ' ') && !isImporting) {
                                    e.preventDefault();
                                    fileInputRef.current?.click();
                                }
                            }}
                        >
                            <input
                                ref={fileInputRef}
                                id="save-article-pdf"
                                type="file"
                                accept="application/pdf,.pdf"
                                style={{ display: 'none' }}
                                disabled={isImporting}
                                onChange={(e) => {
                                    handleSelectPdfFile(e.target.files?.[0] || null);
                                }}
                            />
                            {pdfFile ? (
                                <div className="pdf-selected">
                                    <FontAwesomeIcon icon={faFilePdf} className="pdf-icon" />
                                    <div className="pdf-selected-info">
                                        <strong>{pdfFile.name}</strong>
                                        <span>{(pdfFile.size / (1024 * 1024)).toFixed(2)} MB · Click to replace</span>
                                    </div>
                                </div>
                            ) : (
                                <div className="pdf-placeholder">
                                    <FontAwesomeIcon icon={faCloudArrowUp} className="pdf-icon" />
                                    <span>Drop a PDF here, or <strong>click to browse</strong></span>
                                    <small>Up to 15 MB · Text-based PDFs</small>
                                </div>
                            )}
                        </div>
                        <div className="pasted-text-footer">
                            <div className="pasted-meta">
                                {aiEnabled ? (
                                    <span className="ai-index-opt">
                                        <label>
                                            <input
                                                type="checkbox"
                                                checked={indexForAi}
                                                onChange={(e) => setIndexForAi(e.target.checked)}
                                                disabled={isImporting}
                                            />
                                            <span>Include in Concept Search</span>
                                        </label>
                                        <span
                                            className="ai-info-tooltip"
                                            tabIndex={0}
                                            aria-label="About Concept Search indexing"
                                        >
                                            <FontAwesomeIcon icon={faCircleInfo} />
                                            <span className="ai-info-tooltip__bubble" role="tooltip">
                                                Lets you find this document by meaning or topic, not just exact words. Processed via paid API and never used to train models. Uncheck to keep it out of cloud AI — exact keyword search still works.
                                            </span>
                                        </span>
                                    </span>
                                ) : (
                                    <span>Extracted into Clean Reader · Cloud AI is off</span>
                                )}
                            </div>
                            <div className="pasted-actions">
                                {(pdfFile || pdfTitle) && (
                                    <button
                                        type="button"
                                        className="pasted-secondary-button"
                                        onClick={() => {
                                            setPdfFile(null);
                                            setPdfTitle('');
                                            if (fileInputRef.current) fileInputRef.current.value = '';
                                        }}
                                        disabled={isImporting}
                                    >
                                        <FontAwesomeIcon icon={faXmark} />
                                        <span>Clear</span>
                                    </button>
                                )}
                                <button
                                    type="submit"
                                    className="save-link-button"
                                    disabled={!pdfFile || isImporting || !turnstileToken}
                                >
                                    {isImporting ? <FontAwesomeIcon icon={faSpinner} spin /> : <FontAwesomeIcon icon={faPlus} />}
                                    <span>{isImporting ? 'Uploading…' : 'Upload PDF'}</span>
                                </button>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className={`pasted-composer ${pastedStats.isOverLimit ? 'is-over-limit' : ''}`}>
                        <input
                            id="save-article-title"
                            className="pasted-title-input"
                            type="text"
                            aria-label="Title (optional)"
                            maxLength={120}
                            placeholder={
                                pastedStats.fallbackTitle
                                    ? `Title (auto: “${pastedStats.fallbackTitle}”)`
                                    : 'Title (optional — defaults to first line)'
                            }
                            value={pastedTitle}
                            onChange={(e) => setPastedTitle(e.target.value)}
                            disabled={isImporting}
                        />
                        <textarea
                            ref={textareaRef}
                            id="save-article-text"
                            className="pasted-text-input"
                            required
                            rows={6}
                            placeholder="Paste an article, newsletter, or notes here…"
                            value={pastedText}
                            onChange={(e) => setPastedText(e.target.value)}
                            onKeyDown={handleTextareaKeyDown}
                            disabled={isImporting}
                        />
                        <div className="pasted-text-footer">
                            <div className="pasted-meta">
                                {pastedStats.words > 0 ? (
                                    <span>
                                        {pastedStats.words.toLocaleString()} {pastedStats.words === 1 ? 'word' : 'words'} · ~{pastedStats.readMinutes} min read
                                    </span>
                                ) : (
                                    <span>Tip: press Ctrl/⌘ + Enter to save</span>
                                )}
                                {pastedStats.isNearLimit && (
                                    <span className={`pasted-limit ${pastedStats.isOverLimit ? 'over' : ''}`}>
                                        {Math.round(pastedStats.bytes / 1024)} / 64 KB
                                    </span>
                                )}
                                {aiEnabled ? (
                                    <span className="ai-index-opt" style={{ marginLeft: '8px' }}>
                                        <label>
                                            <input
                                                type="checkbox"
                                                checked={indexForAi}
                                                onChange={(e) => setIndexForAi(e.target.checked)}
                                                disabled={isImporting}
                                            />
                                            <span>Include in Concept Search</span>
                                        </label>
                                        <span
                                            className="ai-info-tooltip"
                                            tabIndex={0}
                                            aria-label="About Concept Search indexing"
                                        >
                                            <FontAwesomeIcon icon={faCircleInfo} />
                                            <span className="ai-info-tooltip__bubble" role="tooltip">
                                                Lets you find this note by meaning or topic, not just exact words. Processed via paid API and never used to train models. Uncheck to keep it out of cloud AI — exact keyword search still works.
                                            </span>
                                        </span>
                                    </span>
                                ) : (
                                    <span style={{ marginLeft: '8px', opacity: 0.8 }}>Cloud AI is off</span>
                                )}
                            </div>
                            <div className="pasted-actions">
                                {!pastedText && (
                                    <button
                                        type="button"
                                        className="pasted-secondary-button"
                                        onClick={() => { void handlePasteFromClipboard(); }}
                                        disabled={isImporting}
                                    >
                                        <FontAwesomeIcon icon={faClipboard} />
                                        <span>Paste</span>
                                    </button>
                                )}
                                {(pastedText || pastedTitle) && (
                                    <button
                                        type="button"
                                        className="pasted-secondary-button"
                                        onClick={() => {
                                            setPastedText('');
                                            setPastedTitle('');
                                            textareaRef.current?.focus();
                                        }}
                                        disabled={isImporting}
                                    >
                                        <FontAwesomeIcon icon={faXmark} />
                                        <span>Clear</span>
                                    </button>
                                )}
                                <button
                                    type="submit"
                                    className="save-link-button"
                                    disabled={!pastedText.trim() || pastedStats.isOverLimit || isImporting || !turnstileToken}
                                >
                                    {isImporting ? <FontAwesomeIcon icon={faSpinner} spin /> : <FontAwesomeIcon icon={faPlus} />}
                                    <span>{isImporting ? 'Saving…' : 'Save text'}</span>
                                </button>
                            </div>
                        </div>
                    </div>
                )}
                <TurnstileWidget
                    ref={turnstileRef}
                    action="article-import"
                    onTokenChange={setTurnstileToken}
                />
            </form>
            {failedExtraction && (
                <div className="extraction-fallback-banner" role="status">
                    <div className="extraction-fallback-header">
                        <div className="extraction-fallback-title">
                            <FontAwesomeIcon icon={faTriangleExclamation} />
                            <strong>Saved link only — couldn&apos;t extract full text</strong>
                        </div>
                        <button
                            type="button"
                            className="extraction-fallback-dismiss"
                            onClick={() => setFailedExtraction(null)}
                            aria-label="Dismiss fallback options"
                        >
                            <FontAwesomeIcon icon={faXmark} />
                        </button>
                    </div>
                    <p className="extraction-fallback-copy">
                        {failedExtraction.message || 'This page may require JavaScript, a login, or block automated readers.'}{' '}
                        Add the text or a PDF copy to unlock Clean Reader, highlights, and summaries:
                    </p>
                    <div className="extraction-fallback-actions">
                        <button
                            type="button"
                            className="fallback-action-btn primary"
                            onClick={() => startFallbackFromFailure('text')}
                        >
                            <FontAwesomeIcon icon={faClipboard} />
                            <span>Paste article text</span>
                        </button>
                        <button
                            type="button"
                            className="fallback-action-btn"
                            onClick={() => startFallbackFromFailure('pdf')}
                        >
                            <FontAwesomeIcon icon={faFilePdf} />
                            <span>Upload PDF</span>
                        </button>
                        {failedExtraction.url && (
                            <a
                                href={failedExtraction.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="fallback-action-btn subtle"
                            >
                                <FontAwesomeIcon icon={faArrowUpRightFromSquare} />
                                <span>Open original</span>
                            </a>
                        )}
                    </div>
                </div>
            )}
            {inputMode === 'url' && !failedExtraction && <div className="extension-promo" id="save-article-help">
                <FontAwesomeIcon icon={faPuzzlePiece} />
                <span>
                    Trouble with a paywalled or JS-heavy page? Use <strong>Copied text</strong> or <strong>PDF</strong>, or the <strong>LaterLeaf browser extension</strong> on desktop.
                </span>
            </div>}
        </div>
    );
};

export default AddArticleForm;