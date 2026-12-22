// Chú giải, ghi chú và khung tên của từng bản vẽ.
import type { SchematicData } from '../../../types/waterSystem';
import { COLORS, FONT, type Canvas, type Shape } from '../canvas';
import { estimateTextWidth, wrapText } from '../svgUtils';
import { drawInspection } from './drainage';
import { drawBranch } from './risers';
import { show } from './shared';

export type DrawingKind = 'supply' | 'drainage';

export const DRAWINGS: Record<DrawingKind, { label: string; title: string; fileName: string }> = {
  supply: { label: 'Cấp nước', title: 'Sơ đồ nguyên lý cấp nước', fileName: 'so-do-cap-nuoc' },
  drainage: { label: 'Thoát nước', title: 'Sơ đồ nguyên lý thoát nước', fileName: 'so-do-thoat-nuoc' },
};

export const TITLE_WIDTH = 380;
const MIN_HEIGHT = 88;
const SYMBOL_WIDTH = 36;

interface Legend {
  label: string;
  draw: (canvas: Canvas, x: number, y: number) => void;
  /** Hình này có trong phần đã vẽ không: chú giải chỉ liệt kê thứ có trên bản vẽ. */
  isMark: (shape: Shape) => boolean;
}

const line = (label: string, color: string, dash?: string): Legend => ({
  label,
  draw: (canvas, x, y) => canvas.pipe([[x, y], [x + 24, y]], color, 3, dash),
  isMark: (shape) => shape.kind === 'line' && shape.pipe && shape.color === color,
});

const LEGENDS: Record<DrawingKind, readonly Legend[]> = {
  supply: [
    line('Cấp nước lạnh', COLORS.supply),
    line('Bơm chuyển lên bể', COLORS.discharge),
    {
      label: 'Tới thiết bị vệ sinh',
      draw: (canvas, x, y) => drawBranch(canvas, x, y),
      isMark: (shape) => shape.kind === 'circle' && shape.r === 3.5 && shape.stroke === COLORS.supply,
    },
  ],
  drainage: [
    line('Thoát nước', COLORS.drain),
    line('Thông hơi', COLORS.vent, '6 4'),
    line('Thoát mưa', COLORS.rain),
    {
      label: 'Ống kiểm tra',
      draw: (canvas, x, y) => drawInspection(canvas, x + 10, y - 4),
      isMark: (shape) => shape.kind === 'rect' && shape.stroke === COLORS.drain,
    },
  ],
};

/** Vẽ phần chân bản vẽ từ cao độ `top`; trả về chiều cao đã dùng. */
export function drawFrame(canvas: Canvas, data: SchematicData, kind: DrawingKind, width: number, top: number, notes: string[]): number {
  // Lọc trước khi vẽ chú giải, để ký hiệu trong chú giải không tự tính là có trên hình.
  const legends = LEGENDS[kind].filter((legend) => canvas.shapes.some(legend.isMark));
  canvas.line([[16, top], [width - 16, top]], COLORS.wall, 1);

  let x = 16;
  for (const { label, draw } of legends) {
    draw(canvas, x, top + 16);
    canvas.text(x + SYMBOL_WIDTH, top + 20, label);
    x += SYMBOL_WIDTH + estimateTextWidth(label, FONT.base) + 24;
  }

  const titleX = width - 16 - TITLE_WIDTH;
  const noteWidth = titleX - 32;
  const lines = notes.flatMap((note) => wrapText(note, noteWidth, FONT.small, 2));
  lines.forEach((text, i) => canvas.text(16, top + 46 + i * 16, text, { size: FONT.small, color: COLORS.muted }));

  canvas.rect(titleX, top + 8, TITLE_WIDTH, 76, COLORS.white, COLORS.wall);
  canvas.text(titleX + 10, top + 30, DRAWINGS[kind].title, { size: FONT.title, bold: true });
  const [name] = wrapText(data.projectName || 'Dự án chưa đặt tên', TITLE_WIDTH - 24, FONT.base, 1);
  canvas.text(titleX + 10, top + 52, name);
  const height = data.floorHeight === null ? 'chưa có' : `${show(data.floorHeight, 2)} m`;
  canvas.text(titleX + 10, top + 72, `${data.floors} tầng nổi · ${data.basements} tầng hầm · cao tầng ${height}`, { size: FONT.small, color: COLORS.muted });

  return Math.max(MIN_HEIGHT, 46 + lines.length * 16);
}
