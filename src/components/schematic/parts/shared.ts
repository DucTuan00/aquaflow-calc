import { formatValue } from '../../../engine/rows';

export const MISSING = 'chưa có';

/** Số theo kiểu Việt Nam; không có số thì ghi "chưa có". */
export const show = (value: number | null, digits = 1) => (value === null ? MISSING : formatValue(value, digits));

export interface Level {
  /** Tầng nổi 1..n, tầng hầm -1..-k. */
  floor: number;
  /** Số thứ tự đếm từ tầng thấp nhất lên, từ 1. */
  level: number;
  top: number;
  mid: number;
  bottom: number;
}

export interface Building {
  levels: Level[];
  roofY: number;
  /** Đáy tầng thấp nhất. */
  baseY: number;
  right: number;
}

export const floorName = (floor: number) => (floor > 0 ? `T${floor}` : `B${-floor}`);
