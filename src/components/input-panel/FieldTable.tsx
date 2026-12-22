// Bảng "mỗi hàng một giá trị" của phần Hiệu chỉnh chuyên sâu: hạng mục, giá trị, đơn vị, mặc định.
import { Table, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { defaultValueFor } from '../../constants/defaults';
import { formatValue } from '../../engine/rows';
import { useProject } from '../../state/ProjectContext';
import type { CalcRow } from '../../types/waterSystem';
import { CellView } from '../result-panel/CellView';
import { isEdited } from '../result-panel/SheetFrame';
import { FieldError } from './ValueEditor';

export interface FieldSection {
  title: string;
  rows: CalcRow[];
}

type Item = { key: string; section: string } | { key: string; row: CalcRow };

/** Giá trị mặc định (hoặc "Tự tính"), đã sửa hay chưa và lỗi chưa hiện ở ô giá trị. */
function Default({ row }: { row: CalcRow }) {
  const { input } = useProject();
  const path = row.path!;
  const standard = defaultValueFor(input, path) as number | string | null;
  let text = '—';
  if (row.overridable) text = 'Tự tính';
  else if (row.role === 'default' && standard !== null) text = formatValue(standard, 6);
  return (
    <div className="note">
      {text}
      {isEdited(input, row) && <Typography.Text type="warning"> (đã sửa)</Typography.Text>}
      {row.overridable && <FieldError path={path} />}
      {row.overridable && row.reason && <div className="field-error">{row.reason}</div>}
    </div>
  );
}

const COLUMNS = 4;

export function FieldTable({ sections }: { sections: FieldSection[] }) {
  const items: Item[] = sections
    .filter((section) => section.rows.length > 0)
    .flatMap((section) => [
      ...(section.title ? [{ key: `section-${section.title}`, section: section.title }] : []),
      ...section.rows.map((row) => ({ key: row.key, row })),
    ]);

  /** Hàng tiêu đề nhóm trải hết bảng. */
  const column = (title: string, width: number | undefined, render: (row: CalcRow) => React.ReactNode, first = false) => ({
    title,
    width,
    onCell: (item: Item) => ('section' in item ? { colSpan: first ? COLUMNS : 0, className: 'section-cell' } : {}),
    render: (_: unknown, item: Item) => ('section' in item ? item.section : render(item.row)),
  });

  const columns: ColumnsType<Item> = [
    column('Hạng mục', undefined, (row) => row.label, true),
    column('Giá trị', 210, (row) => <CellView row={row} />),
    column('Đơn vị', 100, (row) => row.unit),
    column('Mặc định', 170, (row) => <Default row={row} />),
  ];

  return (
    <Table<Item>
      size="small"
      bordered
      pagination={false}
      rowKey="key"
      columns={columns}
      dataSource={items}
      scroll={{ x: 700 }}
      tableLayout="fixed"
      locale={{ emptyText: 'Không có thông số trong khối này' }}
    />
  );
}
