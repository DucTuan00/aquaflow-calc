// Sheet "Tổng hợp": thông tin xuất, chỉ tiêu chính, trạng thái hạng mục, cảnh báo và chú giải màu.
import type { Workbook } from 'exceljs';
import { CELL_KINDS, type CellKind, STATUS_TEXT } from '../../components/result-panel/rowStyle';
import { collectWarnings } from '../../components/result-panel/warnings';
import { APP_NAME, APP_VERSION } from '../../constants/app';
import type { Calculation } from '../../engine/calculations';
import { DATABASE_META } from '../../engine/lookupTables';
import { sheetCode } from '../../engine/rows';
import { summarize } from '../../engine/summary';
import type { ProjectInput } from '../../types/waterSystem';
import { border, FAIL_FONT, fillKind, fitRows, header, NEEDS_CHECK, numberFormat, setupPage } from './styles';

export const SUMMARY_SHEET = 'Tổng hợp';

export function writeSummarySheet(workbook: Workbook, calculation: Calculation, input: ProjectInput, now: Date, projectName: string) {
  const sheet = workbook.addWorksheet(SUMMARY_SHEET);
  setupPage(sheet);
  [44, 62, 24, 16].forEach((width, i) => (sheet.getColumn(i + 1).width = width));

  let row = 1;
  const line = (values: (string | number | null)[], style?: (column: number) => void) => {
    values.forEach((value, i) => {
      const cell = sheet.getCell(row, i + 1);
      cell.value = value;
      cell.alignment = { vertical: 'middle', wrapText: true };
      border(cell);
      style?.(i + 1);
    });
    row += 1;
  };
  const heading = (values: string[]) => line(values, (column) => header(sheet.getCell(row, column)));
  const section = (title: string) => {
    row += 1;
    sheet.getCell(row, 1).value = title;
    sheet.getCell(row, 1).font = { bold: true, size: 12 };
    row += 1;
  };

  sheet.getCell(row, 1).value = 'BẢNG TỔNG HỢP TÍNH TOÁN CẤP THOÁT NƯỚC';
  sheet.getCell(row, 1).font = { bold: true, size: 14 };
  row += 2;
  line(['Tên dự án', projectName]);
  line(['Thời điểm xuất', now.toLocaleString('vi-VN')]);
  line(['Phần mềm', `${APP_NAME} – phiên bản website ${APP_VERSION}`]);
  line(['Phiên bản database', `${DATABASE_META.version} – ${DATABASE_META.source}`]);
  line(['Số tầng nổi / số tầng hầm / chiều cao tầng (m)', [input.info.floors, input.info.basements, input.info.floorHeight].map((v) => v?.toLocaleString('vi-VN') ?? '—').join(' / ')]);

  section('Chỉ tiêu chính');
  heading(['Chỉ tiêu', 'Giá trị', 'Đơn vị', 'Hạng mục']);
  for (const kpi of summarize(calculation)) {
    const cell = sheet.getCell(row, 2);
    line([kpi.label, null, kpi.unit, sheetCode(kpi.sheet)]);
    fillKind(cell, 'result');
    cell.alignment = { horizontal: 'right' };
    if (kpi.value === null) {
      cell.value = NEEDS_CHECK;
      continue;
    }
    const formula = kpi.cells.map((source) => `'${calculation.sheets[source.sheet].name}'!${source.cell}`).join('*');
    cell.value = { formula, result: kpi.value };
    if (typeof kpi.value === 'number') cell.numFmt = numberFormat(kpi.digits);
  }

  section('Trạng thái hạng mục');
  heading(['Hạng mục', 'Nội dung', 'Trạng thái']);
  for (const result of Object.values(calculation.sheets)) {
    const cell = sheet.getCell(row, 3);
    line([result.name, result.title, STATUS_TEXT[result.status]]);
    if (result.status === 'fail') cell.font = FAIL_FONT;
  }

  const warnings = collectWarnings(calculation);
  if (warnings.length > 0) {
    section('Nội dung cần xử lý');
    heading(['Mức', 'Nội dung', 'Ghi chú']);
    for (const warning of warnings) {
      line([warning.level === 'fail' ? STATUS_TEXT.fail : STATUS_TEXT.check, warning.text, warning.detail ?? '']);
    }
  }

  section('Chú giải màu ô');
  for (const kind of ['input', 'default', 'auto', 'result', 'linked'] as CellKind[]) {
    const cell = sheet.getCell(row, 1);
    line([CELL_KINDS[kind].label]);
    fillKind(cell, kind);
  }
  const grey = sheet.getCell(row, 1);
  line(['Tiêu đề']);
  header(grey);
  fitRows(sheet);
}
