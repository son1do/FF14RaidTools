import {
  BoardObject,
  CANVAS_CENTER,
  PartyRoster,
  ROLE_COLORS,
  RoleObject,
  RoleType,
} from '../types/raid';
import { uid } from './defaults';
import { JOB_MAP } from './jobs';

export type FormationPresetId = 'basic8' | 'pairs4' | 'split44' | 'waymarks_cardinal' | 'waymarks_intercardinal';

export interface FormationPreset {
  id: FormationPresetId;
  name: string;
  description: string;
}

export const FORMATION_PRESETS: FormationPreset[] = [
  { id: 'basic8', name: '基本8方向散開', description: 'MT北・ST南・H1西・H2東・DPS四隅' },
  { id: 'pairs4', name: 'ペア散開（4組）', description: 'MT/D3, ST/D4, H1/D1, H2/D2 ペア' },
  { id: 'split44', name: '4:4 頭割り（西/東）', description: '西: MT/H1/D1/D3・東: ST/H2/D2/D4' },
  { id: 'waymarks_cardinal', name: 'マーカー十字 (ABCD)', description: 'A北・B東・C南・D西' },
  { id: 'waymarks_intercardinal', name: 'マーカー四隅 (1234)', description: '1北西・2北東・3南東・4南西' },
];

function polar(angleDeg: number, radius: number): { x: number; y: number } {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: Math.round(CANVAS_CENTER + radius * Math.cos(rad)),
    y: Math.round(CANVAS_CENTER + radius * Math.sin(rad)),
  };
}

function makeRole(roleType: RoleType, x: number, y: number): RoleObject {
  return {
    id: uid('obj'),
    type: 'role',
    roleType,
    x,
    y,
    rotation: 0,
    opacity: 1,
    size: 24,
    color: ROLE_COLORS[roleType],
  };
}

export function buildPresetObjects(presetId: FormationPresetId, radius = 160): BoardObject[] {
  switch (presetId) {
    case 'basic8': {
      const specs: { role: RoleType; deg: number }[] = [
        { role: 'MT', deg: 0 },
        { role: 'D4', deg: 45 },
        { role: 'H2', deg: 90 },
        { role: 'D2', deg: 135 },
        { role: 'ST', deg: 180 },
        { role: 'D1', deg: 225 },
        { role: 'H1', deg: 270 },
        { role: 'D3', deg: 315 },
      ];
      return specs.map(({ role, deg }) => {
        const p = polar(deg, radius);
        return makeRole(role, p.x, p.y);
      });
    }
    case 'pairs4': {
      const offset = 28;
      const n = polar(0, radius);
      const s = polar(180, radius);
      const w = polar(270, radius);
      const e = polar(90, radius);
      return [
        makeRole('MT', n.x - offset, n.y),
        makeRole('D3', n.x + offset, n.y),
        makeRole('ST', s.x - offset, s.y),
        makeRole('D4', s.x + offset, s.y),
        makeRole('H1', w.x, w.y - offset),
        makeRole('D1', w.x, w.y + offset),
        makeRole('H2', e.x, e.y - offset),
        makeRole('D2', e.x, e.y + offset),
      ];
    }
    case 'split44': {
      const wx = CANVAS_CENTER - radius;
      const ex = CANVAS_CENTER + radius;
      return [
        makeRole('MT', wx - 22, CANVAS_CENTER - 28),
        makeRole('H1', wx + 22, CANVAS_CENTER - 28),
        makeRole('D1', wx - 22, CANVAS_CENTER + 28),
        makeRole('D3', wx + 22, CANVAS_CENTER + 28),
        makeRole('ST', ex - 22, CANVAS_CENTER - 28),
        makeRole('H2', ex + 22, CANVAS_CENTER - 28),
        makeRole('D2', ex - 22, CANVAS_CENTER + 28),
        makeRole('D4', ex + 22, CANVAS_CENTER + 28),
      ];
    }
    case 'waymarks_cardinal': {
      const wms: { w: 'A' | 'B' | 'C' | 'D'; deg: number }[] = [
        { w: 'A', deg: 0 },
        { w: 'B', deg: 90 },
        { w: 'C', deg: 180 },
        { w: 'D', deg: 270 },
      ];
      return wms.map(({ w, deg }) => {
        const p = polar(deg, radius);
        return {
          id: uid('obj'),
          type: 'waymark',
          waymarkType: w,
          x: p.x,
          y: p.y,
          rotation: 0,
          opacity: 0.92,
          size: 36,
        };
      });
    }
    case 'waymarks_intercardinal': {
      const wms: { w: '1' | '2' | '3' | '4'; deg: number }[] = [
        { w: '1', deg: 315 },
        { w: '2', deg: 45 },
        { w: '3', deg: 135 },
        { w: '4', deg: 225 },
      ];
      return wms.map(({ w, deg }) => {
        const p = polar(deg, radius);
        return {
          id: uid('obj'),
          type: 'waymark',
          waymarkType: w,
          x: p.x,
          y: p.y,
          rotation: 0,
          opacity: 0.92,
          size: 36,
        };
      });
    }
  }
}

/**
 * Scale all role objects radially from the arena center by a multiplier.
 */
export function scaleRolesFromCenter(objects: BoardObject[], targetScale: number): BoardObject[] {
  return objects.map((obj) => {
    if (obj.type !== 'role') return obj;
    const dx = obj.x - CANVAS_CENTER;
    const dy = obj.y - CANVAS_CENTER;
    return {
      ...obj,
      x: Math.round(CANVAS_CENTER + dx * targetScale),
      y: Math.round(CANVAS_CENTER + dy * targetScale),
    };
  });
}

export type SlideTransformKind = 'flip_h' | 'flip_v' | 'rotate_90' | 'rotate_180';

export const TRANSFORM_LABELS: Record<SlideTransformKind, string> = {
  flip_h: '左右反転',
  flip_v: '上下反転',
  rotate_90: '90°回転',
  rotate_180: '180°回転',
};

function transformPoint(
  x: number,
  y: number,
  kind: SlideTransformKind
): { x: number; y: number } {
  const dx = x - CANVAS_CENTER;
  const dy = y - CANVAS_CENTER;
  switch (kind) {
    case 'flip_h':
      return { x: Math.round(CANVAS_CENTER - dx), y: Math.round(CANVAS_CENTER + dy) };
    case 'flip_v':
      return { x: Math.round(CANVAS_CENTER + dx), y: Math.round(CANVAS_CENTER - dy) };
    case 'rotate_90':
      return { x: Math.round(CANVAS_CENTER - dy), y: Math.round(CANVAS_CENTER + dx) };
    case 'rotate_180':
      return { x: Math.round(CANVAS_CENTER - dx), y: Math.round(CANVAS_CENTER - dy) };
  }
}

function transformRotation(rot: number, kind: SlideTransformKind): number {
  const norm = ((rot % 360) + 360) % 360;
  switch (kind) {
    case 'flip_h':
      return (360 - norm) % 360;
    case 'flip_v':
      return (540 - norm) % 360;
    case 'rotate_90':
      return (norm + 90) % 360;
    case 'rotate_180':
      return (norm + 180) % 360;
  }
}

export function transformSlideObjects(
  objects: BoardObject[],
  kind: SlideTransformKind,
  keepWaymarksFixed = true,
  regenerateIds = false
): BoardObject[] {
  return objects.map((obj) => {
    const id = regenerateIds ? uid('obj') : obj.id;
    if (keepWaymarksFixed && obj.type === 'waymark') {
      return { ...obj, id };
    }

    const pos = transformPoint(obj.x, obj.y, kind);
    const rotation = transformRotation(obj.rotation, kind);

    if (obj.type === 'arrow') {
      const endPos = transformPoint(obj.endX, obj.endY, kind);
      return {
        ...obj,
        id,
        x: pos.x,
        y: pos.y,
        endX: endPos.x,
        endY: endPos.y,
      };
    }

    if (obj.type === 'pen') {
      const absPts = obj.points.map((p) => transformPoint(obj.x + p.x, obj.y + p.y, kind));
      const newOrigin = absPts[0] ?? pos;
      return {
        ...obj,
        id,
        x: newOrigin.x,
        y: newOrigin.y,
        rotation: 0,
        points: absPts.map((p) => ({
          x: Math.round((p.x - newOrigin.x) * 10) / 10,
          y: Math.round((p.y - newOrigin.y) * 10) / 10,
        })),
      };
    }

    return {
      ...obj,
      id,
      x: pos.x,
      y: pos.y,
      rotation,
    };
  });
}

export type AlignKind =
  | 'left'
  | 'center_h'
  | 'right'
  | 'top'
  | 'center_v'
  | 'bottom'
  | 'distribute_h'
  | 'distribute_v';

export function alignSelectedObjects(
  objects: BoardObject[],
  selectedIds: string[],
  kind: AlignKind
): BoardObject[] {
  const targets = objects.filter((o) => selectedIds.includes(o.id) && !o.locked);
  if (targets.length < 2) return objects;

  const xs = targets.map((t) => t.x);
  const ys = targets.map((t) => t.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const midX = Math.round((minX + maxX) / 2);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const midY = Math.round((minY + maxY) / 2);

  const posMap = new Map<string, { x: number; y: number }>();

  if (kind === 'distribute_h' && targets.length >= 3) {
    const sorted = [...targets].sort((a, b) => a.x - b.x);
    const step = (maxX - minX) / (sorted.length - 1);
    sorted.forEach((t, i) => posMap.set(t.id, { x: Math.round(minX + step * i), y: t.y }));
  } else if (kind === 'distribute_v' && targets.length >= 3) {
    const sorted = [...targets].sort((a, b) => a.y - b.y);
    const step = (maxY - minY) / (sorted.length - 1);
    sorted.forEach((t, i) => posMap.set(t.id, { x: t.x, y: Math.round(minY + step * i) }));
  } else {
    targets.forEach((t) => {
      switch (kind) {
        case 'left':
          posMap.set(t.id, { x: minX, y: t.y });
          break;
        case 'center_h':
          posMap.set(t.id, { x: midX, y: t.y });
          break;
        case 'right':
          posMap.set(t.id, { x: maxX, y: t.y });
          break;
        case 'top':
          posMap.set(t.id, { x: t.x, y: minY });
          break;
        case 'center_v':
          posMap.set(t.id, { x: t.x, y: midY });
          break;
        case 'bottom':
          posMap.set(t.id, { x: t.x, y: maxY });
          break;
      }
    });
  }

  return objects.map((obj) => {
    const next = posMap.get(obj.id);
    if (!next) return obj;
    const dx = next.x - obj.x;
    const dy = next.y - obj.y;
    if (obj.type === 'arrow') {
      return { ...obj, x: next.x, y: next.y, endX: obj.endX + dx, endY: obj.endY + dy };
    }
    return { ...obj, x: next.x, y: next.y };
  });
}

export const DEFAULT_PARTY_ROSTER: PartyRoster = {
  MT: 'DRK',
  ST: 'GNB',
  H1: 'WHM',
  H2: 'SGE',
  D1: 'SAM',
  D2: 'VPR',
  D3: 'DNC',
  D4: 'PCT',
};

export type RosterLabelMode = 'role' | 'job' | 'none';

export function applyPartyRosterToObjects(
  objects: BoardObject[],
  roster: PartyRoster,
  labelMode: RosterLabelMode = 'role'
): BoardObject[] {
  return objects.map((obj) => {
    if (obj.type !== 'role') return obj;
    const assignedJob = roster[obj.roleType];
    if (!assignedJob) return obj;
    const def = JOB_MAP[assignedJob];
    const nextLabel =
      labelMode === 'role' ? obj.roleType : labelMode === 'job' ? assignedJob : '';
    return {
      ...obj,
      job: assignedJob,
      color: def.color,
      label: nextLabel,
    };
  });
}

export function clearJobsFromRoleObjects(objects: BoardObject[]): BoardObject[] {
  return objects.map((obj) => {
    if (obj.type !== 'role') return obj;
    return {
      ...obj,
      job: undefined,
      color: ROLE_COLORS[obj.roleType],
      label: obj.roleType,
    };
  });
}

/**
 * Automatically generates a clean FF14 /p chat macro from the current slide's role positions.
 */
export function generateRaidMacro(slideTitle: string, objects: BoardObject[]): string {
  const roles = objects.filter((o): o is RoleObject => o.type === 'role' && !o.hidden);
  const title = slideTitle || '基本散開';

  if (roles.length === 0) {
    return `/p ■ ${title}\n/p （ロールまたはジョブを配置すると自動で散開マクロを生成します）`;
  }

  // Classify each role into a 3x3 grid relative to arena center
  // Row: 0 = North, 1 = Mid, 2 = South
  // Col: 0 = West, 1 = Center, 2 = East
  const grid: string[][][] = [
    [[], [], []],
    [[], [], []],
    [[], [], []],
  ];

  const threshold = 55;
  for (const r of roles) {
    const dx = r.x - CANVAS_CENTER;
    const dy = r.y - CANVAS_CENTER;
    const col = dx < -threshold ? 0 : dx > threshold ? 2 : 1;
    const row = dy < -threshold ? 0 : dy > threshold ? 2 : 1;
    const tag = r.label?.trim() || r.roleType;
    grid[row][col].push(tag);
  }

  const fmt = (cell: string[]) => (cell.length > 0 ? cell.join('/') : '　');

  const topLine = `/p 　${fmt(grid[0][0])}　　${fmt(grid[0][1])}　　${fmt(grid[0][2])}`;
  const midCenter = grid[1][1].length > 0 ? fmt(grid[1][1]) : '★';
  const midLine = `/p 　${fmt(grid[1][0])}　　${midCenter}　　${fmt(grid[1][2])}`;
  const botLine = `/p 　${fmt(grid[2][0])}　　${fmt(grid[2][1])}　　${fmt(grid[2][2])}`;

  return [
    `/p ━━━━━━ ${title} ━━━━━━`,
    topLine,
    midLine,
    botLine,
    `/p ━━━━━━━━━━━━━━━━━━`,
  ].join('\n');
}
