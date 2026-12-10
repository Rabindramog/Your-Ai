import { useCallback, useEffect, useState } from 'react';
import type {
  BillingCycle,
  ChatMessage,
  ChatModelTier,
  ChatThread,
  CurrencyCode,
  GeneratedMediaItem,
  PlanId,
  SubscriptionState,
  UsageMetrics,
  WorkspaceTab,
} from '../types';

const STORAGE_KEYS = {
  subscription: 'yourai_subscription_v1',
  usage: 'yourai_usage_v1',
  threads: 'yourai_threads_v1',
  media: 'yourai_media_v1',
  theme: 'yourai_theme_v1',
};

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function defaultSubscription(): SubscriptionState {
  return {
    plan: 'free',
    billingCycle: 'monthly',
    currency: 'INR',
    renewsAt: null,
    customerName: 'Creator Account',
    customerEmail: 'you@example.com',
  };
}

function defaultUsage(): UsageMetrics {
  return {
    chatMessagesToday: 0,
    proMessagesMonth: 0,
    imagesMonth: 0,
    videosMonth: 0,
    lastResetDay: todayKey(),
  };
}

function createInitialThread(): ChatThread {
  return {
    id: `thread_${Date.now()}`,
    title: 'New Conversation',
    updatedAt: Date.now(),
    modelTier: 'fast',
    messages: [],
  };
}

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore localStorage quota exceeded for large media payloads
  }
}

export function useAppStore() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = safeRead<'dark' | 'light'>(STORAGE_KEYS.theme, 'dark');
    return saved === 'light' ? 'light' : 'dark';
  });

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('chat');
  const [subscription, setSubscription] = useState<SubscriptionState>(() =>
    safeRead(STORAGE_KEYS.subscription, defaultSubscription())
  );

  const [usage, setUsage] = useState<UsageMetrics>(() => {
    const stored = safeRead(STORAGE_KEYS.usage, defaultUsage());
    const today = todayKey();
    if (stored.lastResetDay !== today) {
      return { ...stored, chatMessagesToday: 0, lastResetDay: today };
    }
    return stored;
  });

  const [threads, setThreads] = useState<ChatThread[]>(() => {
    const saved = safeRead<ChatThread[]>(STORAGE_KEYS.threads, []);
    return saved.length > 0 ? saved : [createInitialThread()];
  });

  const [activeThreadId, setActiveThreadId] = useState<string>(() => {
    const saved = safeRead<ChatThread[]>(STORAGE_KEYS.threads, []);
    return saved.length > 0 ? saved[0].id : threads[0]?.id ?? '';
  });

  const [mediaItems, setMediaItems] = useState<GeneratedMediaItem[]>(() =>
    safeRead<GeneratedMediaItem[]>(STORAGE_KEYS.media, [])
  );

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    safeWrite(STORAGE_KEYS.theme, theme);
  }, [theme]);

  useEffect(() => {
    safeWrite(STORAGE_KEYS.subscription, subscription);
  }, [subscription]);

  useEffect(() => {
    safeWrite(STORAGE_KEYS.usage, usage);
  }, [usage]);

  useEffect(() => {
    safeWrite(STORAGE_KEYS.threads, threads.slice(0, 30));
  }, [threads]);

  useEffect(() => {
    // Keep image metadata / thumbnails persisted safely within storage bounds
    const persistable = mediaItems.slice(0, 12).map((item) =>
      item.kind === 'video' && item.url.length > 400000
        ? { ...item, url: '' }
        : item
    ).filter((item) => Boolean(item.url));
    safeWrite(STORAGE_KEYS.media, persistable);
  }, [mediaItems]);

  const activeThread =
    threads.find((t) => t.id === activeThreadId) ?? threads[0];

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const createNewThread = useCallback(
    (modelTier: ChatModelTier = 'fast') => {
      const next: ChatThread = {
        id: `thread_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: 'New Conversation',
        updatedAt: Date.now(),
        modelTier,
        messages: [],
      };
      setThreads((prev) => [next, ...prev]);
      setActiveThreadId(next.id);
      setActiveTab('chat');
      return next.id;
    },
    []
  );

  const deleteThread = useCallback(
    (threadId: string) => {
      setThreads((prev) => {
        const filtered = prev.filter((t) => t.id !== threadId);
        if (filtered.length === 0) {
          const fresh = createInitialThread();
          setActiveThreadId(fresh.id);
          return [fresh];
        }
        if (threadId === activeThreadId) {
          setActiveThreadId(filtered[0].id);
        }
        return filtered;
      });
    },
    [activeThreadId]
  );

  const updateThreadMessages = useCallback(
    (
      threadId: string,
      updater: (messages: ChatMessage[]) => ChatMessage[],
      nextTitle?: string,
      modelTier?: ChatModelTier
    ) => {
      setThreads((prev) =>
        prev.map((t) => {
          if (t.id !== threadId) return t;
          const updatedMessages = updater(t.messages);
          return {
            ...t,
            title: nextTitle ?? t.title,
            modelTier: modelTier ?? t.modelTier,
            updatedAt: Date.now(),
            messages: updatedMessages,
          };
        })
      );
    },
    []
  );

  const setThreadModelTier = useCallback((threadId: string, modelTier: ChatModelTier) => {
    setThreads((prev) =>
      prev.map((t) => (t.id === threadId ? { ...t, modelTier } : t))
    );
  }, []);

  const recordChatUsage = useCallback((modelTier: ChatModelTier) => {
    const today = todayKey();
    setUsage((prev) => {
      const baseToday = prev.lastResetDay === today ? prev.chatMessagesToday : 0;
      return {
        ...prev,
        lastResetDay: today,
        chatMessagesToday: baseToday + 1,
        proMessagesMonth:
          modelTier === 'pro' ? prev.proMessagesMonth + 1 : prev.proMessagesMonth,
      };
    });
  }, []);

  const recordImageUsage = useCallback(() => {
    setUsage((prev) => ({ ...prev, imagesMonth: prev.imagesMonth + 1 }));
  }, []);

  const recordVideoUsage = useCallback(() => {
    setUsage((prev) => ({ ...prev, videosMonth: prev.videosMonth + 1 }));
  }, []);

  const addMediaItem = useCallback((item: GeneratedMediaItem) => {
    setMediaItems((prev) => [item, ...prev]);
  }, []);

  const deleteMediaItem = useCallback((id: string) => {
    setMediaItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const activatePlan = useCallback(
    (
      plan: PlanId,
      billingCycle: BillingCycle,
      customerName?: string,
      customerEmail?: string
    ) => {
      const renewDate = new Date();
      renewDate.setMonth(renewDate.getMonth() + (billingCycle === 'annual' ? 12 : 1));
      setSubscription((prev) => ({
        ...prev,
        plan,
        billingCycle,
        renewsAt: plan === 'free' ? null : renewDate.toISOString().slice(0, 10),
        customerName: customerName?.trim() || prev.customerName,
        customerEmail: customerEmail?.trim() || prev.customerEmail,
      }));
    },
    []
  );

  const setCurrency = useCallback((currency: CurrencyCode) => {
    setSubscription((prev) => ({ ...prev, currency }));
  }, []);

  const setBillingCycle = useCallback((billingCycle: BillingCycle) => {
    setSubscription((prev) => ({ ...prev, billingCycle }));
  }, []);

  return {
    theme,
    toggleTheme,
    activeTab,
    setActiveTab,
    subscription,
    activatePlan,
    setCurrency,
    setBillingCycle,
    usage,
    recordChatUsage,
    recordImageUsage,
    recordVideoUsage,
    threads,
    activeThread,
    activeThreadId,
    setActiveThreadId,
    createNewThread,
    deleteThread,
    updateThreadMessages,
    setThreadModelTier,
    mediaItems,
    addMediaItem,
    deleteMediaItem,
  };
}
