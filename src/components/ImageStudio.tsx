import { useRef, useState } from 'react';
import {
  Download,
  Film,
  Image as ImageIcon,
  Lock,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { getPlanById, SHOWCASE_PRESETS } from '../data/plans';
import type {
  GeneratedMediaItem,
  MediaAttachment,
  PlanId,
  UsageMetrics,
} from '../types';

interface ImageStudioProps {
  planId: PlanId;
  usage: UsageMetrics;
  mediaItems: GeneratedMediaItem[];
  onRecordImageUsage: () => void;
  onAddMediaItem: (item: GeneratedMediaItem) => void;
  onOpenUpgrade: (recommended?: PlanId) => void;
  onSendToVideo: (imageUrl: string, prompt: string) => void;
}

const ASPECT_RATIOS = ['1:1', '16:9', '9:16', '4:3', '3:4'] as const;
const RESOLUTIONS: Array<{ id: '1K' | '2K' | '4K'; proOnly: boolean }> = [
  { id: '1K', proOnly: false },
  { id: '2K', proOnly: true },
  { id: '4K', proOnly: true },
];

const STYLE_CHIPS = [
  'Editorial 35mm film photography',
  'Studio product lighting on dark slate',
  'Minimalist architectural rendering',
  'Warm golden hour documentary shot',
];

export function ImageStudio({
  planId,
  usage,
  mediaItems,
  onRecordImageUsage,
  onAddMediaItem,
  onOpenUpgrade,
  onSendToVideo,
}: ImageStudioProps) {
  const [prompt, setPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState<string>('1:1');
  const [imageSize, setImageSize] = useState<'1K' | '2K' | '4K'>('1K');
  const [referenceImage, setReferenceImage] = useState<MediaAttachment | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeOutput, setActiveOutput] = useState<GeneratedMediaItem | null>(
    () => mediaItems.find((m) => m.kind === 'image') ?? null
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const plan = getPlanById(planId);
  const isLocked = planId === 'free';
  const remainingImages = Math.max(0, plan.limits.imagesMonthly - usage.imagesMonth);
  const quotaReached = !isLocked && remainingImages <= 0;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.split(',')[1] || '';
      setReferenceImage({
        data: base64,
        mimeType: file.type || 'image/png',
        previewUrl: result,
        name: file.name,
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleGenerate = async () => {
    if (isLocked) {
      onOpenUpgrade('plus');
      return;
    }
    if (quotaReached) {
      onOpenUpgrade('pro');
      return;
    }
    if (!prompt.trim() || isGenerating) return;

    setIsGenerating(true);
    setErrorMsg(null);

    try {
      const response = await fetch('/api/image/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: prompt.trim(),
          aspectRatio,
          imageSize,
          plan: planId,
          referenceImage: referenceImage
            ? { data: referenceImage.data, mimeType: referenceImage.mimeType }
            : undefined,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        if (data.code === 'SUBSCRIPTION_REQUIRED') {
          onOpenUpgrade('pro');
        }
        throw new Error(data.error || 'Image generation failed.');
      }

      const item: GeneratedMediaItem = {
        id: `img_${Date.now()}`,
        kind: 'image',
        prompt: prompt.trim(),
        url: data.imageDataUrl,
        aspectRatio,
        resolution: imageSize,
        modelLabel: planId === 'pro' ? 'Nano Banana 3' : 'Flash Image',
        createdAt: Date.now(),
      };

      setActiveOutput(item);
      onAddMediaItem(item);
      onRecordImageUsage();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to generate image.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleUseImageAsReference = (url: string, label: string) => {
    const parts = url.split(',');
    const base64 = parts[1] || '';
    const mimeMatch = parts[0]?.match(/data:(.*?);/);
    if (!base64) return;
    setReferenceImage({
      data: base64,
      mimeType: mimeMatch?.[1] || 'image/png',
      previewUrl: url,
      name: label,
    });
  };

  const recentImages = mediaItems.filter((m) => m.kind === 'image').slice(0, 6);

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-7xl mx-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Controls Column */}
        <div className="lg:col-span-5 xl:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] p-5 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-950 dark:text-white">
                Image Generation
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Text-to-Image & Visual Editing
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
              {isLocked ? 'Plus / Pro' : `${remainingImages} left`}
            </span>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="image-prompt"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Prompt
            </label>
            <textarea
              id="image-prompt"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={4}
              placeholder="Describe subject, lighting, camera angle, and mood..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F17] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
            />
            <div className="flex flex-wrap gap-1.5 pt-1">
              {STYLE_CHIPS.map((style) => (
                <button
                  key={style}
                  type="button"
                  onClick={() =>
                    setPrompt((prev) => (prev ? `${prev}, ${style}` : style))
                  }
                  className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400 hover:border-blue-500/50 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                >
                  + {style}
                </button>
              ))}
            </div>
          </div>

          {/* Optional Reference Image for Editing */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
              <span>Reference Image (Optional Edit)</span>
              {referenceImage && (
                <button
                  type="button"
                  onClick={() => setReferenceImage(null)}
                  className="text-rose-500 hover:underline cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileUpload}
              className="hidden"
            />
            {referenceImage ? (
              <div className="flex items-center gap-3 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F17]">
                <img
                  src={referenceImage.previewUrl}
                  alt="Reference frame"
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded object-cover shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium text-slate-900 dark:text-white truncate">
                    {referenceImage.name}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Image-to-Image editing active
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setReferenceImage(null)}
                  aria-label="Remove reference image"
                  className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-400 hover:border-blue-500 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload image to edit or restyle</span>
              </button>
            )}
          </div>

          {/* Aspect Ratio */}
          <div className="space-y-2">
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Aspect Ratio
            </span>
            <div className="grid grid-cols-5 gap-1.5">
              {ASPECT_RATIOS.map((ratio) => (
                <button
                  key={ratio}
                  type="button"
                  onClick={() => setAspectRatio(ratio)}
                  className={`py-2 rounded-lg text-xs font-mono font-medium transition-colors cursor-pointer ${
                    aspectRatio === ratio
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  {ratio}
                </button>
              ))}
            </div>
          </div>

          {/* Resolution */}
          <div className="space-y-2">
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Resolution
            </span>
            <div className="grid grid-cols-3 gap-2">
              {RESOLUTIONS.map((res) => {
                const resLocked = res.proOnly && planId !== 'pro';
                return (
                  <button
                    key={res.id}
                    type="button"
                    onClick={() => {
                      if (resLocked) {
                        onOpenUpgrade('pro');
                        return;
                      }
                      setImageSize(res.id);
                    }}
                    className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-mono font-medium transition-colors cursor-pointer ${
                      imageSize === res.id
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span>{res.id}</span>
                    {resLocked && <Lock className="w-3 h-3 opacity-70" />}
                  </button>
                );
              })}
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg border border-rose-300 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-700 dark:text-rose-300">
              {errorMsg}
            </div>
          )}

          {isLocked ? (
            <div className="p-4 rounded-xl border border-blue-500/30 bg-blue-500/5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-950 dark:text-white">
                <Lock className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>Subscription Required for Image Studio</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Upgrade to Plus for 50 monthly image generations & edits, or Pro for 250 Ultra-HD 4K renders.
              </p>
              <button
                type="button"
                onClick={() => onOpenUpgrade('plus')}
                className="w-full py-2.5 px-4 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                Upgrade to Plus
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleGenerate}
              disabled={!prompt.trim() || isGenerating}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
            >
              <Wand2 className="w-4 h-4" />
              <span>{isGenerating ? 'Rendering Image...' : 'Generate Image'}</span>
            </button>
          )}
        </div>

        {/* Right Canvas & Inspiration */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-6">
          {/* Active Render Canvas */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] p-5 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
                Studio Canvas
              </h3>
              {activeOutput && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handleUseImageAsReference(activeOutput.url, 'Generated Canvas')
                    }
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Edit Image
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendToVideo(activeOutput.url, activeOutput.prompt)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Film className="w-3.5 h-3.5" />
                    <span>Animate to Video</span>
                  </button>
                  <a
                    href={activeOutput.url}
                    download={`yourai-${activeOutput.id}.png`}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-xs font-medium hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </a>
                </div>
              )}
            </div>

            {isGenerating ? (
              <div className="aspect-video rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#0B0F17] flex flex-col items-center justify-center gap-3 p-8 text-center">
                <div className="w-8 h-8 rounded-full border-2 border-blue-600 border-t-transparent animate-spin" />
                <div className="text-sm font-medium text-slate-900 dark:text-white">
                  Generating {aspectRatio} · {imageSize} image...
                </div>
              </div>
            ) : activeOutput ? (
              <div className="space-y-3">
                <div className="rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950 flex items-center justify-center max-h-[540px]">
                  <img
                    src={activeOutput.url}
                    alt={activeOutput.prompt}
                    referrerPolicy="no-referrer"
                    className="max-h-[540px] w-auto object-contain"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="truncate max-w-xl">{activeOutput.prompt}</span>
                  <span className="font-mono tabular-nums shrink-0">
                    {activeOutput.aspectRatio} · {activeOutput.resolution} · {activeOutput.modelLabel}
                  </span>
                </div>
              </div>
            ) : (
              <div className="aspect-video rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] flex flex-col items-center justify-center gap-2 p-8 text-center">
                <ImageIcon className="w-8 h-8 text-slate-400" />
                <div className="text-sm font-medium text-slate-900 dark:text-white">
                  Your rendered artwork will appear here
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm">
                  Write a prompt on the left or click one of the studio inspiration presets below to populate the prompt composer.
                </p>
              </div>
            )}
          </div>

          {/* Inspiration & Recent Renders */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
              {recentImages.length > 0 ? 'Recent Renders & Studio Presets' : 'Studio Prompt Presets'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {recentImages.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveOutput(item)}
                  className="group text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] overflow-hidden hover:border-blue-500/60 transition-colors cursor-pointer"
                >
                  <div className="aspect-video bg-slate-950 overflow-hidden">
                    <img
                      src={item.url}
                      alt={item.prompt}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
                    />
                  </div>
                  <div className="p-3 space-y-1">
                    <div className="text-xs text-slate-900 dark:text-white font-medium truncate">
                      {item.prompt}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {item.aspectRatio} · {item.resolution}
                    </div>
                  </div>
                </button>
              ))}

              {SHOWCASE_PRESETS.images.map((preset) => (
                <button
                  key={preset.title}
                  type="button"
                  onClick={() => {
                    setPrompt(preset.prompt);
                    setAspectRatio(preset.aspectRatio);
                  }}
                  className="group text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] overflow-hidden hover:border-blue-500/60 transition-colors cursor-pointer"
                >
                  <div className="aspect-video bg-slate-900 overflow-hidden">
                    <img
                      src={preset.imageUrl}
                      alt={preset.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
                    />
                  </div>
                  <div className="p-3 space-y-1">
                    <div className="text-xs font-medium text-slate-900 dark:text-white">
                      {preset.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                      Click to load prompt · {preset.aspectRatio}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
