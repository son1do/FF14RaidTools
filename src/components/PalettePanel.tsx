import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Circle,
  Copy,
  Crosshair,
  Disc,
  Expand,
  Eye,
  Flame,
  ImagePlus,
  LayoutGrid,
  Minus,
  Radio,
  RefreshCw,
  Search,
  ShieldAlert,
  Slice,
  Sparkles,
  Target,
  Terminal,
  Trash2,
  Type,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  BoardObject,
  CustomAsset,
  JobCode,
  MechanicKind,
  PartyRoster,
  ROLE_COLORS,
  RoleType,
  WAYMARK_STYLES,
  WaymarkType,
} from '../types/raid';
import {
  createAoeCircle,
  createAoeCone,
  createAoeCross,
  createAoeDonut,
  createAoeLine,
  createAoeSafe,
  createArrowObject,
  createBossObject,
  createCastbarObject,
  createCustomImageObject,
  createDebuffObject,
  createDiceObject,
  createJobObject,
  createMechanicObject,
  createRoleObject,
  createTargetMarkerObject,
  createTextObject,
  createWaymarkObject,
  uid,
} from '../lib/defaults';
import {
  JOB_CATEGORY_LABELS,
  JobBadgeIcon,
  JobCategory,
  JOBS,
  RoleBadgeIcon,
} from '../lib/jobs';
import {
  DEBUFFS,
  DICE_NUMBERS,
  fileToCompactDataUrl,
  getDiceStyle,
  MISC_ICON_PATHS,
  TARGET_MARKERS,
} from '../lib/markers';
import {
  DEFAULT_PARTY_ROSTER,
  FORMATION_PRESETS,
  FormationPresetId,
  generateRaidMacro,
  RosterLabelMode,
} from '../lib/presetsAndMacro';

interface PalettePanelProps {
  slideTitle: string;
  slideObjects: BoardObject[];
  customAssets: CustomAsset[];
  partyRoster: PartyRoster;
  onAddObject: (obj: BoardObject) => void;
  onApplyPreset: (presetId: FormationPresetId, radius: number, replaceRoles: boolean) => void;
  onScaleRoles: (factor: number) => void;
  onUpdatePartyRoster: (roster: PartyRoster) => void;
  onApplyPartyRoster: (scope: 'slide' | 'folder', labelMode: RosterLabelMode) => void;
  onResetRolesToMarkers: (scope: 'slide' | 'folder') => void;
  onAddCustomAssets: (assets: CustomAsset[]) => void;
  onDeleteCustomAsset: (assetId: string) => void;
}

const ROLES: RoleType[] = ['MT', 'ST', 'H1', 'H2', 'D1', 'D2', 'D3', 'D4'];
const WAYMARKS: WaymarkType[] = ['A', 'B', 'C', 'D', '1', '2', '3', '4'];
const JOB_CATEGORIES: JobCategory[] = ['tank', 'healer', 'melee', 'ranged', 'caster'];

type DockTab = 'assets' | 'presets' | 'macro';
type AssetFilter = 'all' | 'jobs' | 'aoe' | 'markers' | 'images';

export const PalettePanel: React.FC<PalettePanelProps> = ({
  slideTitle,
  slideObjects,
  customAssets,
  partyRoster,
  onAddObject,
  onApplyPreset,
  onScaleRoles,
  onUpdatePartyRoster,
  onApplyPartyRoster,
  onResetRolesToMarkers,
  onAddCustomAssets,
  onDeleteCustomAsset,
}) => {
  const [dockTab, setDockTab] = useState<DockTab>('assets');
  const [assetFilter, setAssetFilter] = useState<AssetFilter>('all');
  const [jobTab, setJobTab] = useState<'all' | JobCategory>('all');
  const [query, setQuery] = useState('');
  const [presetRadius, setPresetRadius] = useState(160);
  const [replaceRolesOnPreset, setReplaceRolesOnPreset] = useState(true);
  const [rosterLabelMode, setRosterLabelMode] = useState<RosterLabelMode>('role');
  const [macroText, setMacroText] = useState('');
  const [copiedMacro, setCopiedMacro] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Focus search on "/" key like RaidCanvas
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === '/') {
        e.preventDefault();
        setDockTab('assets');
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Auto-refresh macro when opening macro tab
  useEffect(() => {
    if (dockTab === 'macro') {
      setMacroText(generateRaidMacro(slideTitle, slideObjects));
    }
  }, [dockTab, slideTitle, slideObjects]);

  const jitter = () => Math.round((Math.random() - 0.5) * 32);

  const normalizedQuery = query.trim().toLowerCase();

  const matches = (keywords: string) =>
    !normalizedQuery || keywords.toLowerCase().includes(normalizedQuery);

  const filteredJobs = useMemo(() => {
    return JOBS.filter((j) => {
      const catOk = jobTab === 'all' || j.category === jobTab;
      const qOk =
        !normalizedQuery ||
        j.code.toLowerCase().includes(normalizedQuery) ||
        j.nameJa.toLowerCase().includes(normalizedQuery) ||
        JOB_CATEGORY_LABELS[j.category].includes(normalizedQuery);
      return catOk && qOk;
    });
  }, [jobTab, normalizedQuery]);

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setIsImporting(true);
    try {
      const imported: CustomAsset[] = [];
      for (const file of Array.from(files)) {
        if (!file.type.startsWith('image/')) continue;
        const src = await fileToCompactDataUrl(file, 160);
        const name = file.name.replace(/\.[^.]+$/, '').slice(0, 16);
        imported.push({ id: uid('asset'), name, src });
      }
      if (imported.length > 0) {
        onAddCustomAssets(imported);
      }
    } finally {
      setIsImporting(false);
    }
  };

  const handleCopyMacro = async () => {
    await navigator.clipboard.writeText(macroText);
    setCopiedMacro(true);
    setTimeout(() => setCopiedMacro(false), 1800);
  };

  const showSection = (sec: AssetFilter) =>
    normalizedQuery.length > 0 || assetFilter === 'all' || assetFilter === sec;

  return (
    <aside className="flex h-full w-72 shrink-0 flex-col border-r border-slate-800/90 bg-[#111622] text-xs">
      {/* Top 3 Primary Mode Tabs (RaidCanvas style) */}
      <div className="grid grid-cols-3 gap-1 border-b border-slate-800/90 bg-[#0d111a] p-1.5">
        <button
          type="button"
          onClick={() => setDockTab('assets')}
          className={`flex items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-semibold transition ${
            dockTab === 'assets'
              ? 'bg-indigo-500/20 text-indigo-200 ring-1 ring-indigo-500/50'
              : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          素材
        </button>
        <button
          type="button"
          onClick={() => setDockTab('presets')}
          className={`flex items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-semibold transition ${
            dockTab === 'presets'
              ? 'bg-indigo-500/20 text-indigo-200 ring-1 ring-indigo-500/50'
              : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
          }`}
        >
          <LayoutGrid className="h-3.5 w-3.5" />
          プリセット
        </button>
        <button
          type="button"
          onClick={() => setDockTab('macro')}
          className={`flex items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-semibold transition ${
            dockTab === 'macro'
              ? 'bg-indigo-500/20 text-indigo-200 ring-1 ring-indigo-500/50'
              : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
          }`}
        >
          <Terminal className="h-3.5 w-3.5" />
          マクロ
        </button>
      </div>

      {/* ASSETS TAB */}
      {dockTab === 'assets' && (
        <>
          {/* Quick Search Bar ("/") */}
          <div className="border-b border-slate-800/80 p-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setQuery('');
                    searchInputRef.current?.blur();
                  }
                }}
                placeholder="素材を検索... ( / キー )"
                className="w-full rounded-lg border border-slate-800 bg-[#0b0f17] py-1.5 pr-7 pl-8 text-xs text-slate-200 placeholder-slate-500 focus:border-indigo-500/70 focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute top-1/2 right-2 -translate-y-1/2 text-slate-500 hover:text-slate-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Compact Sub-filter Chips */}
            {!normalizedQuery && (
              <div className="mt-2 flex flex-wrap gap-1">
                {(
                  [
                    { id: 'all', label: 'すべて' },
                    { id: 'jobs', label: 'ジョブ・敵' },
                    { id: 'aoe', label: 'AoE・線' },
                    { id: 'markers', label: 'マーカー' },
                    { id: 'images', label: '画像' },
                  ] as { id: AssetFilter; label: string }[]
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setAssetFilter(f.id)}
                    className={`rounded-md px-2 py-0.5 text-[10px] font-medium transition ${
                      assetFilter === f.id
                        ? 'bg-slate-700 text-white'
                        : 'bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Scrollable Asset Library */}
          <div className="flex-1 space-y-4 overflow-y-auto p-3">
            {/* Roles + Jobs + Boss */}
            {showSection('jobs') && (
              <>
                {matches('mt st h1 h2 d1 d2 d3 d4 ロール role パーティ') && (
                  <section>
                    <h3 className="mb-1.5 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                      ロール
                    </h3>
                    <div className="grid grid-cols-4 gap-1.5">
                      {ROLES.filter((r) => matches(`${r} ロール role`)).map((role) => (
                        <button
                          key={role}
                          type="button"
                          title={`ロール: ${role}`}
                          onClick={() =>
                            onAddObject(createRoleObject(role, 400 + jitter(), 400 + jitter()))
                          }
                          className="flex items-center justify-center rounded-md border border-slate-800/90 bg-[#0b0f17] p-1.5 transition hover:border-indigo-500/60 hover:bg-slate-800/80 active:scale-95"
                        >
                          <RoleBadgeIcon role={role} size={32} />
                        </button>
                      ))}
                    </div>
                  </section>
                )}

                {filteredJobs.length > 0 && (
                  <section>
                    <div className="mb-1.5 flex items-center justify-between">
                      <h3 className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                        ジョブアイコン
                      </h3>
                      <span className="text-[10px] text-slate-500">{filteredJobs.length}</span>
                    </div>
                    {!normalizedQuery && (
                      <div className="mb-1.5 flex flex-wrap gap-1">
                        <button
                          type="button"
                          onClick={() => setJobTab('all')}
                          className={`rounded px-1.5 py-0.5 text-[10px] ${
                            jobTab === 'all'
                              ? 'bg-indigo-500/25 text-indigo-200'
                              : 'bg-slate-800/70 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          全て
                        </button>
                        {JOB_CATEGORIES.map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setJobTab(cat)}
                            className={`rounded px-1.5 py-0.5 text-[10px] ${
                              jobTab === cat
                                ? 'bg-indigo-500/25 text-indigo-200'
                                : 'bg-slate-800/70 text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {JOB_CATEGORY_LABELS[cat]}
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="grid grid-cols-5 gap-1">
                      {filteredJobs.map((job) => (
                        <button
                          key={job.code}
                          type="button"
                          title={job.nameJa}
                          onClick={() =>
                            onAddObject(createJobObject(job.code, 400 + jitter(), 400 + jitter()))
                          }
                          className="flex items-center justify-center rounded-md border border-slate-800/90 bg-[#0b0f17] p-1.5 transition hover:border-indigo-500/60 hover:bg-slate-800/80 active:scale-95"
                        >
                          <JobBadgeIcon code={job.code} size={32} />
                        </button>
                      ))}
                    </div>
                  </section>
                )}

                {matches('boss add ボス 雑魚 敵 ターゲット') && (
                  <section>
                    <h3 className="mb-1.5 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                      ターゲット / 敵
                    </h3>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => onAddObject(createBossObject('boss'))}
                        className="flex items-center justify-center gap-1.5 rounded-md border border-red-500/35 bg-red-500/12 px-2 py-1.5 font-medium text-red-200 transition hover:bg-red-500/22"
                      >
                        <Crosshair className="h-3.5 w-3.5 text-red-400" />
                        BOSS
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onAddObject(createBossObject('add', 400 + jitter(), 300 + jitter()))
                        }
                        className="flex items-center justify-center gap-1.5 rounded-md border border-orange-500/35 bg-orange-500/12 px-2 py-1.5 font-medium text-orange-200 transition hover:bg-orange-500/22"
                      >
                        <Crosshair className="h-3.5 w-3.5 text-orange-400" />
                        雑魚 (ADD)
                      </button>
                    </div>
                  </section>
                )}
              </>
            )}

            {/* AoE & Mechanics & Lines */}
            {showSection('aoe') && (
              <>
                {matches('aoe 円 ドーナツ 扇 直線 十字 x字 8方向 放射 安置 セーフ 範囲') && (
                  <section>
                    <h3 className="mb-1.5 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                      AoE（範囲攻撃・安置）
                    </h3>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onAddObject(createAoeCircle(400 + jitter(), 400 + jitter()))
                        }
                        className="flex items-center gap-1.5 rounded-md border border-slate-800 bg-[#0b0f17] px-2 py-1.5 text-slate-200 transition hover:border-amber-500/60 hover:bg-slate-800"
                      >
                        <img src="/assets/mechanics/circle-aoe.svg" alt="" className="h-5 w-5 shrink-0 object-contain" />
                        円形 AoE
                      </button>
                      <button
                        type="button"
                        onClick={() => onAddObject(createAoeDonut(400, 400))}
                        className="flex items-center gap-1.5 rounded-md border border-slate-800 bg-[#0b0f17] px-2 py-1.5 text-slate-200 transition hover:border-amber-500/60 hover:bg-slate-800"
                      >
                        <img src="/assets/mechanics/donut.svg" alt="" className="h-5 w-5 shrink-0 object-contain" />
                        ドーナツ
                      </button>
                      <button
                        type="button"
                        onClick={() => onAddObject(createAoeCone(400, 400))}
                        className="flex items-center gap-1.5 rounded-md border border-slate-800 bg-[#0b0f17] px-2 py-1.5 text-slate-200 transition hover:border-amber-500/60 hover:bg-slate-800"
                      >
                        <img src="/assets/mechanics/cone.svg" alt="" className="h-5 w-5 shrink-0 object-contain" />
                        扇形 AoE
                      </button>
                      <button
                        type="button"
                        onClick={() => onAddObject(createAoeLine(400, 520))}
                        className="flex items-center gap-1.5 rounded-md border border-slate-800 bg-[#0b0f17] px-2 py-1.5 text-slate-200 transition hover:border-amber-500/60 hover:bg-slate-800"
                      >
                        <img src="/assets/mechanics/rect-aoe.svg" alt="" className="h-5 w-5 shrink-0 object-contain" />
                        直線 AoE
                      </button>
                      <button
                        type="button"
                        onClick={() => onAddObject(createAoeCross(400, 400))}
                        className="flex items-center gap-1.5 rounded-md border border-slate-800 bg-[#0b0f17] px-2 py-1.5 text-slate-200 transition hover:border-amber-500/60 hover:bg-slate-800"
                      >
                        <img src="/assets/mechanics/cross-aoe.svg" alt="" className="h-5 w-5 shrink-0 object-contain" />
                        十字 / X字
                      </button>
                      <button
                        type="button"
                        onClick={() => onAddObject(createMechanicObject('radial_cross', 400, 400))}
                        className="flex items-center gap-1.5 rounded-md border border-slate-800 bg-[#0b0f17] px-2 py-1.5 text-slate-200 transition hover:border-amber-500/60 hover:bg-slate-800"
                      >
                        <img src="/assets/mechanics/radial-cross-aoe.svg" alt="" className="h-5 w-5 shrink-0 object-contain" />
                        8方向十字
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onAddObject(createAoeSafe(400 + jitter(), 400 + jitter()))
                        }
                        className="col-span-2 flex items-center justify-center gap-1.5 rounded-md border border-emerald-500/35 bg-emerald-500/12 px-2.5 py-1.5 text-emerald-200 transition hover:bg-emerald-500/22"
                      >
                        <Circle className="h-3.5 w-3.5 text-emerald-400" />
                        安置ゾーン
                      </button>
                    </div>
                  </section>
                )}

                {matches('頭割り 直線頭割り ペア 距離減衰 渦 散開 塔 ノックバック 視線 フレア エクサフレア 時計回り 反時計回り 強攻撃 ギミック glare flare stack exaflare') && (
                  <section>
                    <h3 className="mb-1.5 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                      ギミックマーカー
                    </h3>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          { kind: 'stack', label: '頭割り', imgSrc: '/assets/mechanics/stack.svg' },
                          { kind: 'line_stack', label: '直線頭割り', imgSrc: '/assets/mechanics/line-stack-aoe.svg' },
                          { kind: 'knockback', label: 'ノックバック', imgSrc: '/assets/mechanics/knockback-aoe.svg' },
                          { kind: 'tower', label: '塔ギミック', imgSrc: '/assets/mechanics/tower.svg' },
                          { kind: 'gaze', label: '視線', imgSrc: '/assets/mechanics/gaze.svg' },
                          { kind: 'exaflare', label: 'エクサフレア', imgSrc: '/assets/mechanics/exaflare.svg' },
                          { kind: 'proximity', label: '距離減衰 / 渦', imgSrc: '/assets/mechanics/void-vortex-aoe.svg' },
                          { kind: 'rotate_cw', label: '時計回り (CW)', imgSrc: '/assets/mechanics/rotate-cw.svg' },
                          { kind: 'rotate_ccw', label: '反時計回り (CCW)', imgSrc: '/assets/mechanics/rotate-ccw.svg' },
                          { kind: 'flare', label: 'フレア', miscPath: MISC_ICON_PATHS.flare, color: 'text-orange-400' },
                          { kind: 'pair_stack', label: 'ペア頭割り', icon: Users, color: 'text-amber-300' },
                          { kind: 'spread', label: '散開範囲', icon: Expand, color: 'text-sky-400' },
                          { kind: 'tankbuster', label: 'タンク強攻撃', icon: Target, color: 'text-rose-400' },
                        ] as {
                          kind: MechanicKind;
                          label: string;
                          imgSrc?: string;
                          icon?: React.ElementType;
                          miscPath?: string;
                          color?: string;
                        }[]
                      )
                        .filter((item) => matches(`${item.label} ${item.kind} ギミック glare flare stack exaflare`))
                        .map(({ kind, label, imgSrc, icon: Icon, miscPath, color }) => (
                          <button
                            key={kind}
                            type="button"
                            onClick={() =>
                              onAddObject(
                                createMechanicObject(kind, 400 + jitter(), 400 + jitter())
                              )
                            }
                            className="flex items-center gap-1.5 rounded-md border border-slate-800 bg-[#0b0f17] px-2 py-1.5 text-[11px] text-slate-200 transition hover:border-amber-500/60 hover:bg-slate-800"
                          >
                            {imgSrc ? (
                              <img src={imgSrc} alt="" className="h-5 w-5 shrink-0 object-contain" />
                            ) : miscPath ? (
                              <svg viewBox="0 0 12.7 12.7" className={`h-4 w-4 shrink-0 fill-current ${color}`}>
                                <path d={miscPath} />
                              </svg>
                            ) : Icon ? (
                              <Icon className={`h-3.5 w-3.5 shrink-0 ${color}`} />
                            ) : null}
                            <span className="truncate">{label}</span>
                          </button>
                        ))}
                    </div>
                  </section>
                )}

                {matches('矢印 線 テザー テキスト 注釈 詠唱 バー castbar line arrow tether text') && (
                  <section>
                    <h3 className="mb-1.5 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                      線・矢印・詠唱・テキスト
                    </h3>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onAddObject(
                            createArrowObject(
                              340 + jitter(),
                              420 + jitter(),
                              480 + jitter(),
                              300 + jitter(),
                              'arrow'
                            )
                          )
                        }
                        className="flex items-center gap-1.5 rounded-md border border-slate-800 bg-[#0b0f17] px-2.5 py-2 text-slate-200 transition hover:border-sky-500/60 hover:bg-slate-800"
                      >
                        <ArrowUpRight className="h-3.5 w-3.5 text-sky-400" />
                        移動矢印
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onAddObject(
                            createArrowObject(
                              320 + jitter(),
                              360 + jitter(),
                              480 + jitter(),
                              440 + jitter(),
                              'tether'
                            )
                          )
                        }
                        className="flex items-center gap-1.5 rounded-md border border-purple-500/35 bg-purple-500/12 px-2.5 py-2 text-purple-200 transition hover:bg-purple-500/22"
                      >
                        <Zap className="h-3.5 w-3.5 text-purple-400" />
                        線 (テザー)
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onAddObject(createCastbarObject('詠唱：ギミック名', 400, 110 + jitter()))
                        }
                        className="flex items-center gap-1.5 rounded-md border border-amber-500/35 bg-amber-500/12 px-2.5 py-2 text-amber-200 transition hover:bg-amber-500/22"
                      >
                        <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                        ボス詠唱バー
                      </button>
                      <button
                        type="button"
                        onClick={() => onAddObject(createTextObject(400 + jitter(), 220 + jitter()))}
                        className="flex items-center gap-1.5 rounded-md border border-slate-800 bg-[#0b0f17] px-2.5 py-2 text-slate-200 transition hover:border-sky-500/60 hover:bg-slate-800"
                      >
                        <Type className="h-3.5 w-3.5 text-slate-300" />
                        テキスト
                      </button>
                    </div>
                  </section>
                )}
              </>
            )}

            {/* Waymarks + Target Markers + Dice */}
            {showSection('markers') && (
              <>
                {matches('a b c d 1 2 3 4 フィールド マーカー waymark') && (
                  <section>
                    <h3 className="mb-1.5 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                      フィールドマーカー
                    </h3>
                    <div className="grid grid-cols-4 gap-1.5">
                      {WAYMARKS.map((wm) => {
                        const st = WAYMARK_STYLES[wm];
                        return (
                          <button
                            key={wm}
                            type="button"
                            onClick={() =>
                              onAddObject(createWaymarkObject(wm, 400 + jitter(), 400 + jitter()))
                            }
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
                )}

                {matches('攻撃 足止め 禁止 頭上 マーカー マル バツ 三角 四角') && (
                  <section>
                    <h3 className="mb-1.5 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                      頭上ターゲットマーカー
                    </h3>
                    <div className="grid grid-cols-5 gap-1.5">
                      {TARGET_MARKERS.map((m) => (
                        <button
                          key={m.kind}
                          type="button"
                          title={m.label}
                          onClick={() =>
                            onAddObject(
                              createTargetMarkerObject(m.kind, 400 + jitter(), 400 + jitter())
                            )
                          }
                          className="flex h-8 items-center justify-center rounded-full border-2 text-[11px] font-extrabold transition hover:brightness-125 active:scale-95"
                          style={{
                            backgroundColor: m.bg,
                            borderColor: m.color,
                            color: m.color,
                          }}
                        >
                          {m.short}
                        </button>
                      ))}
                    </div>
                  </section>
                )}

                {matches('サイコロ リミットカット dice 1 2 3 4 5 6 7 8') && (
                  <section>
                    <h3 className="mb-1.5 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                      サイコロ (1〜8)
                    </h3>
                    <div className="grid grid-cols-4 gap-1.5">
                      {DICE_NUMBERS.map((num) => {
                        const st = getDiceStyle(num);
                        return (
                          <button
                            key={num}
                            type="button"
                            onClick={() =>
                              onAddObject(createDiceObject(num, 400 + jitter(), 400 + jitter()))
                            }
                            className="flex h-8 items-center justify-center rounded-md border-2 text-xs font-black text-white transition hover:brightness-125 active:scale-95"
                            style={{ backgroundColor: st.fill, borderColor: st.stroke }}
                          >
                            {num}
                          </button>
                        );
                      })}
                    </div>
                  </section>
                )}

                {matches('デバフ 炎 氷 雷 毒 鎖 早 遅 プラス マイナス 光 闇 被ダメ debuff') && (
                  <section>
                    <h3 className="mb-1.5 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                      FF14 デバフアイコン (12種)
                    </h3>
                    <div className="grid grid-cols-4 gap-1.5">
                      {DEBUFFS.filter((d) => matches(`${d.label} ${d.kind} デバフ debuff`)).map(
                        (d) => (
                          <button
                            key={d.kind}
                            type="button"
                            title={d.label}
                            onClick={() =>
                              onAddObject(
                                createDebuffObject(d.kind, 400 + jitter(), 400 + jitter())
                              )
                            }
                            className="flex h-9 flex-col items-center justify-center rounded-b-lg rounded-t-xs border-2 text-xs font-black transition hover:brightness-125 active:scale-95"
                            style={{
                              backgroundColor: d.bg,
                              borderColor: d.border,
                              color: d.fg,
                            }}
                          >
                            {d.short}
                          </button>
                        )
                      )}
                    </div>
                  </section>
                )}
              </>
            )}

            {/* Custom Images / Fan Kit */}
            {showSection('images') && (
              <section>
                <div className="mb-1.5 flex items-center justify-between">
                  <h3 className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    カスタム画像 / ファンキット
                  </h3>
                  <span className="text-[10px] text-slate-500">{customAssets.length}件</span>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => {
                    handleFilesSelected(e.target.files);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isImporting}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleFilesSelected(e.dataTransfer.files);
                  }}
                  className="mb-2 flex w-full flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-slate-700 bg-[#0b0f17] px-2 py-2.5 text-center text-[11px] text-slate-300 transition hover:border-indigo-500/60 hover:bg-slate-800/50"
                >
                  <ImagePlus className="h-4 w-4 text-indigo-400" />
                  <span>{isImporting ? '読み込み中...' : '画像を一括追加（複数選択 / D&D）'}</span>
                </button>

                {customAssets.length > 0 && (
                  <div className="grid grid-cols-3 gap-1.5">
                    {customAssets
                      .filter((a) => matches(a.name))
                      .map((asset) => (
                        <div
                          key={asset.id}
                          className="group relative flex flex-col items-center rounded-md border border-slate-800 bg-[#0b0f17] p-1.5 hover:border-indigo-500/60"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              onAddObject(
                                createCustomImageObject(
                                  asset.src,
                                  '',
                                  400 + jitter(),
                                  400 + jitter()
                                )
                              )
                            }
                            className="flex flex-col items-center gap-1"
                          >
                            <img src={asset.src} alt={asset.name} className="h-8 w-8 object-contain" />
                            <span className="w-14 truncate text-center text-[9px] text-slate-400">
                              {asset.name}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteCustomAsset(asset.id)}
                            className="absolute top-0.5 right-0.5 rounded bg-slate-900/90 p-0.5 text-red-400 opacity-0 hover:bg-red-500/20 group-hover:opacity-100"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                  </div>
                )}
              </section>
            )}
          </div>
        </>
      )}

      {/* PRESETS TAB (RaidCanvas style + Static 8-Player Roster) */}
      {dockTab === 'presets' && (
        <div className="flex-1 space-y-4 overflow-y-auto p-3">
          {/* Static 8-Player Party Roster */}
          <section className="rounded-xl border border-indigo-500/35 bg-[#0b0f17] p-2.5">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-[11px] font-bold text-indigo-200">
                <Users className="h-3.5 w-3.5 text-indigo-400" />
                固定メンバー構成 (8人)
              </h3>
              <button
                type="button"
                onClick={() => onUpdatePartyRoster({ ...DEFAULT_PARTY_ROSTER })}
                className="text-[10px] text-slate-400 hover:text-indigo-300"
              >
                初期構成
              </button>
            </div>

            <div className="mb-2.5 grid grid-cols-2 gap-1.5">
              {ROLES.map((role) => {
                const jobCode = partyRoster[role];
                return (
                  <div
                    key={role}
                    className="flex items-center gap-1 rounded-md border border-slate-800 bg-[#111622] px-1.5 py-1"
                  >
                    <span
                      className="w-6 shrink-0 rounded py-0.5 text-center text-[9px] font-extrabold text-white"
                      style={{ backgroundColor: ROLE_COLORS[role] }}
                    >
                      {role}
                    </span>
                    {jobCode ? (
                      <JobBadgeIcon code={jobCode} size={18} />
                    ) : (
                      <span className="h-[18px] w-[18px] shrink-0 rounded bg-slate-800" />
                    )}
                    <select
                      value={jobCode ?? ''}
                      onChange={(e) => {
                        const val = e.target.value as JobCode | '';
                        onUpdatePartyRoster({
                          ...partyRoster,
                          [role]: val || undefined,
                        });
                      }}
                      className="min-w-0 flex-1 bg-transparent text-[10px] font-semibold text-slate-200 focus:outline-none"
                    >
                      <option value="" className="bg-slate-900">
                        未設定
                      </option>
                      {JOBS.map((j) => (
                        <option key={j.code} value={j.code} className="bg-slate-900">
                          {j.code} {j.nameJa}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })}
            </div>

            {/* Label Mode Selector */}
            <div className="mb-2 grid grid-cols-3 gap-1">
              {(
                [
                  { id: 'role', label: 'MT表記' },
                  { id: 'job', label: 'ジョブ略称' },
                  { id: 'none', label: 'ラベルなし' },
                ] as { id: RosterLabelMode; label: string }[]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setRosterLabelMode(m.id)}
                  className={`rounded border py-1 text-[10px] font-medium transition ${
                    rosterLabelMode === m.id
                      ? 'border-indigo-500 bg-indigo-500/20 text-indigo-200'
                      : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onApplyPartyRoster('slide', rosterLabelMode)}
                className="rounded-md bg-indigo-500 py-1.5 text-[11px] font-bold text-white transition hover:bg-indigo-400"
              >
                現フェーズに変換
              </button>
              <button
                type="button"
                onClick={() => onApplyPartyRoster('folder', rosterLabelMode)}
                className="rounded-md border border-indigo-500/50 bg-indigo-500/15 py-1.5 text-[11px] font-bold text-indigo-200 transition hover:bg-indigo-500/25"
              >
                フォルダ全適用
              </button>
            </div>
            <button
              type="button"
              onClick={() => onResetRolesToMarkers('slide')}
              className="mt-1.5 w-full rounded py-1 text-center text-[10px] text-slate-400 hover:bg-slate-800 hover:text-slate-200"
            >
              現フェーズをロール丸表示（MT〜D4）に戻す
            </button>
          </section>

          <div className="rounded-lg border border-slate-800 bg-[#0b0f17] p-2.5">
            <div className="mb-1 flex justify-between text-[11px] text-slate-300">
              <span>配置半径（中心からの距離）</span>
              <span className="font-mono text-indigo-300">{presetRadius}px</span>
            </div>
            <input
              type="range"
              min={80}
              max={280}
              step={10}
              value={presetRadius}
              onChange={(e) => setPresetRadius(Number(e.target.value))}
              className="w-full accent-indigo-500"
            />
            <label className="mt-2 flex cursor-pointer items-center justify-between text-[11px] text-slate-400">
              <span>既存のロール配置を置き換える</span>
              <input
                type="checkbox"
                checked={replaceRolesOnPreset}
                onChange={(e) => setReplaceRolesOnPreset(e.target.checked)}
                className="h-3.5 w-3.5 accent-indigo-500"
              />
            </label>
          </div>

          <section className="space-y-2">
            <h3 className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              ワンタッチ散開・マーカー配置
            </h3>
            {FORMATION_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onApplyPreset(preset.id, presetRadius, replaceRolesOnPreset)}
                className="flex w-full flex-col items-start rounded-lg border border-slate-800 bg-[#0b0f17] px-3 py-2.5 text-left transition hover:border-indigo-500/60 hover:bg-slate-800/70 active:scale-[0.99]"
              >
                <span className="font-semibold text-slate-100">{preset.name}</span>
                <span className="mt-0.5 text-[10px] text-slate-400">{preset.description}</span>
              </button>
            ))}
          </section>

          <section className="rounded-lg border border-slate-800 bg-[#0b0f17] p-2.5">
            <h3 className="mb-2 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              現在のロール配置を一括調整
            </h3>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onScaleRoles(0.88)}
                className="rounded-md border border-slate-700 bg-slate-800 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-slate-700"
              >
                内側へ寄せる
              </button>
              <button
                type="button"
                onClick={() => onScaleRoles(1.14)}
                className="rounded-md border border-slate-700 bg-slate-800 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-slate-700"
              >
                外側へ広げる
              </button>
            </div>
          </section>
        </div>
      )}

      {/* MACRO TAB (RaidCanvas style auto-macro generator) */}
      {dockTab === 'macro' && (
        <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto p-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[11px] font-semibold text-slate-300">FF14 散開マクロ自動生成</h3>
            <button
              type="button"
              onClick={() => setMacroText(generateRaidMacro(slideTitle, slideObjects))}
              className="flex items-center gap-1 rounded bg-slate-800 px-2 py-1 text-[10px] text-slate-300 hover:bg-slate-700"
            >
              <RefreshCw className="h-3 w-3" />
              再生成
            </button>
          </div>
          <p className="text-[10px] leading-relaxed text-slate-400">
            現在のスライド上のロール／ジョブ位置から `/p` チャットマクロを自動生成します。自由に編集してコピーできます。
          </p>
          <textarea
            value={macroText}
            onChange={(e) => setMacroText(e.target.value)}
            rows={10}
            className="w-full flex-1 resize-none rounded-lg border border-slate-800 bg-[#0b0f17] p-2.5 font-mono text-[11px] leading-relaxed text-slate-100 focus:border-indigo-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={handleCopyMacro}
            className="flex items-center justify-center gap-1.5 rounded-lg bg-indigo-500 py-2 text-xs font-bold text-white transition hover:bg-indigo-400"
          >
            {copiedMacro ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedMacro ? 'クリップボードにコピーしました' : 'マクロをコピー'}
          </button>
        </div>
      )}

      {/* Footer Copyright */}
      <div className="border-t border-slate-800/90 bg-[#0d111a] px-3 py-1.5 text-[10px] text-slate-500">
        © SQUARE ENIX
      </div>
    </aside>
  );
};
