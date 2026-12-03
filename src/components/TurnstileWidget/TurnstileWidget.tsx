import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { useTheme } from '../../hooks/useTheme';
import './TurnstileWidget.scss';

interface TurnstileRenderOptions {
    sitekey: string;
    action?: string;
    theme?: 'light' | 'dark' | 'auto';
    appearance?: 'always' | 'execute' | 'interaction-only';
    size?: 'normal' | 'compact' | 'flexible';
    callback?: (token: string) => void;
    'expired-callback'?: () => void;
    'error-callback'?: () => void;
}

interface TurnstileApi {
    render: (container: HTMLElement, options: TurnstileRenderOptions) => string;
    reset: (widgetId?: string) => void;
    remove: (widgetId?: string) => void;
}

declare global {
    interface Window {
        turnstile?: TurnstileApi;
    }
}

export interface TurnstileWidgetHandle {
    reset: () => void;
}

interface TurnstileWidgetProps {
    action: string;
    onTokenChange: (token: string | null) => void;
    size?: 'normal' | 'compact' | 'flexible';
    className?: string;
}

const DEFAULT_SITE_KEY = '0x4AAAAAAGelJQt0LxSJj-H2';

const TurnstileWidget = forwardRef<TurnstileWidgetHandle, TurnstileWidgetProps>(
    ({ action, onTokenChange, size = 'normal', className }, ref) => {
        const { activeAppearance } = useTheme();
        const containerRef = useRef<HTMLDivElement>(null);
        const widgetIdRef = useRef<string | null>(null);
        const onTokenChangeRef = useRef(onTokenChange);

        useEffect(() => {
            onTokenChangeRef.current = onTokenChange;
        }, [onTokenChange]);

        useImperativeHandle(ref, () => ({
            reset: () => {
                onTokenChangeRef.current(null);
                if (widgetIdRef.current && window.turnstile) {
                    window.turnstile.reset(widgetIdRef.current);
                }
            },
        }));

        useEffect(() => {
            const sitekey = (
                import.meta.env.VITE_CLOUDFLARE_TURNSTILE_SITE_KEY ||
                DEFAULT_SITE_KEY
            ).trim();
            if (!sitekey) return;

            let cancelled = false;
            let pollId: number | undefined;

            const renderWidget = () => {
                if (cancelled || !containerRef.current || !window.turnstile || widgetIdRef.current) {
                    return;
                }
                widgetIdRef.current = window.turnstile.render(containerRef.current, {
                    sitekey,
                    action,
                    theme: activeAppearance,
                    appearance: 'interaction-only',
                    size,
                    callback: (token: string) => {
                        if (!cancelled) {
                            onTokenChangeRef.current(token);
                        }
                    },
                    'expired-callback': () => {
                        if (!cancelled) {
                            onTokenChangeRef.current(null);
                        }
                    },
                    'error-callback': () => {
                        if (!cancelled) {
                            onTokenChangeRef.current(null);
                        }
                    },
                });
            };

            if (window.turnstile) {
                renderWidget();
            } else {
                pollId = window.setInterval(() => {
                    if (window.turnstile) {
                        window.clearInterval(pollId);
                        pollId = undefined;
                        renderWidget();
                    }
                }, 100);
            }

            return () => {
                cancelled = true;
                if (pollId !== undefined) {
                    window.clearInterval(pollId);
                }
                if (widgetIdRef.current && window.turnstile) {
                    window.turnstile.remove(widgetIdRef.current);
                }
                widgetIdRef.current = null;
                onTokenChangeRef.current(null);
            };
        }, [action, activeAppearance, size]);

        return (
            <div
                ref={containerRef}
                className={className ? `turnstile-widget-slot ${className}` : 'turnstile-widget-slot'}
            />
        );
    },
);

TurnstileWidget.displayName = 'TurnstileWidget';

export default TurnstileWidget;
