import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  Cloud,
  Eye,
  HelpCircle,
  Info,
  Keyboard,
  LayoutDashboard,
  Share2,
  Swords,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  ArenaConfig,
  BoardObject,
  ConnectionStatus,
  EditorTool,
  PeerPresence,
  SyncMode,
} from '../types/raid';
import { AlignKind, SlideTransformKind } from '../lib/presetsAndMacro';
import { UserProfile } from '../lib/sync';

export type AppViewMode = 'canvas' | 'guide';

export interface MenuBarProps {
  projectName: string;
  viewMode: AppViewMode;
  isReadOnly: boolean;
  activeTool: EditorTool;
  selectedObjects: BoardObject[];
  canUndo: boolean;
  canRedo: boolean;
  snapToGrid: boolean;
  arena: ArenaConfig;
  zoom: number;
  user: UserProfile;
  peers: PeerPresence[];
  syncMode: SyncMode;
  connStatus: ConnectionStatus;
  connError?: string;
  onChangeViewMode: (mode: AppViewMode) => void;
  onChangeProjectName: (name: string) => void;
  // File
  onOpenFolderModal: () => void;
  onCopyImage: () => void;
  onExportPng: (transparent: boolean) => void;
  onOpenSheetModal: () => void;
  onExportJson: () => void;
  onTriggerImportJson: () => void;
  // Edit
  onUndo: () => void;
  onRedo: () => void;
  onCopyObjects: () => void;
  onPasteObjects: () => void;
  onDuplicateSelected: () => void;
  onSelectAll: () => void;
  onToggleLockSelected: () => void;
  onDeleteSelected: () => void;
  // View
  onChangeZoom: (next: number) => void;
  onToggleSnap: () => void;
  onUpdateArena: (patch: Partial<ArenaConfig>) => void;
  // Tools
  onSelectTool: (tool: EditorTool) => void;
  onTriggerUploadImage: () => void;
  // Arrange
  onAlignSelected: (kind: AlignKind) => void;
  onTransformSlide: (
    kind: SlideTransformKind,
    duplicateAsNewPhase: boolean,
    keepWaymarksFixed: boolean
  ) => void;
  // Share
  onOpenCloudSettings: () => void;
}

type MenuId = 'file' | 'edit' | 'view' | 'tools' | 'arrange';
type InfoModalKind = 'shortcuts' | 'help' | 'info' | null;

interface MenuItemDef {
  label: string;
  shortcut?: string;
  checked?: boolean;
  disabled?: boolean;
  danger?: boolean;
  onClick: () => void;
}

type MenuEntry = MenuItemDef | { divider: true } | { heading: string };

export const MenuBar: React.FC<MenuBarProps> = (props) => {
  const [openMenu, setOpenMenu] = useState<MenuId | null>(null);
  const [infoModal, setInfoModal] = useState<InfoModalKind>(null);
  const barRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setInfoModal(null);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const hasSel = props.selectedObjects.length > 0;
  const isMulti = props.selectedObjects.length >= 2;
  const isDist = props.selectedObjects.length >= 3;
  const allLocked = hasSel && props.selectedObjects.every((o) => Boolean(o.locked));

  const menus: Record<MenuId, { label: string; entries: MenuEntry[] }> = {
    file: {
      label: 'ファイル',
      entries: [
        {
          label: 'コンテンツフォルダ管理...',
          disabled: props.isReadOnly,
          onClick: props.onOpenFolderModal,
        },
        { divider: true },
        {
          label: '画像をクリップボードにコピー（Discord用）',
          onClick: props.onCopyImage,
        },
        {
          label: 'PNG画像を保存',
          onClick: () => props.onExportPng(false),
        },
        {
          label: '透過PNG画像を保存',
          onClick: () => props.onExportPng(true),
        },
        {
          label: 'まとめシート書き出し（複数フェーズ）...',
          onClick: props.onOpenSheetModal,
        },
        { divider: true },
        {
          label: '全フォルダをJSON保存',
          disabled: props.isReadOnly,
          onClick: props.onExportJson,
        },
        {
          label: 'JSONファイルを読み込み...',
          disabled: props.isReadOnly,
          onClick: props.onTriggerImportJson,
        },
      ],
    },
    edit: {
      label: '編集',
      entries: [
        {
          label: '元に戻す',
          shortcut: 'Ctrl+Z',
          disabled: props.isReadOnly || !props.canUndo,
          onClick: props.onUndo,
        },
        {
          label: 'やり直す',
          shortcut: 'Ctrl+Y',
          disabled: props.isReadOnly || !props.canRedo,
          onClick: props.onRedo,
        },
        { divider: true },
        {
          label: 'コピー',
          shortcut: 'Ctrl+C',
          disabled: props.isReadOnly || !hasSel,
          onClick: props.onCopyObjects,
        },
        {
          label: '貼り付け（別フェーズ対応）',
          shortcut: 'Ctrl+V',
          disabled: props.isReadOnly,
          onClick: props.onPasteObjects,
        },
        {
          label: '複製',
          shortcut: 'Ctrl+D',
          disabled: props.isReadOnly || !hasSel,
          onClick: props.onDuplicateSelected,
        },
        {
          label: 'すべて選択',
          shortcut: 'Ctrl+A',
          disabled: props.isReadOnly,
          onClick: props.onSelectAll,
        },
        { divider: true },
        {
          label: allLocked ? 'ロック解除' : 'ロック',
          disabled: props.isReadOnly || !hasSel,
          onClick: props.onToggleLockSelected,
        },
        {
          label: '削除',
          shortcut: 'Delete',
          danger: true,
          disabled: props.isReadOnly || !hasSel,
          onClick: props.onDeleteSelected,
        },
      ],
    },
    view: {
      label: '表示',
      entries: [
        {
          label: '拡大（ズームイン）',
          onClick: () => props.onChangeZoom(Math.min(1.6, Math.round((props.zoom + 0.1) * 10) / 10)),
        },
        {
          label: '縮小（ズームアウト）',
          onClick: () => props.onChangeZoom(Math.max(0.6, Math.round((props.zoom - 0.1) * 10) / 10)),
        },
        {
          label: '100% にリセット',
          onClick: () => props.onChangeZoom(1),
        },
        { divider: true },
        {
          label: 'グリッドスナップ',
          checked: props.snapToGrid,
          disabled: props.isReadOnly,
          onClick: props.onToggleSnap,
        },
        {
          label: 'アリーナグリッド線を表示',
          checked: props.arena.gridEnabled,
          disabled: props.isReadOnly,
          onClick: () => props.onUpdateArena({ gridEnabled: !props.arena.gridEnabled }),
        },
        {
          label: '方角ラベル (N/E/S/W) を表示',
          checked: props.arena.showCardinals,
          disabled: props.isReadOnly,
          onClick: () => props.onUpdateArena({ showCardinals: !props.arena.showCardinals }),
        },
      ],
    },
    tools: {
      label: 'ツール',
      entries: [
        {
          label: '選択ツール',
          shortcut: 'V',
          checked: props.activeTool === 'select',
          disabled: props.isReadOnly,
          onClick: () => props.onSelectTool('select'),
        },
        {
          label: '直線 / 矢印 / 発光線',
          shortcut: 'L',
          checked: props.activeTool === 'line',
          disabled: props.isReadOnly,
          onClick: () => props.onSelectTool('line'),
        },
        {
          label: 'ペン（フリーハンド）',
          shortcut: 'P',
          checked: props.activeTool === 'pen',
          disabled: props.isReadOnly,
          onClick: () => props.onSelectTool('pen'),
        },
        {
          label: 'レーザーポインター（VC解説用）',
          shortcut: 'K',
          checked: props.activeTool === 'laser',
          disabled: props.isReadOnly,
          onClick: () => props.onSelectTool('laser'),
        },
        {
          label: 'テキスト注釈',
          shortcut: 'T',
          checked: props.activeTool === 'text',
          disabled: props.isReadOnly,
          onClick: () => props.onSelectTool('text'),
        },
        { divider: true },
        {
          label: '画像をキャンバスに配置...',
          disabled: props.isReadOnly,
          onClick: props.onTriggerUploadImage,
        },
      ],
    },
    arrange: {
      label: '配置',
      entries: [
        { heading: '選択オブジェクトを整列（2個以上）' },
        { label: '左揃え', disabled: props.isReadOnly || !isMulti, onClick: () => props.onAlignSelected('left') },
        { label: '水平中央揃え', disabled: props.isReadOnly || !isMulti, onClick: () => props.onAlignSelected('center_h') },
        { label: '右揃え', disabled: props.isReadOnly || !isMulti, onClick: () => props.onAlignSelected('right') },
        { label: '上揃え', disabled: props.isReadOnly || !isMulti, onClick: () => props.onAlignSelected('top') },
        { label: '垂直中央揃え', disabled: props.isReadOnly || !isMulti, onClick: () => props.onAlignSelected('center_v') },
        { label: '下揃え', disabled: props.isReadOnly || !isMulti, onClick: () => props.onAlignSelected('bottom') },
        { label: '横に等間隔配置（3個以上）', disabled: props.isReadOnly || !isDist, onClick: () => props.onAlignSelected('distribute_h') },
        { label: '縦に等間隔配置（3個以上）', disabled: props.isReadOnly || !isDist, onClick: () => props.onAlignSelected('distribute_v') },
        { divider: true },
        { heading: 'フェーズ全体を反転・回転（マーカー固定）' },
        { label: '左右反転', disabled: props.isReadOnly, onClick: () => props.onTransformSlide('flip_h', false, true) },
        { label: '上下反転', disabled: props.isReadOnly, onClick: () => props.onTransformSlide('flip_v', false, true) },
        { label: '90° 回転', disabled: props.isReadOnly, onClick: () => props.onTransformSlide('rotate_90', false, true) },
        { label: '180° 回転', disabled: props.isReadOnly, onClick: () => props.onTransformSlide('rotate_180', false, true) },
        { divider: true },
        { label: '左右逆パターンを新フェーズで複製', disabled: props.isReadOnly, onClick: () => props.onTransformSlide('flip_h', true, true) },
        { label: '180°回転パターンを新フェーズで複製', disabled: props.isReadOnly, onClick: () => props.onTransformSlide('rotate_180', true, true) },
      ],
    },
  };

  const menuOrder: MenuId[] = ['file', 'edit', 'view', 'tools', 'arrange'];

  return (
    <>
      <header
        ref={barRef}
        className="flex h-11 shrink-0 items-center justify-between border-b border-slate-800/90 bg-[#0d111a] px-3 text-xs select-none"
      >
        {/* Left: Brand + Classic Pulldown Menu Bar */}
        <div className="flex min-w-0 items-center gap-1">
          <div className="mr-1.5 flex shrink-0 items-center gap-1.5 rounded-lg bg-indigo-500/15 px-2 py-1 text-indigo-300 ring-1 ring-indigo-500/35">
            <Swords className="h-3.5 w-3.5" />
            <span className="hidden text-[11px] font-extrabold tracking-wide sm:inline">
              FF14 RAID CANVAS
            </span>
          </div>

          {/* 5 Pulldown Menus */}
          <nav className="flex items-center gap-0.5">
            {menuOrder.map((id) => {
              const menu = menus[id];
              const isOpen = openMenu === id;
              return (
                <div key={id} className="relative">
                  <button
                    type="button"
                    onClick={() => setOpenMenu(isOpen ? null : id)}
                    onMouseEnter={() => {
                      if (openMenu !== null && openMenu !== id) setOpenMenu(id);
                    }}
                    className={`rounded-md px-2 py-1 text-xs font-medium transition ${
                      isOpen
                        ? 'bg-indigo-500/25 text-indigo-100'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    {menu.label}
                  </button>

                  {isOpen && (
                    <div className="fixed z-50 mt-1.5 min-w-[240px] rounded-xl border border-slate-700/90 bg-[#111622] py-1.5 shadow-2xl">
                      {menu.entries.map((entry, idx) => {
                        if ('divider' in entry) {
                          return <div key={`d-${idx}`} className="my-1 border-t border-slate-800" />;
                        }
                        if ('heading' in entry) {
                          return (
                            <div
                              key={`h-${idx}`}
                              className="px-3 py-1 text-[10px] font-semibold tracking-wider text-slate-500 uppercase"
                            >
                              {entry.heading}
                            </div>
                          );
                        }
                        return (
                          <button
                            key={entry.label}
                            type="button"
                            disabled={entry.disabled}
                            onClick={() => {
                              entry.onClick();
                              setOpenMenu(null);
                            }}
                            className={`flex w-full items-center justify-between gap-4 px-3 py-1.5 text-left text-xs transition disabled:cursor-not-allowed disabled:opacity-35 ${
                              entry.danger
                                ? 'text-red-400 hover:bg-red-500/15 hover:text-red-300'
                                : 'text-slate-200 hover:bg-indigo-500/20 hover:text-white'
                            }`}
                          >
                            <span className="flex items-center gap-2">
                              <span className="flex h-3.5 w-3.5 items-center justify-center">
                                {entry.checked && <Check className="h-3.5 w-3.5 text-indigo-400" />}
                              </span>
                              <span>{entry.label}</span>
                            </span>
                            {entry.shortcut && (
                              <kbd className="font-mono text-[10px] text-slate-500">
                                {entry.shortcut}
                              </kbd>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}

            {/* Shortcuts / Help / Info Menu Buttons */}
            <button
              type="button"
              onClick={() => {
                setOpenMenu(null);
                setInfoModal('shortcuts');
              }}
              className="rounded-md px-2 py-1 text-xs font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
            >
              ショートカット
            </button>
            <button
              type="button"
              onClick={() => {
                setOpenMenu(null);
                setInfoModal('help');
              }}
              className="rounded-md px-2 py-1 text-xs font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
            >
              ヘルプ
            </button>
            <button
              type="button"
              onClick={() => {
                setOpenMenu(null);
                setInfoModal('info');
              }}
              className="rounded-md px-2 py-1 text-xs font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
            >
              情報
            </button>
          </nav>

          {props.isReadOnly && (
            <div className="ml-2 flex items-center gap-1 rounded-md border border-sky-500/40 bg-sky-500/15 px-2 py-0.5 text-[11px] font-semibold text-sky-200">
              <Eye className="h-3 w-3 text-sky-400" />
              <span>閲覧専用</span>
            </div>
          )}
        </div>

        {/* Right: Mode Switcher (攻略図 / 攻略まとめ), Workspace Title, Peers, Share */}
        <div className="flex shrink-0 items-center gap-2">
          {/* App View Mode Switcher */}
          <div className="flex items-center gap-0.5 rounded-lg border border-slate-800 bg-[#0b0f17] p-0.5">
            <button
              type="button"
              onClick={() => props.onChangeViewMode('canvas')}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                props.viewMode === 'canvas'
                  ? 'bg-indigo-500 text-white shadow-xs'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              <span>攻略図</span>
            </button>
            <button
              type="button"
              onClick={() => props.onChangeViewMode('guide')}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                props.viewMode === 'guide'
                  ? 'bg-indigo-500 text-white shadow-xs'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>攻略まとめ</span>
            </button>
          </div>

          {!props.isReadOnly && (
            <input
              type="text"
              value={props.projectName}
              onChange={(e) => props.onChangeProjectName(e.target.value)}
              className="hidden w-36 rounded border border-transparent bg-transparent px-2 py-1 text-right text-xs font-medium text-slate-400 hover:border-slate-800 focus:border-indigo-500 focus:bg-[#0b0f17] focus:text-slate-100 focus:outline-none xl:block"
              placeholder="ワークスペース名"
            />
          )}

          {/* Online Peers */}
          <div className="hidden items-center -space-x-1.5 sm:flex" title="参加中のメンバー">
            <div
              className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#0d111a] text-[9px] font-bold text-slate-950"
              style={{ backgroundColor: props.user.color }}
              title={`${props.user.name} (あなた)`}
            >
              {props.user.name.slice(0, 2)}
            </div>
            {props.peers.map((p) => (
              <div
                key={p.clientId}
                className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#0d111a] text-[9px] font-bold text-slate-950"
                style={{ backgroundColor: p.color }}
                title={p.name}
              >
                {p.name.slice(0, 2)}
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={props.onOpenCloudSettings}
            title={
              props.connError ||
              (props.syncMode === 'supabase' ? 'Supabaseクラウド同期' : 'ローカル同期モード')
            }
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
              props.connStatus === 'error'
                ? 'bg-red-500/20 text-red-300 ring-1 ring-red-500/50'
                : props.syncMode === 'supabase'
                ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40 hover:bg-emerald-500/30'
                : 'bg-indigo-500 text-white hover:bg-indigo-400'
            }`}
          >
            {props.connStatus === 'error' ? (
              <WifiOff className="h-3.5 w-3.5" />
            ) : props.syncMode === 'supabase' ? (
              <Cloud className="h-3.5 w-3.5" />
            ) : (
              <Share2 className="h-3.5 w-3.5" />
            )}
            <span>{props.syncMode === 'supabase' ? 'クラウド同期' : '共有'}</span>
            {props.connStatus === 'connected' && <Wifi className="h-3 w-3 opacity-80" />}
          </button>
        </div>
      </header>

      {/* Shortcuts / Help / Info Modals */}
      {infoModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          onClick={() => setInfoModal(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#111622] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
                {infoModal === 'shortcuts' && <Keyboard className="h-4 w-4 text-indigo-400" />}
                {infoModal === 'help' && <HelpCircle className="h-4 w-4 text-sky-400" />}
                {infoModal === 'info' && <Info className="h-4 w-4 text-amber-400" />}
                <span>
                  {infoModal === 'shortcuts'
                    ? 'キーボードショートカット'
                    : infoModal === 'help'
                    ? '使い方ヘルプ'
                    : 'FF14 Raid Canvas 情報'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setInfoModal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {infoModal === 'shortcuts' && (
              <div className="space-y-1.5 text-xs">
                {[
                  ['/', '素材パレットをクイック検索'],
                  ['V / Esc', '選択ツールに切替（Escで選択解除）'],
                  ['L', '直線 / 矢印 / 発光線ツール（Shiftで45°固定）'],
                  ['P', 'ペンツール（フリーハンド描画）'],
                  ['K', 'レーザーポインター（VC解説用・リアルタイム同期）'],
                  ['T', 'テキスト注釈ツール'],
                  ['ドラッグ / Shift+クリック', '複数オブジェクトの範囲選択・追加選択'],
                  ['ダブルクリック', 'ボス詠唱バー・テキストをその場で直接編集'],
                  ['Ctrl + C / Ctrl + V', 'コピー / 貼り付け（別フェーズ・別フォルダ対応）'],
                  ['Ctrl + D', '選択オブジェクトを複製'],
                  ['Ctrl + A', '表示中のオブジェクトをすべて選択'],
                  ['Ctrl + Z / Ctrl + Y', '元に戻す / やり直す'],
                  ['Delete / Backspace', '選択オブジェクトを削除'],
                ].map(([key, desc]) => (
                  <div
                    key={key}
                    className="flex items-center justify-between rounded-lg bg-[#0b0f17] px-2.5 py-1.5"
                  >
                    <kbd className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] text-indigo-200">
                      {key}
                    </kbd>
                    <span className="text-slate-300">{desc}</span>
                  </div>
                ))}
              </div>
            )}

            {infoModal === 'help' && (
              <div className="space-y-2.5 text-xs leading-relaxed text-slate-300">
                <div className="rounded-lg bg-[#0b0f17] p-2.5">
                  <p className="mb-1 font-bold text-indigo-300">1. コンテンツフォルダ & フェーズ管理</p>
                  <p className="text-slate-400">
                    ツールバー直下のバーで「零式 / 絶 / 極」ごとのフォルダを作成・切替し、その中で Phase 1〜 を追加できます。
                  </p>
                </div>
                <div className="rounded-lg bg-[#0b0f17] p-2.5">
                  <p className="mb-1 font-bold text-indigo-300">2. 固定8人ジョブ変換 & プリセット</p>
                  <p className="text-slate-400">
                    左ドック「プリセット」タブで自固定の8人ジョブを登録すると、ワンクリックで MT〜D4 を一括変換できます。
                  </p>
                </div>
                <div className="rounded-lg bg-[#0b0f17] p-2.5">
                  <p className="mb-1 font-bold text-indigo-300">3. Discord共有・まとめシート・共同編集</p>
                  <p className="text-slate-400">
                    「ファイル」メニューから画像コピー（Ctrl+VでDiscord即貼付）や、好きなフェーズを選んだ1枚まとめシート出力ができます。「共有」からは編集用リンクと閲覧専用リンク（?view=1）を発行できます。
                  </p>
                </div>
              </div>
            )}

            {infoModal === 'info' && (
              <div className="space-y-3 text-xs text-slate-300">
                <div className="rounded-lg bg-[#0b0f17] p-3">
                  <p className="text-sm font-bold text-slate-100">FF14 Raid Canvas</p>
                  <p className="mt-0.5 text-slate-400">
                    リアルタイム共同編集対応のFF14レイド攻略図作成ツール
                  </p>
                  <p className="mt-2 font-mono text-[11px] text-indigo-300">
                    同期モード: {props.syncMode === 'supabase' ? 'Supabase クラウド同期' : 'ローカル同期モード'}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#0b0f17] p-3 text-[11px] leading-relaxed text-slate-400">
                  <p className="font-semibold text-slate-300">権利表記</p>
                  <p className="mt-1">
                    本ツールは『ファイナルファンタジーXIV』の非公式ファンメイドツールです。記載されている会社名・製品名・システム名・アイコン素材等の権利は各権利者に帰属します。
                  </p>
                  <p className="mt-1.5 font-semibold text-slate-300">© SQUARE ENIX</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
