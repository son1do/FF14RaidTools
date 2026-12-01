import {
  BoardObject,
  CANVAS_CENTER,
  MechanicKind,
  RaidProject,
  ROLE_COLORS,
  RoleType,
  Slide,
  WaymarkType,
} from '../types/raid';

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

export function createInitialProject(roomId: string): RaidProject {
  return {
    id: roomId,
    name: '零式・絶 攻略ボード',
    arena: {
      shape: 'circle',
      size: 640,
      gridEnabled: true,
      gridDivisions: 8,
      showCardinals: true,
      backgroundColor: '#1e293b',
      backgroundOpacity: 0.75,
    },
    slides: [createDefaultSlide()],
    updatedAt: Date.now(),
    version: 1,
  };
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
    size: 24,
    color: ROLE_COLORS[roleType],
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
    opacity: 0.5,
    width: 90,
    length: 340,
    color: '#f97316',
  };
}

export function createMechanicObject(mechanicKind: MechanicKind, x = CANVAS_CENTER, y = CANVAS_CENTER): BoardObject {
  const defaults: Record<MechanicKind, { radius: number; color: string }> = {
    stack: { radius: 56, color: '#facc15' },
    proximity: { radius: 84, color: '#c084fc' },
    spread: { radius: 72, color: '#38bdf8' },
    tower: { radius: 44, color: '#fb923c' },
    knockback: { radius: 64, color: '#60a5fa' },
  };
  return {
    id: uid('obj'),
    type: 'mechanic',
    mechanicKind,
    x,
    y,
    rotation: 0,
    opacity: 0.85,
    radius: defaults[mechanicKind].radius,
    color: defaults[mechanicKind].color,
  };
}

export function createArrowObject(x = 340, y = 400, endX = 480, endY = 300): BoardObject {
  return {
    id: uid('obj'),
    type: 'arrow',
    x,
    y,
    endX,
    endY,
    rotation: 0,
    opacity: 0.95,
    color: '#38bdf8',
    strokeWidth: 4,
    dashed: false,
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
