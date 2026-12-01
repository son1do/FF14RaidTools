import { DebuffKind, DiceNumber, TargetMarkerKind } from '../types/raid';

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

export interface DebuffMeta {
  kind: DebuffKind;
  label: string;
  short: string;
  bg: string;
  border: string;
  fg: string;
}

export const DEBUFFS: DebuffMeta[] = [
  { kind: 'fire', label: '炎 (ヒート)', short: '炎', bg: '#7c2d12', border: '#f97316', fg: '#fed7aa' },
  { kind: 'ice', label: '氷 (凍結)', short: '氷', bg: '#0c4a6e', border: '#38bdf8', fg: '#e0f2fe' },
  { kind: 'thunder', label: '雷 (帯電)', short: '雷', bg: '#4c1d95', border: '#a855f7', fg: '#f3e8ff' },
  { kind: 'poison', label: '毒 (猛毒)', short: '毒', bg: '#14532d', border: '#22c55e', fg: '#dcfce7' },
  { kind: 'chain', label: '鎖デバフ', short: '鎖', bg: '#581c87', border: '#e879f9', fg: '#fae8ff' },
  { kind: 'fast', label: '早 (短秒)', short: '早', bg: '#7f1d1d', border: '#f87171', fg: '#fef08a' },
  { kind: 'slow', label: '遅 (長秒)', short: '遅', bg: '#1e3a8a', border: '#60a5fa', fg: '#dbeafe' },
  { kind: 'plus', label: '＋極 (プラス)', short: '＋', bg: '#9a3412', border: '#fb923c', fg: '#ffffff' },
  { kind: 'minus', label: '−極 (マイナス)', short: '−', bg: '#1d4ed8', border: '#60a5fa', fg: '#ffffff' },
  { kind: 'light', label: '光 (白)', short: '光', bg: '#713f12', border: '#fde047', fg: '#fef9c3' },
  { kind: 'dark', label: '闇 (黒)', short: '闇', bg: '#1e1b4b', border: '#818cf8', fg: '#e0e7ff' },
  { kind: 'vuln', label: '被ダメ上昇', short: '被', bg: '#7f1d1d', border: '#ef4444', fg: '#fecaca' },
];

export const DEBUFF_MAP: Record<DebuffKind, DebuffMeta> = DEBUFFS.reduce(
  (acc, item) => {
    acc[item.kind] = item;
    return acc;
  },
  {} as Record<DebuffKind, DebuffMeta>
);

/**
 * Vector paths from alostsock/ffxiv-icons (icons/misc), viewBox "0 0 12.7 12.7".
 * Colorized dynamically via obj.color so users can freely change colors.
 */
export const MISC_ICON_PATHS = {
  glare:
    'M6.35 4.177c2.644.226 4.598 2.175 4.598 2.175S8.994 8.302 6.35 8.527c3.061 0 5.344-2.175 5.344-2.175S9.41 4.177 6.35 4.177zm0 0c-1.47.164-3.556 1.39-4.062 2.044 0 .055 3.441.088 3.441.088a.623.623 0 0 1 1.242 0s3.441-.033 3.441-.088c-.506-.654-2.591-1.88-4.062-2.044Zm0 0c-3.061 0-5.344 2.175-5.344 2.175S3.29 8.527 6.35 8.527C3.706 8.3 1.752 6.352 1.752 6.352s1.954-1.95 4.598-2.175zm0 4.35c1.47-.163 3.556-1.39 4.062-2.044 0-.055-3.441-.087-3.441-.087a.623.623 0 0 1-1.242 0s-3.441.032-3.441.087c.506.655 2.591 1.88 4.062 2.044Z',
  flare:
    'M6.35.213A40.824 40.824 0 0 0 4.54 2.69c.432.295.489.332.929.668.326-.438.468-.618.715-.955.115.339.154 1.285.166 2.081.011-.796.05-1.742.165-2.08.247.336.39.516.716.954.44-.336.496-.373.928-.668A40.74 40.74 0 0 0 6.349.213Zm-4.062 6.38c-.37.742-.847 1.816-1.242 2.805 1.053.153 2.222.276 3.05.328.04-.52.043-.589.115-1.138-.543-.063-.77-.097-1.184-.142.235-.27 1.034-.776 1.719-1.184-.696.388-1.534.828-1.885.897.168-.382.252-.595.469-1.097-.511-.213-.572-.243-1.042-.47Zm8.124 0c-.47.226-.531.256-1.042.47.216.5.3.714.468 1.096-.35-.07-1.189-.509-1.884-.897.684.408 1.483.915 1.719 1.184-.415.045-.642.079-1.184.142.071.549.074.617.114 1.138a40.64 40.64 0 0 0 3.05-.328 40.658 40.658 0 0 0-1.241-2.805Z',
  stack:
    'M4.773.916a.2.2 0 0 0-.142.341l1.588 1.588a.2.2 0 0 0 .14.06.2.2 0 0 0 .142-.06l1.588-1.588a.2.2 0 1 0-.283-.283L6.36 2.421 4.913.974a.2.2 0 0 0-.142-.058Zm-.204 1.068c-1.225.454-2.209 1.355-2.733 2.502l.138.057c.508-1.112 1.462-1.986 2.65-2.426Zm3.582 0-.055.133c1.188.44 2.142 1.314 2.65 2.426l.138-.057c-.524-1.147-1.508-2.048-2.733-2.502ZM1.117 4.556a.2.2 0 0 0-.143.341l1.447 1.448L.974 7.792a.2.2 0 1 0 .283.283l1.588-1.588a.2.2 0 0 0 .058-.142.2.2 0 0 0-.058-.143L1.257 4.614a.2.2 0 0 0-.14-.058Zm10.486 0a.2.2 0 0 0-.14.058l-1.59 1.588a.2.2 0 0 0-.057.143.2.2 0 0 0 .057.142l1.588 1.588a.2.2 0 1 0 .284-.283l-1.447-1.447 1.447-1.448a.2.2 0 0 0-.143-.341ZM1.974 8.147l-.138.057c.525 1.147 1.508 2.047 2.733 2.501l.054-.133c-1.187-.44-2.141-1.313-2.65-2.425Zm8.772 0c-.509 1.112-1.463 1.985-2.65 2.425l.055.133c1.225-.454 2.208-1.354 2.733-2.501ZM6.36 9.785a.2.2 0 0 0-.141.06L4.63 11.431a.2.2 0 1 0 .283.284l1.445-1.447h.001l1.446 1.447a.2.2 0 0 0 .283 0 .2.2 0 0 0 0-.284L6.5 9.844a.2.2 0 0 0-.141-.059Z',
  stack_linear:
    'M10.178.706a.198.198 0 0 0-.059-.14.198.198 0 0 0-.28 0L8.265 2.14a.198.198 0 0 0 0 .28L9.84 3.995a.198.198 0 1 0 .28-.28L8.685 2.28 10.12.847a.198.198 0 0 0 .06-.14zm0 4.071a.198.198 0 0 0-.059-.14.198.198 0 0 0-.28 0L8.265 6.21a.198.198 0 0 0 0 .28L9.84 8.061a.198.198 0 0 0 .28 0 .198.198 0 0 0 .06-.14.198.198 0 0 0-.06-.14L8.685 6.35l1.435-1.433a.198.198 0 0 0 .06-.14zm0 4.07a.198.198 0 0 0-.059-.14.198.198 0 0 0-.14-.06.198.198 0 0 0-.14.058L8.264 10.28a.198.198 0 0 0 0 .28l1.575 1.575a.198.198 0 0 0 .28-.28L8.685 10.42l1.434-1.434a.198.198 0 0 0 .06-.14zM4.493 6.35a.198.198 0 0 0-.057-.14L2.86 4.638a.198.198 0 0 0-.28 0 .198.198 0 0 0-.059.14c0 .053.022.103.06.14L4.014 6.35 2.581 7.783a.198.198 0 0 0-.059.14c0 .053.022.103.06.14a.198.198 0 0 0 .28 0L4.435 6.49a.198.198 0 0 0 .057-.139zm-.002-4.1a.198.198 0 0 0-.056-.11L2.861.566a.198.198 0 0 0-.28 0 .198.198 0 0 0-.059.14c0 .053.022.103.06.14L4.014 2.28 2.581 3.715a.198.198 0 0 0 0 .28c.037.038.087.06.14.06a.198.198 0 0 0 .14-.059L4.435 2.42a.198.198 0 0 0 .056-.172Zm0 8.138a.198.198 0 0 0-.056-.109L2.861 8.705a.198.198 0 1 0-.279.28l1.433 1.435-1.434 1.433a.198.198 0 0 0 .28.28l1.574-1.573a.198.198 0 0 0 .056-.172z',
} as const;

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
