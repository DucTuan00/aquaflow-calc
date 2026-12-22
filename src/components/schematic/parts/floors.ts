// Khung công trình: sàn mái, các tầng nổi, tầng hầm và cao độ.
import type { SchematicData } from '../../../types/waterSystem';
import { COLORS, type Canvas } from '../canvas';
import { formatElevation } from '../svgUtils';
import type { Level } from './shared';

export function buildLevels(floors: number, basements: number, roofY: number): Level[] {
  const count = floors + basements;
  const height = Math.min(64, Math.max(26, Math.round(720 / count)));
  return Array.from({ length: count }, (_, i) => {
    const floor = i < floors ? floors - i : -(i - floors + 1);
    const top = roofY + i * height;
    return { floor, top, mid: top + height / 2, bottom: top + height };
  });
}

export function drawBuilding(canvas: Canvas, data: SchematicData, levels: Level[], right: number) {
  const roofY = levels[0].top;
  canvas.line([[16, roofY], [right, roofY]], COLORS.wall, 3);
  canvas.text(16, roofY - 6, 'Mái', { size: 10, color: COLORS.muted, bold: true });

  for (const level of levels) {
    canvas.line([[16, level.bottom], [right, level.bottom]], COLORS.slab, 1);
    canvas.text(16, level.mid + 4, level.floor > 0 ? `Tầng ${level.floor}` : `Hầm ${-level.floor}`, { size: 10 });
    if (data.floorHeight !== null) {
      // Cao độ sàn: tầng 1 là ±0.000.
      const elevation = (level.floor > 0 ? level.floor - 1 : level.floor) * data.floorHeight;
      canvas.text(118, level.mid + 4, formatElevation(elevation), { size: 10, color: COLORS.muted, anchor: 'end' });
    }
  }

  const ground = [...levels].reverse().find((level) => level.floor === 1)!.bottom;
  canvas.line([[10, ground], [right + 6, ground]], COLORS.ground, 3);
}
