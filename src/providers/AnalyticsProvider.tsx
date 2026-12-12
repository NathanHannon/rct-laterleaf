import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import posthog from 'posthog-js';
import { useAuth } from '../auth';

export default function AnalyticsProvider({ children }: { children: React.ReactNode }) {
    const location = useLocation();
    const { isSignedIn, userId, user } = useAuth();

    // Handle page views
    useEffect(() => {
        if (import.meta.env.VITE_PUBLIC_POSTHOG_KEY) {
            posthog.capture('$pageview');
        }
    }, [location.pathname, location.search]);

    // Handle user identification
    useEffect(() => {
        if (import.meta.env.VITE_PUBLIC_POSTHOG_KEY) {
            if (isSignedIn && userId) {
                posthog.identify(userId, {
                    email: user?.email,
                    name: user?.fullName ?? undefined,
                });
            } else if (!isSignedIn) {
                posthog.reset();
            }
        }
    }, [isSignedIn, userId, user]);

    return <>{children}</>;
}
