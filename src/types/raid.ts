export type ArenaShape = 'circle' | 'square';

export interface ArenaConfig {
  shape: ArenaShape;
  size: number; // diameter or side length in SVG coords (default 640)
  gridEnabled: boolean;
  gridDivisions: number; // 4, 8, 12, 16
  showCardinals: boolean;
  backgroundColor: string;
  backgroundImage?: string; // Data URL
  backgroundOpacity: number;
}

export type RoleType = 'MT' | 'ST' | 'H1' | 'H2' | 'D1' | 'D2' | 'D3' | 'D4';
export type WaymarkType = 'A' | 'B' | 'C' | 'D' | '1' | '2' | '3' | '4';
export type MechanicKind = 'stack' | 'proximity' | 'spread' | 'tower' | 'knockback';

export interface BaseObject {
  id: string;
  x: number;
  y: number;
  rotation: number; // degrees, 0 = North (up)
  opacity: number;
  label?: string;
  locked?: boolean;
}

export interface RoleObject extends BaseObject {
  type: 'role';
  roleType: RoleType;
  size: number;
  color: string;
}

export interface BossObject extends BaseObject {
  type: 'boss';
  bossKind: 'boss' | 'add';
  radius: number;
  color: string;
}

export interface WaymarkObject extends BaseObject {
  type: 'waymark';
  waymarkType: WaymarkType;
  size: number;
}

export interface AoeCircleObject extends BaseObject {
  type: 'aoe_circle';
  radius: number;
  color: string;
}

export interface AoeDonutObject extends BaseObject {
  type: 'aoe_donut';
  outerRadius: number;
  innerRadius: number;
  color: string;
}

export interface AoeConeObject extends BaseObject {
  type: 'aoe_cone';
  radius: number;
  angle: number; // degrees
  color: string;
}

export interface AoeLineObject extends BaseObject {
  type: 'aoe_line';
  width: number;
  length: number;
  color: string;
}

export interface MechanicObject extends BaseObject {
  type: 'mechanic';
  mechanicKind: MechanicKind;
  radius: number;
  color: string;
}

export interface ArrowObject extends BaseObject {
  type: 'arrow';
  endX: number;
  endY: number;
  color: string;
  strokeWidth: number;
  dashed: boolean;
}

export interface TextObject extends BaseObject {
  type: 'text';
  text: string;
  fontSize: number;
  color: string;
  bgColor: string;
}

export type BoardObject =
  | RoleObject
  | BossObject
  | WaymarkObject
  | AoeCircleObject
  | AoeDonutObject
  | AoeConeObject
  | AoeLineObject
  | MechanicObject
  | ArrowObject
  | TextObject;

export interface Slide {
  id: string;
  title: string;
  notes: string;
  objects: BoardObject[];
}

export interface RaidProject {
  id: string;
  name: string;
  arena: ArenaConfig;
  slides: Slide[];
  updatedAt: number;
  version: number;
}

export interface PeerPresence {
  clientId: string;
  name: string;
  color: string;
  slideId: string;
  cursor?: { x: number; y: number };
  lastSeen: number;
}

export type SyncMode = 'supabase' | 'local';
export type ConnectionStatus = 'connecting' | 'connected' | 'offline' | 'error';

export const CANVAS_SIZE = 800;
export const CANVAS_CENTER = 400;

export const ROLE_COLORS: Record<RoleType, string> = {
  MT: '#2563eb',
  ST: '#3b82f6',
  H1: '#16a34a',
  H2: '#22c55e',
  D1: '#dc2626',
  D2: '#ef4444',
  D3: '#e11d48',
  D4: '#f43f5e',
};

export const WAYMARK_STYLES: Record<WaymarkType, { color: string; shape: 'circle' | 'square' }> = {
  A: { color: '#ef4444', shape: 'circle' },
  B: { color: '#eab308', shape: 'circle' },
  C: { color: '#3b82f6', shape: 'circle' },
  D: { color: '#a855f7', shape: 'circle' },
  '1': { color: '#ef4444', shape: 'square' },
  '2': { color: '#eab308', shape: 'square' },
  '3': { color: '#3b82f6', shape: 'square' },
  '4': { color: '#a855f7', shape: 'square' },
};
