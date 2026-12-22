// Một ô ở phần Nhập: nhãn dễ hiểu, ô nhập kèm đơn vị; còn trống thì viền vàng, sai thì báo lỗi ngay dưới ô.
import { useProject } from '../../state/ProjectContext';
import { getAt } from '../../state/paths';
import type { CalcRow } from '../../types/waterSystem';
import { FieldError, FieldInput } from '../input-panel/ValueEditor';

interface Props {
  row: CalcRow;
  /** Bỏ trống khi nơi gọi không cần nhãn. Ô trong danh sách có tiêu đề cột thì CSS ẩn nhãn này. */
  label?: string;
  className?: string;
  /** Đơn vị bên cạnh ô; chuỗi rỗng = không ghi. */
  unit?: string;
}

export function SimpleField({ row, label, className = '', unit = row.unit }: Props) {
  const { input } = useProject();
  const path = row.path!;
  const value = getAt(input, path);
  const missing = !row.optional && (value === null || value === '');

  return (
    <div className={`field ${className}`} data-row={row.key}>
      {label && <div className="field-label">{label}</div>}
      <FieldInput path={path} label={row.label} unit={unit} missing={missing} />
      {!missing && <FieldError path={path} />}
    </div>
  );
}
