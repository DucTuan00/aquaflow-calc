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
