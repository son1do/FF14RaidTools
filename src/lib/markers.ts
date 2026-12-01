import { DiceNumber, TargetMarkerKind } from '../types/raid';

export interface TargetMarkerMeta {
  kind: TargetMarkerKind;
  label: string;
  short: string;
  color: string;
  bg: string;
}

export const TARGET_MARKERS: TargetMarkerMeta[] = [
  { kind: 'attack1', label: '攻撃1', short: '1', color: '#fef08a', bg: '#b91c1c' },
  { kind: 'attack2', label: '攻撃2', short: '2', color: '#fef08a', bg: '#b91c1c' },
  { kind: 'attack3', label: '攻撃3', short: '3', color: '#fef08a', bg: '#b91c1c' },
  { kind: 'attack4', label: '攻撃4', short: '4', color: '#fef08a', bg: '#b91c1c' },
  { kind: 'attack5', label: '攻撃5', short: '5', color: '#fef08a', bg: '#b91c1c' },
  { kind: 'attack6', label: '攻撃6', short: '6', color: '#fef08a', bg: '#b91c1c' },
  { kind: 'attack7', label: '攻撃7', short: '7', color: '#fef08a', bg: '#b91c1c' },
  { kind: 'attack8', label: '攻撃8', short: '8', color: '#fef08a', bg: '#b91c1c' },
  { kind: 'bind1', label: '足止め1', short: '鎖1', color: '#e9d5ff', bg: '#7e22ce' },
  { kind: 'bind2', label: '足止め2', short: '鎖2', color: '#e9d5ff', bg: '#7e22ce' },
  { kind: 'bind3', label: '足止め3', short: '鎖3', color: '#e9d5ff', bg: '#7e22ce' },
  { kind: 'ignore1', label: '禁止1', short: '禁1', color: '#fecaca', bg: '#991b1b' },
  { kind: 'ignore2', label: '禁止2', short: '禁2', color: '#fecaca', bg: '#991b1b' },
  { kind: 'circle', label: '汎用マル', short: '○', color: '#38bdf8', bg: '#0c4a6e' },
  { kind: 'cross', label: '汎用バツ', short: '×', color: '#f87171', bg: '#7f1d1d' },
  { kind: 'triangle', label: '汎用三角', short: '△', color: '#4ade80', bg: '#14532d' },
  { kind: 'square', label: '汎用四角', short: '□', color: '#c084fc', bg: '#581c87' },
];

export const TARGET_MARKER_MAP: Record<TargetMarkerKind, TargetMarkerMeta> = TARGET_MARKERS.reduce(
  (acc, item) => {
    acc[item.kind] = item;
    return acc;
  },
  {} as Record<TargetMarkerKind, TargetMarkerMeta>
);

export const DICE_NUMBERS: DiceNumber[] = [1, 2, 3, 4, 5, 6, 7, 8];

/**
 * FF14 Limit Cut / Dice colors: odd = blue, even = red
 */
export function getDiceStyle(value: DiceNumber): { fill: string; stroke: string; glow: string } {
  const isOdd = value % 2 === 1;
  return isOdd
    ? { fill: '#1d4ed8', stroke: '#93c5fd', glow: '#3b82f6' }
    : { fill: '#b91c1c', stroke: '#fca5a5', glow: '#ef4444' };
}

/**
 * Resize an uploaded image file to a lightweight Data URL (max 160px) for fast realtime sync.
 */
export async function fileToCompactDataUrl(file: File, maxSize = 160): Promise<string> {
  const rawUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

  if (file.type === 'image/svg+xml') {
    return rawUrl;
  }

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = rawUrl;
  });

  const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return rawUrl;
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL('image/png');
}
