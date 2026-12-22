// Xuất toàn bộ dự án ra .xlsx. Dữ liệu lấy đúng từ kết quả đang hiển thị (cùng một Calculation).
import type { Workbook } from 'exceljs';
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
  schematic?: SchematicImage;
}

function writeSchematicSheet(workbook: Workbook, image: SchematicImage | undefined) {
  const sheet = workbook.addWorksheet(SCHEMATIC_SHEET);
  sheet.pageSetup = { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 1 };
  if (!image) {
    sheet.getCell('A1').value = 'Chưa dựng được sơ đồ nguyên lý: kiểm tra số tầng nổi, số tầng hầm ở mục C.0 Tổng quan rồi xuất lại.';
    return;
  }
  const width = Math.min(image.width, 1100);
  const id = workbook.addImage({ base64: image.dataUrl, extension: 'png' });
  sheet.addImage(id, { tl: { col: 0, row: 0 }, ext: { width, height: (image.height * width) / image.width } });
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
