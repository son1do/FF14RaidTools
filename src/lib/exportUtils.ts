import { CANVAS_SIZE, RaidContentFolder, RaidProject } from '../types/raid';
import { createDefaultArena, createDefaultSlide, normalizeProject, uid } from './defaults';

async function inlineSvgImages(svgClone: SVGSVGElement): Promise<void> {
  const images = Array.from(svgClone.querySelectorAll('image'));
  await Promise.all(
    images.map(async (imgEl) => {
      const href = imgEl.getAttribute('href') || imgEl.getAttribute('xlink:href');
      if (!href || href.startsWith('data:')) return;
      try {
        const res = await fetch(href);
        const blob = await res.blob();
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
        imgEl.setAttribute('href', dataUrl);
      } catch {
        // leave original href if fetch fails
      }
    })
  );
}

export async function renderSvgToPngBlob(
  svgElement: SVGSVGElement,
  options?: { scale?: number; transparent?: boolean }
): Promise<Blob> {
  const scale = options?.scale ?? 2;
  const transparent = options?.transparent ?? false;
  const clone = svgElement.cloneNode(true) as SVGSVGElement;

  // Remove interactive overlays (selection handles, remote cursors) marked with data-export-ignore
  clone.querySelectorAll('[data-export-ignore="true"]').forEach((el) => el.remove());

  // Inline local /assets/jobs/*.png images as Data URLs for reliable canvas export
  await inlineSvgImages(clone);

  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(CANVAS_SIZE));
  clone.setAttribute('height', String(CANVAS_SIZE));

  const serializer = new XMLSerializer();
  const svgString = serializer.serializeToString(clone);
  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = (e) => reject(e);
      image.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = CANVAS_SIZE * scale;
    canvas.height = CANVAS_SIZE * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');

    if (!transparent) {
      ctx.fillStyle = '#0b0f17';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, CANVAS_SIZE, CANVAS_SIZE);

    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png')
    );
    if (!pngBlob) throw new Error('PNGデータの生成に失敗しました');
    return pngBlob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function exportSvgToPng(
  svgElement: SVGSVGElement,
  filename: string,
  options?: { scale?: number; transparent?: boolean }
): Promise<void> {
  const pngBlob = await renderSvgToPngBlob(svgElement, options);
  const pngUrl = URL.createObjectURL(pngBlob);
  try {
    const a = document.createElement('a');
    a.href = pngUrl;
    a.download = filename.endsWith('.png') ? filename : `${filename}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } finally {
    URL.revokeObjectURL(pngUrl);
  }
}

export async function copySvgToClipboard(
  svgElement: SVGSVGElement,
  options?: { scale?: number; transparent?: boolean }
): Promise<void> {
  if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
    throw new Error('このブラウザは画像のクリップボードコピーに対応していません');
  }
  const pngBlob = await renderSvgToPngBlob(svgElement, options);
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
}

function wrapJapaneseText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 3
): string[] {
  if (!text.trim()) return [];
  const lines: string[] = [];
  let current = '';
  for (const ch of text.trim()) {
    if (ch === '\n') {
      lines.push(current);
      current = '';
      if (lines.length >= maxLines) break;
      continue;
    }
    const test = current + ch;
    if (ctx.measureText(test).width > maxWidth && current.length > 0) {
      lines.push(current);
      current = ch;
      if (lines.length >= maxLines) break;
    } else {
      current = test;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

export async function composeSheetPngBlob(
  folder: RaidContentFolder,
  svgElements: (SVGSVGElement | null)[],
  columns: 2 | 3 = 2
): Promise<Blob> {
  const slides = folder.slides;
  const cols = Math.min(columns, Math.max(1, slides.length));
  const rows = Math.ceil(slides.length / cols);

  const padding = 32;
  const gap = 24;
  const headerHeight = 76;
  const footerHeight = 36;
  const cardImgSize = cols === 3 ? 460 : 560;
  const cardHeaderH = 42;
  const cardNotesH = 74;
  const cardW = cardImgSize + 24;
  const cardH = cardHeaderH + cardImgSize + cardNotesH + 16;

  const totalW = padding * 2 + cols * cardW + (cols - 1) * gap;
  const totalH = padding * 2 + headerHeight + rows * cardH + (rows - 1) * gap + footerHeight;

  // Pre-render each slide SVG to an Image
  const slideImages = await Promise.all(
    slides.map(async (_, idx) => {
      const svgEl = svgElements[idx];
      if (!svgEl) return null;
      const blob = await renderSvgToPngBlob(svgEl, { scale: 1.5, transparent: false });
      const url = URL.createObjectURL(blob);
      try {
        return await new Promise<HTMLImageElement>((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = reject;
          img.src = url;
        });
      } finally {
        URL.revokeObjectURL(url);
      }
    })
  );

  const canvas = document.createElement('canvas');
  canvas.width = totalW;
  canvas.height = totalH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  // Background
  ctx.fillStyle = '#0b0f17';
  ctx.fillRect(0, 0, totalW, totalH);

  // Header Banner
  ctx.fillStyle = '#111622';
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(padding, padding, totalW - padding * 2, headerHeight - 12, 14);
  ctx.fill();
  ctx.stroke();

  // Category Badge
  const catColors: Record<string, { bg: string; text: string }> = {
    零式: { bg: '#4f46e5', text: '#eef2ff' },
    絶: { bg: '#d97706', text: '#fffbeb' },
    極: { bg: '#0284c7', text: '#f0f9ff' },
    その他: { bg: '#475569', text: '#f8fafc' },
  };
  const cc = catColors[folder.category] ?? catColors['零式'];
  ctx.fillStyle = cc.bg;
  ctx.beginPath();
  ctx.roundRect(padding + 18, padding + 16, 62, 30, 8);
  ctx.fill();
  ctx.fillStyle = cc.text;
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(folder.category, padding + 49, padding + 31);

  // Folder Title
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(folder.name, padding + 96, padding + 32);

  // Phase count subtitle
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 15px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`全 ${slides.length} フェーズ`, totalW - padding - 20, padding + 32);

  // Draw each slide card
  slides.forEach((slide, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = padding + col * (cardW + gap);
    const y = padding + headerHeight + row * (cardH + gap);

    // Card Container
    ctx.fillStyle = '#111622';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, cardW, cardH, 14);
    ctx.fill();
    ctx.stroke();

    // Phase number pill
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(x + 12, y + 10, 38, 24, 6);
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`#${idx + 1}`, x + 31, y + 22);

    // Phase Title
    ctx.fillStyle = '#f1f5f9';
    ctx.font = 'bold 17px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(slide.title || `Phase ${idx + 1}`, x + 60, y + 22, cardW - 76);

    // Canvas Image
    const img = slideImages[idx];
    if (img) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x + 12, y + cardHeaderH, cardImgSize, cardImgSize, 10);
      ctx.clip();
      ctx.drawImage(img, x + 12, y + cardHeaderH, cardImgSize, cardImgSize);
      ctx.restore();
    }

    // Notes area
    const notesTop = y + cardHeaderH + cardImgSize + 12;
    ctx.fillStyle = '#0b0f17';
    ctx.beginPath();
    ctx.roundRect(x + 12, notesTop, cardImgSize, cardNotesH - 8, 8);
    ctx.fill();

    ctx.fillStyle = slide.notes?.trim() ? '#cbd5e1' : '#475569';
    ctx.font = '14px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const noteLines = slide.notes?.trim()
      ? wrapJapaneseText(ctx, slide.notes, cardImgSize - 24, 3)
      : ['（解説メモなし）'];
    noteLines.forEach((line, lineIdx) => {
      ctx.fillText(line, x + 24, notesTop + 10 + lineIdx * 19);
    });
  });

  // Footer
  ctx.fillStyle = '#64748b';
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText('© SQUARE ENIX  |  FF14 Raid Canvas', totalW - padding, totalH - padding / 2 - 4);

  const sheetBlob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png')
  );
  if (!sheetBlob) throw new Error('まとめシートのPNG生成に失敗しました');
  return sheetBlob;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function copyBlobToClipboard(blob: Blob): Promise<void> {
  if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
    throw new Error('このブラウザは画像のクリップボードコピーに対応していません');
  }
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
}

export function exportProjectToJson(project: RaidProject): void {
  const json = JSON.stringify(project, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = (project.name || 'ff14-raid').replace(/[^a-zA-Z0-9_\-\u3040-\u30ff\u4e00-\u9faf]/g, '_');
  a.href = url;
  a.download = `${safeName}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportFolderToJson(folder: RaidContentFolder): void {
  const json = JSON.stringify({ __type: 'ff14_raid_folder', folder }, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = (folder.name || 'content').replace(
    /[^a-zA-Z0-9_\-\u3040-\u30ff\u4e00-\u9faf]/g,
    '_'
  );
  a.href = url;
  a.download = `${safeName}_folder.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseImportedFolder(jsonText: string): RaidContentFolder {
  const parsed = JSON.parse(jsonText) as {
    __type?: string;
    folder?: Partial<RaidContentFolder>;
    name?: string;
    category?: RaidContentFolder['category'];
    arena?: RaidContentFolder['arena'];
    slides?: RaidContentFolder['slides'];
    folders?: Partial<RaidContentFolder>[];
  };

  const src =
    parsed.__type === 'ff14_raid_folder' && parsed.folder
      ? parsed.folder
      : Array.isArray(parsed.folders) && parsed.folders[0]
      ? parsed.folders[0]
      : parsed;

  if (!src || !Array.isArray(src.slides) || src.slides.length === 0) {
    throw new Error('無効なコンテンツフォルダJSON形式です。');
  }

  return {
    id: uid('folder'),
    name: typeof src.name === 'string' && src.name.trim() ? src.name : 'インポートしたコンテンツ',
    category: src.category ?? '零式',
    arena: src.arena ?? createDefaultArena(),
    slides: src.slides.map((s) => ({
      ...s,
      id: uid('slide'),
      objects: Array.isArray(s.objects) ? s.objects.map((o) => ({ ...o, id: uid('obj') })) : [],
    })),
  };
}

export function parseImportedProject(jsonText: string, currentRoomId: string): RaidProject {
  const parsed = JSON.parse(jsonText) as Partial<RaidProject>;
  const hasFolders = Array.isArray(parsed?.folders) && parsed.folders.length > 0;
  const hasLegacySlides = Array.isArray(parsed?.slides) && parsed.slides.length > 0;
  if (!parsed || (!hasFolders && !hasLegacySlides)) {
    throw new Error('無効なプロジェクトJSON形式です。');
  }
  const normalized = normalizeProject(parsed, currentRoomId);
  return {
    ...normalized,
    slides: undefined,
    arena: undefined,
    updatedAt: Date.now(),
    version: normalized.version + 1,
  };
}
