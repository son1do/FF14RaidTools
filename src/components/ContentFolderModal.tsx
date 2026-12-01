import React, { useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Folder,
  FolderOpen,
  FolderPlus,
  Pencil,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ContentCategory, RaidContentFolder } from '../types/raid';

interface ContentFolderModalProps {
  isOpen: boolean;
  folders: RaidContentFolder[];
  activeFolderId: string;
  onClose: () => void;
  onSelectFolder: (folderId: string) => void;
  onAddFolder: (name: string, category: ContentCategory) => void;
  onUpdateFolder: (folderId: string, patch: { name?: string; category?: ContentCategory }) => void;
  onDuplicateFolder: (folderId: string) => void;
  onDeleteFolder: (folderId: string) => void;
  onExportFolder: (folder: RaidContentFolder) => void;
  onImportFolderFile: (file: File) => void;
}

const CATEGORIES: ContentCategory[] = ['零式', '絶', '極', 'その他'];

export const CATEGORY_BADGE_STYLES: Record<ContentCategory, string> = {
  零式: 'bg-indigo-500/20 text-indigo-300 ring-1 ring-indigo-500/40',
  絶: 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40',
  極: 'bg-sky-500/20 text-sky-300 ring-1 ring-sky-500/40',
  その他: 'bg-slate-700/60 text-slate-300 ring-1 ring-slate-600/50',
};

export const ContentFolderModal: React.FC<ContentFolderModalProps> = ({
  isOpen,
  folders,
  activeFolderId,
  onClose,
  onSelectFolder,
  onAddFolder,
  onUpdateFolder,
  onDuplicateFolder,
  onDeleteFolder,
  onExportFolder,
  onImportFolderFile,
}) => {
  const [filterCat, setFilterCat] = useState<'all' | ContentCategory>('all');
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<ContentCategory>('零式');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [editingCat, setEditingCat] = useState<ContentCategory>('零式');
  const importRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const visibleFolders =
    filterCat === 'all' ? folders : folders.filter((f) => f.category === filterCat);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim() || `コンテンツ ${folders.length + 1}`;
    onAddFolder(trimmed, newCategory);
    setNewName('');
  };

  const startEdit = (folder: RaidContentFolder) => {
    setEditingId(folder.id);
    setEditingName(folder.name);
    setEditingCat(folder.category);
  };

  const commitEdit = () => {
    if (!editingId) return;
    onUpdateFolder(editingId, {
      name: editingName.trim() || '無題コンテンツ',
      category: editingCat,
    });
    setEditingId(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
      <div className="flex max-h-[84vh] w-full max-w-2xl flex-col rounded-2xl border border-slate-800 bg-[#111622] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <FolderOpen className="h-5 w-5 text-indigo-400" />
            <div>
              <h2 className="text-sm font-bold text-slate-100">コンテンツフォルダ管理</h2>
              <p className="text-[11px] text-slate-400">
                コンテンツごとに独立したアリーナ設定と複数フェーズ（Phase 1〜）を保存・切替できます
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Create New Folder Bar */}
        <form
          onSubmit={handleCreate}
          className="flex flex-wrap items-center gap-2 border-b border-slate-800/80 bg-[#0d111a] px-5 py-3"
        >
          <select
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value as ContentCategory)}
            className="rounded-lg border border-slate-700 bg-[#0b0f17] px-2.5 py-1.5 text-xs font-semibold text-slate-200 focus:border-indigo-500 focus:outline-none"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="新しいコンテンツ名（例: アルカディア零式 2層、絶エデン）"
            className="min-w-[200px] flex-1 rounded-lg border border-slate-700 bg-[#0b0f17] px-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
          <button
            type="submit"
            className="flex items-center gap-1.5 rounded-lg bg-indigo-500 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-indigo-400"
          >
            <FolderPlus className="h-3.5 w-3.5" />
            フォルダ作成
          </button>
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            title="単体フォルダJSONを読み込んで追加"
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs text-slate-200 transition hover:bg-slate-700"
          >
            <Upload className="h-3.5 w-3.5 text-amber-400" />
            JSON追加
          </button>
          <input
            ref={importRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onImportFolderFile(file);
              e.target.value = '';
            }}
            className="hidden"
          />
        </form>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1.5 border-b border-slate-800/60 px-5 py-2">
          <button
            type="button"
            onClick={() => setFilterCat('all')}
            className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
              filterCat === 'all'
                ? 'bg-slate-700 text-white'
                : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
            }`}
          >
            すべて ({folders.length})
          </button>
          {CATEGORIES.map((cat) => {
            const count = folders.filter((f) => f.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setFilterCat(cat)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                  filterCat === cat
                    ? 'bg-slate-700 text-white'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                }`}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>

        {/* Folder List */}
        <div className="flex-1 space-y-2 overflow-y-auto p-4">
          {visibleFolders.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-800 p-8 text-center text-xs text-slate-500">
              このカテゴリのフォルダはまだありません
            </div>
          ) : (
            visibleFolders.map((folder) => {
              const isActive = folder.id === activeFolderId;
              const isEditing = editingId === folder.id;

              return (
                <div
                  key={folder.id}
                  onClick={() => {
                    if (!isEditing) {
                      onSelectFolder(folder.id);
                      onClose();
                    }
                  }}
                  className={`group flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition ${
                    isActive
                      ? 'border-indigo-500 bg-indigo-500/12 shadow-sm'
                      : 'border-slate-800 bg-[#0b0f17] hover:border-slate-700 hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    {isActive ? (
                      <FolderOpen className="h-5 w-5 shrink-0 text-indigo-400" />
                    ) : (
                      <Folder className="h-5 w-5 shrink-0 text-slate-500" />
                    )}

                    {isEditing ? (
                      <div
                        className="flex flex-1 items-center gap-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <select
                          value={editingCat}
                          onChange={(e) => setEditingCat(e.target.value as ContentCategory)}
                          className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-200"
                        >
                          {CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitEdit();
                            if (e.key === 'Escape') setEditingId(null);
                          }}
                          autoFocus
                          className="flex-1 rounded border border-indigo-500 bg-slate-900 px-2 py-1 text-xs text-white focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={commitEdit}
                          className="rounded bg-indigo-500 p-1 text-white hover:bg-indigo-400"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              CATEGORY_BADGE_STYLES[folder.category]
                            }`}
                          >
                            {folder.category}
                          </span>
                          <span className="truncate text-sm font-semibold text-slate-100">
                            {folder.name}
                          </span>
                          {isActive && (
                            <span className="rounded-full bg-indigo-500/25 px-2 py-0.5 text-[10px] font-semibold text-indigo-200">
                              編集中
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-400">
                          <span>{folder.slides.length} フェーズ</span>
                          <span>•</span>
                          <span>
                            {folder.arena.shape === 'circle' ? '円形アリーナ' : '正方形アリーナ'}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Folder Actions */}
                  {!isEditing && (
                    <div
                      className="flex shrink-0 items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => startEdit(folder)}
                        title="名前・カテゴリ変更"
                        className="rounded p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onExportFolder(folder)}
                        title="このフォルダだけJSON保存"
                        className="rounded p-1.5 text-slate-400 hover:bg-slate-800 hover:text-emerald-300"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDuplicateFolder(folder.id)}
                        title="フォルダを複製"
                        className="rounded p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      {folders.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onDeleteFolder(folder.id)}
                          title="フォルダを削除"
                          className="rounded p-1.5 text-red-400 hover:bg-red-500/20"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
