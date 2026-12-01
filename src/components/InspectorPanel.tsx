import React, { useRef } from 'react';
import { Copy, ImagePlus, Lock, Trash2, Unlock, X } from 'lucide-react';
import { ArenaConfig, BoardObject } from '../types/raid';

interface InspectorPanelProps {
  selectedObject: BoardObject | null;
  arena: ArenaConfig;
  onUpdateObject: (id: string, patch: Partial<BoardObject>, commit?: boolean) => void;
  onDuplicateObject: (id: string) => void;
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

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  selectedObject,
  arena,
  onUpdateObject,
  onDuplicateObject,
  onDeleteObject,
  onUpdateArena,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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

  if (!selectedObject) {
    return (
      <aside className="flex h-full w-68 shrink-0 flex-col overflow-y-auto border-l border-slate-800 bg-slate-900/90 p-3 text-xs">
        <h2 className="mb-3 font-semibold tracking-wider text-slate-300 uppercase">アリーナ設定</h2>

        {/* Shape */}
        <div className="mb-3">
          <label className="mb-1.5 block text-[11px] text-slate-400">フィールド形状</label>
          <div className="grid grid-cols-2 gap-1.5">
            {(['circle', 'square'] as const).map((shape) => (
              <button
                key={shape}
                type="button"
                onClick={() => onUpdateArena({ shape })}
                className={`rounded-md border py-1.5 font-medium transition ${
                  arena.shape === shape
                    ? 'border-amber-500 bg-amber-500/20 text-amber-200'
                    : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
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
            <span>アリーナサイズ</span>
            <span className="font-mono text-slate-300">{arena.size}px</span>
          </div>
          <input
            type="range"
            min={440}
            max={720}
            step={20}
            value={arena.size}
            onChange={(e) => onUpdateArena({ size: Number(e.target.value) })}
            className="w-full accent-amber-500"
          />
        </div>

        {/* Grid */}
        <div className="mb-3 space-y-2 rounded-lg border border-slate-800 bg-slate-950/50 p-2.5">
          <label className="flex cursor-pointer items-center justify-between">
            <span className="text-slate-300">グリッドを表示</span>
            <input
              type="checkbox"
              checked={arena.gridEnabled}
              onChange={(e) => onUpdateArena({ gridEnabled: e.target.checked })}
              className="h-4 w-4 accent-amber-500"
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
                        ? 'border-amber-500 bg-amber-500/20 text-amber-200'
                        : 'border-slate-700 bg-slate-800 text-slate-400'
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
              className="h-4 w-4 accent-amber-500"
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
        <div className="mb-3 rounded-lg border border-slate-800 bg-slate-950/50 p-2.5">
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
              <ImagePlus className="h-3.5 w-3.5 text-amber-400" />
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
                className="w-full accent-amber-500"
              />
            </div>
          )}
        </div>

        <div className="mt-auto rounded-lg border border-slate-800/80 bg-slate-950/60 p-2.5 text-[11px] leading-relaxed text-slate-400">
          <p className="mb-1 font-medium text-slate-300">ショートカット</p>
          <ul className="space-y-0.5">
            <li>• Ctrl+Z / Ctrl+Y : 元に戻す / やり直す</li>
            <li>• Ctrl+D : 選択オブジェクトを複製</li>
            <li>• Delete : 選択オブジェクトを削除</li>
            <li>• Shift+回転ドラッグ : 15°刻み</li>
          </ul>
        </div>
      </aside>
    );
  }

  const obj = selectedObject;

  const update = (patch: Partial<BoardObject>) => {
    onUpdateObject(obj.id, patch, true);
  };

  return (
    <aside className="flex h-full w-68 shrink-0 flex-col overflow-y-auto border-l border-slate-800 bg-slate-900/90 p-3 text-xs">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-semibold tracking-wider text-amber-300 uppercase">プロパティ</h2>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => update({ locked: !obj.locked })}
            title={obj.locked ? 'ロック解除' : '位置をロック'}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            {obj.locked ? <Lock className="h-3.5 w-3.5 text-amber-400" /> : <Unlock className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => onDuplicateObject(obj.id)}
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

      {/* Position */}
      <div className="mb-3 grid grid-cols-2 gap-2">
        <div>
          <label className="mb-1 block text-[11px] text-slate-400">X 座標</label>
          <input
            type="number"
            value={Math.round(obj.x)}
            onChange={(e) => update({ x: Number(e.target.value) })}
            className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-slate-200"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-slate-400">Y 座標</label>
          <input
            type="number"
            value={Math.round(obj.y)}
            onChange={(e) => update({ y: Number(e.target.value) })}
            className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-slate-200"
          />
        </div>
      </div>

      {/* Rotation */}
      {obj.type !== 'arrow' && (
        <div className="mb-3">
          <div className="mb-1 flex justify-between text-[11px] text-slate-400">
            <span>向き（角度）</span>
            <span className="font-mono text-slate-300">{obj.rotation}°</span>
          </div>
          <input
            type="range"
            min={0}
            max={359}
            value={obj.rotation}
            onChange={(e) => update({ rotation: Number(e.target.value) })}
            className="w-full accent-amber-500"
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
          className="w-full accent-amber-500"
        />
      </div>

      {/* Type-specific properties */}
      {(obj.type === 'role' || obj.type === 'boss') && (
        <div className="mb-3">
          <label className="mb-1 block text-[11px] text-slate-400">表示ラベル</label>
          <input
            type="text"
            value={obj.label ?? (obj.type === 'role' ? obj.roleType : obj.bossKind.toUpperCase())}
            onChange={(e) => update({ label: e.target.value })}
            className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-slate-200"
          />
        </div>
      )}

      {(obj.type === 'role' || obj.type === 'waymark') && (
        <div className="mb-3">
          <div className="mb-1 flex justify-between text-[11px] text-slate-400">
            <span>サイズ</span>
            <span className="font-mono text-slate-300">{obj.size}px</span>
          </div>
          <input
            type="range"
            min={16}
            max={64}
            value={obj.size}
            onChange={(e) => update({ size: Number(e.target.value) } as Partial<BoardObject>)}
            className="w-full accent-amber-500"
          />
        </div>
      )}

      {(obj.type === 'boss' || obj.type === 'aoe_circle' || obj.type === 'mechanic') && (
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
            className="w-full accent-amber-500"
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
              className="w-full accent-amber-500"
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
              className="w-full accent-amber-500"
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
              className="w-full accent-amber-500"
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
              className="w-full accent-amber-500"
            />
          </div>
        </>
      )}

      {obj.type === 'aoe_line' && (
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
              className="w-full accent-amber-500"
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
              className="w-full accent-amber-500"
            />
          </div>
        </>
      )}

      {obj.type === 'arrow' && (
        <>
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
              onChange={(e) => update({ strokeWidth: Number(e.target.value) } as Partial<BoardObject>)}
              className="w-full accent-amber-500"
            />
          </div>
          <label className="mb-3 flex cursor-pointer items-center justify-between rounded border border-slate-800 bg-slate-950/60 px-2.5 py-2">
            <span className="text-slate-300">破線スタイル</span>
            <input
              type="checkbox"
              checked={obj.dashed}
              onChange={(e) => update({ dashed: e.target.checked } as Partial<BoardObject>)}
              className="h-4 w-4 accent-amber-500"
            />
          </label>
        </>
      )}

      {obj.type === 'text' && (
        <>
          <div className="mb-3">
            <label className="mb-1 block text-[11px] text-slate-400">テキスト内容</label>
            <input
              type="text"
              value={obj.text}
              onChange={(e) => update({ text: e.target.value } as Partial<BoardObject>)}
              className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1.5 text-slate-100"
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
              className="w-full accent-amber-500"
            />
          </div>
        </>
      )}

      {/* Color Picker for objects that have color */}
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
    </aside>
  );
};
