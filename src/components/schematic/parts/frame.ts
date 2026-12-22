// Chú giải, ghi chú và khung tên.
import type { SchematicData } from '../../../types/waterSystem';
import { COLORS, type Canvas } from '../canvas';
import { estimateTextWidth, wrapText } from '../svgUtils';
import { show } from './shared';

export const TITLE = 'Sơ đồ nguyên lý cấp thoát nước';
export const TITLE_WIDTH = 340;
export const FRAME_HEIGHT = 96;

const LEGEND = [
  ['Cấp nước lạnh', COLORS.supply, undefined],
  ['Bơm chuyển lên bể mái', COLORS.discharge, undefined],
  ['Thoát nước', COLORS.drain, undefined],
  ['Thông hơi', COLORS.vent, '6 4'],
  ['Thoát mưa', COLORS.rain, undefined],
] as const;

export function drawFrame(canvas: Canvas, data: SchematicData, width: number, top: number, notes: string[]) {
  canvas.line([[16, top], [width - 16, top]], COLORS.wall, 1);

  let x = 16;
  for (const [label, color, dash] of LEGEND) {
    canvas.pipe([[x, top + 16], [x + 24, top + 16]], color, 3, dash);
    canvas.text(x + 30, top + 20, label);
    x += 30 + estimateTextWidth(label, 11) + 20;
  }

  const titleX = width - 16 - TITLE_WIDTH;
  const noteWidth = titleX - 32;
  notes
    .flatMap((note) => wrapText(note, noteWidth, 11, 2))
    .slice(0, 4)
    .forEach((line, i) => canvas.text(16, top + 40 + i * 14, line, { color: COLORS.muted }));

  canvas.rect(titleX, top + 8, TITLE_WIDTH, 76, COLORS.white, COLORS.wall);
  canvas.text(titleX + 10, top + 30, TITLE, { size: 14, bold: true });
  const [name] = wrapText(data.projectName || 'Dự án chưa đặt tên', TITLE_WIDTH - 24, 12, 1);
  canvas.text(titleX + 10, top + 52, name, { size: 12 });
  const height = data.floorHeight === null ? 'chưa có' : `${show(data.floorHeight, 2)} m`;
  canvas.text(titleX + 10, top + 72, `${data.floors} tầng nổi · ${data.basements} tầng hầm · cao tầng ${height}`, { color: COLORS.muted });
}
