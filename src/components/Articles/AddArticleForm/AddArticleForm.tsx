import { apiUrl } from '../../../constants/api';
import React, { useMemo, useRef, useState } from 'react';
import { useAuth } from "@clerk/react";
import { useMutation } from '@tanstack/react-query';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faPlus, faSpinner, faPuzzlePiece, faClipboard, faXmark } from '@fortawesome/free-solid-svg-icons';
import { useToastContext } from '../../../context/toastContextUtils';
import { useApiErrorHandler } from '../../../hooks/useApiErrorHandler';
import { TIP_STORAGE_KEYS, hasSeenTip, markTipSeen, notificationTips } from '../../../constants/notificationTips';
import TurnstileWidget, { type TurnstileWidgetHandle } from '../../TurnstileWidget/TurnstileWidget';
import './AddArticleForm.scss';

const MAX_PASTED_BYTES = 65_536;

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

interface AddArticleFormProps {
    onArticleAdded: () => void;
}

const AddArticleForm: React.FC<AddArticleFormProps> = ({ onArticleAdded }) => {
    const { getToken } = useAuth();
    const { showSuccess, showWarning, showInfo } = useToastContext();
    const { handleApiError, handleGenericError } = useApiErrorHandler();
    const [inputMode, setInputMode] = useState<'url' | 'text'>('url');
    const [newLink, setNewLink] = useState('');
    const [pastedText, setPastedText] = useState('');
    const [pastedTitle, setPastedTitle] = useState('');
    const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
    const turnstileRef = useRef<TurnstileWidgetHandle>(null);

    const importMutation = useMutation({
        mutationFn: async ({ value, title, cfTurnstileResponse }: { value: string; title?: string; cfTurnstileResponse: string }) => {
            const token = await getToken();
            const isPastedText = inputMode === 'text';
            const response = await fetch(apiUrl(isPastedText ? '/articles/paste' : '/articles/import'), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(
                    isPastedText
                        ? { content: value, title, 'cf-turnstile-response': cfTurnstileResponse }
                        : { url: value, 'cf-turnstile-response': cfTurnstileResponse }
                )
            });

            if (!response.ok) {
                await handleApiError(response, 'Save Failed');
                return null;
            }

            return response.json();
        },
        onSuccess: (data) => {
            if (data === null) return; // Error was already handled
            setNewLink('');
            setPastedText('');
            setPastedTitle('');
            onArticleAdded();

            if (data.isPastedText) {
                showSuccess('Text saved!', 'Your text is ready to read and summarize.');
                return;
            }

            if (data.success === false) {
                showWarning(
                    'Saved Link Only',
                    `${notificationTips.extensionImport.message} We couldn\'t extract the content, so this article was saved as a link.`
                );
            } else {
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

    const submitCurrentInput = () => {
        const value = inputMode === 'url' ? newLink.trim() : pastedText.trim();
        if (!value || isImporting || !turnstileToken) return;
        if (inputMode === 'text' && pastedStats.isOverLimit) return;
        importMutation.mutate({
            value,
            title: inputMode === 'text' ? pastedTitle.trim() : undefined,
            cfTurnstileResponse: turnstileToken,
        });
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
        <div className="add-article-wrapper">
            <div className="add-article-mode" role="group" aria-label="What would you like to save?">
                <button type="button" className={inputMode === 'url' ? 'active' : ''} aria-pressed={inputMode === 'url'} onClick={() => setInputMode('url')}>Link</button>
                <button type="button" className={inputMode === 'text' ? 'active' : ''} aria-pressed={inputMode === 'text'} onClick={() => setInputMode('text')}>Copied text</button>
            </div>
            <label className="save-article-label" htmlFor={inputMode === 'url' ? 'save-article-url' : 'save-article-text'}>
                {inputMode === 'url' ? 'Save an article link' : 'Save copied text'}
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
            {inputMode === 'url' && <div className="extension-promo" id="save-article-help">
                <FontAwesomeIcon icon={faPuzzlePiece} />
                <span>
                    You can also save as you browse with the <strong>LaterLeaf browser extension.</strong>
                </span>
            </div>}
        </div>
    );
};

export default AddArticleForm;