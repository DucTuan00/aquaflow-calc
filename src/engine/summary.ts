// Các chỉ tiêu chính của dự án, dùng chung cho trang Tổng quan và sheet "Tổng hợp" của file Excel.
import type { CalcRow, CellValue, SheetId } from '../types/waterSystem';
import type { Calculation } from './calculations';

export interface Kpi {
  label: string;
  value: CellValue;
  unit: string;
  digits: number;
  sheet: SheetId;
  /** Ô nguồn; rỗng khi chưa có ô tương ứng. */
  cells: CalcRow[];
}

export function summarize({ sheets, parts }: Calculation): Kpi[] {
  const cell = (sheet: SheetId, address: string) => sheets[sheet].rows.find((row) => row.cell === address);
  const lineCell = (sheet: SheetId, id: string, column: string) =>
    sheets[sheet].lines.find((line) => line.id === id && line.kind !== 'section')?.cells[column];

  const single = (label: string, sheet: SheetId, row: CalcRow | undefined, unit = row?.unit ?? '', digits = row?.digits ?? 2): Kpi => ({
    label,
    value: row?.value ?? null,
    unit,
    digits,
    sheet,
    cells: row ? [row] : [],
  });

  const each = cell('c3', 'E12');
  const count = cell('c3', 'E10');
  const roofTank: Kpi = {
    label: 'Tổng dung tích bể nước mái',
    value: typeof each?.value === 'number' && typeof count?.value === 'number' ? each.value * count.value : null,
    unit: 'm³',
    digits: 2,
    sheet: 'c3',
    cells: each && count ? [each, count] : [],
  };

  return [
    single('Số người sinh hoạt', 'c1', cell('c1', 'G6'), 'người', 0),
    single('Lưu lượng ngày lớn nhất', 'c1', parts.water.J23),
    single('Lưu lượng giờ lớn nhất', 'c1', parts.water.J18),
    single('Dung tích bể nước ngầm', 'c2', cell('c2', 'E12')),
    roofTank,
    single('Lưu lượng 1 bơm chuyển', 'c3', cell('c3', 'E19')),
    single('Cột áp bơm chuyển', 'c3', cell('c3', 'E43')),
    single('Lưu lượng 1 bơm tăng áp', 'c3', cell('c3', 'E49')),
    single('Cột áp bơm tăng áp', 'c3', cell('c3', 'E73')),
    single('Thể tích bình tích áp', 'c3', cell('c3', 'E80')),
    single('Ống cấp nước lạnh tổng', 'c4', lineCell('c4', 'TOTAL', 'V'), ''),
    single('Lưu lượng nước mưa tổng mái', 'c6', lineCell('c6', 'ROOF_TOTAL', 'H'), 'l/s', 2),
    single('Thể tích bể tự hoại', 'c7', cell('c7', 'D7')),
    single('Dung tích bể tách mỡ', 'c8', cell('c8', 'D5')),
  ];
}
