import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { FolderKanban, LogIn, RotateCcw, Settings, User } from 'lucide-react';
import { useThemePreference } from '../utils/themePreference';
import { UserMenu, type UserMenuItem } from './UserMenu';

export interface ProfileMenuProps {
  mode: 'live' | 'demo';
  displayName: string;
  emailOrSubtitle: string;
  avatarUrl?: string | null;
  badgeText?: string;
  timezoneLabel?: string;
  accountPath: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSignOut?: () => void | Promise<unknown>;
  onResetDemo?: () => void;
  triggerTestId?: string;
}

/**
 * Shared top-bar profile menu powered by VONTA-styled UserMenu.
 * Replaces the legacy flat popover with the gliding highlight menu, inline segmented Theme switch,
 * iridescent gradient avatar sphere, and mobile swipeable bottom sheet while preserving VONTA colors.
 */
export function ProfileMenu({
  mode,
  displayName,
  emailOrSubtitle,
  avatarUrl,
  badgeText,
  accountPath,
  open,
  onOpenChange,
  onSignOut,
  onResetDemo,
  triggerTestId = 'profile-menu-trigger',
}: ProfileMenuProps) {
  const navigate = useNavigate();
  const { theme, setTheme } = useThemePreference();

  const planBadge = useMemo(() => {
    if (badgeText && badgeText.trim().length <= 16) {
      return badgeText.trim();
    }
    return mode === 'demo' ? 'Demo' : 'Member';
  }, [badgeText, mode]);

  const menuItems = useMemo<UserMenuItem[]>(() => {
    const baseItems: UserMenuItem[] = [
      {
        label: 'Profile',
        icon: <User size={16} strokeWidth={1.75} />,
        testId: 'menu-account-link',
        onSelect: () => navigate(accountPath),
      },
      {
        label: 'Settings',
        icon: <Settings size={16} strokeWidth={1.75} />,
        onSelect: () => navigate(accountPath),
      },
    ];

    if (mode === 'demo') {
      if (onResetDemo) {
        baseItems.push({
          label: 'Reset demo',
          icon: <RotateCcw size={16} strokeWidth={1.75} />,
          onSelect: onResetDemo,
        });
      } else {
        baseItems.push({
          label: 'Sign in',
          icon: <LogIn size={16} strokeWidth={1.75} />,
          onSelect: () => navigate('/auth/sign-in'),
        });
      }
    } else {
      baseItems.push({
        label: 'Projects',
        icon: <FolderKanban size={16} strokeWidth={1.75} />,
        onSelect: () => navigate('/projects'),
      });
    }

    return baseItems;
  }, [accountPath, mode, navigate, onResetDemo]);

  return (
    <UserMenu
      user={{
        name: displayName,
        email: emailOrSubtitle,
        plan: planBadge,
        avatarSrc: avatarUrl ?? undefined,
      }}
      showName
      align="end"
      showTheme
      theme={theme}
      onThemeChange={setTheme}
      items={menuItems}
      onSignOut={onSignOut ?? (() => navigate('/auth/sign-in'))}
      signOutLabel="Sign out"
      open={open}
      onOpenChange={onOpenChange}
      triggerTestId={triggerTestId}
      panelTestId="profile-menu-popover"
      themeTestIdPrefix="profile-theme"
      signOutTestId="menu-sign-out"
    />
  );
}
