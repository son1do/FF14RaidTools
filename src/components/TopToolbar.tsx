import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Circle,
  Copy,
  Disc,
  FlipHorizontal2,
  FlipVertical2,
  ImagePlus,
  Lock,
  Magnet,
  Minus,
  MousePointer2,
  PenTool,
  Radio,
  Redo2,
  RotateCw,
  Shapes,
  Slice,
  Slash,
  Trash2,
  Type,
  Undo2,
  Unlock,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { BoardObject, EditorTool } from '../types/raid';
import { SlideTransformKind } from '../lib/presetsAndMacro';
import {
  createAoeCircle,
  createAoeCone,
  createAoeCross,
  createAoeDonut,
  createAoeLine,
  createAoeSafe,
} from '../lib/defaults';

interface TopToolbarProps {
  activeTool: EditorTool;
  lineToolStyle: 'arrow' | 'line' | 'tether';
  penColor: string;
  penWidth: number;
  selectedObjects: BoardObject[];
  canUndo: boolean;
  canRedo: boolean;
  snapToGrid: boolean;
  zoom: number;
  onSelectTool: (tool: EditorTool) => void;
  onChangeLineStyle: (style: 'arrow' | 'line' | 'tether') => void;
  onChangePenColor: (color: string) => void;
  onChangePenWidth: (width: number) => void;
  onAddShape: (obj: BoardObject) => void;
  onQuickUploadImage: (file: File) => void;
  onDuplicateSelected: () => void;
  onToggleLockSelected: () => void;
  onDeleteSelected: () => void;
  onTransformSlide: (
    kind: SlideTransformKind,
    duplicateAsNewPhase: boolean,
    keepWaymarksFixed: boolean
  ) => void;
  onUndo: () => void;
  onRedo: () => void;
  onToggleSnap: () => void;
  onChangeZoom: (next: number) => void;
}

const PEN_COLORS = ['#facc15', '#38bdf8', '#f97316', '#ef4444', '#4ade80', '#c084fc', '#ffffff'];

export const TopToolbar: React.FC<TopToolbarProps> = ({
  activeTool,
  lineToolStyle,
  penColor,
  penWidth,
  selectedObjects,
  canUndo,
  canRedo,
  snapToGrid,
  zoom,
  onSelectTool,
  onChangeLineStyle,
  onChangePenColor,
  onChangePenWidth,
  onAddShape,
  onQuickUploadImage,
  onDuplicateSelected,
  onToggleLockSelected,
  onDeleteSelected,
  onTransformSlide,
  onUndo,
  onRedo,
  onToggleSnap,
  onChangeZoom,
}) => {
  const [shapeMenuOpen, setShapeMenuOpen] = useState(false);
  const [transformMenuOpen, setTransformMenuOpen] = useState(false);
  const [keepWaymarksFixed, setKeepWaymarksFixed] = useState(true);
  const shapeMenuRef = useRef<HTMLDivElement | null>(null);
  const transformMenuRef = useRef<HTMLDivElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (shapeMenuRef.current && !shapeMenuRef.current.contains(e.target as Node)) {
        setShapeMenuOpen(false);
      }
      if (transformMenuRef.current && !transformMenuRef.current.contains(e.target as Node)) {
        setTransformMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const hasSelection = selectedObjects.length > 0;
  const isLocked = hasSelection && selectedObjects.every((o) => Boolean(o.locked));

  const toolBtn = (active: boolean) =>
    `flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
      active
        ? 'bg-indigo-500/25 text-indigo-100 ring-1 ring-indigo-500/60'
        : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
    }`;

  return (
    <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-slate-800/90 bg-[#111622] px-3 text-xs select-none">
      {/* Left/Center Primary Drawing & Action Tools */}
      <div className="flex items-center gap-1 overflow-x-auto">
        {/* Select */}
        <button
          type="button"
          onClick={() => onSelectTool('select')}
          title="選択ツール (V)"
          className={toolBtn(activeTool === 'select')}
        >
          <MousePointer2 className="h-3.5 w-3.5" />
          <span>選択</span>
        </button>

        {/* Shape dropdown */}
        <div ref={shapeMenuRef} className="relative">
          <button
            type="button"
            onClick={() => setShapeMenuOpen((v) => !v)}
            title="図形・AoEを追加"
            className={toolBtn(shapeMenuOpen)}
          >
            <Shapes className="h-3.5 w-3.5 text-orange-400" />
            <span>図形</span>
            <ChevronDown className="h-3 w-3 opacity-70" />
          </button>

          {shapeMenuOpen && (
            <div className="fixed z-40 mt-1.5 w-44 rounded-xl border border-slate-700/90 bg-[#111622] p-1.5 shadow-2xl">
              <button
                type="button"
                onClick={() => {
                  onAddShape(createAoeCircle(400, 400));
                  setShapeMenuOpen(false);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-slate-200 hover:bg-slate-800"
              >
                <Circle className="h-3.5 w-3.5 text-orange-400" />
                円形 AoE
              </button>
              <button
                type="button"
                onClick={() => {
                  onAddShape(createAoeDonut(400, 400));
                  setShapeMenuOpen(false);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-slate-200 hover:bg-slate-800"
              >
                <Disc className="h-3.5 w-3.5 text-orange-400" />
                ドーナツ AoE
              </button>
              <button
                type="button"
                onClick={() => {
                  onAddShape(createAoeCone(400, 400));
                  setShapeMenuOpen(false);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-slate-200 hover:bg-slate-800"
              >
                <Slice className="h-3.5 w-3.5 text-orange-400" />
                扇形 AoE
              </button>
              <button
                type="button"
                onClick={() => {
                  onAddShape(createAoeLine(400, 520));
                  setShapeMenuOpen(false);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-slate-200 hover:bg-slate-800"
              >
                <Minus className="h-3.5 w-3.5 -rotate-90 text-orange-400" />
                直線 AoE
              </button>
              <button
                type="button"
                onClick={() => {
                  onAddShape(createAoeCross(400, 400));
                  setShapeMenuOpen(false);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-slate-200 hover:bg-slate-800"
              >
                <Shapes className="h-3.5 w-3.5 text-orange-400" />
                十字 / X字 AoE
              </button>
              <button
                type="button"
                onClick={() => {
                  onAddShape(createAoeSafe(400, 400));
                  setShapeMenuOpen(false);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-emerald-300 hover:bg-slate-800"
              >
                <Circle className="h-3.5 w-3.5 text-emerald-400" />
                安置ゾーン
              </button>
            </div>
          )}
        </div>

        {/* Line / Arrow / Tether */}
        <button
          type="button"
          onClick={() => onSelectTool('line')}
          title="直線・矢印ツール (L) — ドラッグで描画 / Shiftで45°固定"
          className={toolBtn(activeTool === 'line')}
        >
          <Slash className="h-3.5 w-3.5 text-sky-400" />
          <span>直線</span>
        </button>

        {/* Line sub-options when active */}
        {activeTool === 'line' && (
          <div className="flex items-center gap-0.5 rounded-md border border-slate-800 bg-[#0b0f17] p-0.5">
            {(
              [
                { id: 'arrow', label: '矢印' },
                { id: 'line', label: '直線' },
                { id: 'tether', label: '発光' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeLineStyle(opt.id)}
                className={`rounded px-1.5 py-0.5 text-[10px] font-semibold transition ${
                  lineToolStyle === opt.id
                    ? 'bg-indigo-500 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}

        {/* Pen (Freehand) */}
        <button
          type="button"
          onClick={() => onSelectTool('pen')}
          title="ペンツール (P) — フリーハンド描画"
          className={toolBtn(activeTool === 'pen')}
        >
          <PenTool className="h-3.5 w-3.5 text-amber-400" />
          <span>ペン</span>
        </button>

        {/* Pen sub-options when active */}
        {activeTool === 'pen' && (
          <div className="flex items-center gap-1.5 rounded-md border border-slate-800 bg-[#0b0f17] px-2 py-1">
            <div className="flex items-center gap-1">
              {PEN_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => onChangePenColor(c)}
                  className={`h-3.5 w-3.5 rounded-full border ${
                    penColor === c ? 'scale-115 border-white' : 'border-slate-700'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
            <input
              type="range"
              min={2}
              max={12}
              value={penWidth}
              onChange={(e) => onChangePenWidth(Number(e.target.value))}
              title={`太さ: ${penWidth}px`}
              className="w-14 accent-indigo-500"
            />
          </div>
        )}

        {/* Laser Pointer (Realtime VC explanation) */}
        <button
          type="button"
          onClick={() => onSelectTool('laser')}
          title="レーザーポインター (K) — 赤い光跡を全員にリアルタイム表示（数秒で消えます）"
          className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
            activeTool === 'laser'
              ? 'bg-red-500/25 text-red-200 ring-1 ring-red-500/60'
              : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
          }`}
        >
          <Radio className="h-3.5 w-3.5 text-red-400" />
          <span>レーザー</span>
        </button>

        {/* Text */}
        <button
          type="button"
          onClick={() => onSelectTool('text')}
          title="テキストツール (T) — キャンバスをクリックして配置"
          className={toolBtn(activeTool === 'text')}
        >
          <Type className="h-3.5 w-3.5 text-slate-200" />
          <span>テキスト</span>
        </button>

        {/* Image quick insert */}
        <button
          type="button"
          onClick={() => imageInputRef.current?.click()}
          title="画像をキャンバスに配置"
          className={toolBtn(false)}
        >
          <ImagePlus className="h-3.5 w-3.5 text-emerald-400" />
          <span>画像</span>
        </button>
        <input
          ref={imageInputRef}
          type="file"
          accept="image/*"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onQuickUploadImage(file);
            e.target.value = '';
          }}
          className="hidden"
        />

        <div className="mx-1 h-5 w-px bg-slate-800" />

        {/* Object Actions: Duplicate, Lock, Delete */}
        <button
          type="button"
          onClick={onDuplicateSelected}
          disabled={!hasSelection}
          title="選択オブジェクトを複製 (Ctrl+D)"
          className="flex items-center gap-1 rounded-md px-2 py-1.5 text-slate-300 transition hover:bg-slate-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
        >
          <Copy className="h-3.5 w-3.5" />
          <span className="hidden md:inline">複製</span>
        </button>

        <button
          type="button"
          onClick={onToggleLockSelected}
          disabled={!hasSelection}
          title={isLocked ? 'ロック解除' : '選択オブジェクトをロック'}
          className={`flex items-center gap-1 rounded-md px-2 py-1.5 transition disabled:cursor-not-allowed disabled:opacity-35 ${
            isLocked
              ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40'
              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
          }`}
        >
          {isLocked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
          <span className="hidden md:inline">{isLocked ? '解除' : 'ロック'}</span>
        </button>

        <button
          type="button"
          onClick={onDeleteSelected}
          disabled={!hasSelection}
          title="選択オブジェクトを削除 (Delete)"
          className="flex items-center gap-1 rounded-md px-2 py-1.5 text-red-400 transition hover:bg-red-500/20 hover:text-red-300 disabled:cursor-not-allowed disabled:opacity-35"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span className="hidden md:inline">削除</span>
        </button>

        <div className="mx-1 h-5 w-px bg-slate-800" />

        {/* Whole Slide Flip / Rotate Dropdown */}
        <div ref={transformMenuRef} className="relative">
          <button
            type="button"
            onClick={() => setTransformMenuOpen((v) => !v)}
            title="ページ全体を反転・回転（新フェーズ複製も可）"
            className={toolBtn(transformMenuOpen)}
          >
            <FlipHorizontal2 className="h-3.5 w-3.5 text-sky-400" />
            <span className="hidden lg:inline">反転・回転</span>
            <ChevronDown className="h-3 w-3 opacity-70" />
          </button>

          {transformMenuOpen && (
            <div className="fixed z-40 mt-1.5 w-60 rounded-xl border border-slate-700/90 bg-[#111622] p-2 shadow-2xl">
              <label className="mb-2 flex cursor-pointer items-center justify-between rounded-lg border border-slate-800 bg-[#0b0f17] px-2.5 py-1.5 text-[11px] text-slate-300">
                <span>フィールドマーカーを固定</span>
                <input
                  type="checkbox"
                  checked={keepWaymarksFixed}
                  onChange={(e) => setKeepWaymarksFixed(e.target.checked)}
                  className="h-3.5 w-3.5 accent-indigo-500"
                />
              </label>

              <div className="mb-1 px-1.5 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                現在のフェーズを変換
              </div>
              <div className="mb-2 grid grid-cols-2 gap-1">
                {(
                  [
                    { kind: 'flip_h', label: '左右反転', icon: FlipHorizontal2 },
                    { kind: 'flip_v', label: '上下反転', icon: FlipVertical2 },
                    { kind: 'rotate_90', label: '90°回転', icon: RotateCw },
                    { kind: 'rotate_180', label: '180°回転', icon: RotateCw },
                  ] as { kind: SlideTransformKind; label: string; icon: React.ElementType }[]
                ).map(({ kind, label, icon: Icon }) => (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => {
                      onTransformSlide(kind, false, keepWaymarksFixed);
                      setTransformMenuOpen(false);
                    }}
                    className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0b0f17] px-2 py-1.5 text-[11px] text-slate-200 transition hover:border-indigo-500/60 hover:bg-slate-800"
                  >
                    <Icon className="h-3.5 w-3.5 text-sky-400" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              <div className="mb-1 border-t border-slate-800 pt-2 px-1.5 text-[10px] font-semibold tracking-wider text-amber-300 uppercase">
                新フェーズとして複製して変換
              </div>
              <div className="grid grid-cols-2 gap-1">
                {(
                  [
                    { kind: 'flip_h', label: '左右逆を複製', icon: FlipHorizontal2 },
                    { kind: 'flip_v', label: '上下逆を複製', icon: FlipVertical2 },
                    { kind: 'rotate_90', label: '90°複製', icon: RotateCw },
                    { kind: 'rotate_180', label: '180°複製', icon: RotateCw },
                  ] as { kind: SlideTransformKind; label: string; icon: React.ElementType }[]
                ).map(({ kind, label, icon: Icon }) => (
                  <button
                    key={`dup-${kind}`}
                    type="button"
                    onClick={() => {
                      onTransformSlide(kind, true, keepWaymarksFixed);
                      setTransformMenuOpen(false);
                    }}
                    className="flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2 py-1.5 text-[11px] text-amber-200 transition hover:bg-amber-500/20"
                  >
                    <Icon className="h-3.5 w-3.5 text-amber-400" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right Utility Controls: Undo/Redo, Snap, Zoom */}
      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          title="元に戻す (Ctrl+Z)"
          className="rounded-md p-1.5 text-slate-300 hover:bg-slate-800 disabled:opacity-35"
        >
          <Undo2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          title="やり直す (Ctrl+Y)"
          className="rounded-md p-1.5 text-slate-300 hover:bg-slate-800 disabled:opacity-35"
        >
          <Redo2 className="h-3.5 w-3.5" />
        </button>

        <div className="mx-1 h-4 w-px bg-slate-800" />

        <button
          type="button"
          onClick={onToggleSnap}
          title="グリッドスナップ切替"
          className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition ${
            snapToGrid
              ? 'bg-indigo-500/25 text-indigo-200 ring-1 ring-indigo-500/50'
              : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
          }`}
        >
          <Magnet className="h-3.5 w-3.5" />
          <span className="hidden lg:inline">スナップ</span>
        </button>

        <div className="mx-1 hidden h-4 w-px bg-slate-800 sm:block" />

        <div className="hidden items-center gap-0.5 sm:flex">
          <button
            type="button"
            onClick={() => onChangeZoom(Math.max(0.6, Math.round((zoom - 0.1) * 10) / 10))}
            title="縮小"
            className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onChangeZoom(1)}
            title="100%にリセット"
            className="min-w-[38px] rounded px-1 py-0.5 text-center font-mono text-[11px] text-slate-300 hover:bg-slate-800"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => onChangeZoom(Math.min(1.6, Math.round((zoom + 0.1) * 10) / 10))}
            title="拡大"
            className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
