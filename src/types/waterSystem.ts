/** Thông số đầu vào do người dùng nhập. */
export interface WaterSystemInput {
  projectName: string;
  /** Số tầng nổi. */
  floors: number;
  /** Số tầng hầm. */
  basements: number;
  /** Chiều cao trung bình tầng (m). */
  floorHeight: number;
  apartmentsPerFloor: number;
  peoplePerApartment: number;
  /** Tiêu chuẩn dùng nước (lít/người/ngày). */
  waterStandard: number;
  /** Hệ số không điều hòa ngày. */
  kDay: number;
  /** Hệ số không điều hòa giờ. */
  kHour: number;
  /** Thời gian dự trữ bể ngầm (ngày). */
  undergroundDays: number;
  /** Thời gian dự trữ bể mái (giờ). */
  roofHours: number;
}

export type NumericInputKey = Exclude<keyof WaterSystemInput, 'projectName'>;

export type InputErrors = Partial<Record<keyof WaterSystemInput, string>>;

/** Kết quả tính toán, giữ nguyên độ chính xác (chỉ làm tròn khi hiển thị). */
export interface CalculationResult {
  /** N – số người. */
  population: number;
  /** Qtb (m³/ngày). */
  avgDailyDemand: number;
  /** Qmax (m³/ngày). */
  maxDailyDemand: number;
  /** Qh (m³/h). */
  maxHourlyDemand: number;
  /** qs (l/s). */
  designFlow: number;
  /** m³. */
  undergroundTankVolume: number;
  /** m³. */
  roofTankVolume: number;
  /** m³/h. */
  pumpFlow: number;
  /** Hhh (m). */
  staticHead: number;
  /** Htt (m). */
  headLoss: number;
  /** Hbơm (m). */
  pumpHead: number;
  /** kW. */
  pumpPower: number;
  /** mm. */
  calcDiameter: number;
  dischargeDN: number;
  supplyRiserDN: number;
  /** l/s. */
  drainageFlow: number;
  drainageDN: number;
  /** m³. */
  septicVolume: number;
  /** Số van giảm áp. */
  prvCount: number;
}

/** Một dòng của bảng tính, dùng chung cho giao diện và file Excel. */
export interface ResultRow {
  key: keyof CalculationResult;
  no: number;
  label: string;
  symbol: string;
  formula: string;
  value: number;
  unit: string;
  /** Số chữ số thập phân khi hiển thị. */
  digits: number;
}

export interface SchematicFloor {
  /** Số thứ tự: tầng nổi 1..n, tầng hầm -1..-m. */
  number: number;
  label: string;
  kind: 'basement' | 'floor';
  /** Cao độ sàn (m), mặt đất = 0. */
  elevation: number;
}

/** Dữ liệu miền cho sơ đồ nguyên lý (chưa có tọa độ vẽ). */
export interface SchematicData {
  projectName: string;
  /** Sắp xếp từ dưới lên. */
  floors: SchematicFloor[];
  roofElevation: number;
  undergroundTankVolume: number;
  roofTankVolume: number;
  septicVolume: number;
  pumpFlow: number;
  pumpHead: number;
  pumpPower: number;
  dischargeDN: number;
  supplyRiserDN: number;
  drainageDN: number;
  /** Số tầng đặt van giảm áp trên trục cấp, từ trên xuống. */
  prvFloors: number[];
}
