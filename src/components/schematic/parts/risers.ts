// Trục đứng cấp nước lạnh: mỗi trục đi từ khu đặt bể, chỉ rẽ nhánh ở tầng nó phục vụ.
import { COLORS, FONT, type Canvas } from '../canvas';
import { estimateTextWidth, wrapText } from '../svgUtils';
import type { SupplyRiser } from '../zoning';
import { floorName, show, type Level } from './shared';
import { PLANT } from './supply';

export const RISER_START = 430;
export const RISER_WIDTH = 100;

/** Tên ngắn để ghi trên đầu trục: bỏ phần trong ngoặc và chữ chung. */
export function shortRiserName(name: string): string {
  const short = name
    .replace(/\(.*?\)/g, ' ')
    .replace(/^\s*(trục đứng)?\s*(cấp nước)?/i, '')
    .trim();
  const text = short || name.trim() || 'Trục';
  return text[0].toUpperCase() + text.slice(1);
}

/** Nhánh tới thiết bị vệ sinh: đoạn ống ngắn có nút ở cuối. */
export function drawBranch(canvas: Canvas, x: number, y: number) {
  canvas.pipe([[x, y], [x + 22, y]], COLORS.supply, 2);
  canvas.circle(x + 26, y, 3.5, COLORS.supply, COLORS.water);
}

/** Dòng tên ở đầu trục: "Zone 1 · C1" trên một dòng nếu vừa, không thì tách tên xuống dưới. */
function headLines(title: string, name: string | null): string[] {
  const width = RISER_WIDTH - 10;
  const short = name === null ? null : shortRiserName(name);
  const joined = short === null ? title : `${title} · ${short}`;
  if (estimateTextWidth(joined, FONT.base, true) <= width) return [joined];
  return [...wrapText(title, width, FONT.base, 2, true), ...(short === null ? [] : wrapText(short, width, FONT.base, 2, true))];
}

export interface RiserColumn {
  riser: SupplyRiser;
  /** Tầng được rẽ nhánh, từ trên xuống. */
  served: Level[];
  /** Phạm vi ghi trên đầu trục. */
  from: number;
  to: number;
}

/**
 * Các trục của một đoạn, cấp từ khu đặt bể có mép trên `top`. Trục tăng áp đứng trước.
 * `single` là nhà thấp chỉ có một ống đứng, không đánh số zone.
 */
export function drawRisers(canvas: Canvas, columns: RiserColumn[], top: number, single: boolean) {
  const xOf = (index: number) => RISER_START + index * RISER_WIDTH;
  const lastOf = (type: SupplyRiser['type']) => columns.map((column) => column.riser.type).lastIndexOf(type);
  const boostedY = top + PLANT.boostedY;
  const gravityY = top + PLANT.gravityY;

  // Ống góp: tăng áp đi từ bơm, tự chảy đi thẳng từ bể.
  const boosted = lastOf('boosted');
  const gravity = lastOf('gravity');
  if (boosted >= 0) canvas.pipe([[PLANT.boosterX + 10, boostedY], [xOf(boosted), boostedY]], COLORS.supply);
  if (gravity >= 0) {
    canvas.pipe([[PLANT.gravityStartX, top + PLANT.tankBottom], [PLANT.gravityStartX, gravityY], [xOf(gravity), gravityY]], COLORS.supply);
  }

  columns.forEach(({ riser, served, from, to }, index) => {
    const x = xOf(index);
    const headerY = riser.type === 'boosted' ? boostedY : gravityY;
    canvas.pipe([[x, headerY], [x, served.length > 0 ? served[served.length - 1].mid : top + PLANT.height]], COLORS.supply);
    for (const level of served) drawBranch(canvas, x, level.mid);

    const lines = headLines(single ? 'Ống đứng cấp nước' : `Zone ${riser.number}`, riser.name);
    lines.forEach((line, i) => canvas.text(x + 5, top + 194 - (lines.length - 1 - i) * 15, line, { bold: true }));
    canvas.text(x + 5, top + 210, riser.diameter === null ? 'D chưa có' : `D${show(riser.diameter, 0)}`);
    canvas.text(x + 5, top + 226, from === to ? floorName(from) : `${floorName(from)}–${floorName(to)}`, {
      size: FONT.small,
      color: COLORS.muted,
    });
  });
}
