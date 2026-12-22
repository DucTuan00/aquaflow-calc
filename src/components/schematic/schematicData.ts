// Lấy số liệu cho bản vẽ từ dữ liệu dự án và kết quả đang hiển thị.
import type { Calculation } from '../../engine/calculations';
import type { CalcRow, DrainGroup, ProjectInput, SchematicData, SchematicStack } from '../../types/waterSystem';

const numberOf = (row: CalcRow | undefined | null) => (typeof row?.value === 'number' ? row.value : null);

/** Trục điển hình: không lấy số thiết bị từ dòng tổng C.4 (trục gom thì có). */
const isTypicalStack = (group: DrainGroup) => group.type === 'stack' && group.items.every((item) => item.countSource !== 'TOTAL');

function destinationOf(group: DrainGroup): SchematicStack['destination'] {
  if (group.items.some((item) => item.fixture === 'toilet' || item.fixture === 'urinal')) return 'septic';
  return group.items.some((item) => item.fixture === 'sink') ? 'grease' : 'sewer';
}

export function buildSchematicData(input: ProjectInput, calculation: Calculation): SchematicData {
  const { tank, cold, pump, drainage, storm, septic, grease } = calculation.parts;
  const invalid = new Set(calculation.issues.map((issue) => issue.path));
  const info = (key: 'floors' | 'basements' | 'floorHeight') => (invalid.has(`info.${key}`) ? null : input.info[key]);
  const sizeOf = (id: string) => numberOf(drainage.groups.find((group) => group.id === id)?.size);

  return {
    projectName: input.info.projectName.trim(),
    floors: info('floors'),
    basements: info('basements'),
    floorHeight: info('floorHeight'),
    meterDN: numberOf(tank.E32),
    inletDiameter: invalid.has('tank.inlet.outside') ? null : input.tank.inlet.outside,
    rawTank: numberOf(tank.E14),
    cleanTank: numberOf(tank.E16),
    transfer: {
      running: input.pump.transfer.running,
      standby: input.pump.transfer.standby,
      flow: numberOf(pump.E19),
      head: numberOf(pump.transferHead),
      nominal: input.pump.transfer.discharge.nominal,
    },
    roofTank: { count: numberOf(pump.E10), volume: numberOf(pump.E12) },
    booster: {
      count: input.pump.booster.pumpCount,
      flow: numberOf(pump.E49),
      head: numberOf(pump.boosterHead),
      vessel: numberOf(pump.E80),
    },
    risers: input.cold.routes.flatMap((route) =>
      route.type === 'boosted' || route.type === 'gravity'
        ? [
            {
              id: route.id,
              name: route.name,
              type: route.type,
              from: route.floorFrom,
              to: route.floorTo,
              diameter: numberOf(cold.routes.find((item) => item.id === route.id)?.size),
            },
          ]
        : [],
    ),
    stacks: input.drainage.groups
      .filter(isTypicalStack)
      .map((group) => ({ id: group.id, name: group.name, diameter: sizeOf(group.id), destination: destinationOf(group) })),
    vents: input.drainage.groups.filter((group) => group.type === 'vent').map((group) => ({ id: group.id, diameter: sizeOf(group.id) })),
    storm: (storm.roofTotal?.devices ?? [])
      .filter((item) => item.device.type === 'stack')
      .map((item) => ({ dn: item.device.dn, count: numberOf(item.count) })),
    septicVolume: numberOf(septic.D7),
    greaseVolume: numberOf(grease.D5),
  };
}

/** Thông tin bắt buộc để dựng được khung tầng. */
export function missingFloorFields(data: SchematicData): string[] {
  return [
    ...(data.floors === null ? ['số tầng nổi'] : []),
    ...(data.basements === null ? ['số tầng hầm'] : []),
  ];
}
