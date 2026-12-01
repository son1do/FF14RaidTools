import React from 'react';
import { JobCode, RoleType } from '../types/raid';

export type JobCategory = 'tank' | 'healer' | 'melee' | 'ranged' | 'caster';

export interface JobDefinition {
  code: JobCode;
  nameJa: string;
  category: JobCategory;
  defaultRole: RoleType;
  color: string;
}

export const JOB_CATEGORY_LABELS: Record<JobCategory, string> = {
  tank: 'タンク',
  healer: 'ヒーラー',
  melee: 'メレー',
  ranged: 'レンジ',
  caster: 'キャスター',
};

export const JOBS: JobDefinition[] = [
  // Tank
  { code: 'PLD', nameJa: 'ナイト', category: 'tank', defaultRole: 'MT', color: '#2563eb' },
  { code: 'WAR', nameJa: '戦士', category: 'tank', defaultRole: 'MT', color: '#1d4ed8' },
  { code: 'DRK', nameJa: '暗黒騎士', category: 'tank', defaultRole: 'ST', color: '#3730a3' },
  { code: 'GNB', nameJa: 'ガンブレイカー', category: 'tank', defaultRole: 'ST', color: '#2563eb' },
  // Healer
  { code: 'WHM', nameJa: '白魔道士', category: 'healer', defaultRole: 'H1', color: '#16a34a' },
  { code: 'SCH', nameJa: '学者', category: 'healer', defaultRole: 'H2', color: '#15803d' },
  { code: 'AST', nameJa: '占星術師', category: 'healer', defaultRole: 'H1', color: '#16a34a' },
  { code: 'SGE', nameJa: '賢者', category: 'healer', defaultRole: 'H2', color: '#0d9488' },
  // Melee DPS
  { code: 'MNK', nameJa: 'モンク', category: 'melee', defaultRole: 'D1', color: '#dc2626' },
  { code: 'DRG', nameJa: '竜騎士', category: 'melee', defaultRole: 'D1', color: '#b91c1c' },
  { code: 'NIN', nameJa: '忍者', category: 'melee', defaultRole: 'D2', color: '#be123c' },
  { code: 'SAM', nameJa: '侍', category: 'melee', defaultRole: 'D1', color: '#dc2626' },
  { code: 'RPR', nameJa: 'リーパー', category: 'melee', defaultRole: 'D2', color: '#991b1b' },
  { code: 'VPR', nameJa: 'ヴァイパー', category: 'melee', defaultRole: 'D1', color: '#dc2626' },
  // Physical Ranged DPS
  { code: 'BRD', nameJa: '吟遊詩人', category: 'ranged', defaultRole: 'D3', color: '#e11d48' },
  { code: 'MCH', nameJa: '機工士', category: 'ranged', defaultRole: 'D3', color: '#c2410c' },
  { code: 'DNC', nameJa: '踊り子', category: 'ranged', defaultRole: 'D3', color: '#db2777' },
  // Magical Ranged DPS
  { code: 'BLM', nameJa: '黒魔道士', category: 'caster', defaultRole: 'D4', color: '#9333ea' },
  { code: 'SMN', nameJa: '召喚士', category: 'caster', defaultRole: 'D4', color: '#b91c1c' },
  { code: 'RDM', nameJa: '赤魔道士', category: 'caster', defaultRole: 'D4', color: '#dc2626' },
  { code: 'PCT', nameJa: 'ピクトマンサー', category: 'caster', defaultRole: 'D4', color: '#c026d3' },
];

export const JOB_MAP: Record<JobCode, JobDefinition> = JOBS.reduce(
  (acc, job) => {
    acc[job.code] = job;
    return acc;
  },
  {} as Record<JobCode, JobDefinition>
);

export function getJobIconUrl(code: JobCode): string {
  return `/assets/jobs/${code}.webp`;
}

export const JobBadgeIcon: React.FC<{
  code: JobCode;
  size?: number;
}> = ({ code, size = 28 }) => {
  return (
    <img
      src={getJobIconUrl(code)}
      alt={JOB_MAP[code].nameJa}
      width={size}
      height={size}
      draggable={false}
      className="shrink-0 object-contain drop-shadow"
    />
  );
};

export function getRoleTheme(role: RoleType): 'tank' | 'healer' | 'dps' {
  if (role === 'MT' || role === 'ST') return 'tank';
  if (role === 'H1' || role === 'H2') return 'healer';
  return 'dps';
}

export const RoleBadgeIcon: React.FC<{
  role: RoleType;
  label?: string;
  size?: number;
}> = ({ role, label, size = 34 }) => {
  const theme = getRoleTheme(role);
  const bgTop = theme === 'tank' ? '#2d418c' : theme === 'healer' ? '#3a6c30' : '#6e3232';
  const bgBot = theme === 'tank' ? '#17224d' : theme === 'healer' ? '#1c3817' : '#361717';
  const text = label || role;
  const uidPrefix = `rb_${role}_${theme}`;

  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className="shrink-0 drop-shadow">
      <defs>
        <linearGradient id={`${uidPrefix}_bg`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={bgTop} />
          <stop offset="100%" stopColor={bgBot} />
        </linearGradient>
        <linearGradient id={`${uidPrefix}_frame`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#f7e3b0" />
          <stop offset="35%" stopColor="#c59c57" />
          <stop offset="75%" stopColor="#8b6731" />
          <stop offset="100%" stopColor="#e3c47d" />
        </linearGradient>
        <linearGradient id={`${uidPrefix}_text`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#fff7d6" />
          <stop offset="48%" stopColor="#eec16b" />
          <stop offset="100%" stopColor="#a77226" />
        </linearGradient>
      </defs>
      {/* Outer dark bevel shadow */}
      <rect x="7" y="7" width="50" height="50" rx="11.5" fill="#120d08" />
      {/* Gold metallic frame (slimmer) */}
      <rect
        x="8.6"
        y="8.6"
        width="46.8"
        height="46.8"
        rx="10"
        fill={`url(#${uidPrefix}_bg)`}
        stroke={`url(#${uidPrefix}_frame)`}
        strokeWidth="3.2"
      />
      {/* Inner recessed dark rim */}
      <rect
        x="10.4"
        y="10.4"
        width="43.2"
        height="43.2"
        rx="8.2"
        fill="none"
        stroke="#0c0906"
        strokeOpacity="0.68"
        strokeWidth="1.4"
      />
      {/* Subtle top inner highlight */}
      <rect
        x="11.4"
        y="11.4"
        width="41.2"
        height="41.2"
        rx="7.4"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.1"
        strokeWidth="0.9"
      />
      {/* Metallic gold role lettering */}
      <text
        x="32"
        y="33"
        textAnchor="middle"
        dominantBaseline="central"
        fill={`url(#${uidPrefix}_text)`}
        stroke="#1b1207"
        strokeWidth="2.2"
        paintOrder="stroke"
        fontSize={text.length > 2 ? '16.5' : '21'}
        fontWeight="600"
        letterSpacing="0.01em"
      >
        {text}
      </text>
    </svg>
  );
};

