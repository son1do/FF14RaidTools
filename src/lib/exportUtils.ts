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

async function renderSvgToPngBlob(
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
