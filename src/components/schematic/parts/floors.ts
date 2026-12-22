// Khung công trình: sàn mái, các tầng nổi, tầng hầm và cao độ.
import type { SchematicData } from '../../../types/waterSystem';
import { COLORS, FONT, type Canvas } from '../canvas';
import { formatElevation } from '../svgUtils';
import type { Level } from './shared';

/** Mép phải của cột cao độ. */
const ELEVATION_X = 140;

/** `tall` là tầng kỹ thuật được vẽ cao hơn để chứa bể và bơm. */
export function buildLevels(floors: number, basements: number, roofY: number, tall?: { level: number; height: number }): Level[] {
  const count = floors + basements;
  const height = Math.min(56, Math.max(20, Math.round(480 / count)));
  const levels: Level[] = [];
  let top = roofY;
  for (let i = 0; i < count; i += 1) {
    const floor = i < floors ? floors - i : -(i - floors + 1);
    const level = count - i;
    const size = tall?.level === level ? tall.height : height;
    levels.push({ floor, level, top, mid: top + size / 2, bottom: top + size });
    top += size;
  }
  return levels;
}

export function drawBuilding(canvas: Canvas, data: SchematicData, levels: Level[], right: number, techLevel: number | null = null) {
  const roofY = levels[0].top;
  canvas.line([[16, roofY], [right, roofY]], COLORS.wall, 3);
  canvas.text(16, roofY - 6, 'Mái', { size: FONT.small, color: COLORS.muted, bold: true });

  for (const level of levels) {
    canvas.line([[16, level.bottom], [right, level.bottom]], COLORS.slab, 1);
    canvas.text(16, level.mid + 4, level.floor > 0 ? `Tầng ${level.floor}` : `Hầm ${-level.floor}`, { size: FONT.small });
    if (level.level === techLevel) canvas.text(16, level.mid + 22, 'Tầng kỹ thuật', { size: FONT.small, bold: true });
    if (data.floorHeight !== null) {
      // Cao độ sàn: tầng 1 là ±0.000.
      const elevation = (level.floor > 0 ? level.floor - 1 : level.floor) * data.floorHeight;
      canvas.text(ELEVATION_X, level.mid + 4, formatElevation(elevation), { size: FONT.small, color: COLORS.muted, anchor: 'end' });
    }
  }

  const ground = [...levels].reverse().find((level) => level.floor === 1)!.bottom;
  canvas.line([[10, ground], [right + 6, ground]], COLORS.ground, 3);
}
