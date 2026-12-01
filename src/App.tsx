import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Cloud,
  Download,
  FileJson,
  FolderOpen,
  Magnet,
  Redo2,
  Share2,
  Swords,
  Undo2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  ArenaConfig,
  BoardObject,
  ConnectionStatus,
  PeerPresence,
  RaidProject,
  SyncMode,
} from './types/raid';
import { createDefaultSlide, createInitialProject, uid } from './lib/defaults';
import {
  getOrCreateUserProfile,
  getRoomIdFromUrl,
  RoomSyncClient,
  saveUserProfile,
  UserProfile,
} from './lib/sync';
import {
  exportProjectToJson,
  exportSvgToPng,
  parseImportedProject,
} from './lib/exportUtils';
import { RaidCanvas } from './components/RaidCanvas';
import { PalettePanel } from './components/PalettePanel';
import { InspectorPanel } from './components/InspectorPanel';
import { SlideDeck } from './components/SlideDeck';
import { CloudSettingsModal } from './components/CloudSettingsModal';

const MAX_HISTORY = 40;

export const App: React.FC = () => {
  const [roomId] = useState<string>(() => getRoomIdFromUrl());
  const [user, setUser] = useState<UserProfile>(() => getOrCreateUserProfile());
  const [project, setProject] = useState<RaidProject>(() => createInitialProject(roomId));
  const [activeSlideId, setActiveSlideId] = useState<string>(() => project.slides[0].id);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [snapToGrid, setSnapToGrid] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);

  // Sync states
  const [peers, setPeers] = useState<PeerPresence[]>([]);
  const [syncMode, setSyncMode] = useState<SyncMode>('local');
  const [connStatus, setConnStatus] = useState<ConnectionStatus>('connecting');
  const [connError, setConnError] = useState<string | undefined>(undefined);
  const [reconnectTick, setReconnectTick] = useState<number>(0);

  // Undo / Redo history
  const [historyPast, setHistoryPast] = useState<RaidProject[]>([]);
  const [historyFuture, setHistoryFuture] = useState<RaidProject[]>([]);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const syncClientRef = useRef<RoomSyncClient | null>(null);
  const projectRef = useRef<RaidProject>(project);
  projectRef.current = project;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2400);
  }, []);

  // Connect to sync layer (Supabase or local BroadcastChannel)
  useEffect(() => {
    const client = new RoomSyncClient(roomId, user, {
      onProjectUpdate: (remoteProject) => {
        setProject(remoteProject);
        setActiveSlideId((curr) =>
          remoteProject.slides.some((s) => s.id === curr)
            ? curr
            : remoteProject.slides[0]?.id ?? curr
        );
      },
      onPeersUpdate: (updatedPeers) => {
        setPeers(updatedPeers);
      },
      onStatusChange: (status, mode, errMsg) => {
        setConnStatus(status);
        setSyncMode(mode);
        setConnError(errMsg);
      },
    });
    syncClientRef.current = client;

    client.connect().then((loaded) => {
      setProject(loaded);
      setActiveSlideId(loaded.slides[0]?.id ?? '');
      setHistoryPast([]);
      setHistoryFuture([]);
    });

    return () => {
      client.disconnect();
      syncClientRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId, reconnectTick]);

  // Notify active slide change to peers
  useEffect(() => {
    syncClientRef.current?.setActiveSlide(activeSlideId);
  }, [activeSlideId]);

  // Slide playback interval
  useEffect(() => {
    if (!isPlaying) return;
    if (project.slides.length <= 1) {
      setIsPlaying(false);
      return;
    }
    const timer = window.setInterval(() => {
      setActiveSlideId((curr) => {
        const slides = projectRef.current.slides;
        const idx = slides.findIndex((s) => s.id === curr);
        const nextIdx = (idx + 1) % slides.length;
        return slides[nextIdx]?.id ?? curr;
      });
    }, 2000);
    return () => window.clearInterval(timer);
  }, [isPlaying, project.slides.length]);

  const commitProject = useCallback(
    (updater: (prev: RaidProject) => RaidProject, recordHistory = true) => {
      setProject((prev) => {
        const next = {
          ...updater(prev),
          updatedAt: Date.now(),
          version: prev.version + 1,
        };
        if (recordHistory) {
          setHistoryPast((h) => [...h.slice(-(MAX_HISTORY - 1)), prev]);
          setHistoryFuture([]);
        }
        syncClientRef.current?.broadcastProject(next);
        return next;
      });
    },
    []
  );

  const activeSlide =
    project.slides.find((s) => s.id === activeSlideId) ?? project.slides[0];
  const selectedObject =
    activeSlide?.objects.find((o) => o.id === selectedId) ?? null;

  // Object operations
  const handleAddObject = useCallback(
    (obj: BoardObject) => {
      commitProject((prev) => ({
        ...prev,
        slides: prev.slides.map((s) =>
          s.id === activeSlide.id ? { ...s, objects: [...s.objects, obj] } : s
        ),
      }));
      setSelectedId(obj.id);
    },
    [activeSlide?.id, commitProject]
  );

  const handleUpdateObject = useCallback(
    (id: string, patch: Partial<BoardObject>, commit = true) => {
      commitProject(
        (prev) => ({
          ...prev,
          slides: prev.slides.map((s) =>
            s.id === activeSlide.id
              ? {
                  ...s,
                  objects: s.objects.map((o) =>
                    o.id === id ? ({ ...o, ...patch } as BoardObject) : o
                  ),
                }
              : s
          ),
        }),
        commit
      );
    },
    [activeSlide?.id, commitProject]
  );

  const handleDuplicateObject = useCallback(
    (id: string) => {
      const target = activeSlide?.objects.find((o) => o.id === id);
      if (!target) return;
      const cloned: BoardObject =
        target.type === 'arrow'
          ? {
              ...target,
              id: uid('obj'),
              x: target.x + 24,
              y: target.y + 24,
              endX: target.endX + 24,
              endY: target.endY + 24,
            }
          : {
              ...target,
              id: uid('obj'),
              x: target.x + 24,
              y: target.y + 24,
            };
      handleAddObject(cloned);
    },
    [activeSlide?.objects, handleAddObject]
  );

  const handleDeleteObject = useCallback(
    (id: string) => {
      commitProject((prev) => ({
        ...prev,
        slides: prev.slides.map((s) =>
          s.id === activeSlide.id
            ? { ...s, objects: s.objects.filter((o) => o.id !== id) }
            : s
        ),
      }));
      setSelectedId((curr) => (curr === id ? null : curr));
    },
    [activeSlide?.id, commitProject]
  );

  const handleUpdateArena = useCallback(
    (patch: Partial<ArenaConfig>) => {
      commitProject((prev) => ({
        ...prev,
        arena: { ...prev.arena, ...patch },
      }));
    },
    [commitProject]
  );

  // Slide operations
  const handleAddSlide = () => {
    const newSlide = createDefaultSlide(`Phase ${project.slides.length + 1}`);
    // Keep only waymarks and roles from current slide for convenience
    newSlide.objects = activeSlide
      ? activeSlide.objects
          .filter((o) => o.type === 'waymark' || o.type === 'role' || o.type === 'boss')
          .map((o) => ({ ...o, id: uid('obj') }))
      : [];
    newSlide.notes = '';
    commitProject((prev) => ({
      ...prev,
      slides: [...prev.slides, newSlide],
    }));
    setActiveSlideId(newSlide.id);
    setSelectedId(null);
  };

  const handleDuplicateSlide = (slideId: string) => {
    const idx = project.slides.findIndex((s) => s.id === slideId);
    if (idx === -1) return;
    const src = project.slides[idx];
    const copy = {
      ...src,
      id: uid('slide'),
      title: `${src.title} (コピー)`,
      objects: src.objects.map((o) => ({ ...o, id: uid('obj') })),
    };
    commitProject((prev) => {
      const nextSlides = [...prev.slides];
      nextSlides.splice(idx + 1, 0, copy);
      return { ...prev, slides: nextSlides };
    });
    setActiveSlideId(copy.id);
    setSelectedId(null);
  };

  const handleDeleteSlide = (slideId: string) => {
    if (project.slides.length <= 1) return;
    const idx = project.slides.findIndex((s) => s.id === slideId);
    commitProject((prev) => ({
      ...prev,
      slides: prev.slides.filter((s) => s.id !== slideId),
    }));
    if (activeSlideId === slideId) {
      const remaining = project.slides.filter((s) => s.id !== slideId);
      const nextSlide = remaining[Math.max(0, idx - 1)] ?? remaining[0];
      if (nextSlide) setActiveSlideId(nextSlide.id);
    }
    setSelectedId(null);
  };

  const handleMoveSlide = (slideId: string, dir: -1 | 1) => {
    const idx = project.slides.findIndex((s) => s.id === slideId);
    const targetIdx = idx + dir;
    if (idx === -1 || targetIdx < 0 || targetIdx >= project.slides.length) return;
    commitProject((prev) => {
      const nextSlides = [...prev.slides];
      const [moved] = nextSlides.splice(idx, 1);
      nextSlides.splice(targetIdx, 0, moved);
      return { ...prev, slides: nextSlides };
    });
  };

  const handleUpdateSlideMeta = (slideId: string, patch: { title?: string; notes?: string }) => {
    commitProject(
      (prev) => ({
        ...prev,
        slides: prev.slides.map((s) => (s.id === slideId ? { ...s, ...patch } : s)),
      }),
      false
    );
  };

  // Undo / Redo
  const handleUndo = useCallback(() => {
    setHistoryPast((past) => {
      if (past.length === 0) return past;
      const previous = past[past.length - 1];
      setHistoryFuture((future) => [projectRef.current, ...future.slice(0, MAX_HISTORY - 1)]);
      setProject(previous);
      syncClientRef.current?.broadcastProject(previous);
      return past.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setHistoryFuture((future) => {
      if (future.length === 0) return future;
      const next = future[0];
      setHistoryPast((past) => [...past.slice(-(MAX_HISTORY - 1)), projectRef.current]);
      setProject(next);
      syncClientRef.current?.broadcastProject(next);
      return future.slice(1);
    });
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd' && selectedId) {
        e.preventDefault();
        handleDuplicateObject(selectedId);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
        e.preventDefault();
        handleDeleteObject(selectedId);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDeleteObject, handleDuplicateObject, handleRedo, handleUndo, selectedId]);

  // Export & Import
  const handleExportPng = async () => {
    if (!svgRef.current) return;
    try {
      const filename = `${project.name || 'ff14-raid'}_${activeSlide?.title || 'slide'}.png`;
      await exportSvgToPng(svgRef.current, filename);
      showToast('PNG画像をダウンロードしました');
    } catch {
      showToast('PNGエクスポートに失敗しました');
    }
  };

  const handleExportJson = () => {
    exportProjectToJson(project);
    showToast('JSONファイルを保存しました');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = parseImportedProject(String(reader.result ?? ''), roomId);
        commitProject(() => imported);
        setActiveSlideId(imported.slides[0].id);
        setSelectedId(null);
        showToast('プロジェクトをインポートしました');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'インポートに失敗しました');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleUpdateUser = (updated: UserProfile) => {
    setUser(updated);
    saveUserProfile(updated);
    syncClientRef.current?.updateUserProfile(updated);
  };

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-slate-950 text-slate-100">
      {/* Top Header */}
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-slate-800 bg-slate-900 px-3">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5 rounded-lg bg-amber-500/15 px-2 py-1 text-amber-400 ring-1 ring-amber-500/30">
            <Swords className="h-4 w-4" />
            <span className="text-xs font-extrabold tracking-wide">FF14 RAID BOARD</span>
          </div>
          <input
            type="text"
            value={project.name}
            onChange={(e) =>
              commitProject((prev) => ({ ...prev, name: e.target.value }), false)
            }
            className="w-48 rounded border border-transparent bg-transparent px-2 py-1 text-sm font-semibold text-slate-100 hover:border-slate-700 focus:border-amber-500 focus:bg-slate-950 focus:outline-none sm:w-60"
            placeholder="ボードタイトル"
          />
        </div>

        {/* Center Tools */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleUndo}
            disabled={historyPast.length === 0}
            title="元に戻す (Ctrl+Z)"
            className="rounded-md p-1.5 text-slate-300 hover:bg-slate-800 disabled:opacity-35"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={historyFuture.length === 0}
            title="やり直す (Ctrl+Y)"
            className="rounded-md p-1.5 text-slate-300 hover:bg-slate-800 disabled:opacity-35"
          >
            <Redo2 className="h-4 w-4" />
          </button>

          <div className="mx-1.5 h-5 w-px bg-slate-800" />

          <button
            type="button"
            onClick={() => setSnapToGrid((v) => !v)}
            title="グリッドスナップ切替"
            className={`flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition ${
              snapToGrid
                ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/50'
                : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
            }`}
          >
            <Magnet className="h-3.5 w-3.5" />
            <span className="hidden md:inline">スナップ</span>
          </button>

          <div className="mx-1.5 h-5 w-px bg-slate-800" />

          <button
            type="button"
            onClick={handleExportPng}
            title="現在のスライドをPNG画像で保存"
            className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <Download className="h-3.5 w-3.5 text-sky-400" />
            <span className="hidden lg:inline">PNG</span>
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            title="プロジェクト全体をJSONでエクスポート"
            className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <FileJson className="h-3.5 w-3.5 text-emerald-400" />
            <span className="hidden lg:inline">JSON保存</span>
          </button>
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            title="JSONファイルをインポート"
            className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <FolderOpen className="h-3.5 w-3.5 text-amber-400" />
            <span className="hidden lg:inline">読込</span>
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportJson}
            className="hidden"
          />
        </div>

        {/* Right: Peers & Cloud Share */}
        <div className="flex items-center gap-2">
          {/* Online Peers */}
          <div className="hidden items-center -space-x-1.5 sm:flex" title="参加中のメンバー">
            <div
              className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-slate-900 text-[10px] font-bold text-slate-950"
              style={{ backgroundColor: user.color }}
              title={`${user.name} (あなた)`}
            >
              {user.name.slice(0, 2)}
            </div>
            {peers.map((p) => (
              <div
                key={p.clientId}
                className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-slate-900 text-[10px] font-bold text-slate-950"
                style={{ backgroundColor: p.color }}
                title={p.name}
              >
                {p.name.slice(0, 2)}
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setIsSettingsOpen(true)}
            title={connError || (syncMode === 'supabase' ? 'Supabaseクラウド同期' : 'ローカル同期モード')}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
              connStatus === 'error'
                ? 'bg-red-500/20 text-red-300 ring-1 ring-red-500/50'
                : syncMode === 'supabase'
                ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40 hover:bg-emerald-500/30'
                : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
            }`}
          >
            {connStatus === 'error' ? (
              <WifiOff className="h-3.5 w-3.5" />
            ) : syncMode === 'supabase' ? (
              <Cloud className="h-3.5 w-3.5" />
            ) : (
              <Share2 className="h-3.5 w-3.5" />
            )}
            <span>{syncMode === 'supabase' ? 'クラウド同期' : '共有 / クラウド'}</span>
            {connStatus === 'connected' && (
              <Wifi className="h-3 w-3 opacity-75" />
            )}
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <PalettePanel onAddObject={handleAddObject} />

        <main className="relative flex-1 overflow-hidden">
          {activeSlide && (
            <RaidCanvas
              svgRef={svgRef}
              arena={project.arena}
              objects={activeSlide.objects}
              selectedId={selectedId}
              snapToGrid={snapToGrid}
              peers={peers}
              activeSlideId={activeSlide.id}
              onSelect={setSelectedId}
              onUpdateObject={handleUpdateObject}
              onCursorMove={(c) => syncClientRef.current?.broadcastCursor(c)}
            />
          )}

          {toast && (
            <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 rounded-full border border-amber-500/40 bg-slate-900/95 px-4 py-1.5 text-xs font-medium text-amber-200 shadow-xl">
              {toast}
            </div>
          )}
        </main>

        <InspectorPanel
          selectedObject={selectedObject}
          arena={project.arena}
          onUpdateObject={handleUpdateObject}
          onDuplicateObject={handleDuplicateObject}
          onDeleteObject={handleDeleteObject}
          onUpdateArena={handleUpdateArena}
        />
      </div>

      {/* Bottom Slide Deck */}
      <SlideDeck
        slides={project.slides}
        activeSlideId={activeSlide?.id ?? ''}
        isPlaying={isPlaying}
        onSelectSlide={(id) => {
          setActiveSlideId(id);
          setSelectedId(null);
        }}
        onAddSlide={handleAddSlide}
        onDuplicateSlide={handleDuplicateSlide}
        onDeleteSlide={handleDeleteSlide}
        onMoveSlide={handleMoveSlide}
        onUpdateSlideMeta={handleUpdateSlideMeta}
        onTogglePlay={() => setIsPlaying((v) => !v)}
      />

      {/* Cloud & Share Modal */}
      <CloudSettingsModal
        isOpen={isSettingsOpen}
        roomId={roomId}
        syncMode={syncMode}
        user={user}
        onClose={() => setIsSettingsOpen(false)}
        onUpdateUser={handleUpdateUser}
        onReconnect={() => setReconnectTick((t) => t + 1)}
      />
    </div>
  );
};

export default App;
