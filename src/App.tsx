import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ClipboardCopy,
  Cloud,
  Download,
  Eye,
  FileJson,
  FolderOpen,
  Image as ImageIcon,
  LayoutGrid,
  Share2,
  Swords,
  Wifi,
  WifiOff,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  ArenaConfig,
  BoardObject,
  ConnectionStatus,
  ContentCategory,
  CustomAsset,
  EditorTool,
  LaserStroke,
  PartyRoster,
  PeerPresence,
  PenPoint,
  RaidContentFolder,
  RaidProject,
  SyncMode,
} from './types/raid';
import {
  createContentFolder,
  createCustomImageObject,
  createDefaultSlide,
  createInitialProject,
  uid,
} from './lib/defaults';
import { fileToCompactDataUrl } from './lib/markers';
import {
  AlignKind,
  alignSelectedObjects,
  applyPartyRosterToObjects,
  buildPresetObjects,
  clearJobsFromRoleObjects,
  DEFAULT_PARTY_ROSTER,
  FormationPresetId,
  RosterLabelMode,
  scaleRolesFromCenter,
  SlideTransformKind,
  TRANSFORM_LABELS,
  transformSlideObjects,
} from './lib/presetsAndMacro';
import {
  getOrCreateUserProfile,
  getRoomIdFromUrl,
  isReadOnlyFromUrl,
  RoomSyncClient,
  saveUserProfile,
  UserProfile,
} from './lib/sync';
import {
  copySvgToClipboard,
  exportFolderToJson,
  exportProjectToJson,
  exportSvgToPng,
  parseImportedFolder,
  parseImportedProject,
} from './lib/exportUtils';
import { RaidCanvas } from './components/RaidCanvas';
import { PalettePanel } from './components/PalettePanel';
import { InspectorPanel } from './components/InspectorPanel';
import { SlideDeck } from './components/SlideDeck';
import { CloudSettingsModal } from './components/CloudSettingsModal';
import { SheetExportModal } from './components/SheetExportModal';
import { TopToolbar } from './components/TopToolbar';
import {
  CATEGORY_BADGE_STYLES,
  ContentFolderModal,
} from './components/ContentFolderModal';

const MAX_HISTORY = 40;

export const App: React.FC = () => {
  const [roomId] = useState<string>(() => getRoomIdFromUrl());
  const [isReadOnly] = useState<boolean>(() => isReadOnlyFromUrl());
  const [user, setUser] = useState<UserProfile>(() => getOrCreateUserProfile());
  const [project, setProject] = useState<RaidProject>(() => createInitialProject(roomId));
  const [activeFolderId, setActiveFolderId] = useState<string>(() => project.folders[0].id);
  const [activeSlideId, setActiveSlideId] = useState<string>(
    () => project.folders[0].slides[0].id
  );
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [activeTool, setActiveTool] = useState<EditorTool>('select');
  const [lineToolStyle, setLineToolStyle] = useState<'arrow' | 'line' | 'tether'>('arrow');
  const [penColor, setPenColor] = useState<string>('#facc15');
  const [penWidth, setPenWidth] = useState<number>(4);
  const [snapToGrid, setSnapToGrid] = useState<boolean>(false);
  const [zoom, setZoom] = useState<number>(1);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isFolderModalOpen, setIsFolderModalOpen] = useState<boolean>(false);
  const [isSheetModalOpen, setIsSheetModalOpen] = useState<boolean>(false);
  const [copiedImage, setCopiedImage] = useState<boolean>(false);
  const [laserStrokes, setLaserStrokes] = useState<LaserStroke[]>([]);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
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
  const clipboardRef = useRef<{ sourceSlideId: string; objects: BoardObject[]; pasteCount: number } | null>(null);
  const projectRef = useRef<RaidProject>(project);
  projectRef.current = project;
  const activeFolderIdRef = useRef<string>(activeFolderId);
  activeFolderIdRef.current = activeFolderId;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2400);
  }, []);

  const activeFolder =
    project.folders.find((f) => f.id === activeFolderId) ?? project.folders[0];
  const activeSlide =
    activeFolder.slides.find((s) => s.id === activeSlideId) ?? activeFolder.slides[0];
  const selectedObjects = activeSlide
    ? activeSlide.objects.filter((o) => selectedIds.includes(o.id))
    : [];
  const selectedObject = selectedObjects.length === 1 ? selectedObjects[0] : null;

  // Connect to sync layer (Supabase or local BroadcastChannel)
  useEffect(() => {
    const client = new RoomSyncClient(roomId, user, {
      onProjectUpdate: (remoteProject) => {
        setProject(remoteProject);
        setActiveFolderId((currFolderId) => {
          const folder =
            remoteProject.folders.find((f) => f.id === currFolderId) ?? remoteProject.folders[0];
          setActiveSlideId((currSlideId) =>
            folder.slides.some((s) => s.id === currSlideId)
              ? currSlideId
              : folder.slides[0]?.id ?? currSlideId
          );
          return folder.id;
        });
      },
      onPeersUpdate: (updatedPeers) => {
        setPeers(updatedPeers);
      },
      onLaserStroke: (incoming) => {
        const stamped: LaserStroke = { ...incoming, createdAt: Date.now() };
        setLaserStrokes((prev) => {
          const exists = prev.some((s) => s.id === stamped.id);
          return exists
            ? prev.map((s) => (s.id === stamped.id ? stamped : s))
            : [...prev.slice(-15), stamped];
        });
        setNowMs(Date.now());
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
      const firstFolder = loaded.folders[0];
      setActiveFolderId(firstFolder.id);
      setActiveSlideId(firstFolder.slides[0]?.id ?? '');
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

  // Smooth fade-out ticker for active laser pointer strokes (stops when empty)
  useEffect(() => {
    if (laserStrokes.length === 0) return;
    const timer = window.setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      setLaserStrokes((prev) => prev.filter((s) => now - s.createdAt < 2300));
    }, 50);
    return () => window.clearInterval(timer);
  }, [laserStrokes.length]);

  const handleEmitLaser = useCallback(
    (strokeId: string, points: PenPoint[]) => {
      const stroke: LaserStroke = {
        id: strokeId,
        slideId: activeSlide?.id ?? '',
        senderId: user.clientId,
        color: '#ef4444',
        points,
        createdAt: Date.now(),
      };
      setLaserStrokes((prev) => {
        const exists = prev.some((s) => s.id === stroke.id);
        return exists
          ? prev.map((s) => (s.id === stroke.id ? stroke : s))
          : [...prev.slice(-15), stroke];
      });
      setNowMs(stroke.createdAt);
      syncClientRef.current?.broadcastLaser(stroke);
    },
    [activeSlide?.id, user.clientId]
  );

  const commitProject = useCallback(
    (updater: (prev: RaidProject) => RaidProject, recordHistory = true) => {
      if (isReadOnly) return;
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

  // Helper to update only the active content folder
  const updateActiveFolder = useCallback(
    (updater: (folder: RaidContentFolder) => RaidContentFolder, recordHistory = true) => {
      commitProject(
        (prev) => ({
          ...prev,
          folders: prev.folders.map((f) => (f.id === activeFolder.id ? updater(f) : f)),
        }),
        recordHistory
      );
    },
    [activeFolder.id, commitProject]
  );

  // Folder operations
  const handleSelectFolder = useCallback(
    (folderId: string) => {
      const target = project.folders.find((f) => f.id === folderId);
      if (!target) return;
      setActiveFolderId(target.id);
      setActiveSlideId(target.slides[0]?.id ?? '');
      setSelectedIds([]);
    },
    [project.folders]
  );

  const handleAddFolder = useCallback(
    (name: string, category: ContentCategory) => {
      const folder = createContentFolder(name, category);
      commitProject((prev) => ({
        ...prev,
        folders: [...prev.folders, folder],
      }));
      setActiveFolderId(folder.id);
      setActiveSlideId(folder.slides[0].id);
      setSelectedIds([]);
      showToast(`フォルダ「${folder.name}」を作成しました`);
    },
    [commitProject, showToast]
  );

  const handleUpdateFolderMeta = useCallback(
    (folderId: string, patch: { name?: string; category?: ContentCategory }) => {
      commitProject((prev) => ({
        ...prev,
        folders: prev.folders.map((f) => (f.id === folderId ? { ...f, ...patch } : f)),
      }));
    },
    [commitProject]
  );

  const handleDuplicateFolder = useCallback(
    (folderId: string) => {
      const src = project.folders.find((f) => f.id === folderId);
      if (!src) return;
      const copy: RaidContentFolder = {
        ...src,
        id: uid('folder'),
        name: `${src.name} (コピー)`,
        arena: { ...src.arena },
        slides: src.slides.map((s) => ({
          ...s,
          id: uid('slide'),
          objects: s.objects.map((o) => ({ ...o, id: uid('obj') })),
        })),
      };
      commitProject((prev) => ({
        ...prev,
        folders: [...prev.folders, copy],
      }));
      setActiveFolderId(copy.id);
      setActiveSlideId(copy.slides[0].id);
      setSelectedIds([]);
      showToast(`フォルダを複製しました`);
    },
    [project.folders, commitProject, showToast]
  );

  const handleDeleteFolder = useCallback(
    (folderId: string) => {
      if (project.folders.length <= 1) return;
      const remaining = project.folders.filter((f) => f.id !== folderId);
      commitProject((prev) => ({
        ...prev,
        folders: prev.folders.filter((f) => f.id !== folderId),
      }));
      if (activeFolderId === folderId && remaining[0]) {
        setActiveFolderId(remaining[0].id);
        setActiveSlideId(remaining[0].slides[0]?.id ?? '');
        setSelectedIds([]);
      }
      showToast('フォルダを削除しました');
    },
    [project.folders, activeFolderId, commitProject, showToast]
  );

  const handleImportFolderFile = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const importedFolder = parseImportedFolder(String(reader.result ?? ''));
          commitProject((prev) => ({
            ...prev,
            folders: [...prev.folders, importedFolder],
          }));
          setActiveFolderId(importedFolder.id);
          setActiveSlideId(importedFolder.slides[0].id);
          setSelectedIds([]);
          showToast(`フォルダ「${importedFolder.name}」を追加しました`);
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'フォルダの読み込みに失敗しました');
        }
      };
      reader.readAsText(file);
    },
    [commitProject, showToast]
  );

  // Object operations
  const handleAddObject = useCallback(
    (obj: BoardObject) => {
      updateActiveFolder((folder) => ({
        ...folder,
        slides: folder.slides.map((s) =>
          s.id === activeSlide.id ? { ...s, objects: [...s.objects, obj] } : s
        ),
      }));
      setSelectedIds([obj.id]);
    },
    [activeSlide?.id, updateActiveFolder]
  );

  const handleUpdateObject = useCallback(
    (id: string, patch: Partial<BoardObject>, commit = true) => {
      updateActiveFolder(
        (folder) => ({
          ...folder,
          slides: folder.slides.map((s) =>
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
    [activeSlide?.id, updateActiveFolder]
  );

  const handleBatchUpdateObjects = useCallback(
    (updates: { id: string; patch: Partial<BoardObject> }[], commit = true) => {
      const map = new Map(updates.map((u) => [u.id, u.patch]));
      updateActiveFolder(
        (folder) => ({
          ...folder,
          slides: folder.slides.map((s) =>
            s.id === activeSlide.id
              ? {
                  ...s,
                  objects: s.objects.map((o) => {
                    const p = map.get(o.id);
                    return p ? ({ ...o, ...p } as BoardObject) : o;
                  }),
                }
              : s
          ),
        }),
        commit
      );
    },
    [activeSlide?.id, updateActiveFolder]
  );

  const handleDuplicateSelected = useCallback(() => {
    const targets = activeSlide?.objects.filter((o) => selectedIds.includes(o.id)) ?? [];
    if (targets.length === 0) return;
    const clonedList: BoardObject[] = targets.map((target) =>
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
          }
    );
    updateActiveFolder((folder) => ({
      ...folder,
      slides: folder.slides.map((s) =>
        s.id === activeSlide.id ? { ...s, objects: [...s.objects, ...clonedList] } : s
      ),
    }));
    setSelectedIds(clonedList.map((c) => c.id));
  }, [activeSlide?.id, activeSlide?.objects, selectedIds, updateActiveFolder]);

  const handleToggleLockSelected = useCallback(() => {
    const targets = activeSlide?.objects.filter((o) => selectedIds.includes(o.id)) ?? [];
    if (targets.length === 0) return;
    const shouldUnlock = targets.every((t) => Boolean(t.locked));
    handleBatchUpdateObjects(
      targets.map((t) => ({ id: t.id, patch: { locked: !shouldUnlock } })),
      true
    );
  }, [activeSlide?.objects, handleBatchUpdateObjects, selectedIds]);

  const handleDeleteSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    const delSet = new Set(selectedIds);
    updateActiveFolder((folder) => ({
      ...folder,
      slides: folder.slides.map((s) =>
        s.id === activeSlide.id
          ? { ...s, objects: s.objects.filter((o) => !delSet.has(o.id)) }
          : s
      ),
    }));
    setSelectedIds([]);
  }, [activeSlide?.id, selectedIds, updateActiveFolder]);

  const handleCopySelectedObjects = useCallback(() => {
    const targets = activeSlide?.objects.filter((o) => selectedIds.includes(o.id)) ?? [];
    if (targets.length === 0) return;
    const cloned = JSON.parse(JSON.stringify(targets)) as BoardObject[];
    clipboardRef.current = {
      sourceSlideId: activeSlide.id,
      objects: cloned,
      pasteCount: 0,
    };
    try {
      sessionStorage.setItem(
        'ff14_raid_obj_clipboard',
        JSON.stringify({ sourceSlideId: activeSlide.id, objects: cloned })
      );
    } catch {
      // ignore storage quota errors
    }
    showToast(`${targets.length}個のオブジェクトをコピーしました`);
  }, [activeSlide?.id, activeSlide?.objects, selectedIds, showToast]);

  const handlePasteObjects = useCallback(() => {
    let buf = clipboardRef.current;
    if (!buf) {
      try {
        const raw = sessionStorage.getItem('ff14_raid_obj_clipboard');
        if (raw) {
          const parsed = JSON.parse(raw) as { sourceSlideId: string; objects: BoardObject[] };
          if (Array.isArray(parsed.objects) && parsed.objects.length > 0) {
            buf = { ...parsed, pasteCount: 0 };
            clipboardRef.current = buf;
          }
        }
      } catch {
        // ignore
      }
    }
    if (!buf || buf.objects.length === 0 || !activeSlide) return;

    const isSameSlide = buf.sourceSlideId === activeSlide.id;
    buf.pasteCount += 1;
    const offset = isSameSlide ? 20 * buf.pasteCount : 0;

    const pasted: BoardObject[] = buf.objects.map((orig) => {
      const copy = JSON.parse(JSON.stringify(orig)) as BoardObject;
      if (copy.type === 'arrow') {
        return {
          ...copy,
          id: uid('obj'),
          x: copy.x + offset,
          y: copy.y + offset,
          endX: copy.endX + offset,
          endY: copy.endY + offset,
        };
      }
      return {
        ...copy,
        id: uid('obj'),
        x: copy.x + offset,
        y: copy.y + offset,
      };
    });

    updateActiveFolder((folder) => ({
      ...folder,
      slides: folder.slides.map((s) =>
        s.id === activeSlide.id ? { ...s, objects: [...s.objects, ...pasted] } : s
      ),
    }));
    setSelectedIds(pasted.map((p) => p.id));
    showToast(`${pasted.length}個のオブジェクトを貼り付けました`);
  }, [activeSlide, showToast, updateActiveFolder]);

  const handleAlignSelected = useCallback(
    (kind: AlignKind) => {
      if (selectedIds.length < 2) return;
      updateActiveFolder((folder) => ({
        ...folder,
        slides: folder.slides.map((s) =>
          s.id === activeSlide.id
            ? { ...s, objects: alignSelectedObjects(s.objects, selectedIds, kind) }
            : s
        ),
      }));
    },
    [activeSlide?.id, selectedIds, updateActiveFolder]
  );

  const handleDeleteObject = useCallback(
    (id: string) => {
      updateActiveFolder((folder) => ({
        ...folder,
        slides: folder.slides.map((s) =>
          s.id === activeSlide.id
            ? { ...s, objects: s.objects.filter((o) => o.id !== id) }
            : s
        ),
      }));
      setSelectedIds((curr) => curr.filter((x) => x !== id));
    },
    [activeSlide?.id, updateActiveFolder]
  );

  const handleUpdateArena = useCallback(
    (patch: Partial<ArenaConfig>) => {
      updateActiveFolder((folder) => ({
        ...folder,
        arena: { ...folder.arena, ...patch },
      }));
    },
    [updateActiveFolder]
  );

  const handleAddCustomAssets = useCallback(
    (assets: CustomAsset[]) => {
      commitProject((prev) => ({
        ...prev,
        customAssets: [...(prev.customAssets ?? []), ...assets],
      }));
      showToast(`${assets.length}件の画像アセットを追加しました`);
    },
    [commitProject, showToast]
  );

  const handleQuickUploadImage = useCallback(
    async (file: File) => {
      try {
        const src = await fileToCompactDataUrl(file, 200);
        const name = file.name.replace(/\.[^.]+$/, '').slice(0, 16);
        const asset: CustomAsset = { id: uid('asset'), name, src };
        const imgObj = createCustomImageObject(src, '', 400, 400);
        commitProject((prev) => ({
          ...prev,
          customAssets: [...(prev.customAssets ?? []), asset],
          folders: prev.folders.map((f) =>
            f.id === activeFolder.id
              ? {
                  ...f,
                  slides: f.slides.map((s) =>
                    s.id === activeSlide.id ? { ...s, objects: [...s.objects, imgObj] } : s
                  ),
                }
              : f
          ),
        }));
        setSelectedIds([imgObj.id]);
        setActiveTool('select');
        showToast(`画像「${name}」を配置しました`);
      } catch {
        showToast('画像の読み込みに失敗しました');
      }
    },
    [activeFolder.id, activeSlide?.id, commitProject, showToast]
  );

  const handleDeleteCustomAsset = useCallback(
    (assetId: string) => {
      commitProject((prev) => ({
        ...prev,
        customAssets: (prev.customAssets ?? []).filter((a) => a.id !== assetId),
      }));
    },
    [commitProject]
  );

  const handleApplyPreset = useCallback(
    (presetId: FormationPresetId, radius: number, replaceRoles: boolean) => {
      const presetObjs = buildPresetObjects(presetId, radius);
      const isWaymarkPreset = presetId.startsWith('waymarks_');
      updateActiveFolder((folder) => ({
        ...folder,
        slides: folder.slides.map((s) => {
          if (s.id !== activeSlide.id) return s;
          const kept = replaceRoles
            ? s.objects.filter((o) => (isWaymarkPreset ? o.type !== 'waymark' : o.type !== 'role'))
            : s.objects;
          return { ...s, objects: [...kept, ...presetObjs] };
        }),
      }));
      showToast('プリセットを適用しました');
    },
    [activeSlide?.id, updateActiveFolder, showToast]
  );

  const handleScaleRoles = useCallback(
    (factor: number) => {
      updateActiveFolder((folder) => ({
        ...folder,
        slides: folder.slides.map((s) =>
          s.id === activeSlide.id ? { ...s, objects: scaleRolesFromCenter(s.objects, factor) } : s
        ),
      }));
    },
    [activeSlide?.id, updateActiveFolder]
  );

  const activePartyRoster: PartyRoster = project.partyRoster ?? DEFAULT_PARTY_ROSTER;

  const handleUpdatePartyRoster = useCallback(
    (roster: PartyRoster) => {
      commitProject((prev) => ({
        ...prev,
        partyRoster: roster,
      }));
    },
    [commitProject]
  );

  const handleApplyPartyRoster = useCallback(
    (scope: 'slide' | 'folder', labelMode: RosterLabelMode) => {
      const roster = projectRef.current.partyRoster ?? DEFAULT_PARTY_ROSTER;
      updateActiveFolder((folder) => ({
        ...folder,
        slides: folder.slides.map((s) =>
          scope === 'folder' || s.id === activeSlide.id
            ? { ...s, objects: applyPartyRosterToObjects(s.objects, roster, labelMode) }
            : s
        ),
      }));
      showToast(
        scope === 'folder'
          ? 'フォルダ内すべてのフェーズを固定ジョブ構成に変換しました'
          : '現在のフェーズを固定ジョブ構成に変換しました'
      );
    },
    [activeSlide?.id, showToast, updateActiveFolder]
  );

  const handleResetRolesToMarkers = useCallback(
    (scope: 'slide' | 'folder') => {
      updateActiveFolder((folder) => ({
        ...folder,
        slides: folder.slides.map((s) =>
          scope === 'folder' || s.id === activeSlide.id
            ? { ...s, objects: clearJobsFromRoleObjects(s.objects) }
            : s
        ),
      }));
      showToast('ロール表記（MT〜D4）に戻しました');
    },
    [activeSlide?.id, showToast, updateActiveFolder]
  );

  const handleTransformSlide = useCallback(
    (
      kind: SlideTransformKind,
      duplicateAsNewPhase: boolean,
      keepWaymarksFixed: boolean
    ) => {
      if (!activeSlide) return;
      const label = TRANSFORM_LABELS[kind];
      if (duplicateAsNewPhase) {
        const idx = activeFolder.slides.findIndex((s) => s.id === activeSlide.id);
        const newSlide = {
          ...activeSlide,
          id: uid('slide'),
          title: `${activeSlide.title} (${label})`,
          objects: transformSlideObjects(activeSlide.objects, kind, keepWaymarksFixed, true),
        };
        updateActiveFolder((folder) => {
          const nextSlides = [...folder.slides];
          nextSlides.splice(idx + 1, 0, newSlide);
          return { ...folder, slides: nextSlides };
        });
        setActiveSlideId(newSlide.id);
        setSelectedIds([]);
        showToast(`「${newSlide.title}」を複製生成しました`);
      } else {
        updateActiveFolder((folder) => ({
          ...folder,
          slides: folder.slides.map((s) =>
            s.id === activeSlide.id
              ? {
                  ...s,
                  objects: transformSlideObjects(s.objects, kind, keepWaymarksFixed, false),
                }
              : s
          ),
        }));
        showToast(`フェーズ全体を${label}しました`);
      }
    },
    [activeFolder.slides, activeSlide, showToast, updateActiveFolder]
  );

  // Slide operations (within active folder)
  const handleAddSlide = () => {
    const newSlide = createDefaultSlide(`Phase ${activeFolder.slides.length + 1}`);
    newSlide.objects = activeSlide
      ? activeSlide.objects
          .filter((o) => o.type === 'waymark' || o.type === 'role' || o.type === 'boss')
          .map((o) => ({ ...o, id: uid('obj') }))
      : [];
    newSlide.notes = '';
    updateActiveFolder((folder) => ({
      ...folder,
      slides: [...folder.slides, newSlide],
    }));
    setActiveSlideId(newSlide.id);
    setSelectedIds([]);
  };

  const handleDuplicateSlide = (slideId: string) => {
    const idx = activeFolder.slides.findIndex((s) => s.id === slideId);
    if (idx === -1) return;
    const src = activeFolder.slides[idx];
    const copy = {
      ...src,
      id: uid('slide'),
      title: `${src.title} (コピー)`,
      objects: src.objects.map((o) => ({ ...o, id: uid('obj') })),
    };
    updateActiveFolder((folder) => {
      const nextSlides = [...folder.slides];
      nextSlides.splice(idx + 1, 0, copy);
      return { ...folder, slides: nextSlides };
    });
    setActiveSlideId(copy.id);
    setSelectedIds([]);
  };

  const handleDeleteSlide = (slideId: string) => {
    if (activeFolder.slides.length <= 1) return;
    const idx = activeFolder.slides.findIndex((s) => s.id === slideId);
    updateActiveFolder((folder) => ({
      ...folder,
      slides: folder.slides.filter((s) => s.id !== slideId),
    }));
    if (activeSlideId === slideId) {
      const remaining = activeFolder.slides.filter((s) => s.id !== slideId);
      const nextSlide = remaining[Math.max(0, idx - 1)] ?? remaining[0];
      if (nextSlide) setActiveSlideId(nextSlide.id);
    }
    setSelectedIds([]);
  };

  const handleMoveSlide = (slideId: string, dir: -1 | 1) => {
    const idx = activeFolder.slides.findIndex((s) => s.id === slideId);
    const targetIdx = idx + dir;
    if (idx === -1 || targetIdx < 0 || targetIdx >= activeFolder.slides.length) return;
    updateActiveFolder((folder) => {
      const nextSlides = [...folder.slides];
      const [moved] = nextSlides.splice(idx, 1);
      nextSlides.splice(targetIdx, 0, moved);
      return { ...folder, slides: nextSlides };
    });
  };

  const handleUpdateSlideMeta = (slideId: string, patch: { title?: string; notes?: string }) => {
    updateActiveFolder(
      (folder) => ({
        ...folder,
        slides: folder.slides.map((s) => (s.id === slideId ? { ...s, ...patch } : s)),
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
    if (isReadOnly) return;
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
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        const visibleIds = (activeSlide?.objects ?? [])
          .filter((o) => !o.hidden)
          .map((o) => o.id);
        setSelectedIds(visibleIds);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c' && selectedIds.length > 0) {
        e.preventDefault();
        handleCopySelectedObjects();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        handlePasteObjects();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd' && selectedIds.length > 0) {
        e.preventDefault();
        handleDuplicateSelected();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedIds.length > 0) {
        e.preventDefault();
        handleDeleteSelected();
      } else if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        const lower = e.key.toLowerCase();
        if (lower === 'v' || e.key === 'Escape') {
          setActiveTool('select');
          if (e.key === 'Escape') setSelectedIds([]);
        } else if (lower === 'l') setActiveTool('line');
        else if (lower === 'p') setActiveTool('pen');
        else if (lower === 'k') setActiveTool('laser');
        else if (lower === 't') setActiveTool('text');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeSlide?.objects,
    handleCopySelectedObjects,
    handleDeleteSelected,
    handleDuplicateSelected,
    handlePasteObjects,
    handleRedo,
    handleUndo,
    isReadOnly,
    selectedIds.length,
  ]);

  // Export & Import
  const handleCopyImage = async () => {
    if (!svgRef.current) return;
    try {
      await copySvgToClipboard(svgRef.current, { scale: 2, transparent: false });
      setCopiedImage(true);
      window.setTimeout(() => setCopiedImage(false), 1800);
      showToast('画像をコピーしました（Discord等に Ctrl+V で貼り付けできます）');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '画像コピーに失敗しました');
    }
  };

  const handleExportPng = async (transparent = false) => {
    if (!svgRef.current) return;
    try {
      const suffix = transparent ? '_transparent' : '';
      const filename = `${activeFolder.name}_${activeSlide?.title || 'slide'}${suffix}.png`;
      await exportSvgToPng(svgRef.current, filename, { scale: 2, transparent });
      showToast(transparent ? '透過PNG画像を保存しました' : 'PNG画像を保存しました');
    } catch {
      showToast('PNGエクスポートに失敗しました');
    }
  };

  const handleExportJson = () => {
    exportProjectToJson(project);
    showToast('全フォルダをJSONで保存しました');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = parseImportedProject(String(reader.result ?? ''), roomId);
        commitProject(() => imported);
        setActiveFolderId(imported.folders[0].id);
        setActiveSlideId(imported.folders[0].slides[0].id);
        setSelectedIds([]);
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
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#0b0f17] text-slate-100">
      {/* Top Header (RaidCanvas sleek dark studio bar) */}
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-slate-800/90 bg-[#0d111a] px-3">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-lg bg-indigo-500/15 px-2.5 py-1 text-indigo-300 ring-1 ring-indigo-500/35">
            <Swords className="h-4 w-4" />
            <span className="hidden text-xs font-extrabold tracking-wide md:inline">
              FF14 RAID CANVAS
            </span>
          </div>

          {/* Content Folder Switcher Button */}
          {isReadOnly ? (
            <div className="flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-2.5 py-1 text-xs font-semibold text-sky-200">
              <Eye className="h-3.5 w-3.5 text-sky-400" />
              <span>閲覧専用モード</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setIsFolderModalOpen(true)}
              title="コンテンツフォルダの作成・切替・管理"
              className="flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#111622] px-2.5 py-1 text-xs text-slate-100 transition hover:border-indigo-500/70 hover:bg-slate-800"
            >
              <FolderOpen className="h-3.5 w-3.5 text-indigo-400" />
              <span
                className={`rounded px-1.5 py-0.2 text-[10px] font-bold ${
                  CATEGORY_BADGE_STYLES[activeFolder.category]
                }`}
              >
                {activeFolder.category}
              </span>
              <span className="max-w-[140px] truncate font-semibold sm:max-w-[190px]">
                {activeFolder.name}
              </span>
              <span className="hidden text-[10px] text-slate-400 sm:inline">
                ({activeFolder.slides.length}P)
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            </button>
          )}

          {!isReadOnly && (
            <input
              type="text"
              value={project.name}
              onChange={(e) =>
                commitProject((prev) => ({ ...prev, name: e.target.value }), false)
              }
              className="hidden w-40 rounded border border-transparent bg-transparent px-2 py-1 text-xs font-medium text-slate-400 hover:border-slate-800 focus:border-indigo-500 focus:bg-[#0b0f17] focus:text-slate-100 focus:outline-none xl:block"
              placeholder="ワークスペース名"
            />
          )}
        </div>

        {/* Center Export & File Tools */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleCopyImage}
            title="現在のページをクリップボードに画像コピー（Discord等に Ctrl+V で即貼り付け）"
            className={`flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition ${
              copiedImage
                ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-200'
                : 'border-indigo-500/40 bg-indigo-500/15 text-indigo-100 hover:bg-indigo-500/25'
            }`}
          >
            {copiedImage ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <ClipboardCopy className="h-3.5 w-3.5 text-indigo-300" />
            )}
            <span className="hidden md:inline">{copiedImage ? 'コピー済' : '画像コピー'}</span>
          </button>
          <button
            type="button"
            onClick={() => handleExportPng(false)}
            title="現在のページをPNG画像で保存"
            className="flex items-center gap-1 rounded-md border border-slate-800 bg-[#111622] px-2 py-1 text-xs text-slate-200 transition hover:border-sky-500/50 hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5 text-sky-400" />
            <span className="hidden lg:inline">PNG保存</span>
          </button>
          <button
            type="button"
            onClick={() => handleExportPng(true)}
            title="背景透過PNGで保存（Discord・動画向け）"
            className="flex items-center gap-1 rounded-md border border-slate-800 bg-[#111622] px-2 py-1 text-xs text-slate-200 transition hover:border-indigo-500/50 hover:bg-slate-800"
          >
            <ImageIcon className="h-3.5 w-3.5 text-indigo-400" />
            <span className="hidden lg:inline">透過PNG</span>
          </button>
          <button
            type="button"
            onClick={() => setIsSheetModalOpen(true)}
            title="全フェーズを1枚の攻略シートPNGとして書き出し・コピー"
            className="flex items-center gap-1 rounded-md border border-slate-800 bg-[#111622] px-2 py-1 text-xs text-slate-200 transition hover:border-amber-500/50 hover:bg-slate-800"
          >
            <LayoutGrid className="h-3.5 w-3.5 text-amber-400" />
            <span className="hidden lg:inline">まとめシート</span>
          </button>

          {!isReadOnly && (
            <>
              <div className="mx-1 h-4 w-px bg-slate-800" />

              <button
                type="button"
                onClick={handleExportJson}
                title="全コンテンツフォルダをJSONで保存"
                className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                <FileJson className="h-3.5 w-3.5 text-emerald-400" />
                <span className="hidden xl:inline">全JSON保存</span>
              </button>
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                title="JSONファイルを読み込み"
                className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                <FolderOpen className="h-3.5 w-3.5 text-amber-400" />
                <span className="hidden xl:inline">読込</span>
              </button>
              <input
                ref={importInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportJson}
                className="hidden"
              />
            </>
          )}
          {isReadOnly && (
            <div className="ml-1 flex items-center gap-0.5 rounded-md border border-slate-800 bg-[#111622] px-1 py-0.5">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.6, Math.round((z - 0.1) * 10) / 10))}
                className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                title="縮小"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoom(1)}
                className="min-w-[38px] text-center font-mono text-[11px] text-slate-300"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.6, Math.round((z + 0.1) * 10) / 10))}
                className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                title="拡大"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Right: Peers & Cloud Share */}
        <div className="flex items-center gap-2">
          <div className="hidden items-center -space-x-1.5 sm:flex" title="参加中のメンバー">
            <div
              className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#0d111a] text-[10px] font-bold text-slate-950"
              style={{ backgroundColor: user.color }}
              title={`${user.name} (あなた)`}
            >
              {user.name.slice(0, 2)}
            </div>
            {peers.map((p) => (
              <div
                key={p.clientId}
                className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#0d111a] text-[10px] font-bold text-slate-950"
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
            title={
              connError ||
              (syncMode === 'supabase' ? 'Supabaseクラウド同期' : 'ローカル同期モード')
            }
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
              connStatus === 'error'
                ? 'bg-red-500/20 text-red-300 ring-1 ring-red-500/50'
                : syncMode === 'supabase'
                ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40 hover:bg-emerald-500/30'
                : 'bg-indigo-500 text-white hover:bg-indigo-400'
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
            {connStatus === 'connected' && <Wifi className="h-3 w-3 opacity-80" />}
          </button>
        </div>
      </header>

      {/* Top Drawing & Action Toolbar (hidden in read-only mode) */}
      {!isReadOnly && (
        <TopToolbar
          activeTool={activeTool}
          lineToolStyle={lineToolStyle}
          penColor={penColor}
          penWidth={penWidth}
          selectedObjects={selectedObjects}
          canUndo={historyPast.length > 0}
          canRedo={historyFuture.length > 0}
          snapToGrid={snapToGrid}
          zoom={zoom}
          onSelectTool={setActiveTool}
          onChangeLineStyle={setLineToolStyle}
          onChangePenColor={setPenColor}
          onChangePenWidth={setPenWidth}
          onAddShape={(obj) => {
            handleAddObject(obj);
            setActiveTool('select');
          }}
          onQuickUploadImage={handleQuickUploadImage}
          onDuplicateSelected={handleDuplicateSelected}
          onToggleLockSelected={handleToggleLockSelected}
          onDeleteSelected={handleDeleteSelected}
          onTransformSlide={handleTransformSlide}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onToggleSnap={() => setSnapToGrid((v) => !v)}
          onChangeZoom={setZoom}
        />
      )}

      {/* Content Folders & Phase Switcher Bar (directly under TopToolbar) */}
      <SlideDeck
        folders={project.folders}
        activeFolder={activeFolder}
        slides={activeFolder.slides}
        activeSlideId={activeSlide?.id ?? ''}
        readOnly={isReadOnly}
        onSelectFolder={handleSelectFolder}
        onOpenFolderModal={() => setIsFolderModalOpen(true)}
        onSelectSlide={(id) => {
          setActiveSlideId(id);
          setSelectedIds([]);
        }}
        onAddSlide={handleAddSlide}
        onDuplicateSlide={handleDuplicateSlide}
        onDeleteSlide={handleDeleteSlide}
        onMoveSlide={handleMoveSlide}
        onUpdateSlideMeta={handleUpdateSlideMeta}
      />

      {/* Main Workspace */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {!isReadOnly && (
          <PalettePanel
            slideTitle={`${activeFolder.name} - ${activeSlide?.title ?? ''}`}
            slideObjects={activeSlide?.objects ?? []}
            customAssets={project.customAssets ?? []}
            partyRoster={activePartyRoster}
            onAddObject={(obj) => {
              handleAddObject(obj);
              setActiveTool('select');
            }}
            onApplyPreset={handleApplyPreset}
            onScaleRoles={handleScaleRoles}
            onUpdatePartyRoster={handleUpdatePartyRoster}
            onApplyPartyRoster={handleApplyPartyRoster}
            onResetRolesToMarkers={handleResetRolesToMarkers}
            onAddCustomAssets={handleAddCustomAssets}
            onDeleteCustomAsset={handleDeleteCustomAsset}
          />
        )}

        <main className="relative flex-1 overflow-hidden">
          {activeSlide && (
            <RaidCanvas
              svgRef={svgRef}
              arena={activeFolder.arena}
              contentName={activeFolder.name}
              contentCategory={activeFolder.category}
              phaseTitle={activeSlide.title}
              objects={activeSlide.objects}
              selectedIds={isReadOnly ? [] : selectedIds}
              snapToGrid={snapToGrid}
              zoom={zoom}
              readOnly={isReadOnly}
              activeTool={isReadOnly ? 'select' : activeTool}
              lineToolStyle={lineToolStyle}
              penColor={penColor}
              penWidth={penWidth}
              laserStrokes={laserStrokes}
              nowMs={nowMs}
              peers={peers}
              activeSlideId={activeSlide.id}
              onSelectIds={setSelectedIds}
              onCreateObject={(obj, switchToSelect) => {
                handleAddObject(obj);
                if (switchToSelect) setActiveTool('select');
              }}
              onEmitLaser={handleEmitLaser}
              onUpdateObject={handleUpdateObject}
              onBatchUpdateObjects={handleBatchUpdateObjects}
              onCursorMove={(c) => syncClientRef.current?.broadcastCursor(c)}
            />
          )}

          {toast && (
            <div className="pointer-events-none absolute bottom-4 left-1/2 z-30 -translate-x-1/2 rounded-full border border-indigo-500/40 bg-[#111622]/95 px-4 py-1.5 text-xs font-medium text-indigo-200 shadow-xl">
              {toast}
            </div>
          )}
        </main>

        {!isReadOnly && (
          <InspectorPanel
            objects={activeSlide?.objects ?? []}
            selectedIds={selectedIds}
            selectedObject={selectedObject}
            arena={activeFolder.arena}
            onSelectIds={setSelectedIds}
            onUpdateObject={handleUpdateObject}
            onDuplicateSelected={handleDuplicateSelected}
            onToggleLockSelected={handleToggleLockSelected}
            onDeleteSelected={handleDeleteSelected}
            onAlignSelected={handleAlignSelected}
            onDeleteObject={handleDeleteObject}
            onUpdateArena={handleUpdateArena}
          />
        )}
      </div>

      {/* Content Folder Manager Modal */}
      <ContentFolderModal
        isOpen={isFolderModalOpen}
        folders={project.folders}
        activeFolderId={activeFolder.id}
        onClose={() => setIsFolderModalOpen(false)}
        onSelectFolder={handleSelectFolder}
        onAddFolder={handleAddFolder}
        onUpdateFolder={handleUpdateFolderMeta}
        onDuplicateFolder={handleDuplicateFolder}
        onDeleteFolder={handleDeleteFolder}
        onExportFolder={(folder) => {
          exportFolderToJson(folder);
          showToast(`「${folder.name}」をJSON保存しました`);
        }}
        onImportFolderFile={handleImportFolderFile}
      />

      {/* Multi-Phase Summary Sheet Export Modal */}
      <SheetExportModal
        isOpen={isSheetModalOpen}
        folder={activeFolder}
        onClose={() => setIsSheetModalOpen(false)}
        onNotify={showToast}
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
