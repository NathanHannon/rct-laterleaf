import { apiUrl } from '../constants/api';
import { createContext, useCallback, type ReactNode } from 'react';
import { useAuth } from "@clerk/react";
import { useQuery, useQueryClient } from '@tanstack/react-query';

export type SubscriptionStatus = 'inactive' | 'active' | 'canceled' | 'past_due' | 'unpaid';

interface UserStatusContextType {
    internalUserId: string | null;
    isPro: boolean;
    subscriptionStatus: SubscriptionStatus;
    hasManagedSubscription: boolean;
    aiEnabled: boolean;
    isLoading: boolean;
    setAiEnabled: (enabled: boolean) => Promise<void>;
}

export const USER_STATUS_QUERY_KEY = ['user', 'status'] as const;

type GetTokenFn = () => Promise<string | null>;

export const fetchUserStatus = async (getToken: GetTokenFn) => {
    const token = await getToken();

    if (!token) {
        throw new Error('Missing auth token');
    }

    const response = await fetch(apiUrl('/users/me'), {
        headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
        throw new Error('Failed to fetch user status');
    }

    return response.json();
};

export const UserStatusContext = createContext<UserStatusContextType | undefined>(undefined);

export const UserStatusProvider = ({ children }: { children: ReactNode }) => {
    const { getToken, isSignedIn } = useAuth();
    const queryClient = useQueryClient();

    const { data, isLoading } = useQuery({
        queryKey: USER_STATUS_QUERY_KEY,
        queryFn: () => fetchUserStatus(getToken),
        enabled: !!isSignedIn,
        staleTime: 0,
        refetchOnMount: 'always',
        refetchOnWindowFocus: true,
    });

    const internalUserId: string | null = data?.user?.id ?? null;
    const isPro = data?.hasProAccess ?? false;
    const subscriptionStatus: SubscriptionStatus = data?.user?.subscriptionStatus ?? 'inactive';
    const hasManagedSubscription =
        subscriptionStatus === 'active' ||
        subscriptionStatus === 'canceled' ||
        subscriptionStatus === 'past_due';
    const aiEnabled = data?.user?.aiEnabled !== false;

    const setAiEnabled = useCallback(async (enabled: boolean) => {
        const token = await getToken();
        if (!token) {
            throw new Error('Missing auth token');
        }

        const response = await fetch(apiUrl('/users/me/preferences'), {
            method: 'PATCH',
            headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ aiEnabled: enabled }),
        });

        if (!response.ok) {
            throw new Error('Failed to update AI preference');
        }

        queryClient.setQueryData(USER_STATUS_QUERY_KEY, (prev: Record<string, unknown> | undefined) => {
            if (!prev) return prev;
            const prevUser = (prev.user as Record<string, unknown> | undefined) ?? {};
            return {
                ...prev,
                user: {
                    ...prevUser,
                    aiEnabled: enabled,
                },
            };
        });

        await queryClient.invalidateQueries({ queryKey: USER_STATUS_QUERY_KEY });
    }, [getToken, queryClient]);

    return (
        <UserStatusContext.Provider
            value={{
                internalUserId,
                isPro,
                subscriptionStatus,
                hasManagedSubscription,
                aiEnabled,
                isLoading,
                setAiEnabled,
            }}
        >
            {children}
        </UserStatusContext.Provider>
    );
};