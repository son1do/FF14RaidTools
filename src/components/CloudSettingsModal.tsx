import React, { useState } from 'react';
import { Check, Cloud, Copy, Database, Eye, Link2, User, X } from 'lucide-react';
import {
  buildRoomShareUrl,
  getSupabaseCredentials,
  saveSupabaseCredentials,
  UserProfile,
} from '../lib/sync';
import { SyncMode } from '../types/raid';

interface CloudSettingsModalProps {
  isOpen: boolean;
  roomId: string;
  syncMode: SyncMode;
  user: UserProfile;
  onClose: () => void;
  onUpdateUser: (user: UserProfile) => void;
  onReconnect: () => void;
}

const SETUP_SQL = `create table if not exists public.raid_rooms (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz default now()
);

alter table public.raid_rooms enable row level security;

create policy "Public read/write raid_rooms"
  on public.raid_rooms
  for all
  using (true)
  with check (true);`;

export const CloudSettingsModal: React.FC<CloudSettingsModalProps> = ({
  isOpen,
  roomId,
  syncMode,
  user,
  onClose,
  onUpdateUser,
  onReconnect,
}) => {
  const existingCreds = getSupabaseCredentials();
  const [name, setName] = useState(user.name);
  const [url, setUrl] = useState(existingCreds?.url ?? '');
  const [anonKey, setAnonKey] = useState(existingCreds?.anonKey ?? '');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedViewLink, setCopiedViewLink] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  if (!isOpen) return null;

  const editShareUrl = buildRoomShareUrl(roomId, false);
  const viewShareUrl = buildRoomShareUrl(roomId, true);

  const handleCopyLink = async () => {
    await navigator.clipboard.writeText(editShareUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
  };

  const handleCopyViewLink = async () => {
    await navigator.clipboard.writeText(viewShareUrl);
    setCopiedViewLink(true);
    setTimeout(() => setCopiedViewLink(false), 1800);
  };

  const handleCopySql = async () => {
    await navigator.clipboard.writeText(SETUP_SQL);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 1800);
  };

  const handleSave = () => {
    const trimmedName = name.trim() || user.name;
    onUpdateUser({ ...user, name: trimmedName });
    if (url.trim() && anonKey.trim()) {
      saveSupabaseCredentials({ url: url.trim(), anonKey: anonKey.trim() });
    } else {
      saveSupabaseCredentials(null);
    }
    onReconnect();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Cloud className="h-5 w-5 text-amber-400" />
            <h2 className="text-base font-bold text-slate-100">共同編集 & クラウド設定</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Share Room URL */}
        <div className="mb-4 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-medium text-slate-300">
              <Link2 className="h-3.5 w-3.5 text-sky-400" />
              ルーム共有リンク（Room: <code className="text-amber-300">{roomId}</code>）
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                syncMode === 'supabase'
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-sky-500/20 text-sky-300'
              }`}
            >
              {syncMode === 'supabase' ? 'Supabase クラウド同期中' : 'ローカル同期モード'}
            </span>
          </div>
          <div className="mb-2 flex gap-2">
            <input
              type="text"
              readOnly
              value={editShareUrl}
              className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-slate-300"
            />
            <button
              type="button"
              onClick={handleCopyLink}
              className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-amber-400"
            >
              {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedLink ? 'コピー済' : '編集用コピー'}
            </button>
          </div>

          {/* Read-only Share URL */}
          <div className="mt-2.5 border-t border-slate-800 pt-2.5">
            <div className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-sky-300">
              <Eye className="h-3.5 w-3.5" />
              <span>閲覧専用リンク（野良PT募集・外部共有向け／誤編集を防止）</span>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                readOnly
                value={viewShareUrl}
                className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-slate-300"
              />
              <button
                type="button"
                onClick={handleCopyViewLink}
                className="flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-sky-400"
              >
                {copiedViewLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedViewLink ? 'コピー済' : '閲覧用コピー'}
              </button>
            </div>
          </div>
          {syncMode === 'local' && (
            <p className="mt-2 text-[11px] text-slate-400">
              現在はローカルモードです。同じブラウザの別タブでこのURLを開くとリアルタイム共同編集を体験できます。他のメンバーとネット越しに共同編集するには下のSupabase設定を入力してください。
            </p>
          )}
        </div>

        {/* User Name */}
        <div className="mb-4">
          <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-300">
            <User className="h-3.5 w-3.5 text-slate-400" />
            あなたの表示名（カーソル・参加者一覧に表示）
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 focus:border-amber-500 focus:outline-none"
          />
        </div>

        {/* Supabase Credentials */}
        <div className="mb-4 rounded-xl border border-slate-800 bg-slate-950/60 p-3">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-200">
            <Database className="h-3.5 w-3.5 text-emerald-400" />
            Supabase 接続設定（任意・空欄でローカルモード）
          </div>
          <div className="space-y-2">
            <div>
              <label className="mb-0.5 block text-[11px] text-slate-400">Project URL</label>
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://xxxxxxxxxxxx.supabase.co"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-0.5 block text-[11px] text-slate-400">Anon Public Key</label>
              <input
                type="password"
                value={anonKey}
                onChange={(e) => setAnonKey(e.target.value)}
                placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          {/* SQL snippet */}
          <div className="mt-3">
            <div className="mb-1 flex items-center justify-between text-[11px] text-slate-400">
              <span>Supabase SQL Editor で実行するテーブル作成SQL</span>
              <button
                type="button"
                onClick={handleCopySql}
                className="flex items-center gap-1 text-emerald-400 hover:text-emerald-300"
              >
                {copiedSql ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                {copiedSql ? 'コピー済' : 'SQLコピー'}
              </button>
            </div>
            <pre className="max-h-28 overflow-auto rounded-lg border border-slate-800 bg-slate-950 p-2 font-mono text-[10px] text-slate-300">
              {SETUP_SQL}
            </pre>
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 px-4 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
          >
            キャンセル
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="rounded-lg bg-amber-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
          >
            保存して接続
          </button>
        </div>
      </div>
    </div>
  );
};
