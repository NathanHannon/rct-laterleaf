import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCheckCircle, faExclamationTriangle, faPlug, faSpinner } from '@fortawesome/free-solid-svg-icons';
import { apiUrl } from '../../../constants/api';
import { useAuth } from '../../../auth';
import './ExtensionAuthPage.scss';

type HandoffState = 'checking' | 'redirecting' | 'minting' | 'complete' | 'error';

export default function ExtensionAuthPage() {
    const { isLoaded, isSignedIn, getToken, signIn } = useAuth();
    const location = useLocation();
    const navigate = useNavigate();
    const isCompleteRoute = location.pathname.endsWith('/complete');

    const [state, setState] = useState<HandoffState>(isCompleteRoute ? 'complete' : 'checking');
    const [errorMessage, setErrorMessage] = useState<string>('');
    const startedRef = useRef(false);

    // Scrub one-time code from the URL hash shortly after the extension captures it
    useEffect(() => {
        if (!isCompleteRoute) return;
        setState('complete');
        if (window.location.hash.includes('code=')) {
            const timer = window.setTimeout(() => {
                window.history.replaceState({}, '', location.pathname);
            }, 2500);
            return () => window.clearTimeout(timer);
        }
    }, [isCompleteRoute, location.pathname]);

    useEffect(() => {
        if (isCompleteRoute || !isLoaded || startedRef.current) return;

        if (!isSignedIn) {
            startedRef.current = true;
            setState('redirecting');
            void signIn({ state: { returnTo: '/extension-auth' } }).catch((err) => {
                startedRef.current = false;
                setState('error');
                setErrorMessage((err as Error)?.message || 'Failed to launch sign-in.');
            });
            return;
        }

        startedRef.current = true;
        setState('minting');

        const mintExtensionCode = async () => {
            try {
                const token = await getToken();
                if (!token) {
                    throw new Error('Could not retrieve an active session token.');
                }

                const response = await fetch(apiUrl('/auth/extension/code'), {
                    method: 'POST',
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({ label: 'Browser Extension' }),
                });

                if (!response.ok) {
                    const text = await response.text().catch(() => '');
                    throw new Error(text || `Failed to authorize extension (${response.status}).`);
                }

                const data = (await response.json()) as { code?: string };
                if (!data?.code) {
                    throw new Error('Server did not return an authorization code.');
                }

                navigate(`/extension-auth/complete#code=${encodeURIComponent(data.code)}`, {
                    replace: true,
                });
            } catch (err) {
                console.error('Extension auth handoff failed:', err);
                setState('error');
                setErrorMessage((err as Error)?.message || 'Unable to connect the browser extension.');
            }
        };

        void mintExtensionCode();
    }, [isCompleteRoute, isLoaded, isSignedIn, getToken, signIn, navigate]);

    const handleRetry = () => {
        startedRef.current = false;
        setErrorMessage('');
        setState('checking');
        if (!isSignedIn) {
            void signIn({ state: { returnTo: '/extension-auth' } });
        } else {
            navigate('/extension-auth', { replace: true });
        }
    };

    return (
        <div className="extension-auth-page">
            <section className="extension-auth-card" aria-live="polite">
                <div className={`extension-auth-icon ${state === 'complete' ? 'is-success' : state === 'error' ? 'is-error' : ''}`}>
                    {state === 'complete' ? (
                        <FontAwesomeIcon icon={faCheckCircle} />
                    ) : state === 'error' ? (
                        <FontAwesomeIcon icon={faExclamationTriangle} />
                    ) : state === 'checking' || state === 'minting' || state === 'redirecting' ? (
                        <FontAwesomeIcon icon={faSpinner} spin />
                    ) : (
                        <FontAwesomeIcon icon={faPlug} />
                    )}
                </div>

                {state === 'checking' && (
                    <>
                        <h1>Connecting LaterLeaf Extension</h1>
                        <p>Checking your LaterLeaf session…</p>
                    </>
                )}

                {state === 'redirecting' && (
                    <>
                        <h1>Sign in to Connect Extension</h1>
                        <p>Redirecting you to sign in to LaterLeaf…</p>
                        <button
                            type="button"
                            className="extension-auth-button"
                            onClick={() => void signIn({ state: { returnTo: '/extension-auth' } })}
                        >
                            Continue to Sign In
                        </button>
                    </>
                )}

                {state === 'minting' && (
                    <>
                        <h1>Authorizing Extension</h1>
                        <p>Finalizing your secure browser extension connection…</p>
                    </>
                )}

                {state === 'complete' && (
                    <>
                        <h1>Extension Connected</h1>
                        <p>
                            Your LaterLeaf browser extension is signed in and ready. You can close this
                            tab or return to your library.
                        </p>
                        <div className="extension-auth-actions">
                            <button
                                type="button"
                                className="extension-auth-button"
                                onClick={() => navigate('/articles')}
                            >
                                Open Library
                            </button>
                        </div>
                    </>
                )}

                {state === 'error' && (
                    <>
                        <h1>Connection Failed</h1>
                        <p>{errorMessage || 'Something went wrong while connecting your browser extension.'}</p>
                        <div className="extension-auth-actions">
                            <button type="button" className="extension-auth-button" onClick={handleRetry}>
                                Try Again
                            </button>
                        </div>
                    </>
                )}
            </section>
        </div>
    );
}
