import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Folder,
  FolderOpen,
  FolderPlus,
  Plus,
  Settings2,
  Trash2,
} from 'lucide-react';
import { RaidContentFolder, Slide } from '../types/raid';
import { CATEGORY_BADGE_STYLES } from './ContentFolderModal';

interface SlideDeckProps {
  folders: RaidContentFolder[];
  activeFolder: RaidContentFolder;
  slides: Slide[];
  activeSlideId: string;
  readOnly?: boolean;
  onSelectFolder: (folderId: string) => void;
  onOpenFolderModal: () => void;
  onSelectSlide: (id: string) => void;
  onAddSlide: () => void;
  onDuplicateSlide: (id: string) => void;
  onDeleteSlide: (id: string) => void;
  onMoveSlide: (id: string, dir: -1 | 1) => void;
  onUpdateSlideMeta: (id: string, patch: { title?: string; notes?: string }) => void;
}

export const SlideDeck: React.FC<SlideDeckProps> = ({
  folders,
  activeFolder,
  slides,
  activeSlideId,
  readOnly = false,
  onSelectFolder,
  onOpenFolderModal,
  onSelectSlide,
  onAddSlide,
  onDuplicateSlide,
  onDeleteSlide,
  onMoveSlide,
  onUpdateSlideMeta,
}) => {
  const activeIndex = slides.findIndex((s) => s.id === activeSlideId);
  const activeSlide = slides[activeIndex] ?? slides[0];

  return (
    <div className="flex shrink-0 flex-col border-b border-slate-800/90 bg-[#0d111a] text-xs select-none">
      {/* Row 1: Content Folders (絶 / 零式 / 極 / その他) + Active Phase Meta */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-800/70 px-3 py-1.5">
        {/* Content Folder Tabs */}
        <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto">
          <span className="shrink-0 text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
            フォルダ
          </span>
          {folders.map((folder) => {
            const isActive = folder.id === activeFolder.id;
            return (
              <button
                key={folder.id}
                type="button"
                onClick={() => onSelectFolder(folder.id)}
                className={`flex shrink-0 items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                  isActive
                    ? 'border-indigo-500/70 bg-indigo-500/20 text-indigo-100 shadow-xs'
                    : 'border-slate-800 bg-[#111622] text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                {isActive ? (
                  <FolderOpen className="h-3.5 w-3.5 text-indigo-400" />
                ) : (
                  <Folder className="h-3.5 w-3.5 text-slate-500" />
                )}
                <span
                  className={`rounded px-1 py-0.2 text-[9px] font-bold ${
                    CATEGORY_BADGE_STYLES[folder.category]
                  }`}
                >
                  {folder.category}
                </span>
                <span className="max-w-[130px] truncate">{folder.name}</span>
                <span className="text-[10px] opacity-60">({folder.slides.length})</span>
              </button>
            );
          })}

          {!readOnly && (
            <button
              type="button"
              onClick={onOpenFolderModal}
              title="新しいコンテンツフォルダの作成・管理"
              className="flex shrink-0 items-center gap-1 rounded-md border border-dashed border-slate-700 px-2 py-1 text-[11px] text-slate-400 transition hover:border-indigo-500/60 hover:bg-slate-800/70 hover:text-indigo-200"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              <span>フォルダ管理</span>
              <Settings2 className="h-3 w-3 opacity-60" />
            </button>
          )}
        </div>

        {/* Right: Active Phase Title & Notes inline */}
        {activeSlide && (
          <div className="hidden shrink-0 items-center gap-1.5 lg:flex">
            {readOnly ? (
              activeSlide.notes && (
                <span className="max-w-[360px] truncate rounded bg-[#0b0f17] px-2.5 py-1 text-[11px] text-slate-300">
                  {activeSlide.notes}
                </span>
              )
            ) : (
              <>
                <input
                  type="text"
                  value={activeSlide.title}
                  onChange={(e) => onUpdateSlideMeta(activeSlide.id, { title: e.target.value })}
                  placeholder="フェーズ名"
                  className="w-40 rounded border border-slate-800 bg-[#0b0f17] px-2 py-1 text-[11px] font-semibold text-indigo-200 focus:border-indigo-500 focus:outline-none"
                />
                <input
                  type="text"
                  value={activeSlide.notes}
                  onChange={(e) => onUpdateSlideMeta(activeSlide.id, { notes: e.target.value })}
                  placeholder="ギミック解説メモ..."
                  className="w-60 rounded border border-slate-800 bg-[#0b0f17] px-2 py-1 text-[11px] text-slate-300 placeholder-slate-500 focus:border-indigo-500 focus:outline-none xl:w-72"
                />
              </>
            )}
          </div>
        )}
      </div>

      {/* Row 2: Phases (Slides) Switcher + Add Phase */}
      <div className="flex items-center gap-2 bg-[#111622]/90 px-3 py-1.5">
        {/* Prev / Next Phase Controls */}
        <div className="flex shrink-0 items-center gap-0.5 border-r border-slate-800 pr-2">
          <button
            type="button"
            onClick={() => {
              const prev = (activeIndex - 1 + slides.length) % slides.length;
              onSelectSlide(slides[prev].id);
            }}
            disabled={slides.length <= 1}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100 disabled:opacity-35"
            title="前のフェーズ"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              const next = (activeIndex + 1) % slides.length;
              onSelectSlide(slides[next].id);
            }}
            disabled={slides.length <= 1}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100 disabled:opacity-35"
            title="次のフェーズ"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Phase Tabs Strip */}
        <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto">
          <span className="shrink-0 text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
            フェーズ
          </span>
          {slides.map((slide, idx) => {
            const isActive = slide.id === activeSlideId;
            return (
              <div
                key={slide.id}
                onClick={() => onSelectSlide(slide.id)}
                className={`group flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1 transition ${
                  isActive
                    ? 'border-amber-500/70 bg-amber-500/15 text-amber-100 shadow-xs'
                    : 'border-slate-800 bg-[#0b0f17] text-slate-300 hover:border-slate-700 hover:bg-slate-800/70'
                }`}
              >
                <span className="rounded bg-slate-900/90 px-1 py-0.2 font-mono text-[10px] text-slate-400">
                  {idx + 1}
                </span>
                <span className="max-w-[140px] truncate text-[11px] font-medium">
                  {slide.title || `Phase ${idx + 1}`}
                </span>

                {/* Mini Actions on hover or when active */}
                {!readOnly && (
                  <div
                    className={`flex items-center gap-0.5 transition ${
                      isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onMoveSlide(slide.id, -1);
                      }}
                      disabled={idx === 0}
                      className="rounded p-0.5 text-slate-400 hover:bg-slate-700 hover:text-white disabled:opacity-25"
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
                      className="rounded p-0.5 text-slate-400 hover:bg-slate-700 hover:text-white disabled:opacity-25"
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
                )}
              </div>
            );
          })}

          {!readOnly && (
            <button
              type="button"
              onClick={onAddSlide}
              title="フェーズを追加"
              aria-label="フェーズを追加"
              className="flex shrink-0 items-center justify-center rounded-md border border-dashed border-slate-700 p-1.5 text-slate-300 transition hover:border-amber-500/60 hover:bg-slate-800/70 hover:text-amber-200"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
