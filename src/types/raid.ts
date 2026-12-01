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
export type JobCode =
  | 'PLD'
  | 'WAR'
  | 'DRK'
  | 'GNB'
  | 'WHM'
  | 'SCH'
  | 'AST'
  | 'SGE'
  | 'MNK'
  | 'DRG'
  | 'NIN'
  | 'SAM'
  | 'RPR'
  | 'VPR'
  | 'BRD'
  | 'MCH'
  | 'DNC'
  | 'BLM'
  | 'SMN'
  | 'RDM'
  | 'PCT';
export type WaymarkType = 'A' | 'B' | 'C' | 'D' | '1' | '2' | '3' | '4';
export type MechanicKind =
  | 'stack'
  | 'line_stack'
  | 'pair_stack'
  | 'proximity'
  | 'spread'
  | 'tower'
  | 'knockback'
  | 'gaze'
  | 'flare'
  | 'tankbuster'
  | 'exaflare'
  | 'radial_cross'
  | 'rotate_cw'
  | 'rotate_ccw';

export type TargetMarkerKind =
  | 'attack1'
  | 'attack2'
  | 'attack3'
  | 'attack4'
  | 'attack5'
  | 'attack6'
  | 'attack7'
  | 'attack8'
  | 'bind1'
  | 'bind2'
  | 'bind3'
  | 'ignore1'
  | 'ignore2'
  | 'circle'
  | 'cross'
  | 'triangle'
  | 'square';

export type DiceNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export type DebuffKind =
  | 'fire'
  | 'ice'
  | 'thunder'
  | 'poison'
  | 'chain'
  | 'fast'
  | 'slow'
  | 'plus'
  | 'minus'
  | 'light'
  | 'dark'
  | 'vuln';

export interface BaseObject {
  id: string;
  x: number;
  y: number;
  rotation: number; // degrees, 0 = North (up)
  opacity: number;
  label?: string;
  locked?: boolean;
  hidden?: boolean;
}

export interface RoleObject extends BaseObject {
  type: 'role';
  roleType: RoleType;
  job?: JobCode;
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

export interface AoeCrossObject extends BaseObject {
  type: 'aoe_cross';
  width: number;
  length: number;
  color: string;
}

export interface AoeSafeObject extends BaseObject {
  type: 'aoe_safe';
  radius: number;
  color: string;
}

export interface MechanicObject extends BaseObject {
  type: 'mechanic';
  mechanicKind: MechanicKind;
  radius: number;
  color: string;
}

export type LineStrokeStyle = 'solid' | 'dashed' | 'dotted';

export interface ArrowObject extends BaseObject {
  type: 'arrow';
  style?: 'arrow' | 'tether' | 'line';
  strokeStyle?: LineStrokeStyle;
  endX: number;
  endY: number;
  color: string;
  strokeWidth: number;
  dashed: boolean;
}

export interface TargetMarkerObject extends BaseObject {
  type: 'marker';
  markerKind: TargetMarkerKind;
  size: number;
}

export interface DiceObject extends BaseObject {
  type: 'dice';
  value: DiceNumber;
  size: number;
}

export interface CustomImageObject extends BaseObject {
  type: 'image';
  src: string;
  size: number;
}

export interface CustomAsset {
  id: string;
  name: string;
  src: string;
}

export type EditorTool = 'select' | 'line' | 'pen' | 'laser' | 'text';

export interface PenPoint {
  x: number;
  y: number;
}

export interface LaserStroke {
  id: string;
  slideId: string;
  senderId: string;
  color: string;
  points: PenPoint[];
  createdAt: number;
}

export interface PenObject extends BaseObject {
  type: 'pen';
  points: PenPoint[]; // relative to (x, y)
  color: string;
  strokeWidth: number;
}

export interface CastbarObject extends BaseObject {
  type: 'castbar';
  skillName: string;
  progress: number; // 0 to 1
  width: number;
  color: string;
}

export interface DebuffObject extends BaseObject {
  type: 'debuff';
  debuffKind: DebuffKind;
  size: number;
  timerText?: string;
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
  | AoeCrossObject
  | AoeSafeObject
  | MechanicObject
  | ArrowObject
  | TargetMarkerObject
  | DiceObject
  | CustomImageObject
  | CastbarObject
  | DebuffObject
  | PenObject
  | TextObject;

export interface Slide {
  id: string;
  title: string;
  notes: string;
  objects: BoardObject[];
}

export type ContentCategory = '零式' | '絶' | '極' | 'その他';

export type GuideBlock =
  | { id: string; type: 'heading'; text: string }
  | { id: string; type: 'text'; text: string }
  | { id: string; type: 'diagram'; slideId: string; caption: string }
  | { id: string; type: 'image'; src: string; name: string; caption: string; widthPercent?: number }
  | { id: string; type: 'macro'; title: string; content: string }
  | { id: string; type: 'callout'; tone: 'tip' | 'warn' | 'mitigation'; title: string; text: string };

export interface RaidContentFolder {
  id: string;
  name: string;
  category: ContentCategory;
  arena: ArenaConfig;
  slides: Slide[];
  guideBlocks?: GuideBlock[];
}

export type PartyRoster = Partial<Record<RoleType, JobCode>>;

export interface RaidProject {
  id: string;
  name: string;
  folders: RaidContentFolder[];
  partyRoster?: PartyRoster;
  // Legacy fields kept optional for backward compatibility during migration
  arena?: ArenaConfig;
  slides?: Slide[];
  customAssets?: CustomAsset[];
  updatedAt: number;
  version: number;
}

export interface PeerPresence {
  clientId: string;
  name: string;
  color: string;
  folderId?: string;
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
