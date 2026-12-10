import { useState } from 'react';
import { Menu, Moon, Sun } from 'lucide-react';
import { ChatWorkspace } from './components/ChatWorkspace';
import { CheckoutModal } from './components/CheckoutModal';
import { ImageStudio } from './components/ImageStudio';
import { MediaLibrary } from './components/MediaLibrary';
import { Sidebar } from './components/Sidebar';
import { SubscriptionView } from './components/SubscriptionView';
import { VideoStudio } from './components/VideoStudio';
import { getPlanById } from './data/plans';
import { useAppStore } from './hooks/useAppStore';
import type { PlanId, WorkspaceTab } from './types';

const TAB_LABELS: Record<WorkspaceTab, string> = {
  chat: 'Chat Studio',
  image: 'Image Studio',
  video: 'Video AI Studio',
  library: 'Media Library',
  billing: 'Plans & Billing',
};

export default function App() {
  const store = useAppStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutPlan, setCheckoutPlan] = useState<PlanId>('plus');
  const [videoInitialFrame, setVideoInitialFrame] = useState<{
    url: string;
    prompt: string;
  } | null>(null);

  const currentPlan = getPlanById(store.subscription.plan);

  const handleOpenUpgrade = (recommended: PlanId = 'plus') => {
    setCheckoutPlan(recommended);
    setCheckoutOpen(true);
  };

  const handleSendToVideo = (imageUrl: string, prompt: string) => {
    setVideoInitialFrame({ url: imageUrl, prompt });
    store.setActiveTab('video');
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-50 text-slate-900 dark:bg-[#0B0F17] dark:text-slate-100">
      {/* Left Navigation Sidebar */}
      <Sidebar
        activeTab={store.activeTab}
        onSelectTab={store.setActiveTab}
        threads={store.threads}
        activeThreadId={store.activeThreadId}
        onSelectThread={store.setActiveThreadId}
        onNewChat={() => store.createNewThread('fast')}
        onDeleteThread={store.deleteThread}
        planId={store.subscription.plan}
        customerName={store.subscription.customerName}
        usage={store.usage}
        onOpenUpgrade={handleOpenUpgrade}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* Main Workspace Canvas */}
      <div className="flex-1 flex flex-col min-w-0 h-full">
        {/* Top Bar Contract: Breadcrumb on left, primary actions on right */}
        <header className="flex items-center justify-between gap-4 px-4 sm:px-6 h-14 border-b border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0F141E] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="font-semibold text-slate-950 dark:text-white whitespace-nowrap">
                YourAI
              </span>
              <span className="text-slate-400">/</span>
              <span className="text-slate-600 dark:text-slate-300 truncate">
                {TAB_LABELS[store.activeTab]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={store.toggleTheme}
              aria-label="Toggle color theme"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {store.theme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() =>
                store.subscription.plan === 'pro'
                  ? store.setActiveTab('billing')
                  : handleOpenUpgrade(store.subscription.plan === 'free' ? 'plus' : 'pro')
              }
              className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {store.subscription.plan === 'pro'
                ? `${currentPlan.name} Active`
                : `Upgrade (${currentPlan.name})`}
            </button>
          </div>
        </header>

        {/* Active Studio Content */}
        <main className="flex-1 min-h-0 overflow-hidden">
          {store.activeTab === 'chat' && store.activeThread && (
            <ChatWorkspace
              thread={store.activeThread}
              planId={store.subscription.plan}
              usage={store.usage}
              onUpdateMessages={store.updateThreadMessages}
              onSetModelTier={store.setThreadModelTier}
              onRecordChatUsage={store.recordChatUsage}
              onOpenUpgrade={handleOpenUpgrade}
            />
          )}

          {store.activeTab === 'image' && (
            <ImageStudio
              planId={store.subscription.plan}
              usage={store.usage}
              mediaItems={store.mediaItems}
              onRecordImageUsage={store.recordImageUsage}
              onAddMediaItem={store.addMediaItem}
              onOpenUpgrade={handleOpenUpgrade}
              onSendToVideo={handleSendToVideo}
            />
          )}

          {store.activeTab === 'video' && (
            <VideoStudio
              planId={store.subscription.plan}
              usage={store.usage}
              mediaItems={store.mediaItems}
              initialFrame={videoInitialFrame}
              onClearInitialFrame={() => setVideoInitialFrame(null)}
              onRecordVideoUsage={store.recordVideoUsage}
              onAddMediaItem={store.addMediaItem}
              onOpenUpgrade={handleOpenUpgrade}
            />
          )}

          {store.activeTab === 'library' && (
            <MediaLibrary
              items={store.mediaItems}
              onDelete={store.deleteMediaItem}
              onNavigateTab={store.setActiveTab}
            />
          )}

          {store.activeTab === 'billing' && (
            <SubscriptionView
              subscription={store.subscription}
              usage={store.usage}
              onChangeCurrency={store.setCurrency}
              onChangeBillingCycle={store.setBillingCycle}
              onSelectPlanForCheckout={handleOpenUpgrade}
            />
          )}
        </main>
      </div>

      {/* Subscription Checkout Modal */}
      <CheckoutModal
        key={`${checkoutPlan}-${checkoutOpen ? 'open' : 'closed'}`}
        open={checkoutOpen}
        initialPlan={checkoutPlan}
        billingCycle={store.subscription.billingCycle}
        currency={store.subscription.currency}
        customerName={store.subscription.customerName}
        customerEmail={store.subscription.customerEmail}
        onClose={() => setCheckoutOpen(false)}
        onConfirmPlan={store.activatePlan}
      />
    </div>
  );
}
