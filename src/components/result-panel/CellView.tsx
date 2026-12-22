// Một giá trị của bảng tính trên giao diện: ô nhập, ô tự tính/nhập tay hoặc kết quả chỉ đọc.
import { LinkOutlined } from '@ant-design/icons';
import { Button, Tooltip } from 'antd';
import { formatValue } from '../../engine/rows';
import { useNavigation } from '../../state/navigation';
import { useProject } from '../../state/ProjectContext';
import type { CalcRow } from '../../types/waterSystem';
import { FieldError, FieldInput, OverrideEditor } from '../input-panel/ValueEditor';
import { CELL_KINDS, displayKind, sourceOf } from './rowStyle';
import { isEdited } from './SheetFrame';
import { StatusTag } from './StatusTag';

export function SourceLink({ row }: { row: CalcRow }) {
  const { navigate } = useNavigation();
  const source = sourceOf(row);
  if (!source) return null;
  return (
    <Button type="link" size="small" icon={<LinkOutlined />} className="source-link" onClick={() => navigate(source.page, source.key)}>
      {row.source}
    </Button>
  );
}

/** Chữ hiển thị của giá trị chỉ đọc; thiếu dữ liệu thì không bao giờ hiện số. */
export function ReadValue({ row }: { row: CalcRow }) {
  if (row.value !== null) return <strong>{formatValue(row.value, row.digits)}</strong>;
  if (row.reason) return <StatusTag status="check" reason={row.reason} />;
  return <span className="empty-value">—</span>;
}

interface CellViewProps {
  row: CalcRow;
  /** Dạng gọn dùng trong bảng rộng: nhãn và lý do nằm trong tooltip. */
  compact?: boolean;
  /** Bảng ở Hiệu chỉnh chuyên sâu: không tooltip địa chỉ ô, ghi "đã sửa" khi khác mặc định. */
  plain?: boolean;
}

export function CellView({ row, compact, plain }: CellViewProps) {
  const { input } = useProject();
  const kind = displayKind(row);
  const editable = row.path !== null;
  const display = row.value === null ? (row.reason ? '?' : '—') : formatValue(row.value, row.digits);

  let content;
  if (editable && row.overridable) content = <OverrideEditor row={row} display={display} compact={compact} />;
  else if (editable) content = <FieldInput path={row.path!} label={row.label} compact={compact} />;
  else content = <ReadValue row={row} />;

  const changed = plain && isEdited(input, row);
  const title = compact && !plain ? (
    <>
      <div>
        {row.label}
        {row.auxiliary ? '' : ` (ô ${row.cell})`}
      </div>
      <div>{CELL_KINDS[kind].label}</div>
      {row.substitution && <div>{row.substitution}</div>}
      {row.reason && <div>{row.reason}</div>}
    </>
  ) : null;

  const cell = (
    <div className={`cell cell-${kind}`} data-row={row.key} data-kind={kind}>
      {content}
      {changed && <span className="changed-mark">đã sửa</span>}
      {editable && (!row.overridable || plain) && <FieldError path={row.path!} />}
    </div>
  );
  return title ? (
    <Tooltip title={title} mouseEnterDelay={0.6}>
      {cell}
    </Tooltip>
  ) : (
    cell
  );
}
