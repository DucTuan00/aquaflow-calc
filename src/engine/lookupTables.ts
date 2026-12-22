/**
 * Hằng số giả định và bảng tra cho bản demo.
 * Khi có spec chính thức, chỉ cần sửa tại đây và trong calculations.ts.
 */
export const ASSUMPTIONS = {
  /** Vận tốc nước trong ống (m/s). */
  pipeVelocity: 1.5, // TODO: Thay bằng công thức thực tế theo spec
  /** Chiều sâu bể ngầm (m). */
  tankDepth: 2, // TODO: Thay bằng công thức thực tế theo spec
  /** Độ cao đưa nước vào bể mái so với sàn mái (m). */
  roofTankRise: 3, // TODO: Thay bằng công thức thực tế theo spec
  /** Tỷ lệ tổn thất áp lực so với chiều cao hình học. */
  headLossRatio: 0.1, // TODO: Thay bằng công thức thực tế theo spec
  /** Áp lực tự do đầu ra (m). */
  freeHead: 2, // TODO: Thay bằng công thức thực tế theo spec
  /** Hiệu suất bơm. */
  pumpEfficiency: 0.65, // TODO: Thay bằng công thức thực tế theo spec
  /** Lưu lượng xả của xí (l/s). */
  toiletFlow: 1.6, // TODO: Thay bằng công thức thực tế theo spec
  /** Tỷ lệ dung tích bể tự hoại so với Qmax. */
  septicRatio: 0.75, // TODO: Thay bằng công thức thực tế theo spec
  /** Số tầng giữa hai van giảm áp. */
  prvFloorStep: 10, // TODO: Thay bằng công thức thực tế theo spec
} as const;

export type AssumptionKey = keyof typeof ASSUMPTIONS;

export const ASSUMPTION_LABELS: Record<AssumptionKey, { label: string; unit: string }> = {
  pipeVelocity: { label: 'Vận tốc nước trong ống', unit: 'm/s' },
  tankDepth: { label: 'Chiều sâu bể ngầm', unit: 'm' },
  roofTankRise: { label: 'Độ cao đưa nước vào bể mái', unit: 'm' },
  headLossRatio: { label: 'Tỷ lệ tổn thất áp lực', unit: 'hệ số' },
  freeHead: { label: 'Áp lực tự do đầu ra', unit: 'm' },
  pumpEfficiency: { label: 'Hiệu suất bơm', unit: 'hệ số' },
  toiletFlow: { label: 'Lưu lượng xả của xí', unit: 'l/s' },
  septicRatio: { label: 'Tỷ lệ dung tích bể tự hoại', unit: 'hệ số' },
  prvFloorStep: { label: 'Số tầng giữa hai van giảm áp', unit: 'tầng' },
};

/** Đường kính danh nghĩa ống cấp nước (mm). */
export const SUPPLY_DN_TABLE: readonly number[] = [
  15, 20, 25, 32, 40, 50, 65, 80, 100, 125, 150, 200, 250, 300, 350, 400, 500, 600,
]; // TODO: Thay bằng công thức thực tế theo spec

/** Khả năng thoát nước của ống đứng theo đường kính. */
export const DRAINAGE_DN_TABLE: readonly { dn: number; capacity: number }[] = [
  { dn: 100, capacity: 4 },
  { dn: 125, capacity: 7 },
  { dn: 150, capacity: 12 },
  { dn: 200, capacity: 25 },
  { dn: 250, capacity: 45 },
  { dn: 300, capacity: 75 },
  { dn: 400, capacity: 150 },
  { dn: 500, capacity: 260 },
]; // TODO: Thay bằng công thức thực tế theo spec

/**
 * Dung sai khi so sánh tại ngưỡng bảng tra, để sai số dấu phẩy động không làm
 * nhảy lên một cỡ ống. Công thức Excel dùng cùng giá trị này.
 */
export const LOOKUP_TOLERANCE = 1e-9;

/** DN nhỏ nhất >= d (mm); vượt bảng thì lấy cỡ lớn nhất. */
export function selectSupplyDN(diameter: number): number {
  const found = SUPPLY_DN_TABLE.find((dn) => dn >= diameter - LOOKUP_TOLERANCE);
  return found ?? SUPPLY_DN_TABLE[SUPPLY_DN_TABLE.length - 1];
}

/** DN nhỏ nhất tải được lưu lượng q (l/s); vượt bảng thì lấy cỡ lớn nhất. */
export function selectDrainageDN(flow: number): number {
  const found = DRAINAGE_DN_TABLE.find((row) => row.capacity >= flow - LOOKUP_TOLERANCE);
  return (found ?? DRAINAGE_DN_TABLE[DRAINAGE_DN_TABLE.length - 1]).dn;
}
