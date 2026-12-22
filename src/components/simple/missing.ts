// Gom nguyên nhân thiếu kết quả của một mục thành những việc người dùng làm được.
import type { Calculation } from '../../engine/calculations';
import { sheetCode } from '../../engine/rows';
import type { PageId } from '../../state/navigation';
import type { SheetId } from '../../types/waterSystem';
import { simpleInputs } from '../pages/simpleView';
import { issueLocation } from '../result-panel/warnings';

export interface MissingItem {
  text: string;
  target?: { page: PageId; key?: string };
  /** Ô còn trống ở phần Nhập của chính mục này. */
  empty?: boolean;
}

/** Thứ tự tính toán: nguyên nhân chỉ lan từ mục trước sang mục sau. */
const ORDER: SheetId[] = ['c1', 'c4', 'c3', 'c2', 'c5', 'c6', 'c7', 'c8'];

/** Nơi phát sinh một nguyên nhân: lỗi nhập liệu, ô được nhắc tên, hoặc ô đầu tiên mang nguyên nhân đó. */
function originOf(calculation: Calculation, reason: string): { page: PageId; key?: string; path: string | null } | undefined {
  const issue = calculation.issues.find((item) => `${item.field}: ${item.cause}. ${item.fix}` === reason);
  if (issue) {
    const { page, target } = issueLocation(calculation, issue);
    return { page, key: target, path: issue.path };
  }
  const rows = ORDER.flatMap((id) => calculation.sheets[id].rows);
  const named = /^Chưa có giá trị "(.+)"/.exec(reason)?.[1];
  const row = (named ? rows.find((item) => item.label === named) : undefined) ?? rows.find((item) => item.reason === reason);
  return row && { page: row.sheet, key: row.key, path: row.path };
}

const plain = (reason: string) => reason.replace(/\s*\(C\.\d(?: · [A-Z]+\d+)?\)/g, '').replace(/"/g, '');

export function missingItems(calculation: Calculation, sheet: SheetId): MissingItem[] {
  const unfilled = simpleInputs(calculation, sheet).filter((row) => row.value === null && row.reason);
  // Một trường có thể hiện ở nhiều ô: chỉ tính một lần.
  const empty = unfilled.filter((row, index) => unfilled.findIndex((other) => other.path === row.path) === index);
  const invalid = new Set(calculation.issues.map((issue) => issue.path));
  const items: MissingItem[] = empty.map((row) => ({
    text: plain(row.reason!),
    target: { page: sheet, key: row.key },
    empty: !invalid.has(row.path!),
  }));

  // Trục gom mưa chưa chọn khu vực nguồn: ô chọn nằm trong drawer Sửa, không có ô riêng trên bảng tính.
  const sources = sheet === 'c6' ? calculation.issues.filter((issue) => /^storm\.areas\.\d+\.sourceId$/.test(issue.path)) : [];
  items.push(...sources.map((issue) => ({ text: issue.field, target: { page: sheet, key: `path:${issue.path}` }, empty: true })));

  // Tuyến chưa khai thiết bị thì không có ô nào báo trống (số thiết bị để trống được), nên nhắc riêng.
  if (sheet === 'c4' && calculation.sheets.c4.lines.find((line) => line.kind === 'total')?.cells.L.value === 0) {
    items.push({ text: 'Chưa có thiết bị ở tuyến nào: bấm Sửa để nhập số thiết bị' });
  }

  const others = new Set<PageId>();
  const covered = new Set(unfilled.map((row) => row.reason));
  for (const row of calculation.sheets[sheet].rows) {
    if (row.value !== null || !row.reason || covered.has(row.reason)) continue;
    covered.add(row.reason);
    if (sources.length > 0 && row.reason.includes('chưa chọn khu vực nguồn')) continue;
    const origin = originOf(calculation, row.reason);
    if (origin && origin.page !== sheet) others.add(origin.page);
    // Ô trống ở phần Nhập đã liệt kê ở trên nên không nhắc lại.
    else if (!origin?.path || !empty.some((item) => item.path === origin.path)) {
      items.push({ text: plain(row.reason), target: origin?.key ? { page: sheet, key: origin.key } : undefined });
    }
  }
  const elsewhere = [...others]
    .sort()
    .map((page): MissingItem => ({ text: `Cần nhập đủ dữ liệu ở mục ${sheetCode(page as SheetId)}`, target: { page } }));
  return [...elsewhere, ...items];
}
