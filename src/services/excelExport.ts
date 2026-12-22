// Xuất toàn bộ dự án ra .xlsx. Dữ liệu lấy đúng từ kết quả đang hiển thị (cùng một Calculation).
import type { Workbook } from 'exceljs';
import { FONT } from '../components/schematic/canvas';
import { APP_NAME } from '../constants/app';
import type { Calculation } from '../engine/calculations';
import type { ProjectInput } from '../types/waterSystem';
import { writeCalcSheets } from './excel/calcSheets';
import { writeDatabaseSheet } from './excel/databaseSheet';
import { writeSummarySheet } from './excel/summarySheet';
import { UNNAMED_PROJECT } from './projectStorage';

export const SCHEMATIC_SHEET = 'SoDoNguyenLy';

export interface SchematicImage {
  dataUrl: string;
  width: number;
  height: number;
}

export interface ExportOptions {
  now?: Date;
  /** Sơ đồ cấp nước rồi sơ đồ thoát nước. */
  schematic?: SchematicImage[];
}

/** Khổ giấy dọc lề hẹp và khung ảnh vừa một trang, tính bằng điểm ảnh ở 96 dpi. */
const A4 = { paperSize: 9, width: 700, height: 1000 };
const A3 = { paperSize: 8, width: 1020, height: 1430 };
/** Thu nhỏ hơn mức này thì chữ in dưới khoảng 6 pt (1 điểm ảnh = 0,75 pt). */
const MIN_PRINT_SCALE = 6 / (FONT.small * 0.75);
/** Chiều cao hàng 15 pt. */
const ROW_PIXELS = 20;
/** Khi in, Excel dựng hàng thấp hơn ảnh 4–5%, nên dành thêm hàng để đáy ảnh cao không lấn sang trang sau. */
const ROW_SLACK = 1.06;
/** Đủ số cột hẹp để phủ hết bề ngang ảnh. */
const NARROW_COLUMNS = 60;

/** Hai sơ đồ xếp dọc, mỗi sơ đồ một trang in. */
function writeSchematicSheet(workbook: Workbook, images: SchematicImage[] | undefined) {
  const sheet = workbook.addWorksheet(SCHEMATIC_SHEET);
  const scaleOn = (page: typeof A4, image: SchematicImage) => Math.min(page.width / image.width, page.height / image.height, 1);
  // Cả sheet dùng một khổ: có bản vẽ nào in trên A4 quá nhỏ thì chuyển sang A3.
  const page = images?.some((image) => scaleOn(A4, image) < MIN_PRINT_SCALE) ? A3 : A4;
  sheet.pageSetup = {
    paperSize: page.paperSize,
    orientation: 'portrait',
    // Không dùng "vừa trang": Excel sẽ bỏ qua ngắt trang thủ công.
    fitToPage: false,
    scale: 100,
    horizontalCentered: true,
    margins: { left: 0.3, right: 0.3, top: 0.3, bottom: 0.3, header: 0.1, footer: 0.1 },
  };
  if (!images?.length) {
    sheet.getCell('A1').value = 'Chưa dựng được sơ đồ nguyên lý: kiểm tra số tầng nổi, số tầng hầm ở mục C.0 Tổng quan rồi xuất lại.';
    return;
  }
  let row = 0;
  images.forEach((image, index) => {
    // Ngắt trang sau hàng cuối của ảnh trước.
    if (index > 0) sheet.getRow(row).addPageBreak();
    const scale = scaleOn(page, image);
    const height = image.height * scale;
    const id = workbook.addImage({ base64: image.dataUrl, extension: 'png' });
    sheet.addImage(id, { tl: { col: 0, row }, ext: { width: image.width * scale, height } });
    row += Math.ceil((height * ROW_SLACK) / ROW_PIXELS);
  });
  // Ghi rõ chiều cao hàng: nếu để mặc định Excel tự lấy hàng thấp hơn (14,25 pt) và hai ảnh đè nhau.
  for (let number = 1; number <= row; number += 1) sheet.getRow(number).height = (ROW_PIXELS * 3) / 4;
  // Cột hẹp để vùng in (Excel tự lấy theo ảnh) chỉ nhỉnh hơn ảnh và vừa bề ngang trang dù máy dùng phông nào.
  for (let number = 1; number <= NARROW_COLUMNS; number += 1) sheet.getColumn(number).width = 2;
}

export async function buildWorkbook(input: ProjectInput, calculation: Calculation, options: ExportOptions = {}) {
  const module = await import('exceljs');
  const Excel = module.default ?? module;
  const workbook = new Excel.Workbook();
  const now = options.now ?? new Date();
  workbook.creator = APP_NAME;
  workbook.created = now;
  // Excel tính lại khi mở; kết quả lưu sẵn vẫn hiển thị được ở trình xem không tính công thức.
  workbook.calcProperties.fullCalcOnLoad = true;

  writeSummarySheet(workbook, calculation, input, now, input.info.projectName.trim() || UNNAMED_PROJECT);
  writeCalcSheets(workbook, calculation, input);
  writeDatabaseSheet(workbook);
  writeSchematicSheet(workbook, options.schematic);
  return workbook;
}

export function excelFileName(projectName: string, now: Date): string {
  const name = projectName.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Du an';
  const two = (n: number) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}${two(now.getMonth() + 1)}${two(now.getDate())}-${two(now.getHours())}${two(now.getMinutes())}`;
  return `Cap thoat nuoc - ${name} - ${stamp}.xlsx`;
}

export async function downloadExcel(input: ProjectInput, calculation: Calculation, options: ExportOptions = {}) {
  const now = options.now ?? new Date();
  const workbook = await buildWorkbook(input, calculation, { ...options, now });
  const buffer = await workbook.xlsx.writeBuffer();
  const { default: saveAs } = await import('file-saver');
  saveAs(
    new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    excelFileName(input.info.projectName, now),
  );
}
