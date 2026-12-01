import { CANVAS_SIZE, RaidProject } from '../types/raid';

export async function exportSvgToPng(
  svgElement: SVGSVGElement,
  filename: string,
  scale = 2
): Promise<void> {
  const clone = svgElement.cloneNode(true) as SVGSVGElement;

  // Remove interactive overlays (selection handles, remote cursors) marked with data-export-ignore
  clone.querySelectorAll('[data-export-ignore="true"]').forEach((el) => el.remove());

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

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, CANVAS_SIZE, CANVAS_SIZE);

    const pngUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = pngUrl;
    a.download = filename.endsWith('.png') ? filename : `${filename}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } finally {
    URL.revokeObjectURL(url);
  }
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

export function parseImportedProject(jsonText: string, currentRoomId: string): RaidProject {
  const parsed = JSON.parse(jsonText) as Partial<RaidProject>;
  if (!parsed || !Array.isArray(parsed.slides) || parsed.slides.length === 0 || !parsed.arena) {
    throw new Error('無効なプロジェクトJSON形式です。');
  }
  return {
    id: currentRoomId,
    name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name : 'インポートされた攻略ボード',
    arena: parsed.arena,
    slides: parsed.slides,
    updatedAt: Date.now(),
    version: (parsed.version ?? 1) + 1,
  };
}
