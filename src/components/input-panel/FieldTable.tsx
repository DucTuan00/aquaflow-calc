// Bảng "mỗi hàng một giá trị" cho các bảng tính bố cục cố định và các khối thông số.
import { FunctionOutlined } from '@ant-design/icons';
import { Button, Table, Tooltip, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { defaultValueFor } from '../../constants/defaults';
import { formatValue, sheetCode } from '../../engine/rows';
import { getAt } from '../../state/paths';
import { useProject } from '../../state/ProjectContext';
import type { CalcRow } from '../../types/waterSystem';
import { CellView, SourceLink } from '../result-panel/CellView';
import { CELL_KINDS, cellKind } from '../result-panel/rowStyle';
import { useDetail } from '../result-panel/SheetFrame';
import { StatusTag } from '../result-panel/StatusTag';
import { fieldMeta } from './fieldMeta';

export interface FieldSection {
  title: string;
  rows: CalcRow[];
}

type Item = { key: string; section: string } | { key: string; row: CalcRow };

/** Hiện một ô của mục khác dưới dạng trường liên kết chỉ đọc. */
export function asLinked(row: CalcRow): CalcRow {
  if (!row.cell) return row;
  const source = `Từ ${sheetCode(row.sheet)} · ${row.cell}`;
  return { ...row, key: `link.${row.key}`, role: 'linked', path: null, auxiliary: true, overridable: false, source, formula: source, substitution: '' };
}

/** Giá trị mặc định, nguồn liên kết, hướng dẫn nhập và lý do cần kiểm tra của một trường. */
function Note({ row }: { row: CalcRow }) {
  const { input } = useProject();
  const kind = cellKind(row);
  const notes = [];
  if (kind === 'default') {
    const standard = defaultValueFor(input, row.path!) as number | string | null;
    if (standard !== null) {
      const changed = getAt(input, row.path!) !== standard;
      notes.push(
        <div key="default">
          Mặc định: {formatValue(standard, 6)}
          {changed && <Typography.Text type="warning"> (đã sửa)</Typography.Text>}
        </div>,
      );
    }
  }
  if (kind === 'input' || kind === 'default') {
    const { hint } = fieldMeta(row.path!, input);
    if (hint) notes.push(<div key="hint">{hint}</div>);
  }
  if (row.source) notes.push(<SourceLink key="source" row={row} />);
  if (row.reason && !row.path) {
    notes.push(
      <div key="reason">
        <Typography.Text type="danger">{row.reason}</Typography.Text>
      </div>,
    );
  }
  return <div className="note">{notes}</div>;
}

export function FieldTable({ sections }: { sections: FieldSection[] }) {
  const openDetail = useDetail();
  const items: Item[] = sections
    .filter((section) => section.rows.length > 0)
    .flatMap((section) => [
      ...(section.title ? [{ key: `section-${section.title}`, section: section.title }] : []),
      ...section.rows.map((row) => ({ key: row.key, row })),
    ]);

  const COLUMNS = 7;
  /** Hàng tiêu đề nhóm trải hết bảng. */
  const column = (title: string, width: number | undefined, render: (row: CalcRow) => React.ReactNode, first = false) => ({
    title,
    width,
    onCell: (item: Item) => ('section' in item ? { colSpan: first ? COLUMNS : 0, className: 'section-cell' } : {}),
    render: (_: unknown, item: Item) => ('section' in item ? item.section : render(item.row)),
  });

  const columns: ColumnsType<Item> = [
    column('Ô', 52, (row) => <span className="address">{row.auxiliary ? '—' : row.cell}</span>, true),
    column('Hạng mục', 280, (row) => (
      <>
        {row.label}
        {row.symbol && <Typography.Text type="secondary"> ({row.symbol})</Typography.Text>}
      </>
    )),
    column('Giá trị', 200, (row) => <CellView row={row} />),
    column('Đơn vị', 104, (row) => row.unit),
    column('Loại', 130, (row) => <span className="kind-label">{CELL_KINDS[cellKind(row)].label}</span>),
    column('Mặc định / nguồn / ghi chú', undefined, (row) => <Note row={row} />),
    column('Trạng thái', 150, (row) => (
      <div className="status-cell">
        {row.status && <StatusTag status={row.status} reason={row.reason} />}
        {(row.formula || row.source) && (
          <Tooltip title="Xem phép tính">
            <Button type="text" size="small" aria-label={`Xem phép tính: ${row.label}`} icon={<FunctionOutlined />} onClick={() => openDetail(row.key)} />
          </Tooltip>
        )}
      </div>
    )),
  ];

  return (
    <Table<Item>
      size="small"
      bordered
      pagination={false}
      rowKey="key"
      columns={columns}
      dataSource={items}
      scroll={{ x: 1060 }}
      tableLayout="fixed"
      locale={{ emptyText: 'Không có thông số trong khối này' }}
    />
  );
}
