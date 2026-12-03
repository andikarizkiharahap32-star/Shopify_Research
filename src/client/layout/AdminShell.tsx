import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowsClockwise,
  ChartBar,
  FadersHorizontal,
  GearSix,
  MagnifyingGlass,
  Sparkle,
} from '@phosphor-icons/react';
import {
  PolarisBellIcon,
  PolarisSearchIcon,
  PolarisStoreIcon,
  SearchDiscoveryAppIcon,
} from '../components/PolarisIcons';
import type { SyncStatusResponse } from '../../shared/types';

export type WorkspaceMode = 'admin' | 'storefront';
export type AdminTab = 'analytics' | 'filters' | 'merchandising' | 'recommendations' | 'sync';

interface Props {
  mode: WorkspaceMode;
  adminTab: AdminTab;
  shopDomain: string;
  orderCount: number;
  syncStatus: SyncStatusResponse | null;
  toastMessage: string | null;
  onModeChange: (mode: WorkspaceMode) => void;
  onAdminTabChange: (tab: AdminTab) => void;
  onTriggerSync: () => Promise<void>;
  onRefreshTelemetry: () => Promise<void>;
  onNotify: (msg: string) => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: AdminTab;
  label: string;
  hint: string;
  Icon: React.ComponentType<{ size?: number; weight?: 'regular' | 'bold' | 'duotone'; className?: string }>;
}> = [
  { id: 'analytics', label: 'Overview', hint: 'Search & conversion insights', Icon: ChartBar },
  { id: 'filters', label: 'Filters', hint: 'Facets, swatches & stock rules', Icon: FadersHorizontal },
  { id: 'merchandising', label: 'Search', hint: 'Product boosts & synonyms', Icon: MagnifyingGlass },
  { id: 'recommendations', label: 'Recommendations', hint: 'Complementary & related items', Icon: Sparkle },
  { id: 'sync', label: 'Settings', hint: 'Emisell sync, redirects & engine', Icon: GearSix },
];

export const AdminShell: React.FC<Props> = ({
  mode,
  adminTab,
  shopDomain,
  syncStatus,
  toastMessage,
  onModeChange,
  onAdminTabChange,
  onTriggerSync,
  onRefreshTelemetry,
  onNotify,
  children,
}) => {
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const topControlsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutsideClick = (e: MouseEvent) => {
      if (topControlsRef.current && !topControlsRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutsideClick);
    return () => document.removeEventListener('mousedown', onOutsideClick);
  }, []);

  const storeName = shopDomain.replace('.myshopify.com', '').replace(/-/g, ' ');
  const initials = storeName
    .split(' ')
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('')
    .slice(0, 2);

  const openAdminSection = (tab: AdminTab, message?: string) => {
    onModeChange('admin');
    onAdminTabChange(tab);
    if (message) onNotify(message);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FB] text-[#0F172A]">
      {/* Crisp Studio Top Bar (inspired by TextAtlas) */}
      <header className="h-14 px-5 sm:px-6 flex items-center justify-between gap-4 bg-white border-b border-[#E6E8EE] shrink-0 sticky top-0 z-30">
        <button
          type="button"
          onClick={() => openAdminSection('analytics')}
          className="flex items-center gap-2.5 text-left cursor-pointer shrink-0 group"
        >
          <span className="w-8 h-8 rounded-lg bg-[#2563EB] text-white flex items-center justify-center shrink-0">
            <SearchDiscoveryAppIcon size={18} className="shrink-0" />
          </span>
          <div className="leading-tight">
            <div className="text-[14px] font-bold tracking-tight text-[#0F172A] group-hover:text-[#2563EB] transition">
              Search &amp; Discovery
            </div>
            <div className="text-[11px] text-[#64748B] font-medium hidden sm:block">
              Storefront Intelligence
            </div>
          </div>
        </button>

        {/* Center Quick Storefront Search Trigger */}
        <button
          type="button"
          onClick={() => {
            onModeChange('storefront');
            onNotify('Switched to Live Storefront Predictive Search');
          }}
          className="hidden md:flex items-center justify-between w-full max-w-md h-9 px-3.5 rounded-lg bg-[#F8F9FB] border border-[#E2E8F0] hover:border-[#2563EB]/50 hover:bg-white text-[#64748B] text-[13px] font-normal transition cursor-pointer"
          title="Jump to Live Storefront Predictive Search"
        >
          <span className="inline-flex items-center gap-2.5">
            <PolarisSearchIcon size={15} className="text-[#94A3B8]" />
            <span>Test live storefront search...</span>
          </span>
          <span className="kbd-key">⌘ K</span>
        </button>

        {/* Right Controls & Interactive Popovers */}
        <div ref={topControlsRef} className="relative flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onModeChange(mode === 'storefront' ? 'admin' : 'storefront')}
            className={`h-9 px-3.5 rounded-lg text-[13px] font-semibold inline-flex items-center gap-2 whitespace-nowrap transition cursor-pointer ${
              mode === 'storefront'
                ? 'bg-[#0F172A] text-white hover:bg-[#1E293B]'
                : 'bg-[#2563EB] text-white hover:bg-[#1D4ED8] shadow-[0_1px_2px_rgba(37,99,235,0.2)]'
            }`}
          >
            <PolarisStoreIcon size={15} />
            <span>{mode === 'storefront' ? 'Back to Admin' : 'Try Live Storefront'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setNotifOpen((v) => !v);
              setProfileOpen(false);
            }}
            className={`w-9 h-9 rounded-lg border flex items-center justify-center transition cursor-pointer shrink-0 ${
              notifOpen
                ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#2563EB]'
                : 'bg-white border-[#E2E8F0] hover:bg-[#F8FAFC] text-[#475569]'
            }`}
            aria-label="Notifications"
          >
            <PolarisBellIcon size={15} />
          </button>

          <button
            type="button"
            onClick={() => {
              setProfileOpen((v) => !v);
              setNotifOpen(false);
            }}
            className="h-9 flex items-center gap-2 pl-3 pr-1.5 rounded-lg bg-white border border-[#E2E8F0] hover:bg-[#F8FAFC] text-[13px] shrink-0 transition cursor-pointer"
          >
            <span className="hidden lg:inline text-[#0F172A] capitalize font-medium whitespace-nowrap">
              {storeName}
            </span>
            <span className="w-6 h-6 rounded-md bg-[#0F172A] text-white font-semibold text-[11px] flex items-center justify-center shrink-0">
              {initials || 'AM'}
            </span>
          </button>

          {notifOpen && (
            <div className="absolute right-0 top-full mt-2 w-80 bg-white text-[#0F172A] border border-[#E6E8EE] rounded-xl shadow-[0_12px_32px_rgba(15,23,42,0.08)] z-50 overflow-hidden">
              <div className="px-4 py-3 border-b border-[#F1F5F9] flex items-center justify-between">
                <span className="text-xs font-semibold text-[#0F172A]">Recent Sync &amp; Webhooks</span>
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen(false);
                    openAdminSection('sync');
                  }}
                  className="polaris-link text-[11px] cursor-pointer"
                >
                  Open Settings
                </button>
              </div>
              <div className="divide-y divide-[#F1F5F9] max-h-64 overflow-y-auto">
                {(syncStatus?.recentWebhookEvents ?? []).slice(0, 5).map((ev) => (
                  <div key={ev.id} className="px-4 py-3 text-xs">
                    <div className="font-mono-tech font-semibold text-[#0F172A]">{ev.topic}</div>
                    <div className="text-[11px] text-[#64748B] mt-1 leading-relaxed">
                      {ev.summary}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {profileOpen && (
            <div className="absolute right-0 top-full mt-2 w-64 bg-white text-[#0F172A] border border-[#E6E8EE] rounded-xl shadow-[0_12px_32px_rgba(15,23,42,0.08)] z-50 p-2 text-xs space-y-1">
              <div className="px-3 py-2.5 border-b border-[#F1F5F9]">
                <div className="font-semibold text-[#0F172A] capitalize">{storeName}</div>
                <div className="text-[11px] text-[#64748B] mt-0.5">{shopDomain}</div>
                <div className="text-[11px] text-[#059669] font-medium mt-1">
                  Engine: {syncStatus?.engineProvider ?? 'embedded-hybrid'}
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  setProfileOpen(false);
                  await onRefreshTelemetry();
                  onNotify('Telemetry refreshed');
                }}
                className="w-full px-3 py-2 rounded-lg text-left hover:bg-[#F8FAFC] font-medium text-[#334155] cursor-pointer"
              >
                Refresh Telemetry
              </button>
              <button
                type="button"
                onClick={async () => {
                  setProfileOpen(false);
                  await onTriggerSync();
                }}
                className="w-full px-3 py-2 rounded-lg text-left hover:bg-[#F8FAFC] font-medium text-[#334155] cursor-pointer"
              >
                Run Full Catalog Sync
              </button>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  onModeChange('storefront');
                }}
                className="w-full px-3 py-2 rounded-lg text-left hover:bg-[#F8FAFC] font-medium text-[#334155] cursor-pointer"
              >
                Open Live Storefront
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Body: Focused Left App Rail + Main Workspace */}
      <div className="flex-1 flex min-h-0 bg-[#F8F9FB]">
        <aside className="hidden md:flex flex-col justify-between w-60 shrink-0 bg-white border-r border-[#E6E8EE] px-3.5 py-5 select-none md:sticky md:top-14 md:h-[calc(100vh-3.5rem)]">
          <div className="space-y-4">
            <div className="px-2.5 text-[11px] font-semibold text-[#64748B]">
              Search &amp; Discovery
            </div>
            <nav className="space-y-1">
              {NAV_ITEMS.map(({ id, label, hint, Icon }) => {
                const isActive = mode === 'admin' && adminTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => openAdminSection(id)}
                    className={`w-full text-left px-3 py-2.5 rounded-xl flex items-start gap-2.5 transition cursor-pointer ${
                      isActive
                        ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                        : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <Icon
                      size={18}
                      weight={isActive ? 'bold' : 'regular'}
                      className={`mt-0.5 shrink-0 ${
                        isActive ? 'text-[#2563EB]' : 'text-[#94A3B8]'
                      }`}
                    />
                    <div className="min-w-0">
                      <div
                        className={`text-[14px] leading-snug ${
                          isActive ? 'font-semibold text-[#1D4ED8]' : 'font-medium text-[#1E293B]'
                        }`}
                      >
                        {label}
                      </div>
                      <div
                        className={`text-[11px] mt-0.5 leading-tight ${
                          isActive ? 'text-[#3B82F6]' : 'text-[#64748B]'
                        }`}
                      >
                        {hint}
                      </div>
                    </div>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Calm Backend Health Summary Footer */}
          <div className="mt-6 p-3.5 rounded-xl bg-[#F8F9FB] border border-[#E6E8EE] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-[#475569]">Search Index</span>
              <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]">
                Synced
              </span>
            </div>
            <div className="text-[12px] text-[#0F172A] font-medium">
              {syncStatus
                ? `${syncStatus.indexedProducts} products · ${syncStatus.indexedVariants} SKUs`
                : 'Loading index...'}
            </div>
            <div className="flex items-center justify-between pt-1 border-t border-[#E6E8EE]">
              <span className="text-[11px] text-[#64748B] truncate">
                {syncStatus?.engineProvider ?? 'embedded-hybrid'}
              </span>
              <button
                type="button"
                onClick={onTriggerSync}
                className="text-[11px] font-medium text-[#2563EB] hover:text-[#1D4ED8] inline-flex items-center gap-1 cursor-pointer shrink-0"
                title="Run full catalog re-index"
              >
                <ArrowsClockwise size={12} weight="bold" />
                <span>Sync</span>
              </button>
            </div>
          </div>
        </aside>

        {/* Main Workspace Area */}
        <div className="flex-1 flex flex-col min-w-0 bg-[#F8F9FB]">
          {/* Mobile Quick Tabs */}
          <div className="md:hidden px-4 py-2.5 bg-white border-b border-[#E6E8EE] flex items-center gap-2 overflow-x-auto">
            {NAV_ITEMS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => openAdminSection(t.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                  mode === 'admin' && adminTab === t.id
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-[#F1F5F9] text-[#334155]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <main className="flex-1 overflow-y-auto px-5 sm:px-8 py-7 sm:py-8">
            <div className="w-full max-w-[1200px] mx-auto">{children}</div>
          </main>
        </div>
      </div>

      {/* Clean Bottom-Center Toast */}
      {toastMessage && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-lg bg-[#0F172A] text-white text-xs font-medium shadow-lg">
          {toastMessage}
        </div>
      )}
    </div>
  );
};
