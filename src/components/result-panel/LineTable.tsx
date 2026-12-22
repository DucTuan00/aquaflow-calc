// Bảng theo hàng của bảng tính ở Hiệu chỉnh chuyên sâu (C.4, C.5, C.6): cột đầu là tên, hàng tiêu
// đề nhóm trải hết bảng.
import { Table } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { ReactNode } from 'react';
import type { SheetLine } from '../../types/waterSystem';

export interface LineColumn {
  title: string;
  width: number;
  render: (line: SheetLine) => ReactNode;
}

interface Props {
  lines: SheetLine[];
  nameTitle: string;
  nameWidth?: number;
  name: (line: SheetLine) => ReactNode;
  columns: LineColumn[];
  emptyText?: string;
}

export function LineTable({ lines, nameTitle, nameWidth = 240, name, columns, emptyText }: Props) {
  const span = 1 + columns.length;
  const hidden = (line: SheetLine) => (line.kind === 'section' ? { colSpan: 0 } : {});

  const definition: ColumnsType<SheetLine> = [
    {
      title: nameTitle,
      width: nameWidth,
      fixed: 'left',
      onCell: (line) => (line.kind === 'section' ? { colSpan: span, className: 'section-cell' } : {}),
      render: (_, line) => name(line),
    },
    ...columns.map((column) => ({
      title: column.title,
      width: column.width,
      align: 'right' as const,
      onCell: hidden,
      render: (_: unknown, line: SheetLine) => column.render(line),
    })),
  ];

  return (
    <Table<SheetLine>
      size="small"
      bordered
      pagination={false}
      rowKey="row"
      columns={definition}
      dataSource={lines}
      rowClassName={(line) => (line.kind === 'total' ? 'row-total' : '')}
      scroll={{ x: 'max-content' }}
      locale={{ emptyText: emptyText ?? 'Chưa có dữ liệu' }}
    />
  );
}
