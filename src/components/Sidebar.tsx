import { useState } from 'react';
import {
  Check,
  Copy,
  FileCode2,
  KeyRound,
  LayoutDashboard,
  Link2,
  LogOut,
  Package,
  ScrollText,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { LauncherView } from '../types/launcher';
import { getAdminTokenInMemory } from '../lib/adminApi';

interface SidebarProps {
  activeView: LauncherView;
  onSelectView: (view: LauncherView) => void;
  isAdmin: boolean;
  setupRequired: boolean;
  onOpenAuthModal: () => void;
  onLockAdmin: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  modCount: number;
  fileCount: number;
  linkCount: number;
}

const NAV_ITEMS: { id: LauncherView; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'mods', label: 'Mod Manager', icon: Package },
  { id: 'files', label: 'Game Files', icon: FileCode2 },
  { id: 'links', label: 'Links & Mirrors', icon: Link2 },
  { id: 'notes', label: 'Patch Notes', icon: ScrollText },
];

export function Sidebar({
  activeView,
  onSelectView,
  isAdmin,
  setupRequired,
  onOpenAuthModal,
  onLockAdmin,
  mobileOpen,
  onCloseMobile,
  modCount,
  fileCount,
  linkCount,
}: SidebarProps) {
  const [copiedToken, setCopiedToken] = useState(false);

  const getCount = (id: LauncherView): number | null => {
    if (id === 'mods') return modCount;
    if (id === 'files') return fileCount;
    if (id === 'links') return linkCount;
    return null;
  };

  const handleCopyToken = async () => {
    const token = getAdminTokenInMemory();
    if (!token) return;
    try {
      await navigator.clipboard.writeText(token);
      setCopiedToken(true);
      setTimeout(() => setCopiedToken(false), 1800);
    } catch {
      setCopiedToken(false);
    }
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#101319] border-r border-[#232833]">
      <div className="h-16 px-5 flex items-center justify-between border-b border-[#232833] shrink-0">
        <button
          type="button"
          onClick={() => {
            onSelectView('dashboard');
            onCloseMobile();
          }}
          className="font-display text-xl font-bold tracking-wide text-[#F4F4F1] hover:text-amber-400 transition-colors whitespace-nowrap shrink-0 text-left"
        >
          Bharat Launcher
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-2 text-[#9AA3B2] hover:text-[#F4F4F1] rounded-md"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto scrollbar-subtle" aria-label="Main navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          const count = getCount(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectView(item.id);
                onCloseMobile();
              }}
              aria-current={active ? 'page' : undefined}
              className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-amber-500/12 text-amber-400'
                  : 'text-[#A2AAB7] hover:bg-[#191E27] hover:text-[#F4F4F1]'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {count !== null && (
                <span className="font-mono text-xs tabular-nums text-[#7C8594]">
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-[#232833] space-y-3 shrink-0">
        {isAdmin ? (
          <div className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>Admin Unlocked</span>
            </div>
            <p className="text-[11px] text-[#8E97A6] leading-snug">
              Token active in memory. You can deploy mods, edit game files, and change links.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleCopyToken}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium text-[#D0D5DE] bg-[#191E27] border border-[#29303D] rounded-md hover:bg-[#222834] transition-colors whitespace-nowrap"
              >
                {copiedToken ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedToken ? 'Copied' : 'Token'}
              </button>
              <button
                type="button"
                onClick={onLockAdmin}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium text-[#D0D5DE] bg-[#191E27] border border-[#29303D] rounded-md hover:bg-[#222834] transition-colors whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                Lock
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            <p className="text-xs text-[#8D96A5] leading-relaxed">
              {setupRequired
                ? 'Set your admin password to unlock mod deployment, game files, and link controls.'
                : 'Sign in with your admin password or token to edit game files, mods, and links.'}
            </p>
            <button
              type="button"
              onClick={() => {
                onCloseMobile();
                onOpenAuthModal();
              }}
              className="w-full flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-semibold text-[#0C0E12] bg-amber-500 rounded-md hover:bg-amber-400 transition-colors whitespace-nowrap"
            >
              <KeyRound className="w-3.5 h-3.5" />
              {setupRequired ? 'Set Admin Password' : 'Admin Login'}
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-60 shrink-0 h-screen sticky top-0">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <button
            type="button"
            aria-label="Dismiss navigation backdrop"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-black/70"
          />
          <aside className="relative z-10 w-64 max-w-[82vw] h-full">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
