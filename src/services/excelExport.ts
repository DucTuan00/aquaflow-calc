/**
 * Xuất file Excel. Mỗi sheet được "lấy hoặc tạo" theo tên, nên sau này chỉ cần
 * bật USE_TEMPLATE để đổ dữ liệu vào file mẫu trong public/templates/.
 */
import type { Borders, Cell, Workbook, Worksheet } from 'exceljs';
import saveAs from 'file-saver';
import type { PngImage } from '../components/schematic/svgUtils';
import { INPUT_LIMITS, PROJECT_NAME_LABEL } from '../constants/defaults';
import { buildResultRows } from '../engine/calculations';
import {
  ASSUMPTION_LABELS,
  ASSUMPTIONS,
  type AssumptionKey,
  DRAINAGE_DN_TABLE,
  LOOKUP_TOLERANCE,
  SUPPLY_DN_TABLE,
} from '../engine/lookupTables';
import type { CalculationResult, NumericInputKey, WaterSystemInput } from '../types/waterSystem';

export const USE_TEMPLATE = false;
export const TEMPLATE_PATH = 'templates/water-calc-template.xlsx';

export const SHEET_NAMES = {
  input: 'ThongSoDauVao',
  lookup: 'BangTra',
  calc: 'BangTinh',
  drawing: 'SoDoNguyenLy',
} as const;

export type ExcelImage = Pick<PngImage, 'dataUrl' | 'width' | 'height'>;

export interface BuildOptions {
  /** Workbook nạp từ file mẫu; bỏ trống thì tạo mới. */
  workbook?: Workbook;
  /** Ngày lập; null để trống (dùng cho file mẫu). */
  date?: Date | null;
}

const HEADER_FILL = 'FF0B5CAD';
const SECTION_FILL = 'FFDCE9F6';
const THIN_BORDER: Partial<Borders> = {
  top: { style: 'thin' },
  left: { style: 'thin' },
  bottom: { style: 'thin' },
  right: { style: 'thin' },
};
/** Đủ chỗ cho dấu tiếng Việt, không phụ thuộc font mặc định của máy. */
const ROW_HEIGHT = 18;
const NUMBER_FORMATS: Record<number, string> = { 0: '#,##0', 2: '#,##0.00', 3: '#,##0.000' };

async function loadExcelJS(): Promise<typeof import('exceljs')> {
  // Nạp động để exceljs không nằm trong bundle đầu.
  const module = await import('exceljs');
  return (module.default ?? module) as typeof import('exceljs');
}

export async function loadTemplateWorkbook(): Promise<Workbook> {
  const response = await fetch(`${import.meta.env.BASE_URL}${TEMPLATE_PATH}`);
  if (!response.ok) {
    throw new Error(`Không tải được file mẫu Excel (HTTP ${response.status})`);
  }
  const ExcelJS = await loadExcelJS();
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await response.arrayBuffer());
  return workbook;
}

function getSheet(workbook: Workbook, name: string): Worksheet {
  return workbook.getWorksheet(name) ?? workbook.addWorksheet(name);
}

function setupPage(sheet: Worksheet) {
  // Dòng nào chưa có chiều cao riêng (tiêu đề, tên dự án dài) thì dùng chiều cao chung.
  sheet.eachRow((row) => {
    row.height ||= ROW_HEIGHT;
  });
  sheet.pageSetup = {
    ...sheet.pageSetup,
    paperSize: 9, // A4
    orientation: 'landscape',
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 1,
    horizontalCentered: true,
    margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 },
  };
}

function writeTitle(sheet: Worksheet, range: string, text: string) {
  const cell = sheet.getCell(range.split(':')[0]);
  // Workbook nạp từ file mẫu đã gộp ô sẵn; gộp lại sẽ lỗi.
  if (!cell.isMerged) sheet.mergeCells(range);
  cell.value = text;
  cell.font = { bold: true, size: 14, color: { argb: HEADER_FILL } };
  cell.alignment = { horizontal: 'center', vertical: 'middle' };
  sheet.getRow(cell.fullAddress.row).height = 24;
}

function styleHeader(cell: Cell, text: string) {
  cell.value = text;
  cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: HEADER_FILL } };
  cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  cell.border = THIN_BORDER;
}

function styleBody(cell: Cell, align: 'left' | 'center' | 'right' = 'left', numFmt?: string) {
  cell.border = THIN_BORDER;
  cell.alignment = { horizontal: align, vertical: 'middle', wrapText: align === 'left' };
  if (numFmt) cell.numFmt = numFmt;
}

type InputRefKey = keyof WaterSystemInput | AssumptionKey | 'lookupTolerance';

/** Ghi sheet thông số, trả về địa chỉ tuyệt đối của từng giá trị. */
function writeInputSheet(workbook: Workbook, input: WaterSystemInput): Record<InputRefKey, string> {
  const sheet = getSheet(workbook, SHEET_NAMES.input);
  const refs = {} as Record<InputRefKey, string>;
  [44, 36, 18].forEach((width, index) => (sheet.getColumn(index + 1).width = width));
  writeTitle(sheet, 'A1:C1', 'THÔNG SỐ ĐẦU VÀO');

  let rowNumber = 3;
  const writeHeader = () => {
    ['Thông số', 'Giá trị', 'Đơn vị'].forEach((text, index) =>
      styleHeader(sheet.getCell(rowNumber, index + 1), text),
    );
    rowNumber += 1;
  };
  const writeValue = (
    key: InputRefKey,
    label: string,
    value: string | number,
    unit: string,
    numFmt = 'General',
  ) => {
    const cells = [1, 2, 3].map((column) => sheet.getCell(rowNumber, column));
    cells[0].value = label;
    cells[1].value = value; // Chuỗi bắt đầu bằng "=" vẫn là chuỗi, không thành công thức.
    cells[2].value = unit;
    styleBody(cells[0]);
    styleBody(cells[1], 'right', numFmt);
    styleBody(cells[2], 'center');
    refs[key] = `${SHEET_NAMES.input}!$B$${rowNumber}`;
    rowNumber += 1;
  };

  writeHeader();
  writeValue('projectName', PROJECT_NAME_LABEL, input.projectName, '');
  // Tên dài được xuống dòng trong ô giá trị.
  const nameCell = sheet.getCell(rowNumber - 1, 2);
  nameCell.alignment = { horizontal: 'right', vertical: 'middle', wrapText: true };
  sheet.getRow(rowNumber - 1).height = ROW_HEIGHT * Math.max(1, Math.ceil(input.projectName.length / 34));
  (Object.keys(INPUT_LIMITS) as NumericInputKey[]).forEach((key) => {
    writeValue(key, INPUT_LIMITS[key].label, input[key], INPUT_LIMITS[key].unit);
  });

  rowNumber += 1;
  const section = sheet.getCell(rowNumber, 1);
  if (!section.isMerged) sheet.mergeCells(rowNumber, 1, rowNumber, 3);
  section.value = 'HẰNG SỐ GIẢ ĐỊNH (thay theo spec chính thức)';
  section.font = { bold: true };
  section.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SECTION_FILL } };
  section.border = THIN_BORDER;
  rowNumber += 1;

  writeHeader();
  (Object.keys(ASSUMPTIONS) as AssumptionKey[]).forEach((key) => {
    writeValue(key, ASSUMPTION_LABELS[key].label, ASSUMPTIONS[key], ASSUMPTION_LABELS[key].unit);
  });
  writeValue('lookupTolerance', 'Dung sai khi tra bảng DN', LOOKUP_TOLERANCE, '', '0E+00');

  sheet.views = [{ state: 'frozen', ySplit: 3 }];
  setupPage(sheet);
  return refs;
}

interface LookupRanges {
  supplyDN: string;
  drainageDN: string;
  drainageCapacity: string;
}

function writeLookupSheet(workbook: Workbook): LookupRanges {
  const sheet = getSheet(workbook, SHEET_NAMES.lookup);
  [20, 4, 4, 14, 22].forEach((width, index) => (sheet.getColumn(index + 1).width = width));
  writeTitle(sheet, 'A1:E1', 'BẢNG TRA ĐƯỜNG KÍNH ỐNG');
  styleHeader(sheet.getCell('A4'), 'DN cấp nước (mm)');
  styleHeader(sheet.getCell('D4'), 'DN thoát (mm)');
  styleHeader(sheet.getCell('E4'), 'Khả năng tải (l/s)');

  const first = 5;
  SUPPLY_DN_TABLE.forEach((dn, index) => {
    const cell = sheet.getCell(first + index, 1);
    cell.value = dn;
    styleBody(cell, 'right');
  });
  DRAINAGE_DN_TABLE.forEach(({ dn, capacity }, index) => {
    const dnCell = sheet.getCell(first + index, 4);
    const capacityCell = sheet.getCell(first + index, 5);
    dnCell.value = dn;
    capacityCell.value = capacity;
    styleBody(dnCell, 'right');
    styleBody(capacityCell, 'right');
  });
  sheet.views = [{ state: 'frozen', ySplit: 4 }];
  setupPage(sheet);

  const range = (column: string, length: number) =>
    `${SHEET_NAMES.lookup}!$${column}$${first}:$${column}$${first + length - 1}`;
  return {
    supplyDN: range('A', SUPPLY_DN_TABLE.length),
    drainageDN: range('D', DRAINAGE_DN_TABLE.length),
    drainageCapacity: range('E', DRAINAGE_DN_TABLE.length),
  };
}

/** Công thức Excel tương ứng từng dòng tính trong engine/calculations.ts. */
function buildFormulas(
  ref: Record<InputRefKey, string>,
  tables: LookupRanges,
  cell: (key: keyof CalculationResult) => string,
): Record<keyof CalculationResult, string> {
  // DN nhỏ nhất đạt yêu cầu = số cỡ còn nhỏ hơn yêu cầu + 1, chặn ở cỡ lớn nhất.
  const lookup = (dnRange: string, compareRange: string, value: string) =>
    `INDEX(${dnRange},MIN(SUMPRODUCT(--(${compareRange}<${value}-${ref.lookupTolerance}))+1,ROWS(${dnRange})))`;
  const supplyDN = lookup(tables.supplyDN, tables.supplyDN, cell('calcDiameter'));

  return {
    population: `${ref.floors}*${ref.apartmentsPerFloor}*${ref.peoplePerApartment}`,
    avgDailyDemand: `${cell('population')}*${ref.waterStandard}/1000`,
    maxDailyDemand: `${cell('avgDailyDemand')}*${ref.kDay}`,
    maxHourlyDemand: `${cell('maxDailyDemand')}/24*${ref.kHour}`,
    designFlow: `${cell('maxHourlyDemand')}/3.6`,
    undergroundTankVolume: `${cell('maxDailyDemand')}*${ref.undergroundDays}`,
    roofTankVolume: `${cell('maxDailyDemand')}/24*${ref.roofHours}`,
    pumpFlow: cell('maxHourlyDemand'),
    staticHead: `(${ref.floors}+${ref.basements})*${ref.floorHeight}+${ref.tankDepth}+${ref.roofTankRise}`,
    headLoss: `${cell('staticHead')}*${ref.headLossRatio}`,
    pumpHead: `${cell('staticHead')}+${cell('headLoss')}+${ref.freeHead}`,
    pumpPower: `9.81*(${cell('pumpFlow')}/3600)*${cell('pumpHead')}/${ref.pumpEfficiency}`,
    calcDiameter: `SQRT(4*(${cell('designFlow')}/1000)/(PI()*${ref.pipeVelocity}))*1000`,
    dischargeDN: supplyDN,
    supplyRiserDN: supplyDN,
    drainageFlow: `${cell('designFlow')}+${ref.toiletFlow}`,
    drainageDN: lookup(tables.drainageDN, tables.drainageCapacity, cell('drainageFlow')),
    septicVolume: `${ref.septicRatio}*${cell('maxDailyDemand')}`,
    prvCount: `IF(${ref.floors}>${ref.prvFloorStep},INT((${ref.floors}-1)/${ref.prvFloorStep}),0)`,
  };
}

function writeCalcSheet(
  workbook: Workbook,
  input: WaterSystemInput,
  result: CalculationResult,
  refs: Record<InputRefKey, string>,
  tables: LookupRanges,
  date: Date | null,
) {
  const sheet = getSheet(workbook, SHEET_NAMES.calc);
  [6, 38, 10, 62, 16, 12].forEach((width, index) => (sheet.getColumn(index + 1).width = width));
  writeTitle(sheet, 'A1:F1', 'BẢNG TÍNH HỆ THỐNG CẤP THOÁT NƯỚC');

  const writeLine = (address: string, range: string, text: string) => {
    const cell = sheet.getCell(address);
    if (!cell.isMerged) sheet.mergeCells(range);
    cell.value = text;
    cell.alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
  };
  writeLine('A2', 'A2:F2', `Dự án: ${input.projectName}`);
  writeLine('A3', 'A3:F3', `Ngày lập: ${date ? date.toLocaleDateString('vi-VN') : ''}`);

  const headerRow = 5;
  ['STT', 'Hạng mục', 'Ký hiệu', 'Công thức minh họa', 'Giá trị', 'Đơn vị'].forEach((text, index) =>
    styleHeader(sheet.getCell(headerRow, index + 1), text),
  );

  const rows = buildResultRows(result);
  const rowOf = new Map(rows.map((row, index) => [row.key, headerRow + 1 + index]));
  const formulas = buildFormulas(refs, tables, (key) => `E${rowOf.get(key)}`);

  rows.forEach((row) => {
    const cells = [1, 2, 3, 4, 5, 6].map((column) => sheet.getCell(rowOf.get(row.key)!, column));
    cells[0].value = row.no;
    cells[1].value = row.label;
    cells[2].value = row.symbol;
    cells[3].value = row.formula;
    cells[4].value = { formula: formulas[row.key], result: row.value };
    cells[5].value = row.unit;
    styleBody(cells[0], 'center');
    styleBody(cells[1]);
    styleBody(cells[2], 'center');
    styleBody(cells[3]);
    styleBody(cells[4], 'right', NUMBER_FORMATS[row.digits]);
    styleBody(cells[5], 'center');
  });

  sheet.views = [{ state: 'frozen', ySplit: headerRow }];
  setupPage(sheet);
}

function writeDrawingSheet(workbook: Workbook, png: ExcelImage | undefined) {
  const sheet = getSheet(workbook, SHEET_NAMES.drawing);
  writeTitle(sheet, 'A1:L1', 'SƠ ĐỒ NGUYÊN LÝ CẤP THOÁT NƯỚC');
  setupPage(sheet);
  if (!png) return;

  const imageId = workbook.addImage({ base64: png.dataUrl, extension: 'png' });
  sheet.addImage(imageId, { tl: { col: 0, row: 2 }, ext: { width: png.width, height: png.height } });

  // Không đặt printArea: chiều cao dòng tùy máy, để Excel tự tính vùng in bao trọn ảnh.
}

export async function buildWorkbook(
  input: WaterSystemInput,
  result: CalculationResult,
  png?: ExcelImage,
  { workbook: template, date = new Date() }: BuildOptions = {},
): Promise<Workbook> {
  const ExcelJS = await loadExcelJS();
  const workbook = template ?? new ExcelJS.Workbook();
  workbook.creator = 'AquaFlow Calc';
  // Buộc Excel tính lại công thức khi mở file.
  workbook.calcProperties.fullCalcOnLoad = true;

  const refs = writeInputSheet(workbook, input);
  const tables = writeLookupSheet(workbook);
  writeCalcSheet(workbook, input, result, refs, tables, date);
  writeDrawingSheet(workbook, png);
  return workbook;
}

/** Tên file: tên dự án không dấu + ngày. */
export function buildFileName(projectName: string, date = new Date()): string {
  const slug = projectName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 60)
    .replace(/^-+|-+$/g, '');
  const pad = (value: number) => String(value).padStart(2, '0');
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `${slug || 'cong-trinh'}_${day}.xlsx`;
}

/** Chỉ chạy trong trình duyệt: dựng workbook và tải file về. */
export async function exportToExcel(
  input: WaterSystemInput,
  result: CalculationResult,
  png?: ExcelImage,
): Promise<string> {
  const template = USE_TEMPLATE ? await loadTemplateWorkbook() : undefined;
  const workbook = await buildWorkbook(input, result, png, { workbook: template });
  const buffer = await workbook.xlsx.writeBuffer();
  const fileName = buildFileName(input.projectName);
  saveAs(
    new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    fileName,
  );
  return fileName;
}
