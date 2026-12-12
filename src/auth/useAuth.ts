import { useCallback, useMemo } from 'react';
import {
    useAuth as useWorkosAuth,
    type User as WorkosUser,
} from '@workos-inc/authkit-react';

export interface AppAuthUser {
    id: string;
    email: string;
    emailVerified: boolean;
    firstName: string | null;
    lastName: string | null;
    fullName: string | null;
    profilePictureUrl: string | null;
}

export function useAuth() {
    const workos = useWorkosAuth();

    const getToken = useCallback(
        async (options?: { forceRefresh?: boolean }): Promise<string | null> => {
            if (!workos.user) return null;
            try {
                const token = await workos.getAccessToken(options);
                return token ?? null;
            } catch {
                return null;
            }
        },
        [workos],
    );

    const user: AppAuthUser | null = useMemo(() => {
        if (!workos.user) return null;
        const u: WorkosUser = workos.user;
        const fullName =
            [u.firstName, u.lastName].filter(Boolean).join(' ').trim() || null;
        return {
            id: u.id,
            email: u.email,
            emailVerified: u.emailVerified,
            firstName: u.firstName,
            lastName: u.lastName,
            fullName,
            profilePictureUrl: u.profilePictureUrl,
        };
    }, [workos.user]);

    return {
        isLoaded: !workos.isLoading,
        isLoading: workos.isLoading,
        isSignedIn: Boolean(workos.user),
        userId: workos.user?.id ?? null,
        user,
        role: workos.role,
        roles: workos.roles,
        permissions: workos.permissions,
        featureFlags: workos.featureFlags,
        getToken,
        signIn: workos.signIn,
        signUp: workos.signUp,
        signOut: workos.signOut,
    };
}
