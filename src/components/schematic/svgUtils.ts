import type { SchematicData, SchematicFloor } from '../../types/waterSystem';

export const SCHEMATIC_WIDTH = 1240;

/** Chiều cao vùng mái (bể mái, ghi chú DN) và vùng ngầm (bể, bơm). */
const ROOF_ZONE = 184;
const UNDERGROUND_ZONE = 180;
const BOTTOM_MARGIN = 12;

export interface SchematicLevel {
  floor: SchematicFloor;
  /** Tung độ đỉnh dải tầng. */
  top: number;
  /** Tung độ đường sàn (đáy dải tầng). */
  y: number;
}

export interface SchematicLayout {
  width: number;
  height: number;
  floorHeight: number;
  /** Đường sàn mái. */
  roofY: number;
  /** Đường mặt đất ±0.000. */
  groundY: number;
  /** Đáy công trình, bắt đầu vùng hạ tầng ngầm. */
  bottomY: number;
  levels: SchematicLevel[];
  x: {
    wallLeft: number;
    wallRight: number;
    discharge: number;
    supply: number;
    fixtureLeft: number;
    fixtureRight: number;
    drain: number;
    sideLeft: number;
    sideRight: number;
  };
}

/** 80px mỗi tầng khi ít tầng, giảm tuyến tính tới 44px ở 30 tầng. */
export function floorPixelHeight(floorCount: number): number {
  const ratio = Math.min(Math.max((floorCount - 5) / 25, 0), 1);
  return 80 - ratio * 36;
}

export function computeSchematicLayout(data: SchematicData): SchematicLayout {
  const above = data.floors.filter((floor) => floor.kind === 'floor').length;
  const below = data.floors.length - above;
  const floorHeight = floorPixelHeight(above);
  const roofY = ROOF_ZONE;
  const groundY = roofY + above * floorHeight;
  const bottomY = groundY + below * floorHeight;

  const levels = data.floors.map((floor) => {
    // Tầng i (i >= 1) có sàn tại (i - 1) bậc trên mặt đất; hầm Bj tại j bậc bên dưới.
    const steps = floor.kind === 'floor' ? floor.number - 1 : floor.number;
    const y = groundY - steps * floorHeight;
    return { floor, y, top: y - floorHeight };
  });

  return {
    width: SCHEMATIC_WIDTH,
    height: bottomY + UNDERGROUND_ZONE + BOTTOM_MARGIN,
    floorHeight,
    roofY,
    groundY,
    bottomY,
    levels,
    x: {
      wallLeft: 140,
      wallRight: 880,
      discharge: 206,
      supply: 360,
      fixtureLeft: 524,
      fixtureRight: 604,
      drain: 760,
      sideLeft: 960,
      sideRight: 1228,
    },
  };
}

export function formatElevation(elevation: number): string {
  if (Math.abs(elevation) < 0.0005) return '±0.000';
  return `${elevation > 0 ? '+' : '-'}${Math.abs(elevation).toFixed(3)}`;
}

/** Ước lượng bề rộng chữ Arial, đủ để ngắt dòng mà không cần đo trên DOM. */
export function estimateTextWidth(text: string, fontSize: number, bold = false): number {
  let units = 0;
  for (const char of text.normalize('NFD').replace(/[\u0300-\u036f]/g, '')) {
    if (/[ijlI.,:;'!| ]/.test(char)) units += 0.3;
    else if (/[MW@%]/.test(char)) units += 0.95;
    else if (/[mw]/.test(char)) units += 0.85;
    else if (/[A-ZĐƠƯ]/.test(char)) units += 0.72;
    else if (char.charCodeAt(0) > 0x2e7f) units += 1;
    else units += 0.58;
  }
  return units * fontSize * (bold ? 1.07 : 1);
}

/** Ngắt chữ thành tối đa `maxLines` dòng, phần dư thay bằng dấu ba chấm. */
export function wrapText(
  text: string,
  maxWidth: number,
  fontSize: number,
  maxLines: number,
  bold = false,
): string[] {
  const fits = (value: string) => estimateTextWidth(value, fontSize, bold) <= maxWidth;
  const lines: string[] = [];
  let rest = text.trim().replace(/\s+/g, ' ');

  while (rest && lines.length < maxLines) {
    if (fits(rest)) {
      lines.push(rest);
      return lines;
    }
    const isLast = lines.length === maxLines - 1;
    const suffix = isLast ? '…' : '';
    let end = rest.length;
    while (end > 1 && !fits(rest.slice(0, end) + suffix)) end -= 1;
    const space = rest.lastIndexOf(' ', end);
    // Ngắt theo từ nếu không làm mất quá nhiều chỗ.
    if (!isLast && space > end * 0.5) end = space;
    lines.push(rest.slice(0, end).trimEnd() + suffix);
    rest = rest.slice(end).trimStart();
  }
  return lines;
}

/** Giới hạn an toàn cho canvas trên các trình duyệt. */
export const MAX_CANVAS_SIDE = 8192;

export interface PngImage {
  blob: Blob;
  dataUrl: string;
  /** Kích thước gốc theo viewBox, dùng để giữ đúng tỉ lệ. */
  width: number;
  height: number;
}

/** Bản sao SVG theo đúng viewBox, không phụ thuộc mức zoom đang xem. */
export function serializeSvg(svg: SVGSVGElement): { markup: string; width: number; height: number } {
  const { width, height } = svg.viewBox.baseVal;
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));
  return { markup: new XMLSerializer().serializeToString(clone), width, height };
}

export function svgToBlob(svg: SVGSVGElement): Blob {
  return new Blob([serializeSvg(svg).markup], { type: 'image/svg+xml;charset=utf-8' });
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Không dựng được ảnh từ bản vẽ SVG'));
    image.src = url;
  });
}

export async function svgToPng(svg: SVGSVGElement, scale = 2): Promise<PngImage> {
  const { markup, width, height } = serializeSvg(svg);
  const url = URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const image = await loadImage(url);
    const safeScale = Math.min(scale, MAX_CANVAS_SIDE / width, MAX_CANVAS_SIDE / height);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * safeScale);
    canvas.height = Math.round(height * safeScale);
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Trình duyệt không hỗ trợ canvas');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => (result ? resolve(result) : reject(new Error('Không tạo được file PNG'))),
        'image/png',
      );
    });
    return { blob, dataUrl: canvas.toDataURL('image/png'), width, height };
  } finally {
    URL.revokeObjectURL(url);
  }
}
