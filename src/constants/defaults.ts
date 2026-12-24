// Dữ liệu mẫu và dự án trống. Hai bộ cùng khung khu vực/tuyến/nhóm; dự án trống để null mọi
// trường bắt buộc của công trình và giữ nguyên các giá trị mặc định.
import type {
  ColdRoute,
  DrainFixture,
  DrainGroup,
  DrainGroupType,
  Fixture,
  NumberInput,
  PipeSegment,
  ProjectInput,
  RouteComponent,
  RouteType,
  StormArea,
  StormAreaKind,
  StormDevice,
  WaterArea,
} from '../types/waterSystem';

export const SCHEMA_VERSION = 4;

export const FIXTURES: readonly Fixture[] = ['lavabo', 'shower', 'bath', 'sink', 'urinal', 'toilet', 'tap', 'washer'];

export const FIXTURE_LABELS: Record<Fixture, string> = {
  lavabo: 'Chậu rửa (lavabo)',
  shower: 'Vòi sen',
  bath: 'Bồn tắm',
  sink: 'Chậu rửa bếp',
  urinal: 'Tiểu',
  toilet: 'Xí bệt',
  tap: 'Vòi',
  washer: 'Máy giặt',
};

export const DRAIN_FIXTURE_LABELS: Record<DrainFixture, string> = {
  toilet: 'Xí bệt',
  urinal: 'Tiểu',
  lavabo: 'Lavabo',
  shower: 'Vòi sen',
  washer: 'Máy giặt',
  sink: 'Chậu bếp',
};

function build(sample: boolean): ProjectInput {
  /** Trường của riêng công trình: chỉ có trong dữ liệu mẫu. */
  const own = (value: NumberInput): NumberInput => (sample ? value : null);

  const area = (id: string, name: string, fields: Partial<WaterArea>): WaterArea => ({
    id,
    name,
    category: 'domestic',
    method: 'area',
    peopleMode: 'direct',
    people: null,
    units: null,
    personsPerUnit: null,
    area: null,
    rate: null,
    shifts: null,
    isResidential: false,
    note: 'TCVN 4513:1988 - Bảng 1',
    ...fields,
  });

  const route = (
    id: string,
    name: string,
    type: RouteType,
    components: [string, number][],
    extra: Partial<Record<Fixture, number>>,
    floors: [number, number] | null = null,
    includeInTotal = false,
  ): ColdRoute => ({
    id,
    name,
    type,
    floorFrom: floors ? own(floors[0]) : null,
    floorTo: floors ? own(floors[1]) : null,
    components: components.map(([routeId, factor]): RouteComponent => ({ routeId, factor })),
    extra: Object.fromEntries(
      FIXTURES.map((fixture) => [fixture, own(extra[fixture] ?? null)]),
    ) as Record<Fixture, NumberInput>,
    material: 'PPR',
    pn: 10,
    sizeOverride: null,
    includeInTotal,
  });

  const group = (
    id: string,
    name: string,
    type: DrainGroupType,
    source: string,
    fixtures: DrainFixture[],
    length: number,
  ): DrainGroup => ({
    id,
    name,
    type,
    items: fixtures.map((fixture) => ({ fixture, countSource: source, manualCount: null })),
    totalFactor: type === 'vent' ? 0.5 : 1,
    length: own(length),
    material: 'uPVC',
    pn: 8,
    sizeOverride: null,
  });

  const stormArea = (id: string, name: string, fields: Partial<StormArea>): StormArea => ({
    id,
    name,
    kind: 'roof',
    planArea: null,
    wallArea: null,
    factorK: 2,
    sourceId: null,
    multiplier: null,
    devices: [],
    ...fields,
  });

  const funnel = (dn: number): StormDevice => ({ type: 'funnel', dn, slope: 1 });
  const stack = (dn: number): StormDevice => ({ type: 'stack', dn, slope: 1 });
  const horizontal = (dn: number): StormDevice => ({ type: 'horizontal', dn, slope: 1 });

  const pipe = (nominal: number, length: number, inside: number): PipeSegment => ({
    material: 'SUS 304',
    nominal: own(nominal),
    inside: own(inside),
    c: 140,
    length: own(length),
  });

  return {
    schemaVersion: SCHEMA_VERSION,
    info: {
      projectName: sample ? 'Dự án mẫu' : '',
      floors: own(21),
      basements: own(3),
      floorHeight: own(3.3),
    },
    water: {
      areas: [
        area('can-ho', 'Căn hộ', { method: 'person', people: own(556), rate: own(200), isResidential: true }),
        area('cong-dong', 'Sinh hoạt cộng đồng', { area: own(190.8), rate: own(12), shifts: own(2) }),
        area('shophouse', 'Shophouse', { area: own(1804.8), rate: own(10), shifts: own(2) }),
        area('tmdv', 'TMDV', { area: own(523.4), rate: own(10), shifts: own(2) }),
        area('tuoi-cay', 'Cấp nước tưới cây', { category: 'technical', area: own(0), rate: own(3), shifts: own(1) }),
        area('rua-san', 'Cấp nước rửa sàn tầng hầm', {
          category: 'technical',
          area: own(7293),
          rate: own(1.5),
          shifts: own(1),
        }),
      ],
      reserveRatio: 0.1,
      alphaMax: 1.3,
      kDay: 1.2,
      betaMaxOverride: null,
    },
    tank: {
      reserveDays: 1.5,
      deadLevelPercent: 10,
      undergroundOverride: null,
      rawShare: 0.5,
      pumpStarts: 4,
      roofFactor: 1.2,
      roofTankCount: own(1),
      roofTankOverride: null,
      inlet: { material: 'HDPE', outside: own(90), wall: own(5.4), length: 50 },
      meterDN: sample ? 'DN80' : null,
    },
    pump: {
      transfer: {
        running: own(1),
        standby: 1,
        flowOverride: null,
        discharge: pipe(80, 100, 82.8),
        suction: pipe(100, 10, 108.2),
        staticHead: own(78),
        localLossRatio: 0.3,
        freeHead: 2,
        reserveRatio: 0.1,
        headOverride: null,
      },
      booster: {
        sourceRouteId: 'c1',
        pumpCount: 2,
        flowOverride: null,
        discharge: pipe(50, 15, 52.48),
        suction: pipe(65, 20, 62.68),
        staticHead: own(0),
        localLossRatio: 1,
        freeHead: 15,
        reserveRatio: 0.05,
        headOverride: null,
      },
      vessel: { startsPerHour: 30, p1: 1.5, p2: 0.5, volumeOverride: null, pn: 'PN10' },
    },
    cold: {
      aOverride: null,
      routes: [
        route('ch-2wc', 'Căn hộ điển hình 2WC', 'branch', [], {
          lavabo: 2, shower: 2, sink: 1, toilet: 2, tap: 3, washer: 1,
        }),
        route('wc-t1', 'WCCC tầng 1', 'branch', [], { lavabo: 1, toilet: 1, tap: 1 }),
        route('shop-wc', 'Shophouse điển hình', 'branch', [], { lavabo: 2, toilet: 2, tap: 2 }),
        route('tang-dh', 'Cấp nước tầng ĐH', 'riser', [['ch-2wc', 13]], {}),
        route('shop-truc', 'Cấp nước Shophouse', 'riser', [['shop-wc', 12]], {}),
        route('c1', 'Trục đứng cấp nước C1 (phân vùng 1 tầng: 21, 20, 19)', 'boosted', [['tang-dh', 3]], {}, [19, 21]),
        route('c2', 'Trục đứng cấp nước C2 (phân vùng 2 tầng: 18, 17, 16, 15, 14)', 'gravity', [['tang-dh', 5]], {}, [14, 18], true),
        route('c3', 'Trục đứng cấp nước C3 (phân vùng 3 tầng: 13, 12, 11, 10, 9)', 'gravity', [['tang-dh', 5]], {}, [9, 13], true),
        route('c4', 'Trục đứng cấp nước C4 (phân vùng 4 tầng: 8, 7, 6, 5, 4)', 'gravity', [['tang-dh', 5]], {}, [4, 8], true),
        route('c5', 'Trục đứng cấp nước C5 (phân vùng 5 tầng: 3, 2, 1, B1, B2, B3)', 'gravity', [['wc-t1', 1], ['shop-truc', 1]], { tap: 12 }, [-3, 3], true),
      ],
      total: { material: 'PPR', pn: 10, sizeOverride: null },
    },
    drainage: {
      groups: [
        group('xi-dh', 'Ống đứng thoát xí trục điển hình', 'stack', 'tang-dh', ['toilet'], 56),
        group('rua-dh', 'Ống đứng thoát rửa trục điển hình', 'stack', 'tang-dh', ['lavabo', 'shower'], 56),
        group('giat-dh', 'Ống đứng thoát máy giặt trục điển hình', 'stack', 'tang-dh', ['washer'], 56),
        group('bep-dh', 'Ống đứng thoát bếp trục điển hình', 'stack', 'tang-dh', ['sink'], 56),
        group('xi-gom', 'Ống đứng gom thoát xí', 'stack', 'TOTAL', ['toilet', 'urinal'], 50),
        group('rua-gom', 'Ống đứng gom thoát rửa', 'stack', 'TOTAL', ['lavabo', 'shower'], 50),
        group('giat-gom', 'Ống đứng gom thoát nước máy giặt', 'stack', 'TOTAL', ['washer'], 50),
        group('bep-gom', 'Ống đứng gom thoát nước bếp', 'stack', 'TOTAL', ['sink'], 50),
        group('thong-hoi', 'Ống thông hơi (trục gom)', 'vent', 'TOTAL', ['toilet', 'urinal', 'lavabo', 'sink', 'shower', 'washer'], 100),
        group('xi-ngang', 'Ống ngang gom thoát xí', 'horizontal', 'TOTAL', ['toilet', 'urinal'], 50),
        group('rua-ngang', 'Ống ngang gom thoát rửa', 'horizontal', 'TOTAL', ['lavabo', 'shower'], 50),
        group('giat-ngang', 'Ống ngang gom thoát nước máy giặt', 'horizontal', 'TOTAL', ['washer'], 50),
        group('bep-ngang', 'Ống ngang gom thoát nước bếp', 'horizontal', 'TOTAL', ['sink'], 50),
      ],
    },
    storm: {
      q5: 484.6,
      areas: [
        stormArea('mai-phang', 'Mái phẳng kỹ thuật', {
          planArea: own(110), wallArea: own(0), devices: defaultStormDevices('roof'),
        }),
        stormArea('mai-nghieng', 'Mái nghiêng bên ngoài', {
          planArea: own(152), wallArea: own(525), devices: defaultStormDevices('roof'),
        }),
        stormArea('logia', 'Lô gia', {
          kind: 'loggia', planArea: own(3.2), wallArea: own(18), devices: defaultStormDevices('loggia'),
        }),
        stormArea('truc-logia', 'Trục thoát Lô gia 1', {
          kind: 'trunk', sourceId: 'logia', multiplier: own(16), devices: defaultStormDevices('trunk'),
        }),
        stormArea('giai-nhiet', 'Hốc kỹ thuật giàn nóng', {
          kind: 'condenser', planArea: own(4.6), wallArea: own(5), devices: defaultStormDevices('condenser'),
        }),
      ],
      roofTotalDevices: [stack(100), funnel(150), horizontal(150), horizontal(200), horizontal(250)],
    },
    septic: { inflowRatio: 0.6, waterHeight: own(2.6), surfaceOverride: null },
    grease: {
      mealRatio: 0.4,
      mealsOverride: null,
      wastePerMeal: 23,
      hours: 1.5,
      factor: 1.5,
      waterHeight: own(2.6),
      surfaceOverride: null,
    },
  };
}

export const createSampleProject = (): ProjectInput => build(true);

export const createEmptyProject = (): ProjectInput => build(false);

export function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export const emptyFixtures = (): Record<Fixture, NumberInput> =>
  Object.fromEntries(FIXTURES.map((fixture) => [fixture, null])) as Record<Fixture, NumberInput>;

export function newArea(category: WaterArea['category']): WaterArea {
  return {
    id: newId(),
    name: category === 'domestic' ? 'Khu vực mới' : 'Nhu cầu kỹ thuật mới',
    category,
    method: category === 'domestic' ? 'person' : 'area',
    peopleMode: 'direct',
    people: null,
    units: null,
    personsPerUnit: null,
    area: null,
    rate: null,
    shifts: null,
    isResidential: false,
    note: '',
  };
}

export function newRoute(type: RouteType): ColdRoute {
  return {
    id: newId(),
    name: 'Tuyến mới',
    type,
    floorFrom: null,
    floorTo: null,
    components: [],
    extra: emptyFixtures(),
    material: 'PPR',
    pn: 10,
    sizeOverride: null,
    includeInTotal: false,
  };
}

export function newDrainItem(fixture: DrainFixture): DrainGroup['items'][number] {
  return { fixture, countSource: null, manualCount: null };
}

export const defaultTotalFactor = (type: DrainGroupType) => (type === 'vent' ? 0.5 : 1);

export function newDrainGroup(type: DrainGroupType): DrainGroup {
  return {
    id: newId(),
    name: 'Trục thoát mới',
    type,
    items: [newDrainItem('toilet')],
    totalFactor: defaultTotalFactor(type),
    length: null,
    material: 'uPVC',
    pn: 8,
    sizeOverride: null,
  };
}

export function defaultStormDevices(kind: StormAreaKind): StormDevice[] {
  switch (kind) {
    case 'roof':
      return [
        { type: 'stack', dn: 100, slope: 1 },
        { type: 'funnel', dn: 150, slope: 1 },
      ];
    case 'loggia':
      return [
        { type: 'stack', dn: 60, slope: 1 },
        { type: 'funnel', dn: 50, slope: 1 },
      ];
    case 'trunk':
      return [{ type: 'stack', dn: 100, slope: 1 }];
    case 'condenser':
      return [
        { type: 'funnel', dn: 50, slope: 1 },
        { type: 'stack', dn: 60, slope: 1 },
      ];
  }
}

export function newStormArea(kind: StormArea['kind']): StormArea {
  return {
    id: newId(),
    name: 'Khu vực mới',
    kind,
    planArea: null,
    wallArea: null,
    factorK: 2,
    sourceId: null,
    multiplier: null,
    devices: defaultStormDevices(kind),
  };
}

/** Giá trị mặc định của một trường "mặc định – có thể sửa" hoặc "tự tính" theo đường dẫn. */
export function defaultValueFor(input: ProjectInput, path: string): unknown {
  if (/Override$/i.test(path)) return null;
  const group = /^drainage\.groups\.(\d+)\.(totalFactor|material|pn)$/.exec(path);
  if (group) {
    const type = input.drainage.groups[Number(group[1])]?.type ?? 'stack';
    return group[2] === 'totalFactor' ? defaultTotalFactor(type) : group[2] === 'material' ? 'uPVC' : 8;
  }
  const route = /^cold\.(?:routes\.\d+|total)\.(material|pn)$/.exec(path);
  if (route) return route[1] === 'material' ? 'PPR' : 10;
  if (/^storm\.areas\.\d+\.factorK$/.test(path)) return 2;
  if (/^pump\.\w+\.\w+\.c$/.test(path)) return 140;
  return path
    .split('.')
    .reduce<unknown>((node, key) => (node as Record<string, unknown> | undefined)?.[key], createEmptyProject());
}
