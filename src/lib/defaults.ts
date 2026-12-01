import {
  ArenaConfig,
  BoardObject,
  CANVAS_CENTER,
  ContentCategory,
  DebuffKind,
  DiceNumber,
  JobCode,
  MechanicKind,
  RaidContentFolder,
  RaidProject,
  ROLE_COLORS,
  RoleType,
  Slide,
  TargetMarkerKind,
  WaymarkType,
} from '../types/raid';
import { JOB_MAP } from './jobs';

export function uid(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-4)}`;
}

export function createDefaultSlide(title = 'Phase 1: 開幕散開'): Slide {
  return {
    id: uid('slide'),
    title,
    notes: '基本散開位置（MT北・ST南・H1西・H2東・DPS四隅）',
    objects: [
      {
        id: uid('obj'),
        type: 'waymark',
        waymarkType: 'A',
        x: CANVAS_CENTER,
        y: 150,
        rotation: 0,
        opacity: 0.9,
        size: 36,
      },
      {
        id: uid('obj'),
        type: 'waymark',
        waymarkType: 'B',
        x: 650,
        y: CANVAS_CENTER,
        rotation: 0,
        opacity: 0.9,
        size: 36,
      },
      {
        id: uid('obj'),
        type: 'waymark',
        waymarkType: 'C',
        x: CANVAS_CENTER,
        y: 650,
        rotation: 0,
        opacity: 0.9,
        size: 36,
      },
      {
        id: uid('obj'),
        type: 'waymark',
        waymarkType: 'D',
        x: 150,
        y: CANVAS_CENTER,
        rotation: 0,
        opacity: 0.9,
        size: 36,
      },
      {
        id: uid('obj'),
        type: 'boss',
        bossKind: 'boss',
        x: CANVAS_CENTER,
        y: CANVAS_CENTER,
        rotation: 0,
        opacity: 0.95,
        radius: 64,
        color: '#ef4444',
        label: 'BOSS',
      },
      {
        id: uid('obj'),
        type: 'role',
        roleType: 'MT',
        x: CANVAS_CENTER,
        y: 265,
        rotation: 0,
        opacity: 1,
        size: 24,
        color: ROLE_COLORS.MT,
      },
      {
        id: uid('obj'),
        type: 'role',
        roleType: 'ST',
        x: CANVAS_CENTER,
        y: 535,
        rotation: 0,
        opacity: 1,
        size: 24,
        color: ROLE_COLORS.ST,
      },
      {
        id: uid('obj'),
        type: 'role',
        roleType: 'H1',
        x: 265,
        y: CANVAS_CENTER,
        rotation: 0,
        opacity: 1,
        size: 24,
        color: ROLE_COLORS.H1,
      },
      {
        id: uid('obj'),
        type: 'role',
        roleType: 'H2',
        x: 535,
        y: CANVAS_CENTER,
        rotation: 0,
        opacity: 1,
        size: 24,
        color: ROLE_COLORS.H2,
      },
      {
        id: uid('obj'),
        type: 'role',
        roleType: 'D1',
        x: 300,
        y: 500,
        rotation: 0,
        opacity: 1,
        size: 24,
        color: ROLE_COLORS.D1,
      },
      {
        id: uid('obj'),
        type: 'role',
        roleType: 'D2',
        x: 500,
        y: 500,
        rotation: 0,
        opacity: 1,
        size: 24,
        color: ROLE_COLORS.D2,
      },
      {
        id: uid('obj'),
        type: 'role',
        roleType: 'D3',
        x: 300,
        y: 300,
        rotation: 0,
        opacity: 1,
        size: 24,
        color: ROLE_COLORS.D3,
      },
      {
        id: uid('obj'),
        type: 'role',
        roleType: 'D4',
        x: 500,
        y: 300,
        rotation: 0,
        opacity: 1,
        size: 24,
        color: ROLE_COLORS.D4,
      },
    ],
  };
}

export function createDefaultArena(): ArenaConfig {
  return {
    shape: 'circle',
    size: 640,
    gridEnabled: true,
    gridDivisions: 8,
    showCardinals: true,
    backgroundColor: '#1e293b',
    backgroundOpacity: 0.75,
  };
}

export function createContentFolder(
  name = '新しいコンテンツ',
  category: ContentCategory = '零式',
  arena?: ArenaConfig
): RaidContentFolder {
  return {
    id: uid('folder'),
    name,
    category,
    arena: arena ? { ...arena } : createDefaultArena(),
    slides: [createDefaultSlide('Phase 1: 開幕散開')],
  };
}

export function createInitialProject(roomId: string): RaidProject {
  return {
    id: roomId,
    name: 'FF14 攻略フォルダ集',
    folders: [createContentFolder('零式 1層', '零式')],
    updatedAt: Date.now(),
    version: 1,
  };
}

/**
 * Ensures any legacy RaidProject (with top-level arena & slides) is upgraded to folders[].
 */
export function normalizeProject(raw: Partial<RaidProject>, roomId: string): RaidProject {
  if (raw && Array.isArray(raw.folders) && raw.folders.length > 0) {
    const validFolders = raw.folders.map((f, idx) => ({
      id: f.id || uid('folder'),
      name: f.name || `コンテンツ ${idx + 1}`,
      category: (f.category as ContentCategory) || '零式',
      arena: f.arena || createDefaultArena(),
      slides: Array.isArray(f.slides) && f.slides.length > 0 ? f.slides : [createDefaultSlide()],
      guideBlocks: Array.isArray(f.guideBlocks) ? f.guideBlocks : undefined,
    }));
    return {
      id: roomId,
      name: typeof raw.name === 'string' && raw.name.trim() ? raw.name : 'FF14 攻略フォルダ集',
      folders: validFolders,
      partyRoster: raw.partyRoster,
      customAssets: raw.customAssets ?? [],
      updatedAt: raw.updatedAt ?? Date.now(),
      version: raw.version ?? 1,
    };
  }

  // Legacy format: top-level slides & arena
  if (raw && Array.isArray(raw.slides) && raw.slides.length > 0) {
    const legacyFolder: RaidContentFolder = {
      id: uid('folder'),
      name: typeof raw.name === 'string' && raw.name.trim() ? raw.name : 'コンテンツ 1',
      category: '零式',
      arena: raw.arena || createDefaultArena(),
      slides: raw.slides,
    };
    return {
      id: roomId,
      name: typeof raw.name === 'string' && raw.name.trim() ? raw.name : 'FF14 攻略フォルダ集',
      folders: [legacyFolder],
      customAssets: raw.customAssets ?? [],
      updatedAt: raw.updatedAt ?? Date.now(),
      version: (raw.version ?? 1) + 1,
    };
  }

  return createInitialProject(roomId);
}

export function createRoleObject(roleType: RoleType, x = CANVAS_CENTER, y = CANVAS_CENTER): BoardObject {
  return {
    id: uid('obj'),
    type: 'role',
    roleType,
    x,
    y,
    rotation: 0,
    opacity: 1,
    size: 26,
    color: ROLE_COLORS[roleType],
  };
}

export function createJobObject(job: JobCode, x = CANVAS_CENTER, y = CANVAS_CENTER): BoardObject {
  const def = JOB_MAP[job];
  return {
    id: uid('obj'),
    type: 'role',
    roleType: def.defaultRole,
    job,
    label: '',
    x,
    y,
    rotation: 0,
    opacity: 1,
    size: 26,
    color: def.color,
  };
}

export function createWaymarkObject(waymarkType: WaymarkType, x = CANVAS_CENTER, y = CANVAS_CENTER): BoardObject {
  return {
    id: uid('obj'),
    type: 'waymark',
    waymarkType,
    x,
    y,
    rotation: 0,
    opacity: 0.92,
    size: 36,
  };
}

export function createBossObject(bossKind: 'boss' | 'add', x = CANVAS_CENTER, y = CANVAS_CENTER): BoardObject {
  return {
    id: uid('obj'),
    type: 'boss',
    bossKind,
    x,
    y,
    rotation: 0,
    opacity: 0.95,
    radius: bossKind === 'boss' ? 64 : 34,
    color: bossKind === 'boss' ? '#ef4444' : '#f97316',
    label: bossKind === 'boss' ? 'BOSS' : 'ADD',
  };
}

export function createAoeCircle(x = CANVAS_CENTER, y = CANVAS_CENTER): BoardObject {
  return {
    id: uid('obj'),
    type: 'aoe_circle',
    x,
    y,
    rotation: 0,
    opacity: 0.5,
    radius: 100,
    color: '#f97316',
  };
}

export function createAoeDonut(x = CANVAS_CENTER, y = CANVAS_CENTER): BoardObject {
  return {
    id: uid('obj'),
    type: 'aoe_donut',
    x,
    y,
    rotation: 0,
    opacity: 0.5,
    outerRadius: 240,
    innerRadius: 100,
    color: '#f97316',
  };
}

export function createAoeCone(x = CANVAS_CENTER, y = CANVAS_CENTER): BoardObject {
  return {
    id: uid('obj'),
    type: 'aoe_cone',
    x,
    y,
    rotation: 0,
    opacity: 0.5,
    radius: 260,
    angle: 60,
    color: '#f97316',
  };
}

export function createAoeLine(x = CANVAS_CENTER, y = CANVAS_CENTER): BoardObject {
  return {
    id: uid('obj'),
    type: 'aoe_line',
    x,
    y,
    rotation: 0,
    opacity: 0.72,
    width: 90,
    length: 340,
    color: '#f97316',
  };
}

export function createAoeCross(x = CANVAS_CENTER, y = CANVAS_CENTER): BoardObject {
  return {
    id: uid('obj'),
    type: 'aoe_cross',
    x,
    y,
    rotation: 0,
    opacity: 0.72,
    width: 84,
    length: 580,
    color: '#f97316',
  };
}

export function createAoeSafe(x = CANVAS_CENTER, y = CANVAS_CENTER): BoardObject {
  return {
    id: uid('obj'),
    type: 'aoe_safe',
    x,
    y,
    rotation: 0,
    opacity: 0.85,
    radius: 72,
    color: '#22c55e',
    label: '安置',
  };
}

export function createMechanicObject(mechanicKind: MechanicKind, x = CANVAS_CENTER, y = CANVAS_CENTER): BoardObject {
  const defaults: Record<MechanicKind, { radius: number; color: string }> = {
    stack: { radius: 64, color: '#facc15' },
    line_stack: { radius: 72, color: '#facc15' },
    pair_stack: { radius: 46, color: '#fbbf24' },
    proximity: { radius: 96, color: '#c084fc' },
    spread: { radius: 74, color: '#38bdf8' },
    tower: { radius: 52, color: '#fb923c' },
    knockback: { radius: 92, color: '#60a5fa' },
    gaze: { radius: 52, color: '#8f6df0' },
    flare: { radius: 66, color: '#f97316' },
    tankbuster: { radius: 54, color: '#ef4444' },
    exaflare: { radius: 64, color: '#f97316' },
    radial_cross: { radius: 140, color: '#f97316' },
    rotate_cw: { radius: 48, color: '#fb923c' },
    rotate_ccw: { radius: 48, color: '#38bdf8' },
  };
  return {
    id: uid('obj'),
    type: 'mechanic',
    mechanicKind,
    x,
    y,
    rotation: 0,
    opacity: 0.92,
    radius: defaults[mechanicKind].radius,
    color: defaults[mechanicKind].color,
  };
}

export function createArrowObject(
  x = 340,
  y = 400,
  endX = 480,
  endY = 300,
  style: 'arrow' | 'tether' | 'line' = 'arrow'
): BoardObject {
  return {
    id: uid('obj'),
    type: 'arrow',
    style,
    x,
    y,
    endX,
    endY,
    rotation: 0,
    opacity: 0.95,
    color: style === 'tether' ? '#c084fc' : '#38bdf8',
    strokeWidth: style === 'tether' ? 5 : 4,
    dashed: false,
  };
}

export function createPenObject(
  points: { x: number; y: number }[],
  color = '#facc15',
  strokeWidth = 4
): BoardObject {
  const originX = points[0]?.x ?? CANVAS_CENTER;
  const originY = points[0]?.y ?? CANVAS_CENTER;
  const relPoints = points.map((p) => ({
    x: Math.round((p.x - originX) * 10) / 10,
    y: Math.round((p.y - originY) * 10) / 10,
  }));
  return {
    id: uid('obj'),
    type: 'pen',
    x: Math.round(originX),
    y: Math.round(originY),
    points: relPoints,
    rotation: 0,
    opacity: 0.95,
    color,
    strokeWidth,
  };
}

export function createTargetMarkerObject(
  markerKind: TargetMarkerKind,
  x = CANVAS_CENTER,
  y = CANVAS_CENTER
): BoardObject {
  return {
    id: uid('obj'),
    type: 'marker',
    markerKind,
    x,
    y,
    rotation: 0,
    opacity: 1,
    size: 32,
  };
}

export function createDiceObject(
  value: DiceNumber,
  x = CANVAS_CENTER,
  y = CANVAS_CENTER
): BoardObject {
  return {
    id: uid('obj'),
    type: 'dice',
    value,
    x,
    y,
    rotation: 0,
    opacity: 1,
    size: 30,
  };
}

export function createCustomImageObject(
  src: string,
  label = '',
  x = CANVAS_CENTER,
  y = CANVAS_CENTER
): BoardObject {
  return {
    id: uid('obj'),
    type: 'image',
    src,
    label,
    x,
    y,
    rotation: 0,
    opacity: 1,
    size: 48,
  };
}

export function createCastbarObject(
  skillName = '詠唱：ギミック名',
  x = CANVAS_CENTER,
  y = 110
): BoardObject {
  return {
    id: uid('obj'),
    type: 'castbar',
    skillName,
    progress: 0.65,
    width: 240,
    color: '#f59e0b',
    x,
    y,
    rotation: 0,
    opacity: 0.96,
  };
}

export function createDebuffObject(
  debuffKind: DebuffKind,
  x = CANVAS_CENTER,
  y = CANVAS_CENTER
): BoardObject {
  return {
    id: uid('obj'),
    type: 'debuff',
    debuffKind,
    size: 30,
    timerText: debuffKind === 'fast' ? '10' : debuffKind === 'slow' ? '24' : '',
    x,
    y,
    rotation: 0,
    opacity: 1,
  };
}

export function createTextObject(x = CANVAS_CENTER, y = 200): BoardObject {
  return {
    id: uid('obj'),
    type: 'text',
    x,
    y,
    rotation: 0,
    opacity: 1,
    text: 'ギミック注釈',
    fontSize: 18,
    color: '#f8fafc',
    bgColor: 'rgba(15, 23, 42, 0.85)',
  };
}
