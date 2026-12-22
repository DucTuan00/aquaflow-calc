// Trục đứng cấp nước lạnh: mỗi tuyến một trục từ bể mái, chỉ rẽ nhánh ở tầng nó phục vụ.
import type { SchematicRiser } from '../../../types/waterSystem';
import { COLORS, type Canvas } from '../canvas';
import { wrapText } from '../svgUtils';
import { floorName, show, type Building, type Level } from './shared';
import { SUPPLY } from './supply';

export const RISER_START = 420;
export const RISER_WIDTH = 78;

/** Tên ngắn để ghi trên đầu trục: bỏ phần trong ngoặc và chữ chung. */
export function shortRiserName(name: string): string {
  const short = name
    .replace(/\(.*?\)/g, ' ')
    .replace(/^\s*(trục đứng)?\s*(cấp nước)?/i, '')
    .trim();
  return short || name.trim() || 'Trục';
}

export const hasFloors = (riser: SchematicRiser) => riser.from !== null && riser.to !== null;

export function servedLevels(riser: SchematicRiser, levels: Level[]): Level[] {
  if (riser.from === null || riser.to === null) return [];
  const low = Math.min(riser.from, riser.to);
  const high = Math.max(riser.from, riser.to);
  return levels.filter((level) => level.floor >= low && level.floor <= high);
}

/** Tuyến tăng áp đứng trước, trong mỗi nhóm vùng cao đứng trước. */
export function orderRisers(risers: SchematicRiser[]): SchematicRiser[] {
  return risers
    .filter(hasFloors)
    .sort((a, b) => (a.type === b.type ? Math.max(b.from!, b.to!) - Math.max(a.from!, a.to!) : a.type === 'boosted' ? -1 : 1));
}

export function drawRisers(canvas: Canvas, risers: SchematicRiser[], building: Building) {
  const xOf = (index: number) => RISER_START + index * RISER_WIDTH;
  const lastOf = (type: SchematicRiser['type']) => risers.map((riser) => riser.type).lastIndexOf(type);

  // Ống góp: tăng áp đi từ bơm, tự chảy đi thẳng từ bể mái.
  const boosted = lastOf('boosted');
  const gravity = lastOf('gravity');
  canvas.pipe([[SUPPLY.boosterX + 10, SUPPLY.boostedY], [boosted < 0 ? 300 : xOf(boosted), SUPPLY.boostedY]], COLORS.supply);
  if (gravity >= 0) {
    canvas.pipe([[SUPPLY.gravityStartX, 100], [SUPPLY.gravityStartX, SUPPLY.gravityY], [xOf(gravity), SUPPLY.gravityY]], COLORS.supply);
  }

  risers.forEach((riser, index) => {
    const x = xOf(index);
    const headerY = riser.type === 'boosted' ? SUPPLY.boostedY : SUPPLY.gravityY;
    const served = servedLevels(riser, building.levels);
    const bottom = served.length > 0 ? served[served.length - 1].mid : building.roofY;
    canvas.pipe([[x, headerY], [x, bottom]], COLORS.supply);
    for (const level of served) {
      canvas.pipe([[x, level.mid], [x + 22, level.mid]], COLORS.supply, 2);
      canvas.circle(x + 26, level.mid, 3.5, COLORS.supply, COLORS.water);
    }

    const [name] = wrapText(shortRiserName(riser.name), RISER_WIDTH - 10, 11, 1, true);
    canvas.text(x + 5, 188, name, { bold: true });
    canvas.text(x + 5, 202, riser.diameter === null ? 'D chưa có' : `D${show(riser.diameter, 0)}`);
    const [low, high] = [Math.min(riser.from!, riser.to!), Math.max(riser.from!, riser.to!)];
    canvas.text(x + 5, 216, low === high ? floorName(low) : `${floorName(low)}–${floorName(high)}`, {
      size: 10,
      color: COLORS.muted,
    });
  });
}
