import React, { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCog, faGem, faSignOutAlt } from '@fortawesome/free-solid-svg-icons';
import { useAuth } from '../../../auth';
import { useUserStatus } from '../../../hooks/useUserStatus';
import './UserMenu.scss';

function getInitials(fullName: string | null, email: string): string {
    if (fullName) {
        const parts = fullName.trim().split(/\s+/).filter(Boolean);
        if (parts.length >= 2) {
            return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
        }
        if (parts.length === 1) {
            return parts[0].slice(0, 2).toUpperCase();
        }
    }
    return email.slice(0, 2).toUpperCase() || 'LL';
}

const UserMenu: React.FC = () => {
    const { user, signOut } = useAuth();
    const { isPro } = useUserStatus();
    const popoverId = useId();
    const triggerRef = useRef<HTMLButtonElement>(null);
    const popoverRef = useRef<HTMLDivElement>(null);
    const [isOpen, setIsOpen] = useState(false);

    useEffect(() => {
        const popoverEl = popoverRef.current;
        if (!popoverEl) return;

        const positionFallback = () => {
            if (typeof CSS !== 'undefined' && CSS.supports('position-area: block-end')) {
                return;
            }
            const trigger = triggerRef.current;
            if (!trigger) return;
            const rect = trigger.getBoundingClientRect();
            const menuWidth = popoverEl.offsetWidth || 240;
            const gap = 8;
            const left = Math.max(12, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 12));
            const top = Math.min(rect.bottom + gap, window.innerHeight - (popoverEl.offsetHeight || 220) - 12);
            popoverEl.style.left = `${left}px`;
            popoverEl.style.top = `${Math.max(12, top)}px`;
        };

        const handleToggle = (event: Event) => {
            const toggleEvent = event as ToggleEvent;
            const nextOpen = toggleEvent.newState === 'open';
            setIsOpen(nextOpen);
            if (nextOpen) {
                requestAnimationFrame(positionFallback);
            }
        };

        popoverEl.addEventListener('toggle', handleToggle);
        return () => {
            popoverEl.removeEventListener('toggle', handleToggle);
        };
    }, []);

    if (!user) return null;

    const initials = getInitials(user.fullName, user.email);

    const closePopover = () => {
        const el = popoverRef.current as (HTMLDivElement & { hidePopover?: () => void }) | null;
        if (el?.hidePopover) {
            try {
                el.hidePopover();
            } catch {
                // Ignore if already closed
            }
        }
    };

    const handleSignOut = () => {
        closePopover();
        signOut({ returnTo: window.location.origin });
    };

    return (
        <div className="user-menu">
            <button
                ref={triggerRef}
                type="button"
                className="user-menu__trigger"
                aria-label="Account menu"
                aria-expanded={isOpen}
                aria-controls={popoverId}
                popoverTarget={popoverId}
                popoverTargetAction="toggle"
            >
                {user.profilePictureUrl ? (
                    <img
                        src={user.profilePictureUrl}
                        alt={user.fullName || user.email}
                        className="user-menu__avatar-img"
                        referrerPolicy="no-referrer"
                    />
                ) : (
                    <span className="user-menu__initials" aria-hidden="true">
                        {initials}
                    </span>
                )}
            </button>

            <div
                ref={popoverRef}
                id={popoverId}
                popover="auto"
                className="user-menu__panel"
            >
                <div className="user-menu__header">
                    <div className="user-menu__identity">
                        {user.fullName && (
                            <span className="user-menu__name">{user.fullName}</span>
                        )}
                        <span className="user-menu__email">{user.email}</span>
                    </div>
                    <span className={`user-menu__plan-badge ${isPro ? 'is-pro' : ''}`}>
                        {isPro ? 'Pro' : 'Free'}
                    </span>
                </div>

                <hr className="user-menu__divider" aria-hidden="true" />

                <div className="user-menu__actions">
                    <Link
                        to="/settings"
                        className="user-menu__item"
                        onClick={closePopover}
                    >
                        <FontAwesomeIcon icon={faCog} aria-hidden="true" />
                        <span>Settings</span>
                    </Link>

                    <Link
                        to="/pricing"
                        className="user-menu__item"
                        onClick={closePopover}
                    >
                        <FontAwesomeIcon icon={faGem} aria-hidden="true" />
                        <span>{isPro ? 'Manage Plan' : 'Upgrade to Pro'}</span>
                    </Link>
                </div>

                <hr className="user-menu__divider" aria-hidden="true" />

                <div className="user-menu__actions">
                    <button
                        type="button"
                        className="user-menu__item user-menu__item--danger"
                        onClick={handleSignOut}
                    >
                        <FontAwesomeIcon icon={faSignOutAlt} aria-hidden="true" />
                        <span>Sign Out</span>
                    </button>
                </div>
            </div>
        </div>
    );
};

export default UserMenu;
