// Quy ước màu và nhãn của ô (đặc tả: không chỉ phân biệt bằng màu).
import type { CalcRow, CalcStatus, SheetId } from '../../types/waterSystem';

export const STATUS_TEXT: Record<CalcStatus, string> = {
  pass: 'Đạt',
  fail: 'Không đạt',
  check: 'Cần kiểm tra dữ liệu',
};

export type CellKind = 'input' | 'default' | 'auto' | 'result' | 'linked' | 'fixed';

export const CELL_KINDS: Record<CellKind, { label: string; color: string }> = {
  input: { label: 'Bắt buộc nhập', color: '#fde0ea' },
  default: { label: 'Mặc định – có thể sửa', color: '#fff3bf' },
  auto: { label: 'Tự tính / Nhập tay', color: '#dbeafe' },
  result: { label: 'Kết quả (chỉ đọc)', color: '#def2d9' },
  linked: { label: 'Liên kết (chỉ đọc)', color: '#ffffff' },
  fixed: { label: 'Cố định', color: '#ffffff' },
};

export function cellKind(row: CalcRow): CellKind {
  if (row.overridable) return 'auto';
  if (row.path) return row.role === 'default' || row.optional ? 'default' : 'input';
  if (row.role === 'linked') return 'linked';
  return row.role === 'result' ? 'result' : 'fixed';
}

/** Giá trị sửa được nhưng đang hiện ở chỗ chỉ xem thì tô như ô liên kết. */
export function displayKind(row: CalcRow, readOnly?: boolean): CellKind {
  return readOnly && row.path ? 'linked' : cellKind(row);
}

/** Ô nguồn của trường liên kết, từ chuỗi "Từ C.1 · J16". */
export function sourceOf(row: CalcRow): { page: SheetId; key: string } | null {
  const match = /^Từ C\.(\d) · ([A-Z]+\d+)$/.exec(row.source);
  if (!match) return null;
  const page = `c${match[1]}` as SheetId;
  return { page, key: `${page}.${match[2]}` };
}
