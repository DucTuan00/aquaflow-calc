// Ghi tám bảng tính C.1–C.8 theo bố cục workbook: chữ tĩnh, ô giá trị và công thức thật.
import type { CellValue as ExcelValue, Workbook, Worksheet } from 'exceljs';
import { cellKind } from '../../components/result-panel/rowStyle';
import type { Calculation } from '../../engine/calculations';
import { columnName, SHEET_NAMES } from '../../engine/rows';
import { drainCapacityFormula, minDrainSize } from '../../engine/sheets/c5Drainage';
import { DEVICE_LABELS } from '../../engine/sheets/c6Storm';
import { STORM_CAPACITY } from '../../engine/lookupTables';
import { getAt } from '../../state/paths';
import type { CalcRow, ProjectInput, SheetId, SheetResult } from '../../types/waterSystem';
import { LAYOUTS } from './layouts';
import { border, FAIL_FONT, fillKind, fitRows, header, NEEDS_CHECK, numberFormat, setupPage } from './styles';

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX'];
const roman = (n: number) => ROMAN[n - 1] ?? String(n);

const columnIndex = (letters: string) => [...letters].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);
const splitAddress = (address: string) => {
  const [, column, row] = /^([A-Z]+)(\d+)$/.exec(address)!;
  return { column, row: Number(row) };
};

function text(sheet: Worksheet, address: string, value: ExcelValue) {
  const cell = sheet.getCell(address);
  cell.value = value;
  cell.alignment = { vertical: 'middle', wrapText: true };
}

/** Ghi một ô tính: công thức kèm kết quả, hoặc giá trị; thiếu dữ liệu thì ghi rõ. */
function writeRow(sheet: Worksheet, row: CalcRow, input: ProjectInput, address = row.cell) {
  const cell = sheet.getCell(address);
  fillKind(cell, cellKind(row));
  border(cell);
  cell.alignment = { vertical: 'middle', wrapText: true, horizontal: typeof row.value === 'number' ? 'right' : 'left' };

  if (row.value === null) {
    if (row.reason) {
      cell.value = NEEDS_CHECK;
      cell.note = row.reason;
    }
    return;
  }
  // Số thiết bị chưa nhập của một tuyến để trống như workbook.
  if (row.value === 0 && row.path?.includes('.extra.') && getAt(input, row.path) === null) return;

  cell.value = row.excel ? { formula: row.excel, result: row.value } : row.value;
  if (typeof row.value === 'number') {
    cell.numFmt = row.role === 'input' || row.role === 'default' ? 'General' : numberFormat(row.digits);
  }
  if (row.status === 'fail') cell.font = FAIL_FONT;
}

/** Tiêu đề, độ rộng cột, ô gộp và chữ cố định lấy từ workbook. */
function writeLayout(sheet: Worksheet, id: SheetId, move: (address: string) => string | null = (a) => a) {
  const layout = LAYOUTS[id];
  for (const [column, width] of Object.entries(layout.widths)) sheet.getColumn(column).width = width;
  for (const [address, value] of Object.entries(layout.cells)) {
    const target = move(address);
    if (target) text(sheet, target, value);
  }
  for (const range of layout.merges) {
    const [from, to] = range.split(':');
    const start = move(from);
    const end = move(to);
    if (start && end) sheet.mergeCells(`${start}:${end}`);
  }
}

/** Định dạng khối tiêu đề bảng (các hàng 3..last). */
function styleHeader(sheet: Worksheet, first: number, last: number, columns: number) {
  for (let row = first; row <= last; row += 1) {
    for (let column = 1; column <= columns; column += 1) header(sheet.getCell(row, column));
  }
}

function styleTitle(sheet: Worksheet) {
  for (const address of ['A1', 'A2']) {
    const cell = sheet.getCell(address);
    cell.font = { bold: true, size: address === 'A1' ? 13 : 11 };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
  }
}

/** Kẻ viền cho vùng bảng. */
function borderRange(sheet: Worksheet, first: number, last: number, columns: number) {
  for (let row = first; row <= last; row += 1) {
    for (let column = 1; column <= columns; column += 1) {
      const cell = sheet.getCell(row, column);
      border(cell);
      cell.alignment = { vertical: 'middle', wrapText: true, ...cell.alignment };
    }
  }
}

function sectionRow(sheet: Worksheet, row: number, columns: number) {
  for (let column = 1; column <= columns; column += 1) header(sheet.getCell(row, column));
  sheet.getCell(row, 2).alignment = { vertical: 'middle' };
}

const lastRow = (result: SheetResult) => Math.max(...result.lines.map((line) => line.row), 5);

/** Ghi mọi ô của bảng tính có trong Excel gốc; tham số chỉ có trên website không ghi. */
function writeCells(sheet: Worksheet, result: SheetResult, input: ProjectInput) {
  for (const row of result.rows) {
    if (row.cell && !row.auxiliary) writeRow(sheet, row, input);
  }
}

/** C.2, C.3, C.7, C.8: giữ nguyên số hàng/cột. */
function writeFixed(sheet: Worksheet, id: SheetId, result: SheetResult, input: ProjectInput) {
  writeLayout(sheet, id);
  const columns = Object.keys(LAYOUTS[id].widths).length;
  const last = Math.max(lastRow(result), ...Object.keys(LAYOUTS[id].cells).map((a) => splitAddress(a).row));
  styleTitle(sheet);
  borderRange(sheet, 3, last, columns);
  styleHeader(sheet, 3, 3, columns);
  // Hàng tiêu đề nhóm: số La Mã hoặc chữ ở cột TT.
  for (let row = 4; row <= last; row += 1) {
    const mark = sheet.getCell(row, 1).value;
    if (typeof mark === 'string' && mark !== '') sectionRow(sheet, row, columns);
  }
  writeCells(sheet, result, input);
  // C.2: khối bể mái chỉ còn kết quả lấy từ C.3, các hàng nhập cũ được ẩn.
  if (id === 'c2') for (const row of [19, 20, 21, 22]) sheet.getRow(row).hidden = true;
}

function writeWater(sheet: Worksheet, result: SheetResult, input: ProjectInput) {
  writeLayout(sheet, 'c1');
  styleTitle(sheet);
  styleHeader(sheet, 3, 5, 12);
  borderRange(sheet, 6, lastRow(result), 12);

  const LABELS: [string, string, string][] = [
    ['Lưu lượng nước trung bình ngày', '', 'm³/day'],
    ['Lưu lượng dự phòng', '', 'm³/day'],
    ['Tổng cộng/ Total', '', 'm³/day'],
    ['Lưu lượng giờ dùng nước lớn nhất', 'Qhmax  =Khmax×Qngày max/24', 'm³/h'],
    ['Lưu lượng giây dùng nước lớn nhất', '', 'l/s'],
    ['Hệ số dùng nước giờ lớn nhất', 'Khmax=αmax×βmax', ''],
    ['Hệ số kể đến mức độ tiện nghi của công trình (αmax=1,2-1,5)', 'αmax', ''],
    ['Hệ số kể đến số dân cư trong khu vực', 'βmax', ''],
    ['Lưu lượng nước lớn nhất ngày', 'K=', 'm³/day'],
  ];
  let section = 0;
  let item = 0;
  let total = 0;
  for (const line of result.lines) {
    if (line.kind === 'section') {
      section += 1;
      item = 0;
      sectionRow(sheet, line.row, 12);
      sheet.getCell(`A${line.row}`).value = roman(section);
      sheet.getCell(`B${line.row}`).value = line.title === 'Tổng cộng' ? 'Tổng cộng/ Total' : line.title;
      if (line.title === 'Cấp nước kỹ thuật') sheet.getCell(`H${line.row}`).value = '(l/m².day)';
    } else if (line.kind === 'item') {
      item += 1;
      const area = input.water.areas.find((a) => a.id === line.id)!;
      text(sheet, `A${line.row}`, item);
      text(sheet, `B${line.row}`, area.name);
      text(sheet, `L${line.row}`, area.note);
    } else {
      const [label, formula, unit] = LABELS[total];
      total += 1;
      text(sheet, `A${line.row}`, total);
      text(sheet, `B${line.row}`, label);
      if (formula) text(sheet, `C${line.row}`, formula);
      if (unit) text(sheet, `H${line.row}`, unit);
    }
  }
  writeCells(sheet, result, input);
}

/** Cột trạng thái và chế độ chọn cỡ, bổ sung bên phải bảng gốc. */
function writeChoice(sheet: Worksheet, size: CalcRow, address: { status: string; mode: string }, formula: string, passed: boolean | null) {
  if (size.value === null && !size.reason) return;
  const status = sheet.getCell(address.status);
  if (passed === null) status.value = NEEDS_CHECK;
  else {
    status.value = { formula, result: passed ? 'Đạt' : 'Không đạt' };
    if (!passed) status.font = FAIL_FONT;
  }
  fillKind(status, 'result');
  border(status);
  const mode = sheet.getCell(address.mode);
  mode.value = size.role === 'override' ? 'Nhập tay' : 'Tự chọn';
  border(mode);
}

function writeCold(sheet: Worksheet, result: SheetResult, input: ProjectInput) {
  writeLayout(sheet, 'c4');
  styleTitle(sheet);
  sheet.getColumn('M').hidden = true;
  sheet.getColumn('W').width = 18;
  sheet.getColumn('X').width = 12;
  styleHeader(sheet, 3, 5, 24);
  text(sheet, 'W3', 'Kiểm tra vận tốc\n1,0 ≤ v ≤ 2,0 m/s');
  text(sheet, 'X3', 'Chọn cỡ ống');
  sheet.mergeCells('W3:W5');
  sheet.mergeCells('X3:X5');
  borderRange(sheet, 6, lastRow(result), 24);

  const sections: Record<string, string> = { 'Trục cấp nước': 'I', 'Trục đứng cấp nước': 'II', 'Phân vùng tăng áp': 'II.1', 'Phân vùng tự chảy': 'II.2' };
  let item = 0;
  writeCells(sheet, result, input);
  for (const line of result.lines) {
    if (line.kind === 'section') {
      sectionRow(sheet, line.row, 24);
      sheet.getCell(`A${line.row}`).value = sections[line.title];
      sheet.getCell(`B${line.row}`).value = line.title;
      continue;
    }
    if (line.kind === 'item') {
      item += 1;
      text(sheet, `A${line.row}`, item);
    }
    text(sheet, `B${line.row}`, line.title);
    const r = line.row;
    const velocity = line.cells.R;
    writeChoice(
      sheet,
      line.cells.T,
      { status: `W${r}`, mode: `X${r}` },
      `IF(AND(R${r}>=1,R${r}<=2),"Đạt","Không đạt")`,
      velocity.status === 'pass' ? true : velocity.status === 'fail' ? false : null,
    );
  }
}

function writeDrainage(sheet: Worksheet, result: SheetResult, input: ProjectInput) {
  writeLayout(sheet, 'c5');
  styleTitle(sheet);
  for (const [column, width, title] of [
    ['L', 14, 'Sức tải cho phép (đương lượng)'],
    ['M', 14, 'Kiểm tra sức tải và cỡ tối thiểu'],
    ['N', 12, 'Chọn cỡ ống'],
  ] as const) {
    sheet.getColumn(column).width = width;
    text(sheet, `${column}3`, title);
    sheet.mergeCells(`${column}3:${column}4`);
  }
  styleHeader(sheet, 3, 4, 14);
  borderRange(sheet, 5, lastRow(result), 14);
  writeCells(sheet, result, input);

  let group = 0;
  let item = 0;
  for (const line of result.lines) {
    if (line.kind === 'section') {
      group += 1;
      item = 0;
      sectionRow(sheet, line.row, 14);
      sheet.getCell(`A${line.row}`).value = roman(group);
      const name = input.drainage.groups.find((g) => g.id === line.id)!.name;
      sheet.getCell(`B${line.row}`).value = `Tính toán thủy lực lựa chọn đường kính ${name.charAt(0).toLowerCase()}${name.slice(1)}`;
    } else if (line.kind === 'item') {
      item += 1;
      text(sheet, `A${line.row}`, item);
    } else {
      const r = line.row;
      text(sheet, `A${r}`, 'Σ');
      text(sheet, `B${r}`, 'Tổng cộng');
      const capacity = line.cells.L;
      // Cột sức tải là tham số bổ sung của website nhưng cần có trong file để đối chiếu.
      writeRow(sheet, capacity, input);
      const size = line.cells.I;
      const group = input.drainage.groups.find((g) => g.id === line.id)!;
      // Ống đứng và ống ngang thoát xí còn phải đạt đường kính tối thiểu, để sửa ô I trong Excel thì
      // kết luận đổi theo.
      const minimum = minDrainSize(group);
      const enough = minimum === null ? `L${r}>=F${r}` : `AND(L${r}>=F${r},I${r}>=${minimum})`;
      const verdict = `IF(AND(ISNUMBER(L${r}),ISNUMBER(F${r})),IF(${enough},"Đạt","Không đạt"),"${NEEDS_CHECK}")`;
      writeChoice(
        sheet,
        size,
        { status: `M${r}`, mode: `N${r}` },
        verdict,
        size.status === 'pass' ? true : size.status === 'fail' ? false : null,
      );
      // Trục có thiết bị: công thức sức tải và trạng thái luôn sống theo ô I, kể cả khi chưa tra được.
      if (size.value !== null || size.reason) {
        const cell = sheet.getCell(`L${r}`);
        cell.value = { formula: drainCapacityFormula(`I${r}`, group.type), result: capacity.value ?? NEEDS_CHECK };
        cell.numFmt = numberFormat(0);
        const status = sheet.getCell(`M${r}`);
        const passed = size.status === 'pass' ? 'Đạt' : size.status === 'fail' ? 'Không đạt' : NEEDS_CHECK;
        status.value = { formula: verdict, result: passed };
      }
    }
  }
}

function writeStorm(sheet: Worksheet, result: SheetResult, calculation: Calculation, input: ProjectInput) {
  const { layout } = calculation.parts.storm;
  const note = columnName(layout.noteColumn);
  const lastDevice = columnName(layout.noteColumn - 1);
  const moved = layout.extra.length > 0;
  writeLayout(sheet, 'c6', (address) => {
    if (!moved) return address;
    const { column, row } = splitAddress(address);
    // Cột ghi chú dịch sang sau các cột thiết bị bổ sung; tiêu đề "Số lượng thiết bị" trải tới cột cuối.
    if (column === 'T' && row >= 3) return `${note}${row}`;
    if (column === 'S' && row === 3) return `${lastDevice}${row}`;
    return address;
  });
  // Tiêu đề trang gộp tới T vẫn giữ nguyên.
  styleTitle(sheet);
  sheet.getColumn(note).width = LAYOUTS.c6.widths.T;
  for (const { column, device } of layout.extra) {
    sheet.getColumn(column).width = 12;
    text(sheet, `${column}4`, DEVICE_LABELS[device.type]);
    text(sheet, `${column}5`, device.type === 'horizontal' ? `DN${device.dn} i=${device.slope}%` : `DN${device.dn}`);
  }
  const columns = layout.noteColumn;
  styleHeader(sheet, 3, 5, columns);
  borderRange(sheet, 6, lastRow(result), columns);
  writeCells(sheet, result, input);

  let section = 0;
  let item = 0;
  for (const line of result.lines) {
    if (line.kind === 'section') {
      section += 1;
      sectionRow(sheet, line.row, columns);
      sheet.getCell(`A${line.row}`).value = roman(section);
      sheet.getCell(`B${line.row}`).value = line.title;
    } else if (line.kind === 'item') {
      item += 1;
      text(sheet, `A${line.row}`, item);
      text(sheet, `B${line.row}`, line.title);
    } else {
      text(sheet, `B${line.row}`, 'Tổng');
    }
  }
  writeCapacityTable(sheet, layout.tableColumn);
  // Chỉ in bảng tính; bảng năng lực bên phải là dữ liệu tra cứu.
  sheet.pageSetup.printArea = `A1:${note}${Math.max(lastRow(result), 14)}`;
}

/** Bảng năng lực thu/thoát đặt cạnh bảng tính, công thức số thiết bị tham chiếu vào đây. */
function writeCapacityTable(sheet: Worksheet, first: number) {
  const at = (offset: number, row: number) => `${columnName(first + offset)}${row}`;
  /** Cột gốc của bảng là X (24). */
  const offsetOf = (column: string) => columnIndex(column) - 24;
  sheet.getColumn(columnName(first)).width = 48;
  text(sheet, at(0, 6), 'Bảng thống kê lưu lượng - phễu thu - ống đứng - ống ngang');
  text(sheet, at(0, 7), 'Lấy theo bảng 11-1 &11-2 QC thoát nước trong nhà và công trình');
  const rows: [number, string, 'dn' | 'funnel' | 'stack' | 'horizontal1' | 'horizontal2'][] = [
    [8, 'Đường kính ống (mm)', 'dn'],
    [9, 'Lưu lượng tính toán cho 1 phễu thu (l/s)', 'funnel'],
    [10, 'Lưu lượng tính toán cho 1 ống đứng (l/s)', 'stack'],
    [11, 'Lưu lượng tính toán cho 1 ống ngang - độ dốc 1% (l/s)', 'horizontal1'],
    [12, 'Lưu lượng tính toán cho 1 ống ngang - độ dốc 2% (l/s)', 'horizontal2'],
  ];
  const last = Math.max(...STORM_CAPACITY.map((entry) => offsetOf(entry.column)));
  for (const [row, label, key] of rows) {
    text(sheet, at(0, row), label);
    for (let offset = 0; offset <= last; offset += 1) border(sheet.getCell(at(offset, row)));
    for (const entry of STORM_CAPACITY) {
      const value = entry[key];
      if (value !== null) sheet.getCell(at(offsetOf(entry.column), row)).value = value;
    }
  }
}

/** Số trang in theo chiều dọc, để không có trang chỉ còn vài hàng cuối. */
const PAGES_TALL: Partial<Record<SheetId, number>> = { c2: 1, c3: 2 };

export function writeCalcSheets(workbook: Workbook, calculation: Calculation, input: ProjectInput) {
  for (const result of Object.values(calculation.sheets)) {
    const sheet = workbook.addWorksheet(SHEET_NAMES[result.id]);
    setupPage(sheet);
    sheet.pageSetup.fitToHeight = PAGES_TALL[result.id] ?? 0;
    switch (result.id) {
      case 'c1':
        writeWater(sheet, result, input);
        break;
      case 'c4':
        writeCold(sheet, result, input);
        break;
      case 'c5':
        writeDrainage(sheet, result, input);
        break;
      case 'c6':
        writeStorm(sheet, result, calculation, input);
        break;
      default:
        writeFixed(sheet, result.id, result, input);
    }
    fitRows(sheet);
  }
}
