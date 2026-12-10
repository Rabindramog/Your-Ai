import { useEffect, useRef, useState } from 'react';
import { Clapperboard, Download, Film, Lock, Upload, X } from 'lucide-react';
import { getPlanById, SHOWCASE_PRESETS } from '../data/plans';
import type {
  GeneratedMediaItem,
  MediaAttachment,
  PlanId,
  UsageMetrics,
} from '../types';

interface VideoStudioProps {
  planId: PlanId;
  usage: UsageMetrics;
  mediaItems: GeneratedMediaItem[];
  initialFrame: { url: string; prompt: string } | null;
  onClearInitialFrame: () => void;
  onRecordVideoUsage: () => void;
  onAddMediaItem: (item: GeneratedMediaItem) => void;
  onOpenUpgrade: (recommended?: PlanId) => void;
}

const DURATIONS = ['5s', '8s', '10s', '15s'] as const;
const VIDEO_RESOLUTIONS = ['720p', '1080p'] as const;

export function VideoStudio({
  planId,
  usage,
  mediaItems,
  initialFrame,
  onClearInitialFrame,
  onRecordVideoUsage,
  onAddMediaItem,
  onOpenUpgrade,
}: VideoStudioProps) {
  const [prompt, setPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('16:9');
  const [duration, setDuration] = useState<string>('5s');
  const [resolution, setResolution] = useState<'720p' | '1080p'>('720p');
  const [referenceFrame, setReferenceFrame] = useState<MediaAttachment | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeVideo, setActiveVideo] = useState<GeneratedMediaItem | null>(
    () => mediaItems.find((m) => m.kind === 'video') ?? null
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const plan = getPlanById(planId);
  const isLocked = planId !== 'pro';
  const remainingVideos = Math.max(0, plan.limits.videosMonthly - usage.videosMonth);
  const quotaReached = !isLocked && remainingVideos <= 0;

  useEffect(() => {
    if (!initialFrame) return;
    const parts = initialFrame.url.split(',');
    const base64 = parts[1] || '';
    const mimeMatch = parts[0]?.match(/data:(.*?);/);
    if (base64) {
      setReferenceFrame({
        data: base64,
        mimeType: mimeMatch?.[1] || 'image/png',
        previewUrl: initialFrame.url,
        name: 'Image Studio Frame',
      });
    }
    if (initialFrame.prompt && !prompt) {
      setPrompt(`Animate smoothly with subtle camera motion: ${initialFrame.prompt}`);
    }
    onClearInitialFrame();
  }, [initialFrame, onClearInitialFrame, prompt]);

  useEffect(() => {
    if (!isGenerating) {
      setElapsedSec(0);
      return;
    }
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isGenerating]);

  const handleFrameUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.split(',')[1] || '';
      setReferenceFrame({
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
    if (isLocked || quotaReached) {
      onOpenUpgrade('pro');
      return;
    }
    if (!prompt.trim() || isGenerating) return;

    setIsGenerating(true);
    setErrorMsg(null);

    try {
      const response = await fetch('/api/video/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: prompt.trim(),
          aspectRatio,
          duration,
          resolution,
          plan: planId,
          referenceImage: referenceFrame
            ? { data: referenceFrame.data, mimeType: referenceFrame.mimeType }
            : undefined,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        if (data.code === 'SUBSCRIPTION_REQUIRED') {
          onOpenUpgrade('pro');
        }
        throw new Error(data.error || 'Video generation failed.');
      }

      const item: GeneratedMediaItem = {
        id: `vid_${Date.now()}`,
        kind: 'video',
        prompt: prompt.trim(),
        url: data.videoDataUrl,
        aspectRatio,
        resolution,
        duration,
        modelLabel: 'Omni 1.2 Flash',
        createdAt: Date.now(),
      };

      setActiveVideo(item);
      onAddMediaItem(item);
      onRecordVideoUsage();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to generate video.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-7xl mx-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Director Controls */}
        <div className="lg:col-span-5 xl:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] p-5 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-950 dark:text-white">
                Video AI Studio
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Text-to-Video & Image-to-Video
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
              {isLocked ? 'Pro Plan' : `${remainingVideos} left`}
            </span>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="video-prompt"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Scene Direction
            </label>
            <textarea
              id="video-prompt"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={4}
              placeholder="Describe camera movement, subject action, lighting, and atmosphere..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F17] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
            />
          </div>

          {/* Starting Frame Upload */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
              <span>Starting Keyframe (Optional)</span>
              {referenceFrame && (
                <button
                  type="button"
                  onClick={() => setReferenceFrame(null)}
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
              onChange={handleFrameUpload}
              className="hidden"
            />
            {referenceFrame ? (
              <div className="flex items-center gap-3 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F17]">
                <img
                  src={referenceFrame.previewUrl}
                  alt="Starting keyframe"
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded object-cover shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium text-slate-900 dark:text-white truncate">
                    {referenceFrame.name}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Image-to-Video animation active
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setReferenceFrame(null)}
                  aria-label="Remove starting frame"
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
                <span>Upload starting image frame</span>
              </button>
            )}
          </div>

          {/* Aspect Ratio */}
          <div className="space-y-2">
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Format
            </span>
            <div className="grid grid-cols-2 gap-2">
              {(['16:9', '9:16'] as const).map((ratio) => (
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
                  {ratio === '16:9' ? '16:9 Widescreen' : '9:16 Vertical Reel'}
                </button>
              ))}
            </div>
          </div>

          {/* Duration & Resolution */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Duration
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {DURATIONS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDuration(d)}
                    className={`py-1.5 rounded-lg text-xs font-mono font-medium transition-colors cursor-pointer ${
                      duration === d
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Quality
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {VIDEO_RESOLUTIONS.map((res) => (
                  <button
                    key={res}
                    type="button"
                    onClick={() => setResolution(res)}
                    className={`py-1.5 rounded-lg text-xs font-mono font-medium transition-colors cursor-pointer ${
                      resolution === res
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    {res}
                  </button>
                ))}
              </div>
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
                <span>Pro Subscription Required for Video AI</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Video AI Studio unlocks on the Pro plan with 20 cinematic video generations per month up to 15 seconds in 1080p.
              </p>
              <button
                type="button"
                onClick={() => onOpenUpgrade('pro')}
                className="w-full py-2.5 px-4 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                Upgrade to Pro
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleGenerate}
              disabled={!prompt.trim() || isGenerating}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
            >
              <Clapperboard className="w-4 h-4" />
              <span>
                {isGenerating
                  ? `Rendering (${elapsedSec}s)...`
                  : 'Generate Video'}
              </span>
            </button>
          )}
        </div>

        {/* Right Video Stage & Storyboard Preset */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-6">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] p-5 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
                Cinema Playback Stage
              </h3>
              {activeVideo && (
                <a
                  href={activeVideo.url}
                  download={`yourai-video-${activeVideo.id}.mp4`}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-xs font-medium hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download MP4</span>
                </a>
              )}
            </div>

            {isGenerating ? (
              <div className="aspect-video rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#0B0F17] flex flex-col items-center justify-center gap-3 p-8 text-center">
                <div className="w-9 h-9 rounded-full border-2 border-blue-600 border-t-transparent animate-spin" />
                <div className="text-sm font-medium text-slate-900 dark:text-white">
                  Rendering {duration} · {resolution} cinematic video...
                </div>
                <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  Elapsed {elapsedSec}s — video synthesis typically takes 30 to 90 seconds
                </div>
              </div>
            ) : activeVideo ? (
              <div className="space-y-3">
                <div className="rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 bg-black flex items-center justify-center">
                  <video
                    src={activeVideo.url}
                    controls
                    loop
                    playsInline
                    className="max-h-[520px] w-full"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="truncate max-w-xl">{activeVideo.prompt}</span>
                  <span className="font-mono tabular-nums shrink-0">
                    {activeVideo.duration} · {activeVideo.resolution} · {activeVideo.aspectRatio}
                  </span>
                </div>
              </div>
            ) : (
              <div className="aspect-video rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] flex flex-col items-center justify-center gap-2 p-8 text-center">
                <Film className="w-8 h-8 text-slate-400" />
                <div className="text-sm font-medium text-slate-900 dark:text-white">
                  Your generated AI video will play here
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md">
                  Describe a scene or upload a starting frame to animate. Click the sample storyboard below to preload a cinematic camera prompt.
                </p>
              </div>
            )}
          </div>

          {/* Storyboard Preset */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
              Scene Storyboard Inspiration
            </h3>
            <div className="grid grid-cols-1 gap-4">
              {SHOWCASE_PRESETS.videos.map((preset) => (
                <button
                  key={preset.title}
                  type="button"
                  onClick={() => {
                    setPrompt(preset.prompt);
                    setAspectRatio(preset.aspectRatio);
                    setDuration(preset.duration);
                  }}
                  className="group text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] overflow-hidden hover:border-blue-500/60 transition-colors cursor-pointer grid grid-cols-1 sm:grid-cols-12 items-stretch"
                >
                  <div className="sm:col-span-5 aspect-video sm:aspect-auto bg-slate-900 overflow-hidden">
                    <img
                      src={preset.thumbnailUrl}
                      alt={preset.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
                    />
                  </div>
                  <div className="sm:col-span-7 p-4 flex flex-col justify-center space-y-1.5">
                    <div className="text-sm font-semibold text-slate-950 dark:text-white">
                      {preset.title}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {preset.prompt}
                    </p>
                    <div className="text-[11px] font-mono text-blue-600 dark:text-blue-400 pt-1">
                      Load scene prompt · {preset.duration} · {preset.aspectRatio}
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
