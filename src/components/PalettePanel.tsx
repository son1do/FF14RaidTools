import React from 'react';
import {
  ArrowUpRight,
  Circle,
  Crosshair,
  Disc,
  Expand,
  Flame,
  Minus,
  Radio,
  ShieldAlert,
  Slice,
  Type,
  Users,
} from 'lucide-react';
import {
  BoardObject,
  MechanicKind,
  ROLE_COLORS,
  RoleType,
  WAYMARK_STYLES,
  WaymarkType,
} from '../types/raid';
import {
  createAoeCircle,
  createAoeCone,
  createAoeDonut,
  createAoeLine,
  createArrowObject,
  createBossObject,
  createMechanicObject,
  createRoleObject,
  createTextObject,
  createWaymarkObject,
} from '../lib/defaults';

interface PalettePanelProps {
  onAddObject: (obj: BoardObject) => void;
}

const ROLES: RoleType[] = ['MT', 'ST', 'H1', 'H2', 'D1', 'D2', 'D3', 'D4'];
const WAYMARKS: WaymarkType[] = ['A', 'B', 'C', 'D', '1', '2', '3', '4'];

export const PalettePanel: React.FC<PalettePanelProps> = ({ onAddObject }) => {
  const jitter = () => Math.round((Math.random() - 0.5) * 40);

  return (
    <aside className="flex h-full w-64 shrink-0 flex-col overflow-y-auto border-r border-slate-800 bg-slate-900/90 p-3 text-xs">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-semibold tracking-wider text-slate-300 uppercase">パーツパレット</h2>
        <span className="text-[10px] text-slate-500">クリックで配置</span>
      </div>

      {/* Roles */}
      <section className="mb-4">
        <h3 className="mb-1.5 text-[11px] font-medium text-slate-400">ロール / ジョブ</h3>
        <div className="grid grid-cols-4 gap-1.5">
          {ROLES.map((role) => (
            <button
              key={role}
              type="button"
              onClick={() => onAddObject(createRoleObject(role, 400 + jitter(), 400 + jitter()))}
              className="flex items-center justify-center rounded-md border border-slate-700/80 py-1.5 font-bold text-white shadow-sm transition hover:brightness-110 active:scale-95"
              style={{ backgroundColor: ROLE_COLORS[role] }}
            >
              {role}
            </button>
          ))}
        </div>
      </section>

      {/* Boss / Add */}
      <section className="mb-4">
        <h3 className="mb-1.5 text-[11px] font-medium text-slate-400">ターゲット / 敵</h3>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onAddObject(createBossObject('boss'))}
            className="flex items-center justify-center gap-1.5 rounded-md border border-red-500/40 bg-red-500/15 px-2 py-1.5 font-medium text-red-200 transition hover:bg-red-500/25"
          >
            <Crosshair className="h-3.5 w-3.5 text-red-400" />
            BOSS
          </button>
          <button
            type="button"
            onClick={() => onAddObject(createBossObject('add', 400 + jitter(), 300 + jitter()))}
            className="flex items-center justify-center gap-1.5 rounded-md border border-orange-500/40 bg-orange-500/15 px-2 py-1.5 font-medium text-orange-200 transition hover:bg-orange-500/25"
          >
            <Crosshair className="h-3.5 w-3.5 text-orange-400" />
            雑魚 (ADD)
          </button>
        </div>
      </section>

      {/* Waymarks */}
      <section className="mb-4">
        <h3 className="mb-1.5 text-[11px] font-medium text-slate-400">フィールドマーカー</h3>
        <div className="grid grid-cols-4 gap-1.5">
          {WAYMARKS.map((wm) => {
            const st = WAYMARK_STYLES[wm];
            return (
              <button
                key={wm}
                type="button"
                onClick={() => onAddObject(createWaymarkObject(wm, 400 + jitter(), 400 + jitter()))}
                className={`flex h-8 items-center justify-center border-2 font-extrabold text-white transition hover:brightness-125 active:scale-95 ${
                  st.shape === 'circle' ? 'rounded-full' : 'rounded-md'
                }`}
                style={{
                  borderColor: st.color,
                  backgroundColor: `${st.color}28`,
                }}
              >
                {wm}
              </button>
            );
          })}
        </div>
      </section>

      {/* AoE Shapes */}
      <section className="mb-4">
        <h3 className="mb-1.5 text-[11px] font-medium text-slate-400">AoE（範囲攻撃）</h3>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onAddObject(createAoeCircle(400 + jitter(), 400 + jitter()))}
            className="flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-2 text-slate-200 transition hover:border-amber-500/60 hover:bg-slate-800"
          >
            <Circle className="h-3.5 w-3.5 text-orange-400" />
            円形 AoE
          </button>
          <button
            type="button"
            onClick={() => onAddObject(createAoeDonut(400, 400))}
            className="flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-2 text-slate-200 transition hover:border-amber-500/60 hover:bg-slate-800"
          >
            <Disc className="h-3.5 w-3.5 text-orange-400" />
            ドーナツ
          </button>
          <button
            type="button"
            onClick={() => onAddObject(createAoeCone(400, 400))}
            className="flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-2 text-slate-200 transition hover:border-amber-500/60 hover:bg-slate-800"
          >
            <Slice className="h-3.5 w-3.5 text-orange-400" />
            扇形 AoE
          </button>
          <button
            type="button"
            onClick={() => onAddObject(createAoeLine(400, 520))}
            className="flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-2 text-slate-200 transition hover:border-amber-500/60 hover:bg-slate-800"
          >
            <Minus className="h-3.5 w-3.5 -rotate-90 text-orange-400" />
            直線 AoE
          </button>
        </div>
      </section>

      {/* Mechanics */}
      <section className="mb-4">
        <h3 className="mb-1.5 text-[11px] font-medium text-slate-400">ギミックマーカー</h3>
        <div className="grid grid-cols-2 gap-1.5">
          {(
            [
              { kind: 'stack', label: '頭割り', icon: Users, color: 'text-yellow-400' },
              { kind: 'proximity', label: '距離減衰', icon: Radio, color: 'text-purple-400' },
              { kind: 'spread', label: '散開範囲', icon: Expand, color: 'text-sky-400' },
              { kind: 'tower', label: '塔ギミック', icon: Flame, color: 'text-orange-400' },
              { kind: 'knockback', label: 'ノックバック', icon: ShieldAlert, color: 'text-blue-400' },
            ] as { kind: MechanicKind; label: string; icon: React.ElementType; color: string }[]
          ).map(({ kind, label, icon: Icon, color }) => (
            <button
              key={kind}
              type="button"
              onClick={() => onAddObject(createMechanicObject(kind, 400 + jitter(), 400 + jitter()))}
              className="flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-2 text-slate-200 transition hover:border-amber-500/60 hover:bg-slate-800"
            >
              <Icon className={`h-3.5 w-3.5 ${color}`} />
              {label}
            </button>
          ))}
        </div>
      </section>

      {/* Annotations */}
      <section className="mb-2">
        <h3 className="mb-1.5 text-[11px] font-medium text-slate-400">注釈・移動</h3>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onAddObject(createArrowObject(340 + jitter(), 420 + jitter(), 480 + jitter(), 300 + jitter()))}
            className="flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-2 text-slate-200 transition hover:border-sky-500/60 hover:bg-slate-800"
          >
            <ArrowUpRight className="h-3.5 w-3.5 text-sky-400" />
            移動矢印
          </button>
          <button
            type="button"
            onClick={() => onAddObject(createTextObject(400 + jitter(), 220 + jitter()))}
            className="flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-2 text-slate-200 transition hover:border-sky-500/60 hover:bg-slate-800"
          >
            <Type className="h-3.5 w-3.5 text-slate-300" />
            テキスト
          </button>
        </div>
      </section>
    </aside>
  );
};
