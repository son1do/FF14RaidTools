import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckSquare,
  ClipboardCopy,
  Download,
  LayoutGrid,
  Loader2,
  Square,
  X,
} from 'lucide-react';
import { RaidContentFolder, Slide } from '../types/raid';
import {
  composeSheetPngBlob,
  copyBlobToClipboard,
  downloadBlob,
} from '../lib/exportUtils';
import { RaidCanvas } from './RaidCanvas';
import { CATEGORY_BADGE_STYLES } from './ContentFolderModal';

interface SheetExportModalProps {
  isOpen: boolean;
  folder: RaidContentFolder;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

const noop = () => {};

const SlidePreviewCard: React.FC<{
  index: number;
  selectedOrder: number | null;
  folder: RaidContentFolder;
  slide: Slide;
  isSelected: boolean;
  onToggleSelect: (slideId: string) => void;
  registerSvg: (slideId: string, el: SVGSVGElement | null) => void;
}> = ({ index, selectedOrder, folder, slide, isSelected, onToggleSelect, registerSvg }) => {
  const localRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    registerSvg(slide.id, localRef.current);
    return () => registerSvg(slide.id, null);
  }, [slide.id, registerSvg]);

  return (
    <div
      onClick={() => onToggleSelect(slide.id)}
      className={`flex cursor-pointer flex-col overflow-hidden rounded-xl border p-2.5 transition ${
        isSelected
          ? 'border-indigo-500/80 bg-[#0b0f17] ring-1 ring-indigo-500/30'
          : 'border-slate-800/80 bg-[#0b0f17]/50 opacity-45 hover:opacity-75'
      }`}
    >
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          {isSelected ? (
            <CheckSquare className="h-4 w-4 shrink-0 text-indigo-400" />
          ) : (
            <Square className="h-4 w-4 shrink-0 text-slate-500" />
          )}
          <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300">
            #{selectedOrder ?? index + 1}
          </span>
          <span className="truncate text-xs font-bold text-slate-100">
            {slide.title || `Phase ${index + 1}`}
          </span>
        </div>
        <span
          className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
            isSelected
              ? 'bg-indigo-500/20 text-indigo-200'
              : 'bg-slate-800 text-slate-400'
          }`}
        >
          {isSelected ? '含める' : '除外'}
        </span>
      </div>
      <div className="pointer-events-none aspect-square w-full overflow-hidden rounded-lg border border-slate-800/80">
        <RaidCanvas
          svgRef={localRef}
          arena={folder.arena}
          contentName={folder.name}
          contentCategory={folder.category}
          phaseTitle={slide.title}
          objects={slide.objects}
          selectedIds={[]}
          snapToGrid={false}
          zoom={1}
          readOnly
          activeTool="select"
          lineToolStyle="arrow"
          penColor="#facc15"
          penWidth={4}
          laserStrokes={[]}
          nowMs={0}
          peers={[]}
          activeSlideId={slide.id}
          onSelectIds={noop}
          onCreateObject={noop}
          onEmitLaser={noop}
          onUpdateObject={noop}
          onBatchUpdateObjects={noop}
          onCursorMove={noop}
        />
      </div>
      <div className="mt-2 min-h-[36px] rounded-md bg-[#111622] px-2 py-1.5 text-[11px] leading-snug text-slate-300">
        {slide.notes?.trim() ? (
          <p className="line-clamp-2">{slide.notes}</p>
        ) : (
          <span className="text-slate-600">（解説メモなし）</span>
        )}
      </div>
    </div>
  );
};

export const SheetExportModal: React.FC<SheetExportModalProps> = ({
  isOpen,
  folder,
  onClose,
  onNotify,
}) => {
  const [columns, setColumns] = useState<2 | 3>(folder.slides.length >= 3 ? 3 : 2);
  const [selectedIds, setSelectedIds] = useState<string[]>(() => folder.slides.map((s) => s.id));
  const [busy, setBusy] = useState<'download' | 'copy' | null>(null);
  const [copied, setCopied] = useState(false);
  const svgMapRef = useRef<Map<string, SVGSVGElement | null>>(new Map());

  // Reset selection to all slides when modal opens or folder changes
  useEffect(() => {
    if (isOpen) {
      setSelectedIds(folder.slides.map((s) => s.id));
      setColumns(folder.slides.length >= 3 ? 3 : 2);
    }
  }, [isOpen, folder.id, folder.slides]);

  const registerSvg = (slideId: string, el: SVGSVGElement | null) => {
    svgMapRef.current.set(slideId, el);
  };

  const selectedSlides = useMemo(
    () => folder.slides.filter((s) => selectedIds.includes(s.id)),
    [folder.slides, selectedIds]
  );

  if (!isOpen) return null;

  const toggleSlide = (slideId: string) => {
    setSelectedIds((prev) =>
      prev.includes(slideId) ? prev.filter((id) => id !== slideId) : [...prev, slideId]
    );
  };

  const buildFilteredPayload = () => {
    const filteredFolder: RaidContentFolder = {
      ...folder,
      slides: selectedSlides,
    };
    const svgs = selectedSlides.map((s) => svgMapRef.current.get(s.id) ?? null);
    return { filteredFolder, svgs };
  };

  const handleDownload = async () => {
    if (selectedSlides.length === 0) return;
    setBusy('download');
    try {
      const { filteredFolder, svgs } = buildFilteredPayload();
      const blob = await composeSheetPngBlob(filteredFolder, svgs, columns);
      const safeName = (folder.name || 'ff14-raid').replace(
        /[^a-zA-Z0-9_\-\u3040-\u30ff\u4e00-\u9faf]/g,
        '_'
      );
      downloadBlob(blob, `${safeName}_sheet.png`);
      onNotify(`${selectedSlides.length}フェーズのまとめシートをPNG保存しました`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'シート書き出しに失敗しました');
    } finally {
      setBusy(null);
    }
  };

  const handleCopy = async () => {
    if (selectedSlides.length === 0) return;
    setBusy('copy');
    try {
      const { filteredFolder, svgs } = buildFilteredPayload();
      const blob = await composeSheetPngBlob(filteredFolder, svgs, columns);
      await copyBlobToClipboard(blob);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
      onNotify(`${selectedSlides.length}フェーズのシートをコピーしました（Discord等に Ctrl+V で貼れます）`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'シートのコピーに失敗しました');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col rounded-2xl border border-slate-800 bg-[#111622] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <LayoutGrid className="h-5 w-5 text-indigo-400" />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-slate-100">まとめシート書き出し</h2>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    CATEGORY_BADGE_STYLES[folder.category]
                  }`}
                >
                  {folder.category}
                </span>
                <span className="text-xs font-semibold text-slate-300">{folder.name}</span>
              </div>
              <p className="text-[11px] text-slate-400">
                各カードをクリックして含めるフェーズを選択できます（{selectedSlides.length} / {folder.slides.length} 選択中）
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Select All / Clear */}
            <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#0b0f17] p-1 text-xs">
              <button
                type="button"
                onClick={() => setSelectedIds(folder.slides.map((s) => s.id))}
                className="rounded-md px-2 py-1 text-[11px] text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                全選択
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="rounded-md px-2 py-1 text-[11px] text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                全解除
              </button>
            </div>

            {/* Column selector */}
            <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#0b0f17] p-1 text-xs">
              {([2, 3] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColumns(c)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                    columns === c
                      ? 'bg-indigo-500 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {c}列
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={busy !== null || selectedSlides.length === 0}
              onClick={handleCopy}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                copied
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-indigo-500 text-white hover:bg-indigo-400'
              }`}
            >
              {busy === 'copy' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : copied ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <ClipboardCopy className="h-3.5 w-3.5" />
              )}
              <span>{copied ? 'コピー済' : 'シートを画像コピー'}</span>
            </button>

            <button
              type="button"
              disabled={busy !== null || selectedSlides.length === 0}
              onClick={handleDownload}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-100 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {busy === 'download' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5 text-sky-400" />
              )}
              <span>PNG保存</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Live Grid Preview */}
        <div className="flex-1 overflow-y-auto p-4">
          <div
            className={`grid gap-3 ${
              columns === 3 ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2'
            }`}
          >
            {folder.slides.map((slide, idx) => {
              const isSelected = selectedIds.includes(slide.id);
              const selectedOrder = isSelected
                ? selectedSlides.findIndex((s) => s.id === slide.id) + 1
                : null;
              return (
                <SlidePreviewCard
                  key={slide.id}
                  index={idx}
                  selectedOrder={selectedOrder}
                  folder={folder}
                  slide={slide}
                  isSelected={isSelected}
                  onToggleSelect={toggleSlide}
                  registerSvg={registerSvg}
                />
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
