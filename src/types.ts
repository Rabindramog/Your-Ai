export type PlanId = 'free' | 'plus' | 'pro';
export type BillingCycle = 'monthly' | 'annual';
export type CurrencyCode = 'INR' | 'USD';
export type WorkspaceTab = 'chat' | 'image' | 'video' | 'library' | 'billing';
export type ChatModelTier = 'fast' | 'pro';

export interface MediaAttachment {
  data: string; // base64 without data: prefix
  mimeType: string;
  previewUrl: string;
  name: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  createdAt: number;
  modelLabel?: string;
  attachmentPreviewUrl?: string;
  error?: boolean;
}

export interface ChatThread {
  id: string;
  title: string;
  updatedAt: number;
  modelTier: ChatModelTier;
  messages: ChatMessage[];
}

export interface GeneratedMediaItem {
  id: string;
  kind: 'image' | 'video';
  prompt: string;
  url: string;
  aspectRatio: string;
  resolution: string;
  duration?: string;
  modelLabel: string;
  createdAt: number;
}

export interface UsageMetrics {
  chatMessagesToday: number;
  proMessagesMonth: number;
  imagesMonth: number;
  videosMonth: number;
  lastResetDay: string;
}

export interface SubscriptionState {
  plan: PlanId;
  billingCycle: BillingCycle;
  currency: CurrencyCode;
  renewsAt: string | null;
  customerName: string;
  customerEmail: string;
}

export interface PlanDefinition {
  id: PlanId;
  name: string;
  audience: string;
  monthlyUsd: number;
  annualUsd: number;
  monthlyInr: number;
  annualInr: number;
  limits: {
    chatDaily: number | null; // null = unlimited
    proReasoningMonthly: number | null; // 0 = locked, null = unlimited
    imagesMonthly: number;
    videosMonthly: number;
    maxImageRes: 'Locked' | '1K' | '4K';
    maxVideoDuration: string;
  };
  highlights: string[];
}
