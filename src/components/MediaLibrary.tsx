import { useState } from 'react';
import { Download, Film, FolderOpen, Image as ImageIcon, Search, Trash2, X } from 'lucide-react';
import type { GeneratedMediaItem, WorkspaceTab } from '../types';

interface MediaLibraryProps {
  items: GeneratedMediaItem[];
  onDelete: (id: string) => void;
  onNavigateTab: (tab: WorkspaceTab) => void;
}

export function MediaLibrary({
  items,
  onDelete,
  onNavigateTab,
}: MediaLibraryProps) {
  const [filter, setFilter] = useState<'all' | 'image' | 'video'>('all');
  const [queryText, setQueryText] = useState('');
  const [selectedItem, setSelectedItem] = useState<GeneratedMediaItem | null>(null);

  const filtered = items.filter((item) => {
    const matchesKind = filter === 'all' || item.kind === filter;
    const matchesQuery =
      !queryText.trim() ||
      item.prompt.toLowerCase().includes(queryText.trim().toLowerCase());
    return matchesKind && matchesQuery;
  });

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
        {/* Filter & Search Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-fit">
            {(['all', 'image', 'video'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`px-3.5 py-1.5 rounded-md text-xs font-medium capitalize transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  filter === tab
                    ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                {tab === 'all' ? `All (${items.length})` : tab === 'image' ? 'Images' : 'Videos'}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Search prompts..."
              className="w-full pl-9 pr-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>

        {/* Empty State */}
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111622] p-12 text-center space-y-4">
            <FolderOpen className="w-9 h-9 text-slate-400 mx-auto" />
            <div className="space-y-1">
              <h3 className="text-base font-semibold text-slate-950 dark:text-white">
                {items.length === 0 ? 'No generated media yet' : 'No matching items'}
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                {items.length === 0
                  ? 'Images and videos you create in Image Studio or Video Studio are saved here for quick playback and download.'
                  : 'Try clearing your search filter or switching tabs.'}
              </p>
            </div>
            {items.length === 0 && (
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigateTab('image')}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ImageIcon className="w-4 h-4" />
                  <span>Open Image Studio</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('video')}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Film className="w-4 h-4" />
                  <span>Open Video Studio</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] overflow-hidden flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => setSelectedItem(item)}
                  className="aspect-video bg-slate-950 overflow-hidden relative cursor-pointer group"
                >
                  {item.kind === 'image' ? (
                    <img
                      src={item.url}
                      alt={item.prompt}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
                    />
                  ) : (
                    <video
                      src={item.url}
                      muted
                      playsInline
                      className="w-full h-full object-cover"
                    />
                  )}
                </button>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                      {item.kind === 'image' ? 'Image' : 'Video'} · {item.aspectRatio} ·{' '}
                      {item.resolution}
                      {item.duration ? ` · ${item.duration}` : ''}
                    </div>
                    <p className="text-sm text-slate-900 dark:text-slate-100 line-clamp-2 leading-snug">
                      {item.prompt}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800/80">
                    <a
                      href={item.url}
                      download={`yourai-${item.id}.${item.kind === 'image' ? 'png' : 'mp4'}`}
                      className="flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => onDelete(item.id)}
                      aria-label="Delete item"
                      className="p-1.5 text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Preview Lightbox */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="max-w-4xl w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <div className="text-sm font-medium text-slate-900 dark:text-white truncate pr-4">
                {selectedItem.prompt}
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                aria-label="Close preview"
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-950 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-black flex items-center justify-center max-h-[75vh]">
              {selectedItem.kind === 'image' ? (
                <img
                  src={selectedItem.url}
                  alt={selectedItem.prompt}
                  referrerPolicy="no-referrer"
                  className="max-h-[75vh] w-auto object-contain"
                />
              ) : (
                <video
                  src={selectedItem.url}
                  controls
                  autoPlay
                  loop
                  playsInline
                  className="max-h-[75vh] w-full"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
