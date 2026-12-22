/**
 * Toàn bộ công thức tính toán (hàm thuần, không phụ thuộc React).
 * Đây là công thức GIẢ ĐỊNH cho bản demo.
 */
import type {
  CalculationResult,
  ResultRow,
  SchematicData,
  SchematicFloor,
  WaterSystemInput,
} from '../types/waterSystem';
import { ASSUMPTIONS, selectDrainageDN, selectSupplyDN } from './lookupTables';

export function calculatePrvCount(floors: number): number {
  const step = ASSUMPTIONS.prvFloorStep;
  return floors > step ? Math.floor((floors - 1) / step) : 0; // TODO: Thay bằng công thức thực tế theo spec
}

export function calculateWaterSystem(input: WaterSystemInput): CalculationResult {
  const population = input.floors * input.apartmentsPerFloor * input.peoplePerApartment; // TODO: Thay bằng công thức thực tế theo spec
  const avgDailyDemand = (population * input.waterStandard) / 1000; // TODO: Thay bằng công thức thực tế theo spec
  const maxDailyDemand = avgDailyDemand * input.kDay; // TODO: Thay bằng công thức thực tế theo spec
  const maxHourlyDemand = (maxDailyDemand / 24) * input.kHour; // TODO: Thay bằng công thức thực tế theo spec
  const designFlow = maxHourlyDemand / 3.6; // TODO: Thay bằng công thức thực tế theo spec
  const undergroundTankVolume = maxDailyDemand * input.undergroundDays; // TODO: Thay bằng công thức thực tế theo spec
  const roofTankVolume = (maxDailyDemand / 24) * input.roofHours; // TODO: Thay bằng công thức thực tế theo spec
  const pumpFlow = maxHourlyDemand; // TODO: Thay bằng công thức thực tế theo spec
  const staticHead =
    (input.floors + input.basements) * input.floorHeight +
    ASSUMPTIONS.tankDepth +
    ASSUMPTIONS.roofTankRise; // TODO: Thay bằng công thức thực tế theo spec
  const headLoss = staticHead * ASSUMPTIONS.headLossRatio; // TODO: Thay bằng công thức thực tế theo spec
  const pumpHead = staticHead + headLoss + ASSUMPTIONS.freeHead; // TODO: Thay bằng công thức thực tế theo spec
  const pumpPower = (9.81 * (pumpFlow / 3600) * pumpHead) / ASSUMPTIONS.pumpEfficiency; // TODO: Thay bằng công thức thực tế theo spec
  const calcDiameter =
    Math.sqrt((4 * (designFlow / 1000)) / (Math.PI * ASSUMPTIONS.pipeVelocity)) * 1000; // TODO: Thay bằng công thức thực tế theo spec
  // Hai kết quả tách riêng để sau này dùng công thức khác nhau.
  const dischargeDN = selectSupplyDN(calcDiameter); // TODO: Thay bằng công thức thực tế theo spec
  const supplyRiserDN = selectSupplyDN(calcDiameter); // TODO: Thay bằng công thức thực tế theo spec
  const drainageFlow = designFlow + ASSUMPTIONS.toiletFlow; // TODO: Thay bằng công thức thực tế theo spec
  const drainageDN = selectDrainageDN(drainageFlow); // TODO: Thay bằng công thức thực tế theo spec
  const septicVolume = ASSUMPTIONS.septicRatio * maxDailyDemand; // TODO: Thay bằng công thức thực tế theo spec

  return {
    population,
    avgDailyDemand,
    maxDailyDemand,
    maxHourlyDemand,
    designFlow,
    undergroundTankVolume,
    roofTankVolume,
    pumpFlow,
    staticHead,
    headLoss,
    pumpHead,
    pumpPower,
    calcDiameter,
    dischargeDN,
    supplyRiserDN,
    drainageFlow,
    drainageDN,
    septicVolume,
    prvCount: calculatePrvCount(input.floors),
  };
}

type RowDefinition = Omit<ResultRow, 'no' | 'value'>;

const ROW_DEFINITIONS: readonly RowDefinition[] = [
  { key: 'population', label: 'Dân số tính toán', symbol: 'N', formula: 'N = số tầng × số căn/tầng × số người/căn', unit: 'người', digits: 0 },
  { key: 'avgDailyDemand', label: 'Lưu lượng trung bình ngày', symbol: 'Qtb', formula: 'Qtb = N × q / 1000', unit: 'm³/ngày', digits: 2 },
  { key: 'maxDailyDemand', label: 'Tổng lưu lượng ngày đêm (lớn nhất)', symbol: 'Qmax', formula: 'Qmax = Qtb × Kngày', unit: 'm³/ngày', digits: 2 },
  { key: 'maxHourlyDemand', label: 'Lưu lượng giờ lớn nhất', symbol: 'Qh', formula: 'Qh = Qmax / 24 × Kgiờ', unit: 'm³/h', digits: 2 },
  { key: 'designFlow', label: 'Lưu lượng tính toán', symbol: 'qs', formula: 'qs = Qh / 3,6', unit: 'l/s', digits: 3 },
  { key: 'undergroundTankVolume', label: 'Dung tích bể nước ngầm', symbol: 'Vng', formula: 'Vng = Qmax × thời gian dự trữ (ngày)', unit: 'm³', digits: 2 },
  { key: 'roofTankVolume', label: 'Dung tích bể nước mái', symbol: 'Vm', formula: 'Vm = Qmax / 24 × thời gian dự trữ (giờ)', unit: 'm³', digits: 2 },
  { key: 'pumpFlow', label: 'Lưu lượng bơm', symbol: 'Qb', formula: 'Qb = Qh', unit: 'm³/h', digits: 2 },
  { key: 'staticHead', label: 'Chiều cao bơm hình học', symbol: 'Hhh', formula: `Hhh = (tầng nổi + tầng hầm) × h + ${ASSUMPTIONS.tankDepth} + ${ASSUMPTIONS.roofTankRise}`, unit: 'm', digits: 2 },
  { key: 'headLoss', label: 'Tổn thất áp lực', symbol: 'Htt', formula: `Htt = Hhh × ${ASSUMPTIONS.headLossRatio.toLocaleString('vi-VN')}`, unit: 'm', digits: 2 },
  { key: 'pumpHead', label: 'Cột áp bơm', symbol: 'Hb', formula: `Hb = Hhh + Htt + ${ASSUMPTIONS.freeHead}`, unit: 'm', digits: 2 },
  { key: 'pumpPower', label: 'Công suất bơm', symbol: 'P', formula: `P = 9,81 × (Qb / 3600) × Hb / ${ASSUMPTIONS.pumpEfficiency.toLocaleString('vi-VN')}`, unit: 'kW', digits: 3 },
  { key: 'calcDiameter', label: 'Đường kính tính toán', symbol: 'd', formula: `d = √(4 × qs / 1000 / (π × ${ASSUMPTIONS.pipeVelocity.toLocaleString('vi-VN')})) × 1000`, unit: 'mm', digits: 2 },
  { key: 'dischargeDN', label: 'Đường kính ống đẩy của bơm', symbol: 'DNđ', formula: 'DN nhỏ nhất ≥ d', unit: 'mm', digits: 0 },
  { key: 'supplyRiserDN', label: 'Đường kính trục cấp nước', symbol: 'DNc', formula: 'DN nhỏ nhất ≥ d', unit: 'mm', digits: 0 },
  { key: 'drainageFlow', label: 'Lưu lượng thoát nước tính toán', symbol: 'qth', formula: `qth = qs + ${ASSUMPTIONS.toiletFlow.toLocaleString('vi-VN')}`, unit: 'l/s', digits: 3 },
  { key: 'drainageDN', label: 'Đường kính trục thoát nước', symbol: 'DNt', formula: 'DN nhỏ nhất có khả năng tải ≥ qth', unit: 'mm', digits: 0 },
  { key: 'septicVolume', label: 'Dung tích bể tự hoại', symbol: 'Vth', formula: `Vth = ${ASSUMPTIONS.septicRatio.toLocaleString('vi-VN')} × Qmax`, unit: 'm³', digits: 2 },
  { key: 'prvCount', label: 'Số van giảm áp trên trục cấp', symbol: 'nv', formula: `nv = phần nguyên của (số tầng − 1) / ${ASSUMPTIONS.prvFloorStep}, khi số tầng > ${ASSUMPTIONS.prvFloorStep}`, unit: 'cái', digits: 0 },
];

/** Dùng chung cho bảng trên giao diện và sheet BangTinh trong file Excel. */
export function buildResultRows(result: CalculationResult): ResultRow[] {
  return ROW_DEFINITIONS.map((definition, index) => ({
    ...definition,
    no: index + 1,
    value: result[definition.key],
  }));
}

export function buildSchematicData(
  input: WaterSystemInput,
  result: CalculationResult,
): SchematicData {
  const floors: SchematicFloor[] = [];
  for (let b = input.basements; b >= 1; b -= 1) {
    floors.push({ number: -b, label: `Hầm B${b}`, kind: 'basement', elevation: -b * input.floorHeight });
  }
  for (let f = 1; f <= input.floors; f += 1) {
    floors.push({ number: f, label: `Tầng ${f}`, kind: 'floor', elevation: (f - 1) * input.floorHeight });
  }

  const prvFloors = Array.from(
    { length: result.prvCount },
    (_, k) => input.floors - (k + 1) * ASSUMPTIONS.prvFloorStep, // TODO: Thay bằng công thức thực tế theo spec
  );

  return {
    projectName: input.projectName,
    floors,
    roofElevation: input.floors * input.floorHeight,
    undergroundTankVolume: result.undergroundTankVolume,
    roofTankVolume: result.roofTankVolume,
    septicVolume: result.septicVolume,
    pumpFlow: result.pumpFlow,
    pumpHead: result.pumpHead,
    pumpPower: result.pumpPower,
    dischargeDN: result.dischargeDN,
    supplyRiserDN: result.supplyRiserDN,
    drainageDN: result.drainageDN,
    prvFloors,
  };
}
