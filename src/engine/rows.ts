// Dựng các dòng kết quả. Công thức hiển thị, công thức thay số và công thức Excel đều sinh từ
// cùng một định nghĩa nên không lệch nhau.
import type {
  CalcRow,
  CalcStatus,
  CellValue,
  RowRole,
  SheetId,
  SheetLine,
  SheetResult,
  ValidationIssue,
} from '../types/waterSystem';

export const SHEET_NAMES: Record<SheetId, string> = {
  c1: 'C.1 Water',
  c2: 'C.2 Tank',
  c3: 'C.3 Pump',
  c4: 'C.4 Hydraulic Cold',
  c5: 'C.5 Hydraulic Drainage',
  c6: 'C.6 Storm water',
  c7: 'C.7 Septic Tank',
  c8: 'C.8 Grease Trap',
};

export const SHEET_TITLES: Record<SheetId, string> = {
  c1: 'Nhu cầu sử dụng nước',
  c2: 'Bể nước, đồng hồ, ống cấp tới bể',
  c3: 'Bơm nước',
  c4: 'Thủy lực đường ống cấp nước lạnh',
  c5: 'Thủy lực đường ống thoát nước',
  c6: 'Thoát nước mưa',
  c7: 'Bể tự hoại',
  c8: 'Bể tách mỡ',
};

export const sheetCode = (sheet: SheetId) => `C.${sheet.slice(1)}`;

export function formatValue(value: CellValue, digits: number): string {
  if (value === null) return '?';
  if (typeof value === 'string') return value;
  return value.toLocaleString('vi-VN', { maximumFractionDigits: digits });
}

/** Phần mô tả chung của một dòng. */
export interface RowSpec {
  cell: string;
  label: string;
  symbol?: string;
  unit?: string;
  digits?: number;
  /** Tham số chỉ có trên website (không phải ô của bảng tính gốc). */
  auxiliary?: boolean;
}

export interface InputSpec extends RowSpec {
  value: CellValue;
  path: string;
  role?: 'input' | 'default';
  /** Được phép để trống (không coi là thiếu dữ liệu). */
  optional?: boolean;
}

export interface CalcSpec<K extends string> extends RowSpec {
  deps?: Record<K, CalcRow>;
  /** Trả chuỗi `{ reason }` khi không tính/không tra được; `null` = để trống hợp lệ. */
  compute: (values: Record<K, number>) => CellValue | { reason: string };
  /** Công thức minh họa, `{khóa}` được thay bằng ký hiệu hoặc giá trị của phụ thuộc. */
  formula?: string;
  excel?: (refs: Record<K, string>) => string;
  check?: (value: number | string, values: Record<K, number>) => CalcStatus;
  override?: { value: number | null; path: string };
  role?: RowRole;
}

export class Context {
  private readonly invalid: Map<string, ValidationIssue>;

  constructor(issues: ValidationIssue[]) {
    this.invalid = new Map(issues.map((issue) => [issue.path, issue]));
  }

  problem(path: string): string | null {
    const issue = this.invalid.get(path);
    return issue ? `${issue.field}: ${issue.cause}. ${issue.fix}` : null;
  }
}

export class SheetBuilder {
  readonly rows: CalcRow[] = [];
  readonly lines: SheetLine[] = [];
  private readonly cells = new Set<string>();

  constructor(
    readonly id: SheetId,
    private readonly context: Context,
  ) {}

  private push(spec: RowSpec, fields: Partial<CalcRow> & Pick<CalcRow, 'role' | 'value'>): CalcRow {
    if (this.cells.has(spec.cell)) throw new Error(`Trùng ô ${this.id}!${spec.cell}`);
    this.cells.add(spec.cell);
    const row: CalcRow = {
      key: `${this.id}.${spec.cell}`,
      sheet: this.id,
      cell: spec.cell,
      auxiliary: spec.auxiliary ?? false,
      label: spec.label,
      symbol: spec.symbol ?? '',
      unit: spec.unit ?? '',
      digits: spec.digits ?? 2,
      formula: '',
      substitution: '',
      source: '',
      status: null,
      reason: null,
      path: null,
      excel: null,
      overridable: false,
      ...fields,
    };
    if (row.value === null && row.reason) row.status = 'check';
    this.rows.push(row);
    return row;
  }

  /** Giá trị người dùng nhập. */
  input(spec: InputSpec): CalcRow {
    const problem = this.context.problem(spec.path);
    const empty = spec.value === null || spec.value === '';
    const where = spec.auxiliary ? sheetCode(this.id) : `${sheetCode(this.id)} · ${spec.cell}`;
    const reason = problem ?? (empty && !spec.optional ? `Chưa nhập "${spec.label}" (${where})` : null);
    return this.push(spec, {
      role: spec.role ?? 'input',
      value: problem || empty ? null : spec.value,
      reason,
      path: spec.path,
      optional: spec.optional,
    });
  }

  /** Hằng số hoặc chữ cố định của bảng tính. */
  constant(spec: RowSpec & { value: CellValue; role?: RowRole }): CalcRow {
    return this.push(spec, { role: spec.role ?? 'default', value: spec.value });
  }

  /** Ô để trống hợp lệ (không phải thiếu dữ liệu), ví dụ tuyến không có thiết bị. */
  blank(spec: RowSpec): CalcRow {
    return this.push(spec, { role: 'result', value: null });
  }

  /** Giá trị lấy từ ô khác (thường là sheet khác). */
  link(spec: RowSpec, from: CalcRow): CalcRow {
    const source = `Từ ${sheetCode(from.sheet)} · ${from.cell}`;
    return this.push(
      { symbol: from.symbol, unit: from.unit, digits: from.digits, ...spec },
      {
        role: 'linked',
        value: from.value,
        reason: from.value === null ? (from.reason ?? `Chưa có giá trị "${from.label}"`) : null,
        source,
        formula: source,
        substitution: `${source} = ${formatValue(from.value, from.digits)}`,
        excel: this.ref(from),
      },
    );
  }

  ref(row: CalcRow): string {
    return row.sheet === this.id ? row.cell : `'${SHEET_NAMES[row.sheet]}'!${row.cell}`;
  }

  calc<K extends string>(spec: CalcSpec<K>): CalcRow {
    const deps = (spec.deps ?? {}) as Record<K, CalcRow>;
    const keys = Object.keys(deps) as K[];
    const template = spec.formula ?? '';
    const fill = (read: (row: CalcRow) => string) =>
      template.replace(/\{(\w+)\}/g, (match, key) => (key in deps ? read(deps[key as K]) : match));
    const formula = fill((row) => row.symbol || row.label);
    const filled = fill((row) => formatValue(row.value, Math.max(row.digits, 4)));
    const base = { formula, overridable: Boolean(spec.override), path: spec.override?.path ?? null };

    const overrideProblem = spec.override ? this.context.problem(spec.override.path) : null;
    if (overrideProblem) {
      return this.push(spec, { ...base, role: 'override', value: null, reason: overrideProblem });
    }
    if (spec.override && spec.override.value !== null) {
      const value = spec.override.value;
      const values = Object.fromEntries(keys.map((key) => [key, deps[key].value])) as Record<K, number>;
      // Giá trị nhập tay vẫn dùng được khi thiếu phụ thuộc, nhưng không được kết luận Đạt.
      const unverified = spec.check ? keys.find((key) => deps[key].value === null) : undefined;
      const source = unverified === undefined ? null : deps[unverified];
      return this.push(spec, {
        ...base,
        role: 'override',
        value,
        substitution: `Nhập tay: ${formatValue(value, spec.digits ?? 2)}`,
        status: !spec.check ? null : source ? 'check' : spec.check(value, values),
        reason: source ? (source.reason ?? `Chưa có giá trị "${source.label}" để kiểm tra`) : null,
      });
    }

    const role = spec.role ?? 'result';
    const missing = keys.find((key) => deps[key].value === null);
    if (missing !== undefined) {
      const row = deps[missing];
      return this.push(spec, { ...base, role, value: null, reason: row.reason ?? `Chưa có giá trị "${row.label}"` });
    }

    const values = Object.fromEntries(keys.map((key) => [key, deps[key].value])) as Record<K, number>;
    let result = spec.compute(values);
    let reason: string | null = null;
    if (result !== null && typeof result === 'object') {
      reason = result.reason;
      result = null;
    } else if (typeof result === 'number' && !Number.isFinite(result)) {
      reason = `Không tính được "${spec.label}" (kiểm tra số chia bằng 0 hoặc giá trị quá lớn)`;
      result = null;
    }
    const refs = Object.fromEntries(keys.map((key) => [key, this.ref(deps[key])])) as Record<K, string>;
    return this.push(spec, {
      ...base,
      role,
      value: result,
      reason,
      substitution: filled && result !== null ? `${filled} = ${formatValue(result, spec.digits ?? 2)}` : '',
      excel: spec.excel && result !== null ? spec.excel(refs) : null,
      status: result !== null && spec.check ? spec.check(result, values) : null,
    });
  }

  line(row: number, kind: SheetLine['kind'], title: string, cells: Record<string, CalcRow> = {}, id: string | null = null) {
    const existing = this.lines.find((line) => line.row === row);
    if (existing) Object.assign(existing.cells, cells);
    else this.lines.push({ row, kind, title, cells, id });
  }

  /** Dòng đơn của các sheet bố cục cố định: một hàng một giá trị ở cột D hoặc E. */
  single(row: CalcRow): CalcRow {
    const [, column, number] = /^([A-Z]+)(\d+)$/.exec(row.cell)!;
    this.line(Number(number), 'item', row.label, { [column]: row });
    return row;
  }

  result(): SheetResult {
    const statuses = new Set(this.rows.map((row) => row.status));
    const status: CalcStatus = statuses.has('fail') ? 'fail' : statuses.has('check') ? 'check' : 'pass';
    return {
      id: this.id,
      name: SHEET_NAMES[this.id],
      title: SHEET_TITLES[this.id],
      rows: this.rows,
      lines: [...this.lines].sort((x, y) => x.row - y.row),
      status,
    };
  }
}

/** Giá trị không lấy được từ ô nào (ví dụ chưa có khu căn hộ); không xuất hiện trên sheet. */
export function missingRow(sheet: SheetId, label: string, reason: string): CalcRow {
  return {
    key: `${sheet}.missing`,
    sheet,
    cell: '',
    auxiliary: true,
    label,
    symbol: '',
    unit: '',
    role: 'linked',
    value: null,
    digits: 2,
    formula: '',
    substitution: '',
    source: '',
    status: 'check',
    reason,
    path: null,
    excel: null,
    overridable: false,
  };
}

/** Chữ cái cột Excel từ số thứ tự (A = 1). */
export function columnName(index: number): string {
  const rest = Math.floor((index - 1) / 26);
  return (rest > 0 ? columnName(rest) : '') + String.fromCharCode(65 + ((index - 1) % 26));
}

/** Tổng các ô; thiếu một ô thì tổng cũng thiếu. */
export function sumRows(rows: CalcRow[]): number | { reason: string } {
  let total = 0;
  for (const row of rows) {
    if (row.value === null) return { reason: row.reason ?? `Chưa có giá trị "${row.label}"` };
    total += row.value as number;
  }
  return total;
}
