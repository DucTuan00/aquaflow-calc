import type { NumericInputKey, WaterSystemInput } from '../types/waterSystem';

export interface InputLimit {
  label: string;
  unit: string;
  min: number;
  max: number;
  integer: boolean;
  /** Bước tăng giảm trên ô nhập. */
  step: number;
}

/** Miền giá trị đầu vào: Zod và InputNumber cùng dùng. */
export const INPUT_LIMITS: Record<NumericInputKey, InputLimit> = {
  floors: { label: 'Số tầng nổi', unit: 'tầng', min: 3, max: 30, integer: true, step: 1 },
  basements: { label: 'Số tầng hầm', unit: 'tầng', min: 0, max: 3, integer: true, step: 1 },
  floorHeight: { label: 'Chiều cao trung bình tầng', unit: 'm', min: 2.5, max: 6, integer: false, step: 0.1 },
  apartmentsPerFloor: { label: 'Số căn hộ/tầng', unit: 'căn', min: 1, max: 50, integer: true, step: 1 },
  peoplePerApartment: { label: 'Số người/căn hộ', unit: 'người', min: 1, max: 10, integer: true, step: 1 },
  waterStandard: { label: 'Tiêu chuẩn dùng nước', unit: 'lít/người/ngày', min: 50, max: 300, integer: false, step: 10 },
  kDay: { label: 'Hệ số không điều hòa ngày', unit: 'hệ số', min: 1, max: 1.5, integer: false, step: 0.05 },
  kHour: { label: 'Hệ số không điều hòa giờ', unit: 'hệ số', min: 1, max: 3, integer: false, step: 0.1 },
  undergroundDays: { label: 'Thời gian dự trữ bể ngầm', unit: 'ngày', min: 0.5, max: 3, integer: false, step: 0.5 },
  roofHours: { label: 'Thời gian dự trữ bể mái', unit: 'giờ', min: 1, max: 24, integer: false, step: 1 },
};

export const PROJECT_NAME_LABEL = 'Tên dự án';
export const PROJECT_NAME_MAX_LENGTH = 120;

export const DEFAULT_INPUT: WaterSystemInput = {
  projectName: 'Công trình mới',
  floors: 5,
  basements: 1,
  floorHeight: 3.3,
  apartmentsPerFloor: 4,
  peoplePerApartment: 4,
  waterStandard: 150,
  kDay: 1.2,
  kHour: 1.8,
  undergroundDays: 1,
  roofHours: 4,
};

export const SAMPLE_INPUT: WaterSystemInput = {
  projectName: 'Chung cư An Phú Riverside (demo)',
  floors: 15,
  basements: 2,
  floorHeight: 3.4,
  apartmentsPerFloor: 8,
  peoplePerApartment: 4,
  waterStandard: 180,
  kDay: 1.25,
  kHour: 1.7,
  undergroundDays: 1,
  roofHours: 4,
};
