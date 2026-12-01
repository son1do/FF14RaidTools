import React, { useRef, useState } from 'react';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalSpaceAround,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalSpaceAround,
  Copy,
  Eye,
  EyeOff,
  ImagePlus,
  Layers,
  Lock,
  SlidersHorizontal,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { ArenaConfig, BoardObject, JobCode, LineStrokeStyle } from '../types/raid';
import { JOB_MAP, JobBadgeIcon, JOBS } from '../lib/jobs';
import { DEBUFF_MAP, TARGET_MARKER_MAP } from '../lib/markers';
import { AlignKind } from '../lib/presetsAndMacro';

interface InspectorPanelProps {
  objects: BoardObject[];
  selectedIds: string[];
  selectedObject: BoardObject | null;
  arena: ArenaConfig;
  onSelectIds: (ids: string[]) => void;
  onUpdateObject: (id: string, patch: Partial<BoardObject>, commit?: boolean) => void;
  onDuplicateSelected: () => void;
  onToggleLockSelected: () => void;
  onDeleteSelected: () => void;
  onAlignSelected: (kind: AlignKind) => void;
  onDeleteObject: (id: string) => void;
  onUpdateArena: (patch: Partial<ArenaConfig>) => void;
}

const PRESET_COLORS = [
  '#f97316',
  '#ef4444',
  '#facc15',
  '#22c55e',
  '#38bdf8',
  '#3b82f6',
  '#a855f7',
  '#ec4899',
  '#f8fafc',
];

function getLayerDisplayName(obj: BoardObject): string {
  switch (obj.type) {
    case 'role':
      return obj.job
        ? `${JOB_MAP[obj.job].nameJa} (${obj.label || obj.roleType})`
        : `ロール: ${obj.label || obj.roleType}`;
    case 'boss':
      return `${obj.bossKind === 'boss' ? 'BOSS' : 'ADD'}: ${obj.label || ''}`;
    case 'waymark':
      return `フィールドマーカー ${obj.waymarkType}`;
    case 'aoe_circle':
      return '円形 AoE';
    case 'aoe_donut':
      return 'ドーナツ AoE';
    case 'aoe_cone':
      return `扇形 AoE (${obj.angle}°)`;
    case 'aoe_line':
      return '直線 AoE';
    case 'aoe_cross':
      return '十字 / X字 AoE';
    case 'aoe_safe':
      return `安置: ${obj.label || '安置'}`;
    case 'mechanic': {
      const map = {
        stack: '頭割り',
        line_stack: '直線頭割り',
        pair_stack: 'ペア頭割り (×2)',
        proximity: '距離減衰 / 渦',
        spread: '散開範囲',
        tower: '塔ギミック',
        knockback: 'ノックバック',
        gaze: '視線',
        flare: 'フレア',
        tankbuster: 'タンク強攻撃',
        exaflare: 'エクサフレア',
        radial_cross: '8方向十字 AoE',
        rotate_cw: '時計回り (CW)',
        rotate_ccw: '反時計回り (CCW)',
      };
      return map[obj.mechanicKind];
    }
    case 'arrow':
      return obj.style === 'tether' ? '線 (テザー)' : obj.style === 'line' ? '直線' : '移動矢印';
    case 'marker':
      return `頭上: ${TARGET_MARKER_MAP[obj.markerKind].label}`;
    case 'dice':
      return `サイコロ ${obj.value}`;
    case 'image':
      return `画像: ${obj.label || 'カスタム'}`;
    case 'castbar':
      return `詠唱: ${obj.skillName.slice(0, 10)}`;
    case 'debuff':
      return `デバフ: ${DEBUFF_MAP[obj.debuffKind].label}`;
    case 'pen':
      return 'ペン描画';
    case 'text':
      return `テキスト: ${obj.text.slice(0, 12)}`;
  }
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  objects,
  selectedIds,
  selectedObject,
  arena,
  onSelectIds,
  onUpdateObject,
  onDuplicateSelected,
  onToggleLockSelected,
  onDeleteSelected,
  onAlignSelected,
  onDeleteObject,
  onUpdateArena,
}) => {
  const [rightTab, setRightTab] = useState<'props' | 'layers'>('props');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isMultiSelect = selectedIds.length >= 2;
  const selectedObjects = objects.filter((o) => selectedIds.includes(o.id));
  const allLocked = selectedObjects.length > 0 && selectedObjects.every((o) => Boolean(o.locked));

  const handleBgUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateArena({ backgroundImage: reader.result });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <aside className="flex h-full w-72 shrink-0 flex-col border-l border-slate-800/90 bg-[#111622] text-xs">
      {/* Top 2 Tabs: Properties / Layers (RaidCanvas style) */}
      <div className="grid grid-cols-2 gap-1 border-b border-slate-800/90 bg-[#0d111a] p-1.5">
        <button
          type="button"
          onClick={() => setRightTab('props')}
          className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-[11px] font-semibold transition ${
            rightTab === 'props'
              ? 'bg-indigo-500/20 text-indigo-200 ring-1 ring-indigo-500/50'
              : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          {isMultiSelect ? `複数 (${selectedIds.length})` : selectedObject ? 'プロパティ' : 'フィールド'}
        </button>
        <button
          type="button"
          onClick={() => setRightTab('layers')}
          className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-[11px] font-semibold transition ${
            rightTab === 'layers'
              ? 'bg-indigo-500/20 text-indigo-200 ring-1 ring-indigo-500/50'
              : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
          }`}
        >
          <Layers className="h-3.5 w-3.5" />
          レイヤー ({objects.length})
        </button>
      </div>

      {/* LAYERS TAB */}
      {rightTab === 'layers' && (
        <div className="flex-1 overflow-y-auto p-2.5">
          {objects.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-800 p-4 text-center text-[11px] text-slate-500">
              オブジェクトがありません
            </div>
          ) : (
            <div className="space-y-1">
              {[...objects].reverse().map((item) => {
                const isSelected = selectedIds.includes(item.id);
                return (
                  <div
                    key={item.id}
                    onClick={(e) => {
                      if (e.shiftKey) {
                        onSelectIds(
                          isSelected
                            ? selectedIds.filter((id) => id !== item.id)
                            : [...selectedIds, item.id]
                        );
                      } else {
                        onSelectIds([item.id]);
                      }
                    }}
                    className={`flex cursor-pointer items-center justify-between gap-1 rounded-md border px-2 py-1.5 transition ${
                      isSelected
                        ? 'border-indigo-500/60 bg-indigo-500/15 text-indigo-100'
                        : 'border-slate-800/80 bg-[#0b0f17] text-slate-300 hover:border-slate-700 hover:bg-slate-800/60'
                    } ${item.hidden ? 'opacity-50' : ''}`}
                  >
                    <span className="truncate text-[11px] font-medium">
                      {getLayerDisplayName(item)}
                    </span>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onUpdateObject(item.id, { hidden: !item.hidden }, true);
                        }}
                        title={item.hidden ? '表示する' : '非表示にする'}
                        className="rounded p-1 text-slate-400 hover:bg-slate-700 hover:text-white"
                      >
                        {item.hidden ? (
                          <EyeOff className="h-3 w-3 text-slate-500" />
                        ) : (
                          <Eye className="h-3 w-3" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onUpdateObject(item.id, { locked: !item.locked }, true);
                        }}
                        title={item.locked ? 'ロック解除' : 'ロック'}
                        className="rounded p-1 text-slate-400 hover:bg-slate-700 hover:text-white"
                      >
                        {item.locked ? (
                          <Lock className="h-3 w-3 text-amber-400" />
                        ) : (
                          <Unlock className="h-3 w-3" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteObject(item.id);
                        }}
                        title="削除"
                        className="rounded p-1 text-red-400 hover:bg-red-500/20"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* MULTI-SELECT PANEL */}
      {rightTab === 'props' && isMultiSelect && (
        <div className="flex flex-1 flex-col overflow-y-auto p-3">
          <div className="mb-3 flex items-center justify-between">
            <span className="font-semibold text-indigo-200">
              {selectedIds.length} 個のオブジェクトを選択中
            </span>
            <button
              type="button"
              onClick={() => onSelectIds([])}
              className="text-[10px] text-slate-400 hover:text-white"
            >
              選択解除
            </button>
          </div>

          {/* Quick Batch Actions */}
          <div className="mb-4 grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={onDuplicateSelected}
              className="flex flex-col items-center gap-1 rounded-lg border border-slate-800 bg-[#0b0f17] py-2 text-[11px] text-slate-200 transition hover:border-indigo-500/60 hover:bg-slate-800"
            >
              <Copy className="h-3.5 w-3.5 text-sky-400" />
              一括複製
            </button>
            <button
              type="button"
              onClick={onToggleLockSelected}
              className={`flex flex-col items-center gap-1 rounded-lg border py-2 text-[11px] transition ${
                allLocked
                  ? 'border-amber-500/50 bg-amber-500/15 text-amber-200'
                  : 'border-slate-800 bg-[#0b0f17] text-slate-200 hover:border-indigo-500/60 hover:bg-slate-800'
              }`}
            >
              {allLocked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
              {allLocked ? '一括解除' : '一括ロック'}
            </button>
            <button
              type="button"
              onClick={onDeleteSelected}
              className="flex flex-col items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/10 py-2 text-[11px] text-red-300 transition hover:bg-red-500/20"
            >
              <Trash2 className="h-3.5 w-3.5" />
              一括削除
            </button>
          </div>

          {/* Horizontal Alignment */}
          <div className="mb-3">
            <label className="mb-1.5 block text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              水平整列（X座標揃え）
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => onAlignSelected('left')}
                className="flex flex-col items-center gap-1 rounded-md border border-slate-800 bg-[#0b0f17] py-2 text-[10px] text-slate-200 hover:border-indigo-500/60 hover:bg-slate-800"
              >
                <AlignStartVertical className="h-3.5 w-3.5 text-indigo-400" />
                左揃え
              </button>
              <button
                type="button"
                onClick={() => onAlignSelected('center_h')}
                className="flex flex-col items-center gap-1 rounded-md border border-slate-800 bg-[#0b0f17] py-2 text-[10px] text-slate-200 hover:border-indigo-500/60 hover:bg-slate-800"
              >
                <AlignCenterVertical className="h-3.5 w-3.5 text-indigo-400" />
                中央揃え
              </button>
              <button
                type="button"
                onClick={() => onAlignSelected('right')}
                className="flex flex-col items-center gap-1 rounded-md border border-slate-800 bg-[#0b0f17] py-2 text-[10px] text-slate-200 hover:border-indigo-500/60 hover:bg-slate-800"
              >
                <AlignEndVertical className="h-3.5 w-3.5 text-indigo-400" />
                右揃え
              </button>
            </div>
          </div>

          {/* Vertical Alignment */}
          <div className="mb-3">
            <label className="mb-1.5 block text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              垂直整列（Y座標揃え）
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => onAlignSelected('top')}
                className="flex flex-col items-center gap-1 rounded-md border border-slate-800 bg-[#0b0f17] py-2 text-[10px] text-slate-200 hover:border-indigo-500/60 hover:bg-slate-800"
              >
                <AlignStartHorizontal className="h-3.5 w-3.5 text-sky-400" />
                上揃え
              </button>
              <button
                type="button"
                onClick={() => onAlignSelected('center_v')}
                className="flex flex-col items-center gap-1 rounded-md border border-slate-800 bg-[#0b0f17] py-2 text-[10px] text-slate-200 hover:border-indigo-500/60 hover:bg-slate-800"
              >
                <AlignCenterHorizontal className="h-3.5 w-3.5 text-sky-400" />
                中央揃え
              </button>
              <button
                type="button"
                onClick={() => onAlignSelected('bottom')}
                className="flex flex-col items-center gap-1 rounded-md border border-slate-800 bg-[#0b0f17] py-2 text-[10px] text-slate-200 hover:border-indigo-500/60 hover:bg-slate-800"
              >
                <AlignEndHorizontal className="h-3.5 w-3.5 text-sky-400" />
                下揃え
              </button>
            </div>
          </div>

          {/* Distribute evenly (3+ items) */}
          <div className="mb-3">
            <label className="mb-1.5 block text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              均等配置（3個以上）
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={selectedIds.length < 3}
                onClick={() => onAlignSelected('distribute_h')}
                className="flex items-center justify-center gap-1.5 rounded-md border border-slate-800 bg-[#0b0f17] py-2 text-[11px] text-slate-200 hover:border-indigo-500/60 hover:bg-slate-800 disabled:opacity-35"
              >
                <AlignHorizontalSpaceAround className="h-3.5 w-3.5 text-emerald-400" />
                横等間隔
              </button>
              <button
                type="button"
                disabled={selectedIds.length < 3}
                onClick={() => onAlignSelected('distribute_v')}
                className="flex items-center justify-center gap-1.5 rounded-md border border-slate-800 bg-[#0b0f17] py-2 text-[11px] text-slate-200 hover:border-indigo-500/60 hover:bg-slate-800 disabled:opacity-35"
              >
                <AlignVerticalSpaceAround className="h-3.5 w-3.5 text-emerald-400" />
                縦等間隔
              </button>
            </div>
          </div>

          <p className="mt-auto rounded-lg border border-slate-800/80 bg-[#0b0f17] p-2.5 text-[10px] leading-relaxed text-slate-400">
            キャンバス上で選択中のいずれかをドラッグすると、選択した {selectedIds.length} 個をまとめて移動できます。
          </p>
        </div>
      )}

      {/* PROPERTIES / ARENA TAB */}
      {rightTab === 'props' && !isMultiSelect && !selectedObject && (
        <div className="flex flex-1 flex-col overflow-y-auto p-3">
          <h2 className="mb-3 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
            フィールド設定
          </h2>

          {/* Shape */}
          <div className="mb-3">
            <label className="mb-1.5 block text-[11px] text-slate-400">形状</label>
            <div className="grid grid-cols-2 gap-1.5">
              {(['circle', 'square'] as const).map((shape) => (
                <button
                  key={shape}
                  type="button"
                  onClick={() => onUpdateArena({ shape })}
                  className={`rounded-md border py-1.5 font-medium transition ${
                    arena.shape === shape
                      ? 'border-indigo-500 bg-indigo-500/20 text-indigo-200'
                      : 'border-slate-800 bg-[#0b0f17] text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {shape === 'circle' ? '円形アリーナ' : '正方形アリーナ'}
                </button>
              ))}
            </div>
          </div>

          {/* Size */}
          <div className="mb-3">
            <div className="mb-1 flex justify-between text-[11px] text-slate-400">
              <span>フィールドサイズ</span>
              <span className="font-mono text-slate-300">{arena.size}px</span>
            </div>
            <input
              type="range"
              min={440}
              max={720}
              step={20}
              value={arena.size}
              onChange={(e) => onUpdateArena({ size: Number(e.target.value) })}
              className="w-full accent-indigo-500"
            />
          </div>

          {/* Grid */}
          <div className="mb-3 space-y-2 rounded-lg border border-slate-800 bg-[#0b0f17] p-2.5">
            <label className="flex cursor-pointer items-center justify-between">
              <span className="text-slate-300">グリッド線を表示</span>
              <input
                type="checkbox"
                checked={arena.gridEnabled}
                onChange={(e) => onUpdateArena({ gridEnabled: e.target.checked })}
                className="h-4 w-4 accent-indigo-500"
              />
            </label>
            {arena.gridEnabled && (
              <div>
                <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                  <span>分割数</span>
                  <span className="font-mono text-slate-300">{arena.gridDivisions}</span>
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {[4, 8, 12, 16].map((div) => (
                    <button
                      key={div}
                      type="button"
                      onClick={() => onUpdateArena({ gridDivisions: div })}
                      className={`rounded border py-1 text-[11px] ${
                        arena.gridDivisions === div
                          ? 'border-indigo-500 bg-indigo-500/20 text-indigo-200'
                          : 'border-slate-800 bg-slate-900 text-slate-400'
                      }`}
                    >
                      {div}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <label className="flex cursor-pointer items-center justify-between pt-1">
              <span className="text-slate-300">方角ラベル (N/E/S/W)</span>
              <input
                type="checkbox"
                checked={arena.showCardinals}
                onChange={(e) => onUpdateArena({ showCardinals: e.target.checked })}
                className="h-4 w-4 accent-indigo-500"
              />
            </label>
          </div>

          {/* Background Color */}
          <div className="mb-3">
            <label className="mb-1.5 block text-[11px] text-slate-400">フィールド背景色</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={arena.backgroundColor}
                onChange={(e) => onUpdateArena({ backgroundColor: e.target.value })}
                className="h-7 w-9 cursor-pointer rounded border border-slate-700 bg-transparent"
              />
              <span className="font-mono text-[11px] text-slate-400">{arena.backgroundColor}</span>
            </div>
          </div>

          {/* Background Image */}
          <div className="mb-3 rounded-lg border border-slate-800 bg-[#0b0f17] p-2.5">
            <label className="mb-2 block text-[11px] text-slate-400">背景画像（床模様・SS等）</label>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleBgUpload}
              className="hidden"
            />
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 py-1.5 text-slate-200 transition hover:bg-slate-700"
              >
                <ImagePlus className="h-3.5 w-3.5 text-indigo-400" />
                画像を選択
              </button>
              {arena.backgroundImage && (
                <button
                  type="button"
                  onClick={() => onUpdateArena({ backgroundImage: undefined })}
                  title="背景画像を削除"
                  className="rounded-md border border-red-500/40 bg-red-500/10 px-2 text-red-300 hover:bg-red-500/20"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            {arena.backgroundImage && (
              <div className="mt-2.5">
                <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                  <span>背景画像の不透明度</span>
                  <span className="font-mono text-slate-300">
                    {Math.round(arena.backgroundOpacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={arena.backgroundOpacity}
                  onChange={(e) => onUpdateArena({ backgroundOpacity: Number(e.target.value) })}
                  className="w-full accent-indigo-500"
                />
              </div>
            )}
          </div>

          <div className="mt-auto rounded-lg border border-slate-800/80 bg-[#0b0f17] p-2.5 text-[10px] leading-relaxed text-slate-400">
            <p className="mb-1 font-semibold text-slate-300">ショートカット</p>
            <ul className="space-y-0.5">
              <li>• <kbd className="rounded bg-slate-800 px-1">/</kbd> : 素材をクイック検索</li>
              <li>• <kbd className="rounded bg-slate-800 px-1">ドラッグ</kbd> / <kbd className="rounded bg-slate-800 px-1">Shift+クリック</kbd> : 複数選択</li>
              <li>• <kbd className="rounded bg-slate-800 px-1">Ctrl+C/V</kbd> : コピー / 貼付（他フェーズ対応）</li>
              <li>• <kbd className="rounded bg-slate-800 px-1">Ctrl+A</kbd> : 全選択 / <kbd className="rounded bg-slate-800 px-1">Ctrl+Z/Y</kbd> : 履歴</li>
              <li>• <kbd className="rounded bg-slate-800 px-1">Ctrl+D</kbd> : 複製 / <kbd className="rounded bg-slate-800 px-1">Delete</kbd> : 削除</li>
            </ul>
          </div>
        </div>
      )}

      {rightTab === 'props' && !isMultiSelect && selectedObject && (() => {
        const obj = selectedObject;
        const update = (patch: Partial<BoardObject>) => onUpdateObject(obj.id, patch, true);

        return (
          <div className="flex flex-1 flex-col overflow-y-auto p-3">
            <div className="mb-3 flex items-center justify-between">
              <span className="truncate font-semibold text-indigo-200">
                {getLayerDisplayName(obj)}
              </span>
              <div className="flex shrink-0 items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => update({ hidden: !obj.hidden })}
                  title={obj.hidden ? '表示する' : '非表示'}
                  className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                >
                  {obj.hidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => update({ locked: !obj.locked })}
                  title={obj.locked ? 'ロック解除' : '位置をロック'}
                  className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                >
                  {obj.locked ? (
                    <Lock className="h-3.5 w-3.5 text-amber-400" />
                  ) : (
                    <Unlock className="h-3.5 w-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={onDuplicateSelected}
                  title="複製 (Ctrl+D)"
                  className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteObject(obj.id)}
                  title="削除 (Delete)"
                  className="rounded p-1 text-red-400 hover:bg-red-500/20 hover:text-red-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Quick Text / Castbar Skill Name at the very top for instant editing */}
            {obj.type === 'castbar' && (
              <div className="mb-3 rounded-lg border border-amber-500/35 bg-[#0b0f17] p-2">
                <label className="mb-1 block text-[11px] font-semibold text-amber-300">
                  詠唱技名（ダブルクリックでも編集可）
                </label>
                <input
                  type="text"
                  value={obj.skillName}
                  onChange={(e) => update({ skillName: e.target.value } as Partial<BoardObject>)}
                  placeholder="例: 詠唱：〇〇〇〇"
                  className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1.5 text-slate-100 focus:border-amber-400 focus:outline-none"
                />
              </div>
            )}

            {/* Position */}
            <div className="mb-3 grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">X 座標</label>
                <input
                  type="number"
                  value={Math.round(obj.x)}
                  onChange={(e) => update({ x: Number(e.target.value) })}
                  className="w-full rounded border border-slate-800 bg-[#0b0f17] px-2 py-1 font-mono text-slate-200"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Y 座標</label>
                <input
                  type="number"
                  value={Math.round(obj.y)}
                  onChange={(e) => update({ y: Number(e.target.value) })}
                  className="w-full rounded border border-slate-800 bg-[#0b0f17] px-2 py-1 font-mono text-slate-200"
                />
              </div>
            </div>

            {/* Rotation */}
            {obj.type !== 'arrow' && (
              <div className="mb-3">
                <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                  <span>角度</span>
                  <span className="font-mono text-slate-300">{obj.rotation}°</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={359}
                  value={obj.rotation}
                  onChange={(e) => update({ rotation: Number(e.target.value) })}
                  className="w-full accent-indigo-500"
                />
              </div>
            )}

            {/* Opacity */}
            <div className="mb-3">
              <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                <span>不透明度</span>
                <span className="font-mono text-slate-300">{Math.round(obj.opacity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={obj.opacity}
                onChange={(e) => update({ opacity: Number(e.target.value) })}
                className="w-full accent-indigo-500"
              />
            </div>

            {/* Job Assignment */}
            {obj.type === 'role' && (
              <div className="mb-3 rounded-lg border border-slate-800 bg-[#0b0f17] p-2">
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-[11px] font-medium text-slate-400">ジョブアイコン</label>
                  {obj.job && (
                    <button
                      type="button"
                      onClick={() => update({ job: undefined } as Partial<BoardObject>)}
                      className="text-[10px] text-slate-400 hover:text-indigo-300"
                    >
                      ロールに戻す
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {JOBS.map((j) => {
                    const active = obj.job === j.code;
                    return (
                      <button
                        key={j.code}
                        type="button"
                        title={`${j.nameJa} (${j.code})`}
                        onClick={() =>
                          update({
                            job: j.code as JobCode,
                            color: JOB_MAP[j.code].color,
                          } as Partial<BoardObject>)
                        }
                        className={`flex items-center justify-center rounded p-0.5 transition ${
                          active
                            ? 'bg-indigo-500/30 ring-1 ring-indigo-400'
                            : 'hover:bg-slate-800'
                        }`}
                      >
                        <JobBadgeIcon code={j.code} size={22} />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {(obj.type === 'role' || obj.type === 'boss' || obj.type === 'image' || obj.type === 'aoe_safe') && (
              <div className="mb-3">
                <label className="mb-1 block text-[11px] text-slate-400">
                  表示ラベル
                  {obj.type === 'role' && obj.job ? '（空欄で非表示）' : obj.type === 'image' ? '（任意）' : ''}
                </label>
                <input
                  type="text"
                  value={
                    obj.label ??
                    (obj.type === 'role'
                      ? obj.roleType
                      : obj.type === 'boss'
                      ? obj.bossKind.toUpperCase()
                      : obj.type === 'aoe_safe'
                      ? '安置'
                      : '')
                  }
                  onChange={(e) => update({ label: e.target.value })}
                  placeholder={obj.type === 'role' && obj.job ? '例: MT, D4, PLD' : ''}
                  className="w-full rounded border border-slate-800 bg-[#0b0f17] px-2 py-1 text-slate-200"
                />
              </div>
            )}

            {(obj.type === 'role' ||
              obj.type === 'waymark' ||
              obj.type === 'marker' ||
              obj.type === 'dice' ||
              obj.type === 'debuff' ||
              obj.type === 'image') && (
              <div className="mb-3">
                <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                  <span>サイズ</span>
                  <span className="font-mono text-slate-300">{obj.size}px</span>
                </div>
                <input
                  type="range"
                  min={16}
                  max={obj.type === 'image' ? 180 : 64}
                  value={obj.size}
                  onChange={(e) => update({ size: Number(e.target.value) } as Partial<BoardObject>)}
                  className="w-full accent-indigo-500"
                />
              </div>
            )}

            {(obj.type === 'boss' ||
              obj.type === 'aoe_circle' ||
              obj.type === 'aoe_safe' ||
              obj.type === 'mechanic') && (
              <div className="mb-3">
                <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                  <span>半径</span>
                  <span className="font-mono text-slate-300">{obj.radius}px</span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={340}
                  value={obj.radius}
                  onChange={(e) => update({ radius: Number(e.target.value) } as Partial<BoardObject>)}
                  className="w-full accent-indigo-500"
                />
              </div>
            )}

            {obj.type === 'aoe_donut' && (
              <>
                <div className="mb-3">
                  <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                    <span>外径</span>
                    <span className="font-mono text-slate-300">{obj.outerRadius}px</span>
                  </div>
                  <input
                    type="range"
                    min={40}
                    max={360}
                    value={obj.outerRadius}
                    onChange={(e) =>
                      update({
                        outerRadius: Math.max(Number(e.target.value), obj.innerRadius + 10),
                      } as Partial<BoardObject>)
                    }
                    className="w-full accent-indigo-500"
                  />
                </div>
                <div className="mb-3">
                  <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                    <span>内径（安置）</span>
                    <span className="font-mono text-slate-300">{obj.innerRadius}px</span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={300}
                    value={obj.innerRadius}
                    onChange={(e) =>
                      update({
                        innerRadius: Math.min(Number(e.target.value), obj.outerRadius - 10),
                      } as Partial<BoardObject>)
                    }
                    className="w-full accent-indigo-500"
                  />
                </div>
              </>
            )}

            {obj.type === 'aoe_cone' && (
              <>
                <div className="mb-3">
                  <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                    <span>半径</span>
                    <span className="font-mono text-slate-300">{obj.radius}px</span>
                  </div>
                  <input
                    type="range"
                    min={40}
                    max={420}
                    value={obj.radius}
                    onChange={(e) => update({ radius: Number(e.target.value) } as Partial<BoardObject>)}
                    className="w-full accent-indigo-500"
                  />
                </div>
                <div className="mb-3">
                  <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                    <span>扇の角度</span>
                    <span className="font-mono text-slate-300">{obj.angle}°</span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={330}
                    step={5}
                    value={obj.angle}
                    onChange={(e) => update({ angle: Number(e.target.value) } as Partial<BoardObject>)}
                    className="w-full accent-indigo-500"
                  />
                </div>
              </>
            )}

            {(obj.type === 'aoe_line' || obj.type === 'aoe_cross') && (
              <>
                <div className="mb-3">
                  <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                    <span>幅</span>
                    <span className="font-mono text-slate-300">{obj.width}px</span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={320}
                    value={obj.width}
                    onChange={(e) => update({ width: Number(e.target.value) } as Partial<BoardObject>)}
                    className="w-full accent-indigo-500"
                  />
                </div>
                <div className="mb-3">
                  <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                    <span>長さ</span>
                    <span className="font-mono text-slate-300">{obj.length}px</span>
                  </div>
                  <input
                    type="range"
                    min={40}
                    max={640}
                    value={obj.length}
                    onChange={(e) => update({ length: Number(e.target.value) } as Partial<BoardObject>)}
                    className="w-full accent-indigo-500"
                  />
                </div>
              </>
            )}

            {obj.type === 'arrow' && (
              <>
                <div className="mb-3">
                  <label className="mb-1.5 block text-[11px] text-slate-400">ライン種別</label>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: 'arrow', label: '矢印' },
                        { id: 'tether', label: '発光線' },
                        { id: 'line', label: '直線' },
                      ] as const
                    ).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => update({ style: st.id } as Partial<BoardObject>)}
                        className={`rounded-md border py-1.5 text-[11px] font-medium transition ${
                          (obj.style ?? 'arrow') === st.id
                            ? 'border-indigo-500 bg-indigo-500/20 text-indigo-200'
                            : 'border-slate-800 bg-[#0b0f17] text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="mb-3">
                  <label className="mb-1.5 block text-[11px] text-slate-400">線スタイル</label>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: 'solid', label: '実線' },
                        { id: 'dashed', label: '破線' },
                        { id: 'dotted', label: '点線' },
                      ] as { id: LineStrokeStyle; label: string }[]
                    ).map((st) => {
                      const current: LineStrokeStyle =
                        obj.strokeStyle ?? (obj.dashed ? 'dashed' : 'solid');
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() =>
                            update({
                              strokeStyle: st.id,
                              dashed: st.id !== 'solid',
                            } as Partial<BoardObject>)
                          }
                          className={`rounded-md border py-1 text-[11px] transition ${
                            current === st.id
                              ? 'border-indigo-500 bg-indigo-500/20 text-indigo-200'
                              : 'border-slate-800 bg-[#0b0f17] text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          {st.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="mb-3">
                  <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                    <span>太さ</span>
                    <span className="font-mono text-slate-300">{obj.strokeWidth}px</span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={12}
                    value={obj.strokeWidth}
                    onChange={(e) =>
                      update({ strokeWidth: Number(e.target.value) } as Partial<BoardObject>)
                    }
                    className="w-full accent-indigo-500"
                  />
                </div>
              </>
            )}

            {obj.type === 'debuff' && (
              <div className="mb-3">
                <label className="mb-1 block text-[11px] text-slate-400">
                  残り秒数表示（例: 10, 24 / 空欄で非表示）
                </label>
                <input
                  type="text"
                  value={obj.timerText ?? ''}
                  onChange={(e) => update({ timerText: e.target.value } as Partial<BoardObject>)}
                  placeholder="例: 12"
                  className="w-full rounded border border-slate-800 bg-[#0b0f17] px-2 py-1 font-mono text-slate-200"
                />
              </div>
            )}

            {obj.type === 'castbar' && (
              <>
                <div className="mb-3">
                  <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                    <span>詠唱ゲージ進捗</span>
                    <span className="font-mono text-slate-300">{Math.round(obj.progress * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.05}
                    max={1}
                    step={0.05}
                    value={obj.progress}
                    onChange={(e) =>
                      update({ progress: Number(e.target.value) } as Partial<BoardObject>)
                    }
                    className="w-full accent-indigo-500"
                  />
                </div>
                <div className="mb-3">
                  <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                    <span>バーの横幅</span>
                    <span className="font-mono text-slate-300">{obj.width}px</span>
                  </div>
                  <input
                    type="range"
                    min={160}
                    max={420}
                    step={10}
                    value={obj.width}
                    onChange={(e) =>
                      update({ width: Number(e.target.value) } as Partial<BoardObject>)
                    }
                    className="w-full accent-indigo-500"
                  />
                </div>
              </>
            )}

            {obj.type === 'pen' && (
              <div className="mb-3">
                <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                  <span>ペンの太さ</span>
                  <span className="font-mono text-slate-300">{obj.strokeWidth}px</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={16}
                  value={obj.strokeWidth}
                  onChange={(e) =>
                    update({ strokeWidth: Number(e.target.value) } as Partial<BoardObject>)
                  }
                  className="w-full accent-indigo-500"
                />
              </div>
            )}

            {obj.type === 'text' && (
              <>
                <div className="mb-3">
                  <label className="mb-1 block text-[11px] text-slate-400">テキスト内容</label>
                  <input
                    type="text"
                    value={obj.text}
                    onChange={(e) => update({ text: e.target.value } as Partial<BoardObject>)}
                    className="w-full rounded border border-slate-800 bg-[#0b0f17] px-2 py-1.5 text-slate-100"
                  />
                </div>
                <div className="mb-3">
                  <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                    <span>文字サイズ</span>
                    <span className="font-mono text-slate-300">{obj.fontSize}px</span>
                  </div>
                  <input
                    type="range"
                    min={12}
                    max={36}
                    value={obj.fontSize}
                    onChange={(e) => update({ fontSize: Number(e.target.value) } as Partial<BoardObject>)}
                    className="w-full accent-indigo-500"
                  />
                </div>
              </>
            )}

            {'color' in obj && (
              <div className="mb-3">
                <label className="mb-1.5 block text-[11px] text-slate-400">カラー</label>
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {PRESET_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => update({ color: c } as Partial<BoardObject>)}
                      className={`h-5 w-5 rounded-full border-2 transition ${
                        obj.color.toLowerCase() === c.toLowerCase()
                          ? 'scale-110 border-white'
                          : 'border-slate-700'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
                <input
                  type="color"
                  value={obj.color}
                  onChange={(e) => update({ color: e.target.value } as Partial<BoardObject>)}
                  className="h-7 w-full cursor-pointer rounded border border-slate-700 bg-transparent"
                />
              </div>
            )}
          </div>
        );
      })()}
    </aside>
  );
};
