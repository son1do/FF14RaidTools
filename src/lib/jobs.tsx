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

