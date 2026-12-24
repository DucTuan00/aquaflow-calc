// Kiểm tra dữ liệu đầu vào bằng Zod (kiểu, miền giá trị, tham chiếu) để engine bỏ qua trường sai
// và giao diện báo lỗi tại trường.
import { z } from 'zod';
import { FIXTURE_LABELS, SCHEMA_VERSION } from '../constants/defaults';
import type { ProjectInput, ValidationIssue } from '../types/waterSystem';
import { DRAIN_SIZE_TO_UPVC, METER_OPTIONS, PPR_PN_OPTIONS, pprPipes, stormCapacity } from './lookupTables';
import { normalize } from './excelMath';

type NumberKind = 'int' | 'nonneg' | 'positive' | 'count' | 'positiveInt';

/** Thông điệp dạng "nguyên nhân|cách xử lý". */
const MESSAGES = {
  type: 'Sai kiểu dữ liệu|Nhập một số',
  int: 'Phải là số nguyên|Nhập số nguyên, không có phần thập phân',
  nonneg: 'Không được âm|Nhập số lớn hơn hoặc bằng 0',
  positive: 'Phải lớn hơn 0|Nhập số lớn hơn 0',
};

/** `rules`: áp quy tắc miền giá trị. Không áp thì chỉ kiểm tra cấu trúc và kiểu dữ liệu. */
function buildSchema(rules: boolean) {
  const num = (kind: NumberKind = 'nonneg') => {
    let schema = z.number(MESSAGES.type);
    if (rules) {
      if (kind === 'int' || kind === 'count' || kind === 'positiveInt') schema = schema.int(MESSAGES.int);
      if (kind === 'nonneg' || kind === 'count') schema = schema.nonnegative(MESSAGES.nonneg);
      if (kind === 'positive' || kind === 'positiveInt') schema = schema.positive(MESSAGES.positive);
    }
    return schema.nullable();
  };
  const text = z.string();

  const pipe = z.object({
    material: text,
    nominal: num('positive'),
    inside: num('positive'),
    c: num('positive'),
    length: num('positive'),
  });
  const pipeChoice = { material: text, pn: num('positive'), sizeOverride: num('positive') };
  const fixtures = z.object(
    Object.fromEntries(Object.keys(FIXTURE_LABELS).map((key) => [key, num('count')])) as Record<
      keyof typeof FIXTURE_LABELS,
      ReturnType<typeof num>
    >,
  );
  const drainFixture = z.enum(['toilet', 'urinal', 'lavabo', 'shower', 'washer', 'sink']);
  const device = z.object({
    type: z.enum(['funnel', 'stack', 'horizontal']),
    dn: z.number(),
    slope: z.union([z.literal(1), z.literal(2)]),
  });

  return z.object({
    schemaVersion: z.literal(SCHEMA_VERSION),
    info: z.object({
      projectName: text,
      floors: num('positiveInt'),
      basements: num('count'),
      floorHeight: num('positive'),
    }),
    water: z.object({
      areas: z.array(
        z.object({
          id: text,
          name: text,
          category: z.enum(['domestic', 'technical']),
          method: z.enum(['person', 'area']),
          peopleMode: z.enum(['direct', 'byUnit']),
          people: num('count'),
          units: num('count'),
          personsPerUnit: num(),
          area: num(),
          rate: num(),
          shifts: num('positive'),
          isResidential: z.boolean(),
          note: text,
        }),
      ),
      reserveRatio: num(),
      alphaMax: num('positive'),
      kDay: num('positive'),
      betaMaxOverride: num('positive'),
    }),
    tank: z.object({
      reserveDays: num('positive'),
      deadLevelPercent: num(),
      undergroundOverride: num('positive'),
      rawShare: num(),
      pumpStarts: num('positive'),
      roofFactor: num('positive'),
      roofTankCount: num('positiveInt'),
      roofTankOverride: num('positive'),
      inlet: z.object({ material: text, outside: num('positive'), wall: num('positive'), length: num('positive') }),
      meterDN: text.nullable(),
    }),
    pump: z.object({
      transfer: z.object({
        running: num('positiveInt'),
        standby: num('count'),
        flowOverride: num('positive'),
        discharge: pipe,
        suction: pipe,
        staticHead: num(),
        localLossRatio: num(),
        freeHead: num(),
        reserveRatio: num(),
        headOverride: num('positive'),
      }),
      booster: z.object({
        sourceRouteId: text.nullable(),
        pumpCount: num('positiveInt'),
        flowOverride: num('positive'),
        discharge: pipe,
        suction: pipe,
        staticHead: num(),
        localLossRatio: num(),
        freeHead: num(),
        reserveRatio: num(),
        headOverride: num('positive'),
      }),
      vessel: z.object({
        startsPerHour: num('positive'),
        p1: num('positive'),
        p2: num(),
        volumeOverride: num('positive'),
        pn: text,
      }),
    }),
    cold: z.object({
      aOverride: num('positive'),
      routes: z.array(
        z.object({
          id: text,
          name: text,
          type: z.enum(['branch', 'riser', 'boosted', 'gravity']),
          floorFrom: num('int'),
          floorTo: num('int'),
          components: z.array(z.object({ routeId: text, factor: num() })),
          extra: fixtures,
          includeInTotal: z.boolean(),
          ...pipeChoice,
        }),
      ),
      total: z.object(pipeChoice),
    }),
    drainage: z.object({
      groups: z.array(
        z.object({
          id: text,
          name: text,
          type: z.enum(['stack', 'horizontal', 'vent']),
          items: z.array(
            z.object({
              fixture: drainFixture,
              countSource: text.nullable(),
              manualCount: num('count'),
            }),
          ),
          totalFactor: num('positive'),
          length: num('positive'),
          material: text,
          pn: num('positive'),
          sizeOverride: num('positive'),
        }),
      ),
    }),
    storm: z.object({
      q5: num('positive'),
      areas: z.array(
        z.object({
          id: text,
          name: text,
          kind: z.enum(['roof', 'loggia', 'condenser', 'trunk']),
          planArea: num(),
          wallArea: num(),
          factorK: num('positive'),
          sourceId: text.nullable(),
          multiplier: num('positiveInt'),
          devices: z.array(device),
        }),
      ),
      roofTotalDevices: z.array(device),
    }),
    septic: z.object({ inflowRatio: num('positive'), waterHeight: num('positive'), surfaceOverride: num('positive') }),
    grease: z.object({
      mealRatio: num(),
      mealsOverride: num(),
      wastePerMeal: num('positive'),
      hours: num('positive'),
      factor: num('positive'),
      waterHeight: num('positive'),
      surfaceOverride: num('positive'),
    }),
  });
}

const RULE_SCHEMA = buildSchema(true);
const STRUCTURE_SCHEMA = buildSchema(false);

/** Tên trường theo đường dẫn, chỉ số mảng thay bằng "*". */
const FIELD_LABELS: Record<string, string> = {
  schemaVersion: 'Phiên bản dữ liệu dự án',
  'info.projectName': 'Tên dự án',
  'info.floors': 'Số tầng nổi',
  'info.basements': 'Số tầng hầm',
  'info.floorHeight': 'Chiều cao tầng',
  'water.areas': 'Danh sách khu vực',
  'water.areas.*.people': 'Số người',
  'water.areas.*.units': 'Số lượng phòng/căn',
  'water.areas.*.personsPerUnit': 'Số người mỗi phòng/căn',
  'water.areas.*.area': 'Diện tích sàn',
  'water.areas.*.rate': 'Mức tiêu thụ',
  'water.areas.*.shifts': 'Số ca làm việc',
  'water.areas.*.isResidential': 'Khu căn hộ',
  'water.reserveRatio': 'Tỷ lệ lưu lượng dự phòng',
  'water.alphaMax': 'Hệ số αmax',
  'water.kDay': 'Hệ số K ngày',
  'water.betaMaxOverride': 'Hệ số βmax nhập tay',
  'tank.reserveDays': 'Số ngày dự trữ nước',
  'tank.deadLevelPercent': 'Hệ số mực nước chết',
  'tank.undergroundOverride': 'Thể tích bể ngầm chọn tay',
  'tank.rawShare': 'Tỷ lệ bể nước thô',
  'tank.pumpStarts': 'Số lần đóng mở bơm trong ngày',
  'tank.roofFactor': 'Hệ số dự trữ két',
  'tank.roofTankCount': 'Số két nước',
  'tank.roofTankOverride': 'Thể tích mỗi két chọn tay',
  'tank.inlet.outside': 'Đường kính ngoài ống cấp vào bể',
  'tank.inlet.wall': 'Bề dày ống cấp vào bể',
  'tank.inlet.length': 'Chiều dài ống cấp vào bể',
  'tank.meterDN': 'Cỡ đồng hồ',
  'pump.transfer.running': 'Số bơm chuyển chạy đồng thời',
  'pump.transfer.standby': 'Số bơm chuyển dự phòng',
  'pump.transfer.flowOverride': 'Lưu lượng bơm chuyển chọn tay',
  'pump.transfer.headOverride': 'Cột áp bơm chuyển chọn tay',
  'pump.booster.sourceRouteId': 'Tuyến cấp bởi bơm tăng áp',
  'pump.booster.pumpCount': 'Số bơm tăng áp',
  'pump.booster.flowOverride': 'Lưu lượng bơm tăng áp chọn tay',
  'pump.booster.headOverride': 'Cột áp bơm tăng áp chọn tay',
  'pump.vessel.startsPerHour': 'Số lần khởi động bơm mỗi giờ',
  'pump.vessel.p1': 'Áp lực mở bơm P1',
  'pump.vessel.p2': 'Áp lực đóng bơm P2',
  'pump.vessel.volumeOverride': 'Thể tích bình tích áp chọn tay',
  'cold.aOverride': 'Trị số a nhập tay',
  'cold.routes.*.floorFrom': 'Tầng bắt đầu',
  'cold.routes.*.floorTo': 'Tầng kết thúc',
  'cold.routes.*.components.*.routeId': 'Tuyến thành phần',
  'cold.routes.*.components.*.factor': 'Hệ số nhân tuyến thành phần',
  'cold.routes.*.material': 'Vật liệu ống',
  'cold.routes.*.pn': 'Áp lực PN',
  'cold.routes.*.sizeOverride': 'Đường kính ngoài chọn tay',
  'cold.total.material': 'Vật liệu ống dòng tổng',
  'cold.total.pn': 'Áp lực PN dòng tổng',
  'cold.total.sizeOverride': 'Đường kính ống dòng tổng chọn tay',
  'drainage.groups.*.items.*.countSource': 'Nguồn số lượng thiết bị',
  'drainage.groups.*.items.*.manualCount': 'Số lượng thiết bị',
  'drainage.groups.*.totalFactor': 'Hệ số nhân tổng đương lượng',
  'drainage.groups.*.length': 'Chiều dài ống',
  'drainage.groups.*.pn': 'Áp lực PN',
  'drainage.groups.*.sizeOverride': 'Đường kính ngoài chọn tay',
  'storm.q5': 'Cường độ mưa q5',
  'storm.areas.*.planArea': 'Diện tích mặt bằng',
  'storm.areas.*.wallArea': 'Diện tích tường',
  'storm.areas.*.factorK': 'Hệ số điều chỉnh k',
  'storm.areas.*.sourceId': 'Khu vực nguồn',
  'storm.areas.*.multiplier': 'Số tầng gom',
  'storm.areas.*.devices': 'Thiết bị thoát mưa',
  'storm.roofTotalDevices': 'Thiết bị tổng mái',
  'septic.inflowRatio': 'Tỷ lệ nước vào bể tự hoại',
  'septic.waterHeight': 'Chiều cao mực nước bể tự hoại',
  'septic.surfaceOverride': 'Diện tích bể tự hoại chọn tay',
  'grease.mealRatio': 'Tỷ lệ suất ăn trên số người',
  'grease.mealsOverride': 'Số khẩu phần ăn nhập tay',
  'grease.wastePerMeal': 'Tiêu chuẩn thải nước',
  'grease.hours': 'Thời gian lưu nước',
  'grease.factor': 'Hệ số sử dụng',
  'grease.waterHeight': 'Chiều cao mực nước bể tách mỡ',
  'grease.surfaceOverride': 'Diện tích bể tách mỡ chọn tay',
};

const PIPE_LABELS: Record<string, string> = {
  material: 'Vật liệu',
  nominal: 'Đường kính danh nghĩa',
  inside: 'Đường kính trong',
  outside: 'Đường kính ngoài',
  wall: 'Bề dày',
  c: 'Hệ số nhám c',
  length: 'Chiều dài',
};
const PIPE_NAMES: Record<string, string> = {
  'pump.transfer.discharge': 'ống đẩy bơm chuyển',
  'pump.transfer.suction': 'ống hút bơm chuyển',
  'pump.booster.discharge': 'ống đẩy bơm tăng áp',
  'pump.booster.suction': 'ống hút bơm tăng áp',
};

const COLLECTIONS: [RegExp, string, (project: ProjectInput, index: number) => string | undefined][] = [
  [/^water\.areas\.(\d+)/, 'Khu vực', (p, i) => p.water?.areas?.[i]?.name],
  [/^cold\.routes\.(\d+)/, 'Tuyến', (p, i) => p.cold?.routes?.[i]?.name],
  [/^drainage\.groups\.(\d+)/, 'Trục thoát', (p, i) => p.drainage?.groups?.[i]?.name],
  [/^storm\.areas\.(\d+)/, 'Khu vực thoát mưa', (p, i) => p.storm?.areas?.[i]?.name],
];

function fieldName(path: string, data: unknown): string {
  const pipe = /^(pump\.\w+\.\w+)\.(\w+)$/.exec(path);
  if (pipe && PIPE_NAMES[pipe[1]]) return `${PIPE_LABELS[pipe[2]] ?? pipe[2]} ${PIPE_NAMES[pipe[1]]}`;

  const pattern = path.replace(/\.\d+/g, '.*');
  const fixture = /extra\.(\w+)$/.exec(path)?.[1];
  const label = fixture
    ? `Số lượng ${FIXTURE_LABELS[fixture as keyof typeof FIXTURE_LABELS]?.toLowerCase() ?? fixture}`
    : (FIELD_LABELS[pattern] ?? path);

  for (const [regex, kind, name] of COLLECTIONS) {
    const match = regex.exec(path);
    if (match) {
      const index = Number(match[1]);
      return `${label} (${kind} "${name(data as ProjectInput, index) || index + 1}")`;
    }
  }
  return label;
}

function issue(path: string, message: string, data: unknown): ValidationIssue {
  const [cause, fix = 'Kiểm tra lại giá trị'] = message.split('|');
  return { path, field: fieldName(path, data), cause, fix };
}

function zodIssues(error: z.ZodError, data: unknown): ValidationIssue[] {
  return error.issues.map((item) => {
    const message = item.message.includes('|') ? item.message : 'Thiếu hoặc sai dữ liệu|Kiểm tra lại giá trị';
    return issue(item.path.join('.'), message, data);
  });
}

/** Quy tắc liên quan nhiều trường: tham chiếu, danh mục, quan hệ lớn bé. */
function crossIssues(project: ProjectInput): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const add = (path: string, message: string) => issues.push(issue(path, message, project));
  const unique = (path: string, items: { id: string }[]) => {
    items.forEach((item, index) => {
      if (items.findIndex((other) => other.id === item.id) !== index) {
        add(`${path}.${index}.id`, 'Trùng mã|Xóa và thêm lại mục này');
      }
    });
  };

  const { water, tank, pump, cold, drainage, storm } = project;
  unique('water.areas', water.areas);
  unique('cold.routes', cold.routes);
  unique('drainage.groups', drainage.groups);
  unique('storm.areas', storm.areas);

  const residential = water.areas.filter((area) => area.isResidential);
  if (residential.length !== 1) {
    add('water.areas', 'Phải có đúng một khu căn hộ|Đánh dấu một khu vực sinh hoạt là khu căn hộ');
  }
  water.areas.forEach((area, index) => {
    if (area.isResidential && (area.category !== 'domestic' || area.method !== 'person')) {
      add(`water.areas.${index}.isResidential`, 'Khu căn hộ phải là nước sinh hoạt tính theo người|Đổi cách tính của khu vực');
    }
  });

  if (tank.meterDN !== null && !METER_OPTIONS.includes(tank.meterDN)) {
    add('tank.meterDN', 'Không có trong danh mục đồng hồ|Chọn một cỡ trong danh sách');
  }

  const { p1, p2 } = pump.vessel;
  if (p1 !== null && p2 !== null && p1 <= p2) {
    add('pump.vessel.p1', 'P1 phải lớn hơn P2|Tăng P1 hoặc giảm P2');
  }
  if (tank.inlet.outside !== null && tank.inlet.wall !== null && tank.inlet.outside - tank.inlet.wall * 2 <= 0) {
    add('tank.inlet.wall', 'Bề dày quá lớn so với đường kính ngoài|Giảm bề dày hoặc tăng đường kính ngoài');
  }

  const routeIds = cold.routes.map((route) => route.id);
  const source = pump.booster.sourceRouteId;
  if (source !== null && !routeIds.includes(source)) {
    add('pump.booster.sourceRouteId', 'Tuyến không còn tồn tại|Chọn lại tuyến cấp bởi bơm tăng áp');
  }

  const checkPipe = (path: string, choice: { material: string; pn: number | null; sizeOverride: number | null }) => {
    if (choice.material !== 'PPR') {
      add(`${path}.material`, 'Database chỉ có đường kính trong của ống PPR|Chọn vật liệu PPR');
    }
    if (choice.pn !== null && !PPR_PN_OPTIONS.includes(choice.pn)) {
      add(`${path}.pn`, 'Không có trong danh mục|Chọn PN trong danh sách');
    } else if (
      choice.pn !== null &&
      choice.sizeOverride !== null &&
      !pprPipes(choice.pn).some((pipe) => pipe.outside === choice.sizeOverride)
    ) {
      add(`${path}.sizeOverride`, 'Không có cỡ ống này trong danh mục|Chọn cỡ trong danh sách');
    }
  };

  cold.routes.forEach((route, index) => {
    route.components.forEach((component, position) => {
      const target = routeIds.indexOf(component.routeId);
      if (target < 0 || target >= index) {
        add(
          `cold.routes.${index}.components.${position}.routeId`,
          'Chỉ được tham chiếu tuyến đứng trước|Sắp xếp lại tuyến hoặc chọn tuyến khác',
        );
      }
    });
    checkPipe(`cold.routes.${index}`, route);
  });
  checkPipe('cold.total', cold.total);

  const drainSizes = Object.values(DRAIN_SIZE_TO_UPVC);
  drainage.groups.forEach((group, index) => {
    group.items.forEach((item, position) => {
      if (item.countSource !== null && item.countSource !== 'TOTAL' && !routeIds.includes(item.countSource)) {
        add(
          `drainage.groups.${index}.items.${position}.countSource`,
          'Tuyến nguồn không còn tồn tại|Chọn lại nguồn số lượng',
        );
      }
    });
    if (group.sizeOverride !== null && !drainSizes.includes(group.sizeOverride)) {
      add(`drainage.groups.${index}.sizeOverride`, 'Không có cỡ ống này trong danh mục|Chọn cỡ trong danh sách');
    }
  });

  const devicesValid = (devices: ProjectInput['storm']['roofTotalDevices']) =>
    devices.every((item) => stormCapacity(item.type, item.dn, item.slope) !== null);
  const duplicated = (devices: ProjectInput['storm']['roofTotalDevices']) =>
    new Set(devices.map((item) => `${item.type}-${item.dn}-${item.slope}`)).size !== devices.length;
  const checkDevices = (path: string, devices: ProjectInput['storm']['roofTotalDevices']) => {
    if (!devicesValid(devices)) add(path, 'Có DN không có dữ liệu năng lực|Chọn DN khác');
    else if (duplicated(devices)) add(path, 'Có thiết bị bị lặp|Xóa thiết bị trùng');
  };
  storm.areas.forEach((area, index) => {
    checkDevices(`storm.areas.${index}.devices`, area.devices);
    if (area.kind !== 'trunk') return;
    const target = storm.areas.findIndex((other) => other.id === area.sourceId);
    if (target < 0 || target >= index || storm.areas[target].kind === 'trunk') {
      add(`storm.areas.${index}.sourceId`, 'Khu vực nguồn phải đứng trước và không phải trục gom|Chọn khu vực khác');
    }
  });
  checkDevices('storm.roofTotalDevices', storm.roofTotalDevices);

  return issues;
}

/** Toàn bộ lỗi giá trị của một dự án đã đúng cấu trúc. */
export function validateProject(project: ProjectInput): ValidationIssue[] {
  const result = RULE_SCHEMA.safeParse(project);
  return [...(result.success ? [] : zodIssues(result.error, project)), ...crossIssues(project)];
}

/**
 * Chuyển dữ liệu đã lưu ở bản 2 hoặc bản 3 sang bản 4 trên một bản sao; bản khác giữ nguyên để
 * bước kiểm tra cấu trúc quyết định. Các trường đã bỏ được zod loại.
 */
function upgradeStored(data: unknown): unknown {
  const version = (data as { schemaVersion?: unknown } | null)?.schemaVersion;
  if (version !== 2 && version !== 3) return data;
  type OldPipe = { insideMode?: unknown; inside?: number | null; outside?: number | null; wall?: number | null };
  const next = structuredClone(data) as {
    schemaVersion: number;
    pump?: {
      transfer?: { discharge?: OldPipe; suction?: OldPipe };
      booster?: { discharge?: OldPipe; suction?: OldPipe };
    };
    drainage?: { groups?: { id?: unknown; items?: { fixture?: unknown; countSource?: unknown; manualCount?: unknown }[] }[] };
  };
  next.schemaVersion = SCHEMA_VERSION;
  if (version === 2) {
    // Bản 2 không cộng tiểu vào trục gom xí và để số lượng nhập tay bằng 0; nay lấy từ dòng tổng C.4.
    const items = next.drainage?.groups?.find((group) => group?.id === 'xi-gom')?.items ?? [];
    for (const item of items) {
      if (item?.fixture === 'urinal' && item.countSource === null && (item.manualCount === 0 || item.manualCount === null)) {
        item.countSource = 'TOTAL';
        item.manualCount = null;
      }
    }
  }
  // Bản 2 và 3 cho phép tính đường kính trong từ đường kính ngoài và bề dày; bản 4 nhập trực tiếp.
  const pipes = [
    next.pump?.transfer?.discharge,
    next.pump?.transfer?.suction,
    next.pump?.booster?.discharge,
    next.pump?.booster?.suction,
  ];
  for (const pipe of pipes) {
    if (pipe && pipe.insideMode === 'wall' && (pipe.inside === null || pipe.inside === undefined)) {
      if (typeof pipe.outside === 'number' && typeof pipe.wall === 'number') {
        pipe.inside = normalize(pipe.outside - pipe.wall * 2);
      }
    }
  }
  return next;
}

/**
 * Kiểm tra cấu trúc dữ liệu đọc từ bộ nhớ trình duyệt. Ô trống hoặc giá trị ngoài miền vẫn hợp lệ
 * (đó là phần người dùng đang nhập dở). Dữ liệu bản 2 và 3 được chuyển sang bản 4; trả null nếu sai
 * cấu trúc hoặc thuộc phiên bản khác.
 */
export function parseStoredProject(data: unknown): ProjectInput | null {
  const result = STRUCTURE_SCHEMA.safeParse(upgradeStored(data));
  return result.success ? (result.data as ProjectInput) : null;
}
