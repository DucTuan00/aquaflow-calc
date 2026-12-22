// Sheet "C.0 Database": chỉ các bảng mà công thức tra tới, giữ nguyên vị trí ô của workbook.
import type { PaperSize, Workbook, Worksheet } from 'exceljs';
import {
  BETA_MAX,
  DATABASE_META,
  DRAIN_SIZE_TO_UPVC,
  DRAIN_TABLE,
  METER_LIMITS,
  METER_RESISTANCE,
  PPR_PIPES,
} from '../../engine/lookupTables';
import { columnName } from '../../engine/rows';
import { UPVC_ROW } from '../../engine/sheets/c5Drainage';
import { border, fitRows, header, setupPage } from './styles';

const column = (letters: string) => [...letters].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);

function put(sheet: Worksheet, col: number, row: number, value: string | number | null) {
  const cell = sheet.getCell(row, col);
  if (value !== null) cell.value = value;
  border(cell);
}

function title(sheet: Worksheet, range: string, value: string) {
  sheet.mergeCells(range);
  const cell = sheet.getCell(range.split(':')[0]);
  cell.value = value;
  header(cell);
}

function headings(sheet: Worksheet, first: string, row: number, names: string[]) {
  names.forEach((name, i) => {
    const cell = sheet.getCell(row, column(first) + i);
    cell.value = name;
    header(cell);
  });
}

export function writeDatabaseSheet(workbook: Workbook) {
  const sheet = workbook.addWorksheet('C.0 Database');
  setupPage(sheet);
  sheet.pageSetup.paperSize = 8 as PaperSize; // A3 (kiểu của exceljs không liệt kê): bảng tra rất rộng
  // Các cột không dùng của workbook gốc được ẩn để bảng nằm đúng địa chỉ tra cứu.
  const used = new Set<number>();
  const show = (from: string, to: string, width: number) => {
    for (let i = column(from); i <= column(to); i += 1) {
      used.add(i);
      sheet.getColumn(i).width = width;
    }
  };
  show('Y', 'AF', 12);
  show('AG', 'AL', 14);
  show('BN', 'BN', 24);
  show('BO', 'CD', 7);
  show('CE', 'CE', 30);
  show('CF', 'CP', 7);
  sheet.getColumn('AA').width = 24;
  sheet.getColumn('AC').width = 2;
  for (let i = 1; i <= column('CP'); i += 1) if (!used.has(i)) sheet.getColumn(i).hidden = true;

  sheet.getCell('Y1').value = `C.0 DATABASE – dữ liệu tra cứu, phiên bản ${DATABASE_META.version} (cập nhật ${DATABASE_META.updatedAt})`;
  sheet.getCell('Y1').font = { bold: true, size: 12 };

  title(sheet, 'Y3:AF3', 'Ống nhựa PPR');
  headings(sheet, 'Y', 6, ['D ngoài (mm)', 'PN', 'Tên gọi của ống', 'Áp lực làm việc (bar)', '', 'Độ dày (mm)', 'D ngoài (mm)', 'D trong (mm)']);
  PPR_PIPES.forEach((pipe, i) => {
    const values = [pipe.outside, `PN${pipe.pn}`, pipe.name, pipe.pn, null, pipe.thickness, pipe.outside, pipe.inside];
    values.forEach((value, j) => put(sheet, column('Y') + j, 7 + i, value));
  });

  title(sheet, 'AG3:AL3', 'Đồng hồ nước');
  headings(sheet, 'AG', 6, ['Cỡ đồng hồ', 'Sức cản s', 'Cỡ đồng hồ', 'Lưu lượng đặc trưng', 'Lưu lượng lớn nhất', 'Lưu lượng nhỏ nhất']);
  METER_RESISTANCE.forEach((row, i) => {
    put(sheet, column('AG'), 7 + i, row.dn);
    put(sheet, column('AH'), 7 + i, row.s);
  });
  METER_LIMITS.forEach((row, i) => {
    [row.dn, row.nominal, row.max, row.min].forEach((value, j) => put(sheet, column('AI') + j, 7 + i, value));
  });

  title(sheet, 'BN3:CD3', 'Hệ số β phụ thuộc vào số dân (Bảng 3.2 TCVN 4513-1988)');
  put(sheet, column('BN'), 5, 'Số dân (1000 người)');
  put(sheet, column('BN'), 6, 'βmax');
  BETA_MAX.forEach((row, i) => {
    put(sheet, column('BO') + i, 5, row.thousandPeople);
    put(sheet, column('BO') + i, 6, row.betaMax);
  });

  title(sheet, `CE3:${columnName(column('CF') + DRAIN_TABLE.length - 1)}3`, 'Bảng 7-5. Đương lượng tối đa của ống thoát nước và thông hơi');
  put(sheet, column('CE'), 5, 'Đường kính ống (mm)');
  put(sheet, column('CE'), 7, 'Ống thoát nước đứng');
  put(sheet, column('CE'), 8, 'Ống thoát nước ngang');
  put(sheet, column('CE'), 9, 'Ống thông hơi');
  put(sheet, column('CE'), UPVC_ROW, 'Đường kính ngoài uPVC quy đổi (mm)');
  DRAIN_TABLE.forEach((row, i) => {
    put(sheet, column('CF') + i, 5, row.size);
    put(sheet, column('CF') + i, 7, row.stack);
    put(sheet, column('CF') + i, 8, row.horizontal);
    put(sheet, column('CF') + i, 9, row.vent);
    put(sheet, column('CF') + i, UPVC_ROW, DRAIN_SIZE_TO_UPVC[row.size]);
  });
  fitRows(sheet);
}
