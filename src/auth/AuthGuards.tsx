import type { ReactNode } from 'react';
import { useAuth } from './useAuth';

export function SignedIn({ children }: { children: ReactNode }) {
    const { isLoaded, isSignedIn } = useAuth();
    if (!isLoaded || !isSignedIn) return null;
    return <>{children}</>;
}

export function SignedOut({ children }: { children: ReactNode }) {
    const { isLoaded, isSignedIn } = useAuth();
    if (!isLoaded || isSignedIn) return null;
    return <>{children}</>;
}
