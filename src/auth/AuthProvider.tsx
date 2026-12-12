import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthKitProvider } from '@workos-inc/authkit-react';

interface AppAuthProviderProps {
    children: ReactNode;
}

const WORKOS_CLIENT_ID = import.meta.env.VITE_WORKOS_CLIENT_ID as string | undefined;
const WORKOS_API_HOSTNAME = import.meta.env.VITE_WORKOS_API_HOSTNAME as string | undefined;
const WORKOS_REDIRECT_URI = import.meta.env.VITE_WORKOS_REDIRECT_URI as string | undefined;

export function AppAuthProvider({ children }: AppAuthProviderProps) {
    const navigate = useNavigate();

    if (!WORKOS_CLIENT_ID) {
        throw new Error('Missing VITE_WORKOS_CLIENT_ID environment variable');
    }

    const redirectUri =
        WORKOS_REDIRECT_URI ||
        (typeof window !== 'undefined' ? window.location.origin : undefined);

    return (
        <AuthKitProvider
            clientId={WORKOS_CLIENT_ID}
            {...(WORKOS_API_HOSTNAME ? { apiHostname: WORKOS_API_HOSTNAME } : {})}
            {...(redirectUri ? { redirectUri } : {})}
            devMode={import.meta.env.DEV}
            onRedirectCallback={({ state }) => {
                // Validate state.returnTo against same-origin before navigating
                if (typeof state?.returnTo !== 'string') return;
                try {
                    const resolved = new URL(state.returnTo, window.location.origin);
                    if (resolved.origin === window.location.origin) {
                        navigate(`${resolved.pathname}${resolved.search}${resolved.hash}`, {
                            replace: true,
                        });
                    }
                } catch {
                    // Ignore malformed returnTo values
                }
            }}
        >
            {children}
        </AuthKitProvider>
    );
}
