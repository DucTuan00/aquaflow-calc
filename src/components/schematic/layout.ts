// Ghép các cụm thành hai bản vẽ cấp và thoát. Bề rộng theo số trục, chiều cao theo số tầng.
import type { SchematicData } from '../../types/waterSystem';
import { Canvas, type Drawing } from './canvas';
import {
  B1_HEIGHT,
  DRAINAGE_ROOF_Y,
  DRAINAGE_UNDERGROUND,
  DRAINAGE_UNDERGROUND_BASEMENT,
  drainageGeometry,
  drainageNotes,
  drawDrainage,
} from './parts/drainage';
import { type DrawingKind, DRAWINGS, drawFrame } from './parts/frame';
import { buildLevels, drawBuilding } from './parts/floors';
import { drawRisers, RISER_START, RISER_WIDTH, shortRiserName, type RiserColumn } from './parts/risers';
import type { Building, Level } from './parts/shared';
import { drawRoofPlant, drawTechPlant, drawUndergroundPlant, PLANT } from './parts/supply';
import { autoZoneNote, floorOf, planSupply, type Section, type SupplyPlan, ZONED_FROM } from './zoning';

const MIN_WIDTH: Record<DrawingKind, number> = { supply: 1000, drainage: 920 };
/** Khoảng từ đáy công trình tới khung tên của sơ đồ cấp: bơm chuyển và bể ngầm. */
const SUPPLY_UNDERGROUND = 150;

const TALL_NOTE = 'C.3 đang tính một cấp bơm chuyển và một bể mái cho cả công trình, chưa tách hai đoạn.';

function supplyNotes(data: SchematicData, plan: SupplyPlan): string[] {
  const noFloors = data.risers.filter((riser) => riser.from === null || riser.to === null);
  const zoneNote = plan.auto ? autoZoneNote(data.floors!, plan.missing) : null;
  return [
    ...(zoneNote === null ? [] : [zoneNote]),
    ...(plan.techLevel === null ? [] : [TALL_NOTE]),
    ...(noFloors.length > 0 ? [`Chưa khai báo tầng phục vụ nên chưa vẽ trục: ${noFloors.map((riser) => shortRiserName(riser.name)).join(', ')}.`] : []),
  ];
}

function columnsOf(plan: SupplyPlan, section: Section, levels: Level[], basements: number): RiserColumn[] {
  return plan.risers
    .filter((riser) => riser.section === section)
    .map((riser) => ({
      riser,
      served: levels.filter((level) => level.level >= riser.low && level.level <= riser.high && level.level !== plan.techLevel),
      from: floorOf(riser.low, basements),
      to: floorOf(riser.high, basements),
    }));
}

/** Gọi khi đã có số tầng nổi và tầng hầm (xem missingFloorFields). */
export function buildDrawing(data: SchematicData, kind: DrawingKind): Drawing {
  const floors = data.floors!;
  const basements = data.basements!;
  const canvas = new Canvas();
  let width: number;
  let building: Building;
  let underground: number;
  let notes: string[];

  const frame = (roofY: number, content: number, tall?: { level: number; height: number }) => {
    const levels = buildLevels(floors, basements, roofY, tall);
    width = Math.max(MIN_WIDTH[kind], content + 20);
    return { levels, roofY, baseY: levels[levels.length - 1].bottom, right: width - 16 };
  };

  if (kind === 'supply') {
    const plan = planSupply(floors, basements, data.risers);
    const sections = ([2, 1] as const).map((section) => plan.risers.filter((riser) => riser.section === section).length);
    const tall = plan.techLevel === null ? undefined : { level: plan.techLevel, height: PLANT.height };
    building = frame(PLANT.height, RISER_START + Math.max(...sections) * RISER_WIDTH, tall);
    drawBuilding(canvas, data, building.levels, building.right, plan.techLevel);

    const tech = building.levels.find((level) => level.level === plan.techLevel) ?? null;
    const single = floors < ZONED_FROM;
    // Đoạn trên cùng cấp từ bể mái; đoạn dưới của nhà chia hai đoạn cấp từ tầng kỹ thuật.
    const upper = columnsOf(plan, tech ? 2 : 1, building.levels, basements);
    drawRoofPlant(canvas, data, upper.some((column) => column.riser.type === 'boosted'), tech !== null);
    drawRisers(canvas, upper, 0, single);
    if (tech) {
      drawTechPlant(canvas, tech);
      drawRisers(canvas, columnsOf(plan, 1, building.levels, basements), tech.top, single);
    }
    drawUndergroundPlant(canvas, data, building, tech);
    underground = SUPPLY_UNDERGROUND;
    notes = supplyNotes(data, plan);
  } else {
    const geometry = drainageGeometry(data);
    const tall = basements > 0 ? { level: basements, height: B1_HEIGHT } : undefined;
    building = frame(DRAINAGE_ROOF_Y, geometry.right, tall);
    drawBuilding(canvas, data, building.levels, building.right);
    drawDrainage(canvas, data, building, geometry);
    underground = basements > 0 ? DRAINAGE_UNDERGROUND_BASEMENT : DRAINAGE_UNDERGROUND;
    notes = drainageNotes(data);
  }

  const frameTop = building!.baseY + underground;
  const frameHeight = drawFrame(canvas, data, kind, width!, frameTop, notes);

  return { title: DRAWINGS[kind].title, width: width!, height: frameTop + frameHeight, shapes: canvas.shapes };
}
