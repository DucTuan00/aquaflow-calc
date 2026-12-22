import { Table, type TableColumnsType } from 'antd';
import type { ResultRow } from '../../types/waterSystem';
import { formatNumber } from '../format';

const columns: TableColumnsType<ResultRow> = [
  { title: 'STT', dataIndex: 'no', width: 52, align: 'center' },
  { title: 'Hạng mục', dataIndex: 'label', width: 200 },
  { title: 'Ký hiệu', dataIndex: 'symbol', width: 72 },
  { title: 'Công thức minh họa', dataIndex: 'formula' },
  {
    title: 'Giá trị',
    dataIndex: 'value',
    width: 100,
    align: 'right',
    render: (value: number, row) => <strong>{formatNumber(value, row.digits)}</strong>,
  },
  { title: 'Đơn vị', dataIndex: 'unit', width: 82 },
];

export function ResultTable({ rows }: { rows: ResultRow[] }) {
  return (
    <Table<ResultRow>
      bordered
      size="small"
      pagination={false}
      columns={columns}
      dataSource={rows}
      rowKey="key"
      scroll={{ x: 760 }}
    />
  );
}
