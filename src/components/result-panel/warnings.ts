// Gom lỗi nhập liệu và các ô "Không đạt" / "Cần kiểm tra dữ liệu" để liệt kê và nhảy tới.
import { formatValue, sheetCode } from '../../engine/rows';
import type { PageId } from '../../state/navigation';
import type { CalcRow, ProjectResult, SheetId, ValidationIssue } from '../../types/waterSystem';

export interface Warning {
  key: string;
  level: 'error' | 'fail' | 'check';
  page: PageId;
  /** Ô cần cuộn tới. */
  target?: string;
  text: string;
  detail?: string;
}

const PREFIX_PAGES: Record<string, PageId> = {
  info: 'c0',
  water: 'c1',
  tank: 'c2',
  pump: 'c3',
  cold: 'c4',
  drainage: 'c5',
  storm: 'c6',
  septic: 'c7',
  grease: 'c8',
};

export function issueLocation(result: ProjectResult, issue: ValidationIssue): { page: PageId; target?: string } {
  for (const sheet of Object.values(result.sheets)) {
    const row = sheet.rows.find((item) => item.path === issue.path);
    if (row) return { page: sheet.id, target: row.key };
  }
  // Trường không có ô riêng (trong drawer Sửa hoặc phần chuyên sâu): nhảy theo đường dẫn.
  const page = PREFIX_PAGES[issue.path.split('.')[0]] ?? 'c0';
  return { page, target: `path:${issue.path}` };
}

export function collectWarnings(result: ProjectResult): Warning[] {
  const errors: Warning[] = result.issues.map((issue, index) => ({
    key: `error-${index}`,
    level: 'error',
    ...issueLocation(result, issue),
    text: `${issue.field}: ${issue.cause}`,
    detail: issue.fix,
  }));

  const rows = Object.values(result.sheets).flatMap((sheet) => sheet.rows);
  const failures: Warning[] = rows
    .filter((row) => row.status === 'fail')
    .map((row) => ({
      key: row.key,
      level: 'fail',
      page: row.sheet,
      target: row.key,
      text: `${sheetCode(row.sheet)}${row.auxiliary ? '' : ` · ${row.cell}`} – ${row.label}: ${formatValue(row.value, row.digits)} ${row.unit}`.trim(),
      detail: row.reason ?? (row.formula ? `Phép tính: ${row.formula}` : undefined),
    }));

  // Cùng một nguyên nhân lan ra nhiều ô: gộp lại, nhảy tới ô nhập gây ra nếu có.
  const reasons = new Map<string, CalcRow[]>();
  for (const row of rows) {
    if (row.status !== 'check' || !row.reason) continue;
    reasons.set(row.reason, [...(reasons.get(row.reason) ?? []), row]);
  }
  const checks: Warning[] = [...reasons].map(([reason, affected]) => {
    const first = affected.find((row) => row.path) ?? affected[0];
    return {
      key: `check-${first.key}-${reason}`,
      level: 'check',
      page: first.sheet as SheetId,
      target: first.key,
      text: reason,
      detail: affected.length > 1 ? `Ảnh hưởng ${affected.length} ô` : undefined,
    };
  });
  // Lỗi nhập liệu đã liệt kê riêng thì không lặp lại ở nhóm cần kiểm tra.
  const reported = new Set(result.issues.map((issue) => `${issue.field}: ${issue.cause}. ${issue.fix}`));
  return [...errors, ...failures, ...checks.filter((warning) => !reported.has(warning.text))];
}
