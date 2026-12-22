// Kiểu dữ liệu dùng chung: đầu vào dự án và kết quả tính toán.

export type SheetId = 'c1' | 'c2' | 'c3' | 'c4' | 'c5' | 'c6' | 'c7' | 'c8';

/** Thiết bị cấp nước theo các cột D..K của C.4. */
export type Fixture = 'lavabo' | 'shower' | 'bath' | 'sink' | 'urinal' | 'toilet' | 'tap' | 'washer';

/** Thiết bị có đương lượng thoát nước trong C.5. */
export type DrainFixture = 'toilet' | 'urinal' | 'lavabo' | 'shower' | 'washer' | 'sink';

/** Mọi số người dùng nhập: null = chưa nhập. */
export type NumberInput = number | null;

export interface ProjectInfo {
  projectName: string;
  /** Ba trường dưới chỉ dùng cho bản vẽ. */
  floors: NumberInput;
  basements: NumberInput;
  floorHeight: NumberInput;
}

export interface WaterArea {
  id: string;
  name: string;
  category: 'domestic' | 'technical';
  method: 'person' | 'area';
  peopleMode: 'direct' | 'byUnit';
  people: NumberInput;
  units: NumberInput;
  personsPerUnit: NumberInput;
  area: NumberInput;
  rate: NumberInput;
  /** Để trống = 1 ca. */
  shifts: NumberInput;
  /** Khu căn hộ: nguồn định mức cho C.4 và số người cho C.8. */
  isResidential: boolean;
  note: string;
}

export interface WaterInput {
  areas: WaterArea[];
  reserveRatio: NumberInput;
  alphaMax: NumberInput;
  kDay: NumberInput;
  betaMaxOverride: NumberInput;
}

export interface TankInput {
  reserveDays: NumberInput;
  deadLevelPercent: NumberInput;
  undergroundOverride: NumberInput;
  rawShare: NumberInput;
  /** Bốn trường bể mái dưới đây nhập ở C.3. */
  pumpStarts: NumberInput;
  roofFactor: NumberInput;
  roofTankCount: NumberInput;
  roofTankOverride: NumberInput;
  inlet: { material: string; outside: NumberInput; wall: NumberInput; length: NumberInput };
  meterDN: string | null;
}

export interface PipeSegment {
  material: string;
  nominal: NumberInput;
  /** 'direct': nhập đường kính trong; 'wall': tính từ đường kính ngoài và bề dày. */
  insideMode: 'direct' | 'wall';
  inside: NumberInput;
  outside: NumberInput;
  wall: NumberInput;
  c: NumberInput;
  length: NumberInput;
}

export interface TransferPumpInput {
  running: NumberInput;
  standby: NumberInput;
  flowOverride: NumberInput;
  discharge: PipeSegment;
  suction: PipeSegment;
  staticHead: NumberInput;
  localLossRatio: NumberInput;
  freeHead: NumberInput;
  reserveRatio: NumberInput;
  headOverride: NumberInput;
}

export interface BoosterPumpInput {
  sourceRouteId: string | null;
  pumpCount: NumberInput;
  flowOverride: NumberInput;
  discharge: PipeSegment;
  suction: PipeSegment;
  staticHead: NumberInput;
  localLossRatio: NumberInput;
  freeHead: NumberInput;
  reserveRatio: NumberInput;
  headOverride: NumberInput;
}

export interface VesselInput {
  startsPerHour: NumberInput;
  p1: NumberInput;
  p2: NumberInput;
  volumeOverride: NumberInput;
  pn: string;
}

export interface PumpInput {
  transfer: TransferPumpInput;
  booster: BoosterPumpInput;
  vessel: VesselInput;
}

export type RouteType = 'branch' | 'riser' | 'boosted' | 'gravity';

export interface RouteComponent {
  /** Chỉ được tham chiếu tuyến đứng trước. */
  routeId: string;
  factor: NumberInput;
}

export interface PipeChoice {
  material: string;
  pn: NumberInput;
  /** Đường kính ngoài chọn tay; null = tự chọn. */
  sizeOverride: NumberInput;
}

export interface ColdRoute extends PipeChoice {
  id: string;
  name: string;
  type: RouteType;
  /** Tầng phục vụ (âm = hầm), dùng cho bản vẽ. */
  floorFrom: NumberInput;
  floorTo: NumberInput;
  components: RouteComponent[];
  extra: Record<Fixture, NumberInput>;
  includeInTotal: boolean;
}

export interface ColdInput {
  aOverride: NumberInput;
  routes: ColdRoute[];
  /** Ống của dòng "Tổng số thiết bị". */
  total: PipeChoice;
}

export type DrainGroupType = 'stack' | 'horizontal' | 'vent';

export interface DrainItem {
  fixture: DrainFixture;
  /** id tuyến C.4, 'TOTAL' (dòng tổng C.4) hoặc null (nhập tay). */
  countSource: string | null;
  manualCount: NumberInput;
}

export interface DrainGroup {
  id: string;
  name: string;
  type: DrainGroupType;
  items: DrainItem[];
  totalFactor: NumberInput;
  length: NumberInput;
  material: string;
  pn: NumberInput;
  sizeOverride: NumberInput;
}

export interface DrainageInput {
  groups: DrainGroup[];
}

export type StormAreaKind = 'roof' | 'loggia' | 'condenser' | 'trunk';

export interface StormDevice {
  type: 'funnel' | 'stack' | 'horizontal';
  dn: number;
  /** Độ dốc (%), chỉ có ý nghĩa với ống ngang. */
  slope: 1 | 2;
}

export interface StormArea {
  id: string;
  name: string;
  kind: StormAreaKind;
  planArea: NumberInput;
  wallArea: NumberInput;
  factorK: NumberInput;
  /** Chỉ cho 'trunk': khu vực nguồn và số tầng gom. */
  sourceId: string | null;
  multiplier: NumberInput;
  devices: StormDevice[];
}

export interface StormInput {
  q5: NumberInput;
  areas: StormArea[];
  roofTotalDevices: StormDevice[];
}

export interface SepticInput {
  inflowRatio: NumberInput;
  waterHeight: NumberInput;
  surfaceOverride: NumberInput;
}

export interface GreaseInput {
  mealRatio: NumberInput;
  mealsOverride: NumberInput;
  wastePerMeal: NumberInput;
  hours: NumberInput;
  factor: NumberInput;
  waterHeight: NumberInput;
  surfaceOverride: NumberInput;
}

export interface ProjectInput {
  schemaVersion: 3;
  info: ProjectInfo;
  water: WaterInput;
  tank: TankInput;
  pump: PumpInput;
  cold: ColdInput;
  drainage: DrainageInput;
  storm: StormInput;
  septic: SepticInput;
  grease: GreaseInput;
}

// ----- Kết quả tính toán -----

/** Vai trò quyết định màu ô: đầu vào, mặc định, nhập tay, kết quả, liên kết. */
export type RowRole = 'input' | 'default' | 'override' | 'result' | 'linked';

export type CalcStatus = 'pass' | 'fail' | 'check';

export type CellValue = number | string | null;

/** Một giá trị của bảng tính; dùng chung cho giao diện, "Xem chi tiết phép tính" và Excel. */
export interface CalcRow {
  key: string;
  sheet: SheetId;
  /** Địa chỉ ô trong sheet Excel. */
  cell: string;
  /** true: tham số chỉ có trên website, không phải ô của bảng tính gốc và không ghi ra Excel. */
  auxiliary: boolean;
  label: string;
  symbol: string;
  unit: string;
  role: RowRole;
  /** null kèm `reason` = thiếu dữ liệu; null không có `reason` = để trống hợp lệ. */
  value: CellValue;
  digits: number;
  formula: string;
  /** Công thức thay số. */
  substitution: string;
  /** Nguồn của trường liên kết, ví dụ "Từ C.1 · J18". */
  source: string;
  status: CalcStatus | null;
  reason: string | null;
  /** Đường dẫn trường đầu vào trong ProjectInput; null nếu không sửa được. */
  path: string | null;
  /** Công thức Excel (không có dấu "="); null = ghi giá trị. */
  excel: string | null;
  /** Có chế độ Tự tính / Nhập tay. */
  /** Được phép để trống: công thức có sẵn giá trị thay thế. */
  optional?: boolean;
  overridable: boolean;
}

export interface SheetLine {
  /** Số hàng trên sheet. */
  row: number;
  kind: 'section' | 'item' | 'total';
  /** id khu vực/tuyến/nhóm tương ứng, nếu có. */
  id: string | null;
  title: string;
  /** Các giá trị của hàng, khóa theo tên cột. */
  cells: Record<string, CalcRow>;
}

export interface SheetResult {
  id: SheetId;
  name: string;
  title: string;
  rows: CalcRow[];
  lines: SheetLine[];
  status: CalcStatus;
}

export interface ValidationIssue {
  /** Đường dẫn trường, ví dụ "tank.reserveDays". */
  path: string;
  field: string;
  cause: string;
  fix: string;
}

export interface ProjectResult {
  sheets: Record<SheetId, SheetResult>;
  issues: ValidationIssue[];
}

// ----- Sơ đồ nguyên lý -----

export type DrainDestination = 'septic' | 'grease' | 'sewer';

export interface SchematicRiser {
  id: string;
  name: string;
  type: 'boosted' | 'gravity';
  from: number | null;
  to: number | null;
  diameter: number | null;
}

export interface SchematicStack {
  id: string;
  name: string;
  diameter: number | null;
  destination: DrainDestination;
}

/** Số liệu đưa lên bản vẽ; null = chưa có, bản vẽ không tự thay bằng số khác. */
export interface SchematicData {
  projectName: string;
  floors: number | null;
  basements: number | null;
  floorHeight: number | null;
  meterDN: number | null;
  inletDiameter: number | null;
  rawTank: number | null;
  cleanTank: number | null;
  transfer: { running: number | null; standby: number | null; flow: number | null; head: number | null; nominal: number | null };
  roofTank: { count: number | null; volume: number | null };
  booster: { count: number | null; flow: number | null; head: number | null; vessel: number | null };
  risers: SchematicRiser[];
  stacks: SchematicStack[];
  vents: { id: string; diameter: number | null }[];
  storm: { dn: number; count: number | null }[];
  septicVolume: number | null;
  greaseVolume: number | null;
}
