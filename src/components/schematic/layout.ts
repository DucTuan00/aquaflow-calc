// Ghép các cụm thành bản vẽ. Bề rộng theo số trục, chiều cao theo số tầng.
import type { SchematicData } from '../../types/waterSystem';
import { Canvas, type Drawing } from './canvas';
import { drainageWidth, drawDrainage } from './parts/drainage';
import { drawFrame, FRAME_HEIGHT } from './parts/frame';
import { buildLevels, drawBuilding } from './parts/floors';
import { drawRisers, hasFloors, orderRisers, RISER_START, RISER_WIDTH, servedLevels, shortRiserName } from './parts/risers';
import type { Building } from './parts/shared';
import { drawRoofPlant, drawUndergroundPlant } from './parts/supply';

const ROOF_Y = 236;
/** Chừa chỗ cho nhãn bơm chuyển ở phần ngầm. */
const MIN_DRAIN_X = 620;
const MIN_WIDTH = 1000;

/** Gọi khi đã có số tầng nổi và tầng hầm (xem missingFloorFields). */
export function buildDrawing(data: SchematicData): Drawing {
  const levels = buildLevels(data.floors!, data.basements!, ROOF_Y);
  const risers = orderRisers(data.risers);
  const drainX = Math.max(MIN_DRAIN_X, RISER_START + risers.length * RISER_WIDTH + 30);
  const width = Math.max(MIN_WIDTH, drainX + drainageWidth(data) + 20);
  const building: Building = { levels, roofY: ROOF_Y, baseY: levels[levels.length - 1].bottom, right: width - 16 };

  const names = (list: SchematicData['risers']) => list.map((riser) => shortRiserName(riser.name)).join(', ');
  const noFloors = data.risers.filter((riser) => !hasFloors(riser));
  const outside = risers.filter((riser) => servedLevels(riser, levels).length === 0);
  const notes = [
    ...(noFloors.length > 0 ? [`Chưa khai báo tầng phục vụ nên chưa vẽ trục: ${names(noFloors)}.`] : []),
    ...(outside.length > 0 ? [`Tầng phục vụ nằm ngoài công trình nên chưa có nhánh: ${names(outside)}.`] : []),
  ];

  const canvas = new Canvas();
  drawBuilding(canvas, data, levels, building.right);
  drawRoofPlant(canvas, data);
  drawUndergroundPlant(canvas, data, building);
  drawRisers(canvas, risers, building);
  drawDrainage(canvas, data, building, drainX);
  const frameTop = building.baseY + 150;
  drawFrame(canvas, data, width, frameTop, notes);

  return { width, height: frameTop + FRAME_HEIGHT, shapes: canvas.shapes };
}
