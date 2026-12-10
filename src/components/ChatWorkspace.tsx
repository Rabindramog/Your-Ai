import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Check,
  Copy,
  ImagePlus,
  Lock,
  Paperclip,
  Square,
  X,
} from 'lucide-react';
import { getPlanById } from '../data/plans';
import type {
  ChatMessage,
  ChatModelTier,
  ChatThread,
  MediaAttachment,
  PlanId,
  UsageMetrics,
} from '../types';
import { MarkdownRenderer } from './MarkdownRenderer';

interface ChatWorkspaceProps {
  thread: ChatThread;
  planId: PlanId;
  usage: UsageMetrics;
  onUpdateMessages: (
    threadId: string,
    updater: (prev: ChatMessage[]) => ChatMessage[],
    nextTitle?: string,
    modelTier?: ChatModelTier
  ) => void;
  onSetModelTier: (threadId: string, tier: ChatModelTier) => void;
  onRecordChatUsage: (tier: ChatModelTier) => void;
  onOpenUpgrade: (recommended?: PlanId) => void;
}

const STARTER_PROMPTS = [
  {
    title: 'Launch Strategy',
    prompt: 'Draft a 30-day go-to-market plan for an AI SaaS app in India with pricing tiers.',
  },
  {
    title: 'Full-Stack Code',
    prompt: 'Write a clean TypeScript Express middleware for rate limiting by subscription plan.',
  },
  {
    title: 'Hindi / Hinglish Copy',
    prompt: 'Meri nayi AI app ke liye ek engaging Instagram launch reel script likho Hinglish mein.',
  },
  {
    title: 'Product Critique',
    prompt: 'What makes users convert from a Free AI chat tier to a paid monthly subscription?',
  },
];

export function ChatWorkspace({
  thread,
  planId,
  usage,
  onUpdateMessages,
  onSetModelTier,
  onRecordChatUsage,
  onOpenUpgrade,
}: ChatWorkspaceProps) {
  const [input, setInput] = useState('');
  const [attachment, setAttachment] = useState<MediaAttachment | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const plan = getPlanById(planId);
  const dailyLimit = plan.limits.chatDaily;
  const reachedDailyLimit = dailyLimit !== null && usage.chatMessagesToday >= dailyLimit;

  const proMonthLimit = plan.limits.proReasoningMonthly;
  const reachedProLimit =
    thread.modelTier === 'pro' &&
    proMonthLimit !== null &&
    usage.proMessagesMonth >= proMonthLimit;

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [thread.messages, isStreaming]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.split(',')[1] || '';
      setAttachment({
        data: base64,
        mimeType: file.type || 'image/png',
        previewUrl: result,
        name: file.name,
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSelectModel = (tier: ChatModelTier) => {
    if (tier === 'pro' && planId === 'free') {
      onOpenUpgrade('plus');
      return;
    }
    onSetModelTier(thread.id, tier);
  };

  const handleStop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
  };

  const handleSend = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if ((!text && !attachment) || isStreaming) return;
    if (reachedDailyLimit) {
      onOpenUpgrade('plus');
      return;
    }
    if (reachedProLimit) {
      onOpenUpgrade('pro');
      return;
    }

    const userMsgId = `msg_${Date.now()}_u`;
    const modelMsgId = `msg_${Date.now()}_m`;

    const userMessage: ChatMessage = {
      id: userMsgId,
      role: 'user',
      text: text || 'Analyze this attached image.',
      createdAt: Date.now(),
      attachmentPreviewUrl: attachment?.previewUrl,
    };

    const currentAttachment = attachment;
    const historyPayload = [
      ...thread.messages.filter((m) => !m.error).map((m) => ({
        role: m.role,
        text: m.text,
      })),
      {
        role: 'user' as const,
        text: userMessage.text,
        attachment: currentAttachment
          ? { data: currentAttachment.data, mimeType: currentAttachment.mimeType }
          : undefined,
      },
    ];

    const isFirstMessage = thread.messages.length === 0;
    const derivedTitle = isFirstMessage
      ? userMessage.text.slice(0, 42) + (userMessage.text.length > 42 ? '…' : '')
      : undefined;

    const modelLabel = thread.modelTier === 'pro' ? 'Pro Reasoning' : 'Fast 4.0';

    onUpdateMessages(
      thread.id,
      (prev) => [
        ...prev,
        userMessage,
        {
          id: modelMsgId,
          role: 'model',
          text: '',
          createdAt: Date.now(),
          modelLabel,
        },
      ],
      derivedTitle
    );

    setInput('');
    setAttachment(null);
    setIsStreaming(true);
    onRecordChatUsage(thread.modelTier);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch('/api/chat/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: historyPayload,
          modelTier: thread.modelTier,
          plan: planId,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errBody = await response.json().catch(() => ({}));
        throw new Error(errBody.error || `Request failed with status ${response.status}`);
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error('Streaming response body unavailable.');

      const decoder = new TextDecoder();
      let buffer = '';
      let accumulated = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() ?? '';

        for (const evt of events) {
          const line = evt.trim();
          if (!line.startsWith('data:')) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr) continue;
          const parsed = JSON.parse(jsonStr) as {
            text?: string;
            error?: string;
            done?: boolean;
          };

          if (parsed.error) {
            throw new Error(parsed.error);
          }
          if (parsed.text) {
            accumulated += parsed.text;
            onUpdateMessages(thread.id, (prev) =>
              prev.map((m) => (m.id === modelMsgId ? { ...m, text: accumulated } : m))
            );
          }
        }
      }

      if (!accumulated) {
        onUpdateMessages(thread.id, (prev) =>
          prev.map((m) =>
            m.id === modelMsgId
              ? { ...m, text: 'No response returned. Please try again.', error: true }
              : m
          )
        );
      }
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      const message = err instanceof Error ? err.message : 'Unable to reach AI service.';
      onUpdateMessages(thread.id, (prev) =>
        prev.map((m) =>
          m.id === modelMsgId ? { ...m, text: message, error: true } : m
        )
      );
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  };

  const handleCopyMessage = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Inline Model Toolbar */}
      <div className="flex items-center justify-between gap-4 px-4 sm:px-6 py-3 border-b border-slate-200 dark:border-slate-800/80 bg-white/70 dark:bg-[#0B0F17]/70 backdrop-blur-xs">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => handleSelectModel('fast')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              thread.modelTier === 'fast'
                ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            Fast 4.0
          </button>
          <button
            type="button"
            onClick={() => handleSelectModel('pro')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              thread.modelTier === 'pro'
                ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            <span>Pro Reasoning</span>
            {planId === 'free' && <Lock className="w-3 h-3 text-slate-400" />}
          </button>
        </div>

        <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums whitespace-nowrap shrink-0">
          {dailyLimit === null
            ? 'Unlimited chat'
            : `${Math.max(0, dailyLimit - usage.chatMessagesToday)} / ${dailyLimit} daily messages left`}
        </div>
      </div>

      {/* Conversation Area */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
        <div className="max-w-3xl mx-auto">
          {thread.messages.length === 0 ? (
            <div className="py-10 sm:py-16 space-y-8">
              <div className="space-y-2.5 max-w-xl">
                <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-950 dark:text-white text-balance">
                  Ask anything, analyze images, or draft production code.
                </h2>
                <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
                  Chat AI works immediately on your {plan.name} plan. Switch to Image Studio or Video Studio anytime from the sidebar.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {STARTER_PROMPTS.map((item) => (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => handleSend(item.prompt)}
                    className="text-left p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] hover:border-blue-500/50 dark:hover:border-blue-500/50 transition-colors cursor-pointer space-y-1.5"
                  >
                    <div className="text-xs font-medium text-blue-600 dark:text-blue-400">
                      {item.title}
                    </div>
                    <div className="text-sm text-slate-700 dark:text-slate-300 leading-snug">
                      {item.prompt}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-6 pb-4">
              {thread.messages.map((msg) => (
                <div
                  key={msg.id}
                  className={
                    msg.role === 'user'
                      ? 'flex justify-end'
                      : 'flex justify-start'
                  }
                >
                  {msg.role === 'user' ? (
                    <div className="max-w-[85%] sm:max-w-[75%] space-y-2">
                      {msg.attachmentPreviewUrl && (
                        <img
                          src={msg.attachmentPreviewUrl}
                          alt="Uploaded attachment"
                          referrerPolicy="no-referrer"
                          className="max-h-56 rounded-lg border border-slate-200 dark:border-slate-700 object-cover ml-auto"
                        />
                      )}
                      <div className="px-4 py-3 rounded-2xl bg-slate-900 text-white dark:bg-blue-600 text-[15px] leading-relaxed whitespace-pre-wrap">
                        {msg.text}
                      </div>
                    </div>
                  ) : (
                    <div className="w-full space-y-2">
                      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span>
                          YourAI · {msg.modelLabel || 'Fast 4.0'}
                        </span>
                        {msg.text && !msg.error && (
                          <button
                            type="button"
                            onClick={() => handleCopyMessage(msg.id, msg.text)}
                            className="flex items-center gap-1 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                          >
                            {copiedId === msg.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>{copiedId === msg.id ? 'Copied' : 'Copy'}</span>
                          </button>
                        )}
                      </div>

                      {msg.error ? (
                        <div className="p-3.5 rounded-xl border border-rose-300 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/30 text-sm text-rose-700 dark:text-rose-300">
                          {msg.text}
                        </div>
                      ) : msg.text ? (
                        <MarkdownRenderer content={msg.text} />
                      ) : (
                        <div className="flex items-center gap-2 py-2 text-sm text-slate-500 dark:text-slate-400">
                          <span>Thinking...</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Quota Banner if Limit Reached */}
      {(reachedDailyLimit || reachedProLimit) && (
        <div className="px-4 sm:px-6 pb-2">
          <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl border border-amber-300 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/30 text-sm">
            <span className="text-amber-900 dark:text-amber-200">
              {reachedDailyLimit
                ? `Daily limit of ${dailyLimit} Free messages reached.`
                : `Monthly Pro Reasoning limit reached on Plus.`}
            </span>
            <button
              type="button"
              onClick={() => onOpenUpgrade(reachedDailyLimit ? 'plus' : 'pro')}
              className="px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Upgrade Plan
            </button>
          </div>
        </div>
      )}

      {/* Composer */}
      <div className="px-4 sm:px-6 pb-5 pt-2">
        <div className="max-w-3xl mx-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] p-3 space-y-2.5">
          {attachment && (
            <div className="relative inline-flex items-center gap-2.5 p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900">
              <img
                src={attachment.previewUrl}
                alt={attachment.name}
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded object-cover"
              />
              <span className="text-xs text-slate-600 dark:text-slate-300 max-w-[160px] truncate">
                {attachment.name}
              </span>
              <button
                type="button"
                onClick={() => setAttachment(null)}
                aria-label="Remove attachment"
                className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            rows={2}
            placeholder="Message YourAI (English, Hindi, or Hinglish)..."
            className="w-full resize-none bg-transparent text-[15px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none leading-relaxed"
          />

          <div className="flex items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Paperclip className="w-3.5 h-3.5" />
                <span>Attach Image</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenUpgrade(planId === 'free' ? 'plus' : 'pro')}
                className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>{planId === 'free' ? 'Unlock Image & Video' : 'Manage Tier'}</span>
              </button>
            </div>

            {isStreaming ? (
              <button
                type="button"
                onClick={handleStop}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-xs font-medium hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>Stop</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleSend()}
                disabled={!input.trim() && !attachment}
                aria-label="Send message"
                className="flex items-center justify-center w-9 h-9 rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
