import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Bold,
  BookOpen,
  Check,
  ClipboardCopy,
  Code,
  Copy,
  Eye,
  FileText,
  Heading2,
  Image as ImageIcon,
  ImagePlus,
  Italic,
  Lightbulb,
  Link2,
  List,
  Pencil,
  Plus,
  Redo2,
  Shield,
  Sparkles,
  Strikethrough,
  Terminal,
  Trash2,
  Undo2,
  Upload,
  Wand2,
} from 'lucide-react';
import { GuideBlock, RaidContentFolder, Slide } from '../types/raid';
import { uid } from '../lib/defaults';
import { copySvgToClipboard } from '../lib/exportUtils';
import { generateRaidMacro } from '../lib/presetsAndMacro';
import { RaidCanvas } from './RaidCanvas';
import { CATEGORY_BADGE_STYLES } from './ContentFolderModal';

interface BossGuidePageProps {
  folders: RaidContentFolder[];
  folder: RaidContentFolder;
  readOnly: boolean;
  onSelectFolder: (folderId: string) => void;
  onUpdateBlocks: (blocks: GuideBlock[]) => void;
  onJumpToSlideEditor: (slideId: string) => void;
  onNotify: (msg: string) => void;
}

const noop = () => {};

/**
 * Compress/resize large uploaded raster images (max 1600px) so localStorage & Realtime sync stay fast.
 * SVGs are preserved as-is.
 */
function fileToOptimizedDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('画像の読み込みに失敗しました'));
    reader.onload = () => {
      const rawUrl = String(reader.result ?? '');
      if (file.type === 'image/svg+xml' || !file.type.startsWith('image/')) {
        resolve(rawUrl);
        return;
      }
      const img = new Image();
      img.onerror = () => resolve(rawUrl);
      img.onload = () => {
        const MAX_DIM = 1600;
        let { naturalWidth: w, naturalHeight: h } = img;
        if (w <= MAX_DIM && h <= MAX_DIM && rawUrl.length < 400_000) {
          resolve(rawUrl);
          return;
        }
        const scale = Math.min(1, MAX_DIM / Math.max(w, h));
        w = Math.max(1, Math.round(w * scale));
        h = Math.max(1, Math.round(h * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const webp = canvas.toDataURL('image/webp', 0.86);
        resolve(webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/png'));
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

async function copyImageSrcToClipboard(src: string): Promise<void> {
  if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
    throw new Error('お使いのブラウザは画像コピーに対応していません');
  }
  const img = new Image();
  img.crossOrigin = 'anonymous';
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('画像の読み込みに失敗しました（外部URLの場合はCORS制限の可能性があります）'));
    img.src = src;
  });
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth || 800;
  canvas.height = img.naturalHeight || 600;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas初期化に失敗しました');
  ctx.drawImage(img, 0, 0);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG変換に失敗しました'))), 'image/png');
  });
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
}

const COLOR_STYLES: Record<string, string> = {
  red: 'text-rose-400 font-semibold',
  yellow: 'text-amber-300 font-semibold',
  blue: 'text-sky-300 font-semibold',
  green: 'text-emerald-300 font-semibold',
};

function renderFormattedInline(text: string): React.ReactNode[] {
  const regex =
    /(\*\*[^*]+\*\*|~~[^~]+~~|`[^`]+`|\*[^*]+\*|\[(red|yellow|blue|green):[^\]]+\])/g;
  const parts = text.split(regex);
  const out: React.ReactNode[] = [];
  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i];
    if (!part) continue;
    // Skip capture group 2 (color name) right after a matched [color:...]
    if (
      (part === 'red' || part === 'yellow' || part === 'blue' || part === 'green') &&
      i > 0 &&
      parts[i - 1]?.startsWith(`[${part}:`)
    ) {
      continue;
    }
    if (part.startsWith('**') && part.endsWith('**')) {
      out.push(
        <strong key={i} className="font-extrabold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    } else if (part.startsWith('~~') && part.endsWith('~~')) {
      out.push(
        <del key={i} className="text-slate-500 line-through">
          {part.slice(2, -2)}
        </del>
      );
    } else if (part.startsWith('`') && part.endsWith('`')) {
      out.push(
        <code
          key={i}
          className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[0.9em] text-amber-200"
        >
          {part.slice(1, -1)}
        </code>
      );
    } else if (part.startsWith('*') && part.endsWith('*')) {
      out.push(
        <em key={i} className="italic text-slate-200">
          {part.slice(1, -1)}
        </em>
      );
    } else {
      const colMatch = part.match(/^\[(red|yellow|blue|green):([^\]]+)\]$/);
      if (colMatch) {
        out.push(
          <span key={i} className={COLOR_STYLES[colMatch[1]]}>
            {colMatch[2]}
          </span>
        );
      } else {
        out.push(<React.Fragment key={i}>{part}</React.Fragment>);
      }
    }
  }
  return out;
}

const FormattedTextView: React.FC<{ text: string; className?: string }> = ({
  text,
  className = 'text-sm leading-relaxed text-slate-200',
}) => {
  if (!text.trim()) {
    return <p className="text-xs text-slate-500">（テキスト未入力）</p>;
  }
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  return (
    <div className={`space-y-1 ${className}`}>
      {lines.map((line, idx) => {
        if (/^\s*[-*]\s+/.test(line)) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-400" />
              <span className="flex-1">{renderFormattedInline(line.replace(/^\s*[-*]\s+/, ''))}</span>
            </div>
          );
        }
        if (!line.trim()) {
          return <div key={idx} className="h-2" />;
        }
        return <p key={idx}>{renderFormattedInline(line)}</p>;
      })}
    </div>
  );
};

interface TextSnapshot {
  text: string;
  start: number;
  end: number;
}

const MAX_TEXT_UNDO = 100;

const RichTextBlockEditor: React.FC<{
  value: string;
  placeholder: string;
  minRows?: number;
  onChange: (next: string) => void;
}> = ({ value, placeholder, minRows = 3, onChange }) => {
  const [previewOnly, setPreviewOnly] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const undoStackRef = useRef<TextSnapshot[]>([]);
  const redoStackRef = useRef<TextSnapshot[]>([]);
  const lastTypedAtRef = useRef<number>(0);
  const isComposingRef = useRef<boolean>(false);
  const compositionSnapRef = useRef<TextSnapshot | null>(null);
  const [, setHistoryTick] = useState(0);

  const pushUndoSnapshot = (snap: TextSnapshot) => {
    const stack = undoStackRef.current;
    if (stack.length > 0 && stack[stack.length - 1].text === snap.text) return;
    undoStackRef.current = [...stack.slice(-(MAX_TEXT_UNDO - 1)), snap];
    redoStackRef.current = [];
    setHistoryTick((t) => t + 1);
  };

  const restoreSelection = (start: number, end: number) => {
    window.requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus();
      const clampedStart = Math.min(start, el.value.length);
      const clampedEnd = Math.min(end, el.value.length);
      el.setSelectionRange(clampedStart, clampedEnd);
    });
  };

  const handleUndo = () => {
    const stack = undoStackRef.current;
    if (stack.length === 0) return;
    const prev = stack[stack.length - 1];
    undoStackRef.current = stack.slice(0, -1);
    const el = textareaRef.current;
    redoStackRef.current = [
      ...redoStackRef.current.slice(-(MAX_TEXT_UNDO - 1)),
      {
        text: value,
        start: el?.selectionStart ?? value.length,
        end: el?.selectionEnd ?? value.length,
      },
    ];
    lastTypedAtRef.current = 0;
    setHistoryTick((t) => t + 1);
    onChange(prev.text);
    restoreSelection(prev.start, prev.end);
  };

  const handleRedo = () => {
    const stack = redoStackRef.current;
    if (stack.length === 0) return;
    const next = stack[stack.length - 1];
    redoStackRef.current = stack.slice(0, -1);
    const el = textareaRef.current;
    undoStackRef.current = [
      ...undoStackRef.current.slice(-(MAX_TEXT_UNDO - 1)),
      {
        text: value,
        start: el?.selectionStart ?? value.length,
        end: el?.selectionEnd ?? value.length,
      },
    ];
    lastTypedAtRef.current = 0;
    setHistoryTick((t) => t + 1);
    onChange(next.text);
    restoreSelection(next.start, next.end);
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const next = e.target.value;
    if (!isComposingRef.current) {
      const now = Date.now();
      const diffLen = Math.abs(next.length - value.length);
      const shouldPush =
        undoStackRef.current.length === 0 ||
        now - lastTypedAtRef.current > 600 ||
        diffLen > 1 ||
        next.endsWith('\n') ||
        value.endsWith('\n');
      if (shouldPush) {
        const cursor = e.target.selectionStart ?? value.length;
        const prevCursor = Math.max(0, Math.min(value.length, cursor - (next.length - value.length)));
        pushUndoSnapshot({ text: value, start: prevCursor, end: prevCursor });
      } else if (redoStackRef.current.length > 0) {
        redoStackRef.current = [];
        setHistoryTick((t) => t + 1);
      }
      lastTypedAtRef.current = now;
    }
    onChange(next);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing || isComposingRef.current) return;
    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if ((key === 'z' && e.shiftKey) || key === 'y') {
        e.preventDefault();
        handleRedo();
      } else if (key === 'b') {
        e.preventDefault();
        wrapSelection('**', '**', '太字');
      } else if (key === 'i') {
        e.preventDefault();
        wrapSelection('*', '*', '斜体');
      }
    }
  };

  const wrapSelection = (before: string, after: string, fallbackText: string) => {
    const el = textareaRef.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    pushUndoSnapshot({ text: value, start, end });
    lastTypedAtRef.current = 0;

    if (!el) {
      onChange(`${value}${before}${fallbackText}${after}`);
      return;
    }
    const selected = value.slice(start, end) || fallbackText;
    const next = `${value.slice(0, start)}${before}${selected}${after}${value.slice(end)}`;
    onChange(next);
    restoreSelection(start + before.length, start + before.length + selected.length);
  };

  const prefixLine = (prefix: string) => {
    const el = textareaRef.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    pushUndoSnapshot({ text: value, start, end });
    lastTypedAtRef.current = 0;

    if (!el) {
      onChange(`${value}\n${prefix}`);
      return;
    }
    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    const next = `${value.slice(0, lineStart)}${prefix}${value.slice(lineStart)}`;
    onChange(next);
    restoreSelection(start + prefix.length, start + prefix.length);
  };

  const canUndo = undoStackRef.current.length > 0;
  const canRedo = redoStackRef.current.length > 0;

  return (
    <div className="space-y-1.5">
      {/* Mini Rich Formatting Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-1 rounded-lg border border-slate-800/90 bg-[#0b0f17] px-1.5 py-1 pr-20">
        <div className="flex flex-wrap items-center gap-0.5">
          <button
            type="button"
            onClick={handleUndo}
            disabled={!canUndo}
            title="元に戻す (Ctrl+Z)"
            className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-white disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={!canRedo}
            title="やり直す (Ctrl+Y / Ctrl+Shift+Z)"
            className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-white disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>

          <div className="mx-1 h-3.5 w-px bg-slate-800" />

          <button
            type="button"
            onClick={() => wrapSelection('**', '**', '太字')}
            title="太字 (Ctrl+B)"
            className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <Bold className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => wrapSelection('*', '*', '斜体')}
            title="斜体 (Ctrl+I)"
            className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <Italic className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => wrapSelection('~~', '~~', '取り消し線')}
            title="取り消し線"
            className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <Strikethrough className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => wrapSelection('`', '`', 'スキル名')}
            title="ハイライトタグ"
            className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <Code className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => prefixLine('- ')}
            title="箇条書きを追加"
            className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <List className="h-3.5 w-3.5" />
          </button>

          <div className="mx-1 h-3.5 w-px bg-slate-800" />

          {/* Text color quick buttons */}
          {(
            [
              { id: 'red', label: '赤文字', dot: 'bg-rose-400' },
              { id: 'yellow', label: '黄文字', dot: 'bg-amber-300' },
              { id: 'blue', label: '青文字', dot: 'bg-sky-300' },
              { id: 'green', label: '緑文字', dot: 'bg-emerald-300' },
            ] as const
          ).map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => wrapSelection(`[${c.id}:`, ']', '強調')}
              title={c.label}
              className="flex h-6 w-6 items-center justify-center rounded hover:bg-slate-800"
            >
              <span className={`h-3 w-3 rounded-full ${c.dot}`} />
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setPreviewOnly((v) => !v)}
          className={`flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold transition ${
            previewOnly
              ? 'bg-indigo-500/25 text-indigo-200'
              : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
          }`}
        >
          {previewOnly ? <Pencil className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
          <span>{previewOnly ? '編集に戻る' : '見た目確認'}</span>
        </button>
      </div>

      {previewOnly ? (
        <div
          onClick={() => setPreviewOnly(false)}
          className="cursor-text rounded-lg border border-slate-800/80 bg-[#0b0f17]/80 p-3"
        >
          <FormattedTextView text={value} />
        </div>
      ) : (
        <>
          <textarea
            ref={textareaRef}
            value={value}
            onChange={handleTextChange}
            onKeyDown={handleKeyDown}
            onCompositionStart={(e) => {
              isComposingRef.current = true;
              compositionSnapRef.current = {
                text: value,
                start: e.currentTarget.selectionStart ?? value.length,
                end: e.currentTarget.selectionEnd ?? value.length,
              };
            }}
            onCompositionEnd={(e) => {
              isComposingRef.current = false;
              const snap = compositionSnapRef.current;
              compositionSnapRef.current = null;
              if (snap && snap.text !== e.currentTarget.value) {
                pushUndoSnapshot(snap);
                lastTypedAtRef.current = Date.now();
              }
            }}
            rows={Math.max(minRows, value.split('\n').length)}
            placeholder={placeholder}
            className="w-full resize-y rounded-lg border border-slate-800 bg-[#0b0f17] p-3 text-sm leading-relaxed text-slate-200 placeholder-slate-600 focus:border-indigo-500 focus:outline-none"
          />
          {value.trim() && /[*~`\[]|^\s*[-*]\s/m.test(value) && (
            <div className="rounded-lg border border-slate-800/60 bg-[#0b0f17]/50 px-3 py-2">
              <div className="mb-1 text-[10px] font-semibold text-slate-500">表示プレビュー</div>
              <FormattedTextView text={value} className="text-xs leading-relaxed text-slate-200" />
            </div>
          )}
        </>
      )}
    </div>
  );
};

const EmbeddedDiagramView: React.FC<{
  folder: RaidContentFolder;
  slide: Slide | undefined;
  readOnly: boolean;
  onEditSlide: (slideId: string) => void;
  onNotify: (msg: string) => void;
}> = ({ folder, slide, readOnly, onEditSlide, onNotify }) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [copied, setCopied] = useState(false);

  if (!slide) {
    return (
      <div className="rounded-xl border border-dashed border-slate-700 bg-[#0b0f17] p-6 text-center text-xs text-slate-500">
        参照先のフェーズが見つかりません（別のフェーズを選択してください）
      </div>
    );
  }

  const handleCopyImg = async () => {
    if (!svgRef.current) return;
    try {
      await copySvgToClipboard(svgRef.current, { scale: 2, transparent: false });
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
      onNotify('図表をクリップボードにコピーしました（Discord等に Ctrl+V で貼れます）');
    } catch {
      onNotify('画像コピーに失敗しました');
    }
  };

  return (
    <div className="flex flex-col items-center">
      <div className="relative w-full max-w-[560px] overflow-hidden rounded-xl border border-slate-800 bg-[#0b0f17]">
        <div className="aspect-square w-full">
          <RaidCanvas
            svgRef={svgRef}
            arena={folder.arena}
            contentName={folder.name}
            contentCategory={folder.category}
            phaseTitle={slide.title}
            objects={slide.objects}
            selectedIds={[]}
            snapToGrid={false}
            zoom={1}
            readOnly
            activeTool="select"
            lineToolStyle="arrow"
            penColor="#facc15"
            penWidth={4}
            laserStrokes={[]}
            nowMs={0}
            peers={[]}
            activeSlideId={slide.id}
            onSelectIds={noop}
            onCreateObject={noop}
            onEmitLaser={noop}
            onUpdateObject={noop}
            onBatchUpdateObjects={noop}
            onCursorMove={noop}
          />
        </div>
        <div className="flex items-center justify-between border-t border-slate-800/90 bg-[#111622] px-3 py-1.5 text-[11px]">
          <span className="truncate font-semibold text-slate-300">{slide.title}</span>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopyImg}
              className="flex items-center gap-1 rounded bg-slate-800 px-2 py-1 text-[11px] font-medium text-slate-200 transition hover:bg-slate-700"
            >
              {copied ? (
                <Check className="h-3 w-3 text-emerald-400" />
              ) : (
                <ClipboardCopy className="h-3 w-3 text-indigo-300" />
              )}
              <span>{copied ? 'コピー済' : '図をコピー'}</span>
            </button>
            {!readOnly && (
              <button
                type="button"
                onClick={() => onEditSlide(slide.id)}
                className="flex items-center gap-1 rounded bg-indigo-500/20 px-2 py-1 text-[11px] font-medium text-indigo-200 transition hover:bg-indigo-500/30"
              >
                <Pencil className="h-3 w-3" />
                <span>図を編集</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const BossGuidePage: React.FC<BossGuidePageProps> = ({
  folders,
  folder,
  readOnly,
  onSelectFolder,
  onUpdateBlocks,
  onJumpToSlideEditor,
  onNotify,
}) => {
  const blocks = folder.guideBlocks ?? [];
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedMd, setCopiedMd] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const replaceTargetIdRef = useRef<string | null>(null);
  const blocksRef = useRef(blocks);
  blocksRef.current = blocks;

  const addBlock = useCallback(
    (block: GuideBlock) => {
      onUpdateBlocks([...blocksRef.current, block]);
    },
    [onUpdateBlocks]
  );

  const updateBlock = useCallback(
    (id: string, patch: Partial<GuideBlock>) => {
      onUpdateBlocks(
        blocksRef.current.map((b) => (b.id === id ? ({ ...b, ...patch } as GuideBlock) : b))
      );
    },
    [onUpdateBlocks]
  );

  const importImageFiles = useCallback(
    async (files: File[], replaceBlockId?: string) => {
      const imageFiles = files.filter((f) => f.type.startsWith('image/'));
      if (imageFiles.length === 0) {
        onNotify('PNG / JPG / WebP / SVG などの画像ファイルを選択してください');
        return;
      }
      try {
        if (replaceBlockId) {
          const file = imageFiles[0];
          const src = await fileToOptimizedDataUrl(file);
          updateBlock(replaceBlockId, {
            src,
            name: file.name || '外部画像',
          });
          onNotify(`画像を差し替えました（${file.name || '外部画像'}）`);
          return;
        }
        const newBlocks: GuideBlock[] = [];
        for (const file of imageFiles) {
          const src = await fileToOptimizedDataUrl(file);
          newBlocks.push({
            id: uid('blk'),
            type: 'image',
            src,
            name: file.name || '貼り付け画像',
            caption: '',
          });
        }
        onUpdateBlocks([...blocksRef.current, ...newBlocks]);
        onNotify(
          newBlocks.length === 1
            ? `外部画像「${newBlocks[0].type === 'image' ? newBlocks[0].name : ''}」を追加しました`
            : `外部画像を${newBlocks.length}枚インポートしました`
        );
      } catch (err) {
        onNotify(err instanceof Error ? err.message : '画像のインポートに失敗しました');
      }
    },
    [onNotify, onUpdateBlocks, updateBlock]
  );

  // Support Ctrl+V pasting screenshots / copied images directly into the guide
  useEffect(() => {
    if (readOnly) return;
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      const imageFiles: File[] = [];
      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        if (item.kind === 'file' && item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) imageFiles.push(file);
        }
      }
      if (imageFiles.length > 0) {
        e.preventDefault();
        void importImageFiles(imageFiles);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [importImageFiles, readOnly]);

  const deleteBlock = (id: string) => {
    onUpdateBlocks(blocks.filter((b) => b.id !== id));
  };

  const moveBlock = (id: string, dir: -1 | 1) => {
    const idx = blocks.findIndex((b) => b.id === id);
    const nextIdx = idx + dir;
    if (idx === -1 || nextIdx < 0 || nextIdx >= blocks.length) return;
    const next = [...blocks];
    const [item] = next.splice(idx, 1);
    next.splice(nextIdx, 0, item);
    onUpdateBlocks(next);
  };

  const handleAutoBuildFromPhases = () => {
    const generated: GuideBlock[] = [];
    folder.slides.forEach((slide, idx) => {
      generated.push({
        id: uid('blk'),
        type: 'heading',
        text: `${idx + 1}. ${slide.title || `Phase ${idx + 1}`}`,
      });
      generated.push({
        id: uid('blk'),
        type: 'diagram',
        slideId: slide.id,
        caption: slide.notes || '',
      });
      if (slide.notes?.trim()) {
        generated.push({
          id: uid('blk'),
          type: 'text',
          text: slide.notes,
        });
      }
    });
    onUpdateBlocks([...blocks, ...generated]);
    onNotify(`全${folder.slides.length}フェーズから攻略まとめを自動生成しました`);
  };

  const handleCopyMarkdown = async () => {
    const lines: string[] = [`# [${folder.category}] ${folder.name} 攻略まとめ`, ''];
    blocks.forEach((b) => {
      if (b.type === 'heading') {
        lines.push(`## ${b.text}`, '');
      } else if (b.type === 'text') {
        lines.push(b.text, '');
      } else if (b.type === 'diagram') {
        const s = folder.slides.find((sl) => sl.id === b.slideId);
        lines.push(`> [攻略図: ${s?.title ?? '未選択'}]${b.caption ? ` ${b.caption}` : ''}`, '');
      } else if (b.type === 'image') {
        if (b.src.startsWith('http://') || b.src.startsWith('https://')) {
          lines.push(`![${b.caption || b.name || '外部図'}](${b.src})`, '');
        } else {
          lines.push(`> [外部画像: ${b.name || '画像'}]${b.caption ? ` ${b.caption}` : ''}`, '');
        }
      } else if (b.type === 'macro') {
        lines.push(`### ${b.title || 'マクロ'}`, '```', b.content, '```', '');
      } else if (b.type === 'callout') {
        const tag = b.tone === 'warn' ? '⚠ 注意' : b.tone === 'mitigation' ? '🛡 軽減' : '💡 ポイント';
        lines.push(`> **${tag}: ${b.title}**`, `> ${b.text.replace(/\n/g, '\n> ')}`, '');
      }
    });
    await navigator.clipboard.writeText(lines.join('\n'));
    setCopiedMd(true);
    window.setTimeout(() => setCopiedMd(false), 1800);
    onNotify('攻略まとめをMarkdown形式でコピーしました');
  };

  return (
    <div
      className="relative flex min-h-0 flex-1 overflow-hidden bg-[#0b0f17]"
      onDragOver={(e) => {
        if (readOnly) return;
        if (Array.from(e.dataTransfer.types).includes('Files')) {
          e.preventDefault();
          setIsDragOver(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDragOver(false);
      }}
      onDrop={(e) => {
        if (readOnly) return;
        e.preventDefault();
        setIsDragOver(false);
        const files = Array.from(e.dataTransfer.files);
        if (files.length > 0) {
          void importImageFiles(files);
        }
      }}
    >
      {/* Hidden File Inputs for External Image Import / Replace */}
      {!readOnly && (
        <>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              if (files.length > 0) void importImageFiles(files);
              e.target.value = '';
            }}
          />
          <input
            ref={replaceInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              const targetId = replaceTargetIdRef.current;
              if (files.length > 0 && targetId) {
                void importImageFiles(files, targetId);
              }
              replaceTargetIdRef.current = null;
              e.target.value = '';
            }}
          />
        </>
      )}

      {/* Drag & Drop Overlay */}
      {isDragOver && !readOnly && (
        <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center bg-indigo-950/75 backdrop-blur-xs">
          <div className="flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-indigo-400 bg-[#111622]/95 px-10 py-8 text-center shadow-2xl">
            <Upload className="h-10 w-10 text-indigo-300" />
            <p className="text-base font-bold text-white">ここに画像をドロップして攻略まとめに追加</p>
            <p className="text-xs text-slate-300">PNG / JPG / WebP / SVG 対応（複数枚同時OK）</p>
          </div>
        </div>
      )}

      {/* Left Sidebar: Quick Insert Diagrams & Blocks (Edit Mode Only) */}
      {!readOnly && (
        <aside className="flex h-full w-72 shrink-0 flex-col border-r border-slate-800/90 bg-[#111622] text-xs">
          <div className="border-b border-slate-800/90 p-3">
            <h2 className="mb-2 flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-indigo-300 uppercase">
              <Sparkles className="h-3.5 w-3.5" />
              ブロックを追加
            </h2>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => addBlock({ id: uid('blk'), type: 'heading', text: '新しいフェーズ解説' })}
                className="flex items-center gap-1.5 rounded-md border border-slate-800 bg-[#0b0f17] px-2.5 py-2 text-slate-200 transition hover:border-indigo-500/60 hover:bg-slate-800"
              >
                <Heading2 className="h-3.5 w-3.5 text-indigo-400" />
                見出し
              </button>
              <button
                type="button"
                onClick={() => addBlock({ id: uid('blk'), type: 'text', text: '' })}
                className="flex items-center gap-1.5 rounded-md border border-slate-800 bg-[#0b0f17] px-2.5 py-2 text-slate-200 transition hover:border-indigo-500/60 hover:bg-slate-800"
              >
                <FileText className="h-3.5 w-3.5 text-slate-300" />
                解説文
              </button>
              <button
                type="button"
                onClick={() =>
                  addBlock({
                    id: uid('blk'),
                    type: 'macro',
                    title: '散開マクロ',
                    content: folder.slides[0]
                      ? generateRaidMacro(folder.slides[0].title, folder.slides[0].objects)
                      : '/p ',
                  })
                }
                className="flex items-center gap-1.5 rounded-md border border-slate-800 bg-[#0b0f17] px-2.5 py-2 text-slate-200 transition hover:border-indigo-500/60 hover:bg-slate-800"
              >
                <Terminal className="h-3.5 w-3.5 text-emerald-400" />
                FF14マクロ
              </button>
              <button
                type="button"
                onClick={() =>
                  addBlock({
                    id: uid('blk'),
                    type: 'callout',
                    tone: 'tip',
                    title: '重要ポイント',
                    text: '',
                  })
                }
                className="flex items-center gap-1.5 rounded-md border border-slate-800 bg-[#0b0f17] px-2.5 py-2 text-slate-200 transition hover:border-indigo-500/60 hover:bg-slate-800"
              >
                <Lightbulb className="h-3.5 w-3.5 text-amber-400" />
                ポイント枠
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1.5 rounded-md border border-sky-500/40 bg-sky-500/10 px-2.5 py-2 font-medium text-sky-200 transition hover:border-sky-400 hover:bg-sky-500/20"
              >
                <ImagePlus className="h-3.5 w-3.5 text-sky-400" />
                外部画像
              </button>
              <button
                type="button"
                onClick={() =>
                  addBlock({
                    id: uid('blk'),
                    type: 'image',
                    src: '',
                    name: '外部画像',
                    caption: '',
                  })
                }
                className="flex items-center gap-1.5 rounded-md border border-slate-800 bg-[#0b0f17] px-2.5 py-2 text-slate-200 transition hover:border-sky-500/60 hover:bg-slate-800"
              >
                <Link2 className="h-3.5 w-3.5 text-sky-400" />
                画像URL
              </button>
            </div>
            <p className="mt-2 text-[10px] leading-relaxed text-slate-500">
              ※ PCからのドラッグ＆ドロップや、スクショの <kbd className="rounded bg-slate-800 px-1 py-0.5 font-mono text-slate-300">Ctrl+V</kbd> 直接貼り付けにも対応
            </p>
          </div>

          {/* Instant Diagram Embed Palette */}
          <div className="flex flex-1 flex-col overflow-hidden p-3">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-amber-300 uppercase">
                <ImageIcon className="h-3.5 w-3.5" />
                作った図表をすぐ貼る
              </h2>
              <span className="text-[10px] text-slate-500">{folder.slides.length}枚</span>
            </div>
            <p className="mb-2 text-[10px] text-slate-400">
              クリックすると、そのフェーズの攻略図をページ末尾に即埋め込みます（図を編集すると自動連動）。
            </p>
            <div className="flex-1 space-y-1.5 overflow-y-auto pr-1">
              {folder.slides.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() =>
                    addBlock({
                      id: uid('blk'),
                      type: 'diagram',
                      slideId: slide.id,
                      caption: slide.notes || '',
                    })
                  }
                  className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#0b0f17] px-2.5 py-2 text-left transition hover:border-amber-500/60 hover:bg-slate-800/70"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                        #{idx + 1}
                      </span>
                      <span className="truncate font-semibold text-slate-100">
                        {slide.title || `Phase ${idx + 1}`}
                      </span>
                    </div>
                    {slide.notes && (
                      <p className="mt-0.5 truncate text-[10px] text-slate-400">{slide.notes}</p>
                    )}
                  </div>
                  <Plus className="h-4 w-4 shrink-0 text-amber-400" />
                </button>
              ))}
            </div>

            <div className="mt-3 space-y-1.5 border-t border-slate-800 pt-3">
              <button
                type="button"
                onClick={handleAutoBuildFromPhases}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-indigo-500 py-2 text-xs font-bold text-white transition hover:bg-indigo-400"
              >
                <Wand2 className="h-3.5 w-3.5" />
                全フェーズから自動生成
              </button>
              <button
                type="button"
                onClick={handleCopyMarkdown}
                disabled={blocks.length === 0}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700 disabled:opacity-40"
              >
                {copiedMd ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedMd ? 'Markdownコピー済' : 'Markdownで全文コピー'}</span>
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* Main Article Area */}
      <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
        <div className="mx-auto max-w-3xl">
          {/* Folder Header & Quick Switch */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800/90 bg-[#111622] px-5 py-4">
            <div>
              <div className="flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-indigo-400" />
                <span
                  className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                    CATEGORY_BADGE_STYLES[folder.category]
                  }`}
                >
                  {folder.category}
                </span>
                <h1 className="text-lg font-extrabold text-slate-100">{folder.name} 攻略まとめ</h1>
              </div>
              <p className="mt-1 text-xs text-slate-400">
                登録フェーズ数: {folder.slides.length} ／ ブロック数: {blocks.length}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {folders.length > 1 && (
                <select
                  value={folder.id}
                  onChange={(e) => onSelectFolder(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-[#0b0f17] px-2.5 py-1.5 text-xs font-medium text-slate-200 focus:border-indigo-500 focus:outline-none"
                >
                  {folders.map((f) => (
                    <option key={f.id} value={f.id}>
                      [{f.category}] {f.name}
                    </option>
                  ))}
                </select>
              )}
              {readOnly && blocks.length > 0 && (
                <button
                  type="button"
                  onClick={handleCopyMarkdown}
                  className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-700"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>Markdownコピー</span>
                </button>
              )}
            </div>
          </div>

          {/* Empty State */}
          {blocks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-800 bg-[#111622]/60 p-10 text-center">
              <BookOpen className="mx-auto mb-3 h-10 w-10 text-slate-600" />
              <p className="text-sm font-bold text-slate-200">まだ攻略まとめページが空です</p>
              <p className="mt-1 text-xs text-slate-400">
                {readOnly
                  ? '編集者が攻略記事を作成するとここに表示されます。'
                  : '左の「作った図表をすぐ貼る」から図を差し込むか、下のボタンで全フェーズから一瞬で雛形を作成できます。'}
              </p>
              {!readOnly && (
                <button
                  type="button"
                  onClick={handleAutoBuildFromPhases}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-500 px-4 py-2 text-xs font-bold text-white transition hover:bg-indigo-400"
                >
                  <Wand2 className="h-4 w-4" />
                  全フェーズ（{folder.slides.length}枚）から自動生成する
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {blocks.map((block, idx) => (
                <div
                  key={block.id}
                  className={`group relative rounded-2xl border transition ${
                    readOnly
                      ? 'border-transparent bg-transparent'
                      : 'border-slate-800/80 bg-[#111622]/85 p-4 hover:border-slate-700'
                  }`}
                >
                  {/* Block Reorder / Delete Controls */}
                  {!readOnly && (
                    <div className="absolute top-2.5 right-2.5 flex items-center gap-0.5 rounded-lg border border-slate-800 bg-[#0b0f17]/95 p-0.5 opacity-0 transition group-hover:opacity-100">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveBlock(block.id, -1)}
                        title="上へ移動"
                        className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-25"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === blocks.length - 1}
                        onClick={() => moveBlock(block.id, 1)}
                        title="下へ移動"
                        className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-25"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteBlock(block.id)}
                        title="ブロックを削除"
                        className="rounded p-1 text-red-400 hover:bg-red-500/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  {/* HEADING BLOCK */}
                  {block.type === 'heading' &&
                    (readOnly ? (
                      <h2 className="border-b border-slate-800 pb-2 text-lg font-extrabold text-indigo-200">
                        {block.text}
                      </h2>
                    ) : (
                      <input
                        type="text"
                        value={block.text}
                        onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                        placeholder="見出しを入力（例: ■ フェーズ1：開幕散開）"
                        className="w-full border-b border-slate-800 bg-transparent pb-1.5 pr-20 text-base font-extrabold text-indigo-200 placeholder-slate-600 focus:border-indigo-500 focus:outline-none"
                      />
                    ))}

                  {/* TEXT BLOCK */}
                  {block.type === 'text' &&
                    (readOnly ? (
                      <FormattedTextView text={block.text} />
                    ) : (
                      <RichTextBlockEditor
                        value={block.text}
                        minRows={3}
                        placeholder="ギミックの処理法・ロール別の動き・注意点などを自由に記入（文字を選択して上のボタンで太字・取り消し線・色付け可能）..."
                        onChange={(next) => updateBlock(block.id, { text: next })}
                      />
                    ))}

                  {/* EMBEDDED DIAGRAM BLOCK */}
                  {block.type === 'diagram' && (() => {
                    const targetSlide = folder.slides.find((s) => s.id === block.slideId);
                    return (
                      <div className="space-y-2.5">
                        {!readOnly && (
                          <div className="flex flex-wrap items-center gap-2 pr-20">
                            <span className="text-[11px] font-semibold text-amber-300">
                              埋め込み図表:
                            </span>
                            <select
                              value={block.slideId}
                              onChange={(e) =>
                                updateBlock(block.id, { slideId: e.target.value })
                              }
                              className="rounded-md border border-slate-700 bg-[#0b0f17] px-2 py-1 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
                            >
                              {folder.slides.map((s, sIdx) => (
                                <option key={s.id} value={s.id}>
                                  #{sIdx + 1} {s.title || `Phase ${sIdx + 1}`}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                        <EmbeddedDiagramView
                          folder={folder}
                          slide={targetSlide}
                          readOnly={readOnly}
                          onEditSlide={onJumpToSlideEditor}
                          onNotify={onNotify}
                        />
                        {readOnly ? (
                          block.caption && (
                            <p className="text-center text-xs text-slate-400">{block.caption}</p>
                          )
                        ) : (
                          <input
                            type="text"
                            value={block.caption}
                            onChange={(e) => updateBlock(block.id, { caption: e.target.value })}
                            placeholder="図のキャプション・一言解説（任意）"
                            className="w-full rounded-md border border-slate-800 bg-[#0b0f17] px-3 py-1.5 text-center text-xs text-slate-300 placeholder-slate-600 focus:border-indigo-500 focus:outline-none"
                          />
                        )}
                      </div>
                    );
                  })()}

                  {/* EXTERNAL IMPORTED IMAGE BLOCK */}
                  {block.type === 'image' && (() => {
                    const widthPct = Math.min(100, Math.max(25, block.widthPercent ?? 85));
                    return (
                    <div className="space-y-2.5">
                      {!readOnly && (
                        <div className="flex flex-wrap items-center gap-2 pr-20">
                          <span className="flex items-center gap-1 text-[11px] font-semibold text-sky-300">
                            <ImagePlus className="h-3.5 w-3.5" />
                            外部画像:
                          </span>
                          <input
                            type="text"
                            value={block.name}
                            onChange={(e) => updateBlock(block.id, { name: e.target.value })}
                            placeholder="図のタイトル"
                            className="w-36 rounded-md border border-slate-800 bg-[#0b0f17] px-2 py-0.5 text-xs text-slate-200 focus:border-sky-500 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              replaceTargetIdRef.current = block.id;
                              replaceInputRef.current?.click();
                            }}
                            className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] text-slate-200 transition hover:bg-slate-700"
                          >
                            <Upload className="h-3 w-3 text-sky-400" />
                            <span>変更</span>
                          </button>

                          {block.src && (
                            <div className="flex items-center gap-1.5 rounded-md border border-slate-800 bg-[#0b0f17] px-2 py-0.5">
                              <span className="text-[10px] text-slate-400">サイズ</span>
                              {(
                                [
                                  { label: '小', val: 40 },
                                  { label: '中', val: 70 },
                                  { label: '大', val: 100 },
                                ] as const
                              ).map((preset) => (
                                <button
                                  key={preset.label}
                                  type="button"
                                  onClick={() =>
                                    updateBlock(block.id, { widthPercent: preset.val })
                                  }
                                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold transition ${
                                    widthPct === preset.val
                                      ? 'bg-sky-500/25 text-sky-200'
                                      : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                                  }`}
                                >
                                  {preset.label}
                                </button>
                              ))}
                              <input
                                type="range"
                                min={25}
                                max={100}
                                step={5}
                                value={widthPct}
                                onChange={(e) =>
                                  updateBlock(block.id, { widthPercent: Number(e.target.value) })
                                }
                                title={`表示幅: ${widthPct}%`}
                                className="h-1.5 w-16 cursor-pointer accent-sky-400"
                              />
                              <span className="w-7 text-right font-mono text-[10px] text-slate-300">
                                {widthPct}%
                              </span>
                            </div>
                          )}
                        </div>
                      )}

                      {block.src ? (
                        <div className="flex flex-col items-center">
                          <div
                            style={{ width: `${widthPct}%` }}
                            className="max-w-full overflow-hidden rounded-xl border border-slate-800 bg-[#0b0f17] transition-[width] duration-150"
                          >
                            <div className="flex items-center justify-center bg-[#090d14] p-2">
                              <img
                                src={block.src}
                                alt={block.caption || block.name || '外部画像'}
                                className="h-auto w-full rounded object-contain"
                              />
                            </div>
                            <div className="flex items-center justify-between border-t border-slate-800/90 bg-[#111622] px-3 py-1.5 text-[11px]">
                              <span className="truncate font-semibold text-slate-300">
                                {block.name || '外部画像'}
                              </span>
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await copyImageSrcToClipboard(block.src);
                                    setCopiedId(block.id);
                                    window.setTimeout(() => setCopiedId(null), 1600);
                                    onNotify('画像をクリップボードにコピーしました');
                                  } catch (err) {
                                    onNotify(
                                      err instanceof Error ? err.message : '画像コピーに失敗しました'
                                    );
                                  }
                                }}
                                className="flex shrink-0 items-center gap-1 rounded bg-slate-800 px-2 py-1 text-[11px] font-medium text-slate-200 transition hover:bg-slate-700"
                              >
                                {copiedId === block.id ? (
                                  <Check className="h-3 w-3 text-emerald-400" />
                                ) : (
                                  <ClipboardCopy className="h-3 w-3 text-sky-300" />
                                )}
                                <span>{copiedId === block.id ? 'コピー済' : '図をコピー'}</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : !readOnly ? (
                        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-slate-700 bg-[#0b0f17] p-6 text-center">
                          <Upload className="h-7 w-7 text-sky-400/80" />
                          <div className="space-y-1">
                            <p className="text-xs font-semibold text-slate-200">
                              画像ファイルを選ぶか、画像URLを貼り付けてください
                            </p>
                            <p className="text-[11px] text-slate-500">
                              PNG / JPG / WebP / SVG 対応（ドラッグ＆ドロップ・Ctrl+Vも可）
                            </p>
                          </div>
                          <div className="flex w-full max-w-md items-center gap-2">
                            <input
                              type="url"
                              value={block.src}
                              onChange={(e) => updateBlock(block.id, { src: e.target.value })}
                              placeholder="https://example.com/diagram.png"
                              className="flex-1 rounded-md border border-slate-700 bg-[#111622] px-2.5 py-1.5 text-xs text-slate-200 placeholder-slate-600 focus:border-sky-500 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                replaceTargetIdRef.current = block.id;
                                replaceInputRef.current?.click();
                              }}
                              className="shrink-0 rounded-md bg-sky-500 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-sky-400"
                            >
                              ファイルから選ぶ
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="rounded-xl border border-dashed border-slate-800 p-4 text-center text-xs text-slate-500">
                          （画像未設定）
                        </div>
                      )}

                      {readOnly ? (
                        block.caption && (
                          <p className="text-center text-xs text-slate-400">{block.caption}</p>
                        )
                      ) : (
                        <input
                          type="text"
                          value={block.caption}
                          onChange={(e) => updateBlock(block.id, { caption: e.target.value })}
                          placeholder="図のキャプション・一言解説（任意）"
                          className="w-full rounded-md border border-slate-800 bg-[#0b0f17] px-3 py-1.5 text-center text-xs text-slate-300 placeholder-slate-600 focus:border-sky-500 focus:outline-none"
                        />
                      )}
                    </div>
                    );
                  })()}

                  {/* MACRO BLOCK */}
                  {block.type === 'macro' && (() => {
                    const lineCount = block.content ? block.content.split('\n').length : 0;
                    const overLimit = lineCount > 15;
                    return (
                      <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-3">
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 pr-16">
                          <div className="flex items-center gap-2">
                            <Terminal className="h-4 w-4 text-emerald-400" />
                            {readOnly ? (
                              <span className="text-xs font-bold text-slate-200">
                                {block.title || 'FF14 マクロ'}
                              </span>
                            ) : (
                              <input
                                type="text"
                                value={block.title}
                                onChange={(e) => updateBlock(block.id, { title: e.target.value })}
                                placeholder="マクロ名"
                                className="rounded border border-slate-800 bg-[#111622] px-2 py-0.5 text-xs font-bold text-slate-200 focus:border-indigo-500 focus:outline-none"
                              />
                            )}
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                                overLimit
                                  ? 'bg-red-500/20 text-red-300'
                                  : 'bg-slate-800 text-slate-400'
                              }`}
                            >
                              {lineCount} / 15行
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              await navigator.clipboard.writeText(block.content);
                              setCopiedId(block.id);
                              window.setTimeout(() => setCopiedId(null), 1600);
                              onNotify('マクロをクリップボードにコピーしました');
                            }}
                            className="flex items-center gap-1 rounded-md bg-emerald-500/20 px-2.5 py-1 text-[11px] font-bold text-emerald-300 transition hover:bg-emerald-500/30"
                          >
                            {copiedId === block.id ? (
                              <Check className="h-3 w-3" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            <span>{copiedId === block.id ? 'コピー済' : 'マクロコピー'}</span>
                          </button>
                        </div>
                        {readOnly ? (
                          <pre className="overflow-x-auto font-mono text-xs leading-relaxed text-slate-200">
                            {block.content}
                          </pre>
                        ) : (
                          <textarea
                            value={block.content}
                            onChange={(e) => updateBlock(block.id, { content: e.target.value })}
                            rows={Math.min(16, Math.max(4, lineCount + 1))}
                            className="w-full resize-y rounded-lg border border-slate-800 bg-[#111622] p-2.5 font-mono text-xs leading-relaxed text-slate-100 focus:border-emerald-500 focus:outline-none"
                          />
                        )}
                      </div>
                    );
                  })()}

                  {/* CALLOUT BLOCK (Tip / Warning / Mitigation) */}
                  {block.type === 'callout' && (() => {
                    const styles = {
                      tip: {
                        wrap: 'border-amber-500/40 bg-amber-500/10',
                        title: 'text-amber-300',
                        icon: Lightbulb,
                      },
                      warn: {
                        wrap: 'border-red-500/40 bg-red-500/10',
                        title: 'text-red-300',
                        icon: AlertTriangle,
                      },
                      mitigation: {
                        wrap: 'border-sky-500/40 bg-sky-500/10',
                        title: 'text-sky-300',
                        icon: Shield,
                      },
                    }[block.tone];
                    const Icon = styles.icon;

                    return (
                      <div className={`rounded-xl border p-3.5 ${styles.wrap}`}>
                        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 pr-16">
                          <div className="flex items-center gap-2">
                            <Icon className={`h-4 w-4 shrink-0 ${styles.title}`} />
                            {readOnly ? (
                              <span className={`text-xs font-bold ${styles.title}`}>
                                {block.title}
                              </span>
                            ) : (
                              <input
                                type="text"
                                value={block.title}
                                onChange={(e) => updateBlock(block.id, { title: e.target.value })}
                                className={`bg-transparent text-xs font-bold focus:outline-none ${styles.title}`}
                              />
                            )}
                          </div>
                          {!readOnly && (
                            <div className="flex items-center gap-1">
                              {(
                                [
                                  { id: 'tip', label: 'ポイント' },
                                  { id: 'warn', label: '注意' },
                                  { id: 'mitigation', label: '軽減' },
                                ] as const
                              ).map((t) => (
                                <button
                                  key={t.id}
                                  type="button"
                                  onClick={() => updateBlock(block.id, { tone: t.id })}
                                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                    block.tone === t.id
                                      ? 'bg-slate-900 text-white'
                                      : 'text-slate-400 hover:text-white'
                                  }`}
                                >
                                  {t.label}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                        {readOnly ? (
                          <FormattedTextView
                            text={block.text}
                            className="text-xs leading-relaxed text-slate-200"
                          />
                        ) : (
                          <RichTextBlockEditor
                            value={block.text}
                            minRows={2}
                            placeholder="ポイント・ワイプ注意点・軽減メモを記入..."
                            onChange={(next) => updateBlock(block.id, { text: next })}
                          />
                        )}
                      </div>
                    );
                  })()}
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
