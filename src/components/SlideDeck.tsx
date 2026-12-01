import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Pause,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import { Slide } from '../types/raid';

interface SlideDeckProps {
  slides: Slide[];
  activeSlideId: string;
  isPlaying: boolean;
  onSelectSlide: (id: string) => void;
  onAddSlide: () => void;
  onDuplicateSlide: (id: string) => void;
  onDeleteSlide: (id: string) => void;
  onMoveSlide: (id: string, dir: -1 | 1) => void;
  onUpdateSlideMeta: (id: string, patch: { title?: string; notes?: string }) => void;
  onTogglePlay: () => void;
}

export const SlideDeck: React.FC<SlideDeckProps> = ({
  slides,
  activeSlideId,
  isPlaying,
  onSelectSlide,
  onAddSlide,
  onDuplicateSlide,
  onDeleteSlide,
  onMoveSlide,
  onUpdateSlideMeta,
  onTogglePlay,
}) => {
  const activeIndex = slides.findIndex((s) => s.id === activeSlideId);
  const activeSlide = slides[activeIndex] ?? slides[0];

  return (
    <footer className="flex shrink-0 flex-col border-t border-slate-800 bg-slate-900/95">
      {/* Active Slide Title & Notes Bar */}
      {activeSlide && (
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-800/80 px-3 py-1.5 text-xs">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                const prev = (activeIndex - 1 + slides.length) % slides.length;
                onSelectSlide(slides[prev].id);
              }}
              disabled={slides.length <= 1}
              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100 disabled:opacity-40"
              title="前のフェーズ"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onTogglePlay}
              disabled={slides.length <= 1}
              className={`flex items-center gap-1 rounded px-2 py-1 font-medium transition disabled:opacity-40 ${
                isPlaying
                  ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/50'
                  : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
              title="フェーズ自動再生 (2秒間隔)"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{isPlaying ? '停止' : '再生'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const next = (activeIndex + 1) % slides.length;
                onSelectSlide(slides[next].id);
              }}
              disabled={slides.length <= 1}
              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100 disabled:opacity-40"
              title="次のフェーズ"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <input
            type="text"
            value={activeSlide.title}
            onChange={(e) => onUpdateSlideMeta(activeSlide.id, { title: e.target.value })}
            placeholder="フェーズ名"
            className="w-48 rounded border border-slate-700/80 bg-slate-950 px-2 py-1 font-semibold text-amber-200 focus:border-amber-500 focus:outline-none"
          />

          <input
            type="text"
            value={activeSlide.notes}
            onChange={(e) => onUpdateSlideMeta(activeSlide.id, { notes: e.target.value })}
            placeholder="ギミック解説・タイムラインメモを入力..."
            className="min-w-[200px] flex-1 rounded border border-slate-700/80 bg-slate-950 px-2.5 py-1 text-slate-200 focus:border-sky-500 focus:outline-none"
          />
        </div>
      )}

      {/* Slide Thumbnails Strip */}
      <div className="flex items-center gap-2 overflow-x-auto px-3 py-2">
        {slides.map((slide, idx) => {
          const isActive = slide.id === activeSlideId;
          return (
            <div
              key={slide.id}
              onClick={() => onSelectSlide(slide.id)}
              className={`group relative flex min-w-[156px] max-w-[190px] shrink-0 cursor-pointer flex-col rounded-lg border px-2.5 py-2 transition ${
                isActive
                  ? 'border-amber-500 bg-amber-500/15 shadow-sm'
                  : 'border-slate-700/80 bg-slate-800/60 hover:border-slate-600 hover:bg-slate-800'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="rounded bg-slate-950/70 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                  #{idx + 1}
                </span>
                <div className="flex items-center gap-0.5 opacity-0 transition group-hover:opacity-100">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onMoveSlide(slide.id, -1);
                    }}
                    disabled={idx === 0}
                    className="rounded p-0.5 text-slate-400 hover:bg-slate-700 hover:text-white disabled:opacity-30"
                    title="左へ移動"
                  >
                    <ChevronLeft className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onMoveSlide(slide.id, 1);
                    }}
                    disabled={idx === slides.length - 1}
                    className="rounded p-0.5 text-slate-400 hover:bg-slate-700 hover:text-white disabled:opacity-30"
                    title="右へ移動"
                  >
                    <ChevronRight className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDuplicateSlide(slide.id);
                    }}
                    className="rounded p-0.5 text-slate-400 hover:bg-slate-700 hover:text-white"
                    title="このフェーズを複製"
                  >
                    <Copy className="h-3 w-3" />
                  </button>
                  {slides.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteSlide(slide.id);
                      }}
                      className="rounded p-0.5 text-red-400 hover:bg-red-500/20"
                      title="削除"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
              <div className="mt-1 truncate text-xs font-medium text-slate-100">
                {slide.title || `Phase ${idx + 1}`}
              </div>
              <div className="truncate text-[10px] text-slate-400">
                {slide.objects.length} オブジェクト
              </div>
            </div>
          );
        })}

        <button
          type="button"
          onClick={onAddSlide}
          className="flex h-[62px] min-w-[110px] shrink-0 items-center justify-center gap-1 rounded-lg border border-dashed border-slate-700 text-xs font-medium text-slate-400 transition hover:border-amber-500/60 hover:bg-slate-800/60 hover:text-amber-200"
        >
          <Plus className="h-4 w-4" />
          フェーズ追加
        </button>
      </div>
    </footer>
  );
};
