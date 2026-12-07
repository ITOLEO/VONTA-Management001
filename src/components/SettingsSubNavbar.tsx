import React from 'react';
import { motion } from 'motion/react';
import { Keyboard, SlidersHorizontal, Sparkles } from 'lucide-react';
import { motionTokens } from '../lib/motion-tokens';

export type SettingsSubNavTabId = 'main' | 'controls-workspace' | 'controls-general';

export interface SettingsSubNavbarProps {
  activeTab: SettingsSubNavTabId;
  onSelectTab: (tab: SettingsSubNavTabId) => void;
  mainTabLabel: string;
  mainTabIcon?: React.ReactNode;
  scopeBadge?: string;
}

export function SettingsSubNavbar({
  activeTab,
  onSelectTab,
  mainTabLabel,
  mainTabIcon,
  scopeBadge,
}: SettingsSubNavbarProps) {
  const tabs: Array<{
    id: SettingsSubNavTabId;
    label: string;
    icon: React.ReactNode;
    testId: string;
  }> = [
    {
      id: 'main',
      label: mainTabLabel,
      icon: mainTabIcon ?? <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />,
      testId: 'settings-subnav-main',
    },
    {
      id: 'controls-workspace',
      label: 'Controls · 3D Workspace',
      icon: <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />,
      testId: 'settings-subnav-controls-workspace',
    },
    {
      id: 'controls-general',
      label: 'Controls · Navigation & General',
      icon: <Keyboard className="h-3.5 w-3.5" aria-hidden="true" />,
      testId: 'settings-subnav-controls-general',
    },
  ];

  return (
    <div
      role="navigation"
      aria-label="Settings categories"
      data-testid="settings-sub-navbar"
      className="vonta-subnav w-full"
    >
      <div className="mx-auto flex h-[44px] w-full max-w-[1280px] items-center justify-between gap-4 overflow-x-auto px-4 sm:px-6 lg:px-8">
        <div role="tablist" aria-label="Settings views" className="flex h-full items-center gap-1">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={tab.testId}
                onClick={() => onSelectTab(tab.id)}
                className={`relative inline-flex h-full shrink-0 items-center gap-2 px-3.5 text-[13px] font-medium transition-colors ${
                  active
                    ? 'font-semibold text-[#1B2A4A]'
                    : 'text-[#4F5C67] hover:text-[#1B2A4A]'
                }`}
              >
                <span className={active ? 'text-[#A64011]' : 'text-[#4F5C67]'}>{tab.icon}</span>
                <span>{tab.label}</span>
                {active && (
                  <motion.span
                    layoutId="vonta-settings-subnav-underline"
                    transition={motionTokens.spring.snappy}
                    className="absolute right-2 bottom-0 left-2 h-[2px] rounded-full bg-[#D4652F]"
                  />
                )}
              </button>
            );
          })}
        </div>

        {scopeBadge && (
          <span className="hidden shrink-0 rounded-full border border-[#D9DEE2] bg-[#F4F3EF] px-2.5 py-0.5 text-[11px] font-medium text-[#4F5C67] md:inline-flex">
            {scopeBadge}
          </span>
        )}
      </div>
    </div>
  );
}

export default SettingsSubNavbar;
