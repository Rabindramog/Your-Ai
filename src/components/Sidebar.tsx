import {
  CreditCard,
  Film,
  FolderOpen,
  Image as ImageIcon,
  Lock,
  MessageSquare,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { getPlanById, SHOWCASE_PRESETS } from '../data/plans';
import type { ChatThread, PlanId, UsageMetrics, WorkspaceTab } from '../types';

interface SidebarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  threads: ChatThread[];
  activeThreadId: string;
  onSelectThread: (id: string) => void;
  onNewChat: () => void;
  onDeleteThread: (id: string) => void;
  planId: PlanId;
  customerName: string;
  usage: UsageMetrics;
  onOpenUpgrade: (recommended?: PlanId) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  activeTab,
  onSelectTab,
  threads,
  activeThreadId,
  onSelectThread,
  onNewChat,
  onDeleteThread,
  planId,
  customerName,
  usage,
  onOpenUpgrade,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const plan = getPlanById(planId);

  const navItems: Array<{
    id: WorkspaceTab;
    label: string;
    icon: typeof MessageSquare;
    locked?: boolean;
    requiredPlan?: string;
  }> = [
    { id: 'chat', label: 'Chat AI', icon: MessageSquare },
    {
      id: 'image',
      label: 'Image Studio',
      icon: ImageIcon,
      locked: planId === 'free',
      requiredPlan: 'Plus',
    },
    {
      id: 'video',
      label: 'Video Studio',
      icon: Film,
      locked: planId !== 'pro',
      requiredPlan: 'Pro',
    },
    { id: 'library', label: 'Media Library', icon: FolderOpen },
    { id: 'billing', label: 'Plans & Billing', icon: CreditCard },
  ];

  const handleNavClick = (tab: WorkspaceTab) => {
    onSelectTab(tab);
    onCloseMobile();
  };

  const sidebarContent = (
    <aside className="flex flex-col h-full w-[264px] bg-white dark:bg-[#0F141E] border-r border-slate-200 dark:border-slate-800/90 select-none">
      {/* Brand + New Chat */}
      <div className="p-4 border-b border-slate-200 dark:border-slate-800/80 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-md bg-blue-600 flex items-center justify-center text-white font-bold text-sm tracking-tight">
              Y
            </div>
            <span className="font-semibold text-base tracking-tight text-slate-950 dark:text-white whitespace-nowrap shrink-0">
              YourAI
            </span>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="lg:hidden p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 text-white dark:bg-white dark:text-slate-950 text-sm font-medium hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>New Chat</span>
        </button>
      </div>

      {/* Primary Workspaces */}
      <nav className="p-3 space-y-1 border-b border-slate-200 dark:border-slate-800/80">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-blue-600/10 text-blue-700 dark:bg-blue-500/15 dark:text-blue-400'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {item.locked && (
                <span className="flex items-center gap-1 text-[11px] font-medium text-slate-400 dark:text-slate-500 shrink-0">
                  <Lock className="w-3 h-3" />
                  <span>{item.requiredPlan}</span>
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Recent Conversations */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
        <div className="px-2 pb-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
          Recent Chats
        </div>
        {threads.map((thread) => {
          const isSelected = activeTab === 'chat' && thread.id === activeThreadId;
          return (
            <div
              key={thread.id}
              className={`group flex items-center justify-between rounded-lg transition-colors ${
                isSelected
                  ? 'bg-slate-100 dark:bg-slate-800/90 text-slate-950 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/70 dark:hover:bg-slate-800/40'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  onSelectThread(thread.id);
                  onSelectTab('chat');
                  onCloseMobile();
                }}
                className="flex-1 text-left px-2.5 py-2 text-sm truncate cursor-pointer"
              >
                {thread.title}
              </button>
              {threads.length > 1 && (
                <button
                  type="button"
                  onClick={() => onDeleteThread(thread.id)}
                  aria-label={`Delete ${thread.title}`}
                  className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 p-1.5 mr-1 text-slate-400 hover:text-rose-500 transition-opacity cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Account & Plan Footer */}
      <div className="p-3.5 border-t border-slate-200 dark:border-slate-800/80 space-y-3 bg-slate-50/70 dark:bg-[#0B0F17]/60">
        <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
          <div className="flex items-center justify-between">
            <span>Chat Today</span>
            <span className="font-mono tabular-nums text-slate-900 dark:text-slate-200">
              {plan.limits.chatDaily === null
                ? `${usage.chatMessagesToday} / Unlimited`
                : `${usage.chatMessagesToday} / ${plan.limits.chatDaily}`}
            </span>
          </div>
          {planId !== 'free' && (
            <div className="flex items-center justify-between">
              <span>Images Used</span>
              <span className="font-mono tabular-nums text-slate-900 dark:text-slate-200">
                {usage.imagesMonth} / {plan.limits.imagesMonthly}
              </span>
            </div>
          )}
          {planId === 'pro' && (
            <div className="flex items-center justify-between">
              <span>Videos Used</span>
              <span className="font-mono tabular-nums text-slate-900 dark:text-slate-200">
                {usage.videosMonth} / {plan.limits.videosMonthly}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2.5 pt-1">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={SHOWCASE_PRESETS.avatarUrl}
              alt={customerName}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-sm font-medium text-slate-900 dark:text-white truncate">
                {customerName}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {plan.name} Plan
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              onOpenUpgrade(planId === 'free' ? 'plus' : 'pro');
              onCloseMobile();
            }}
            className="px-3 py-1.5 rounded-md text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {planId === 'pro' ? 'Manage' : 'Upgrade'}
          </button>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <div className="hidden lg:block h-full shrink-0">{sidebarContent}</div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
