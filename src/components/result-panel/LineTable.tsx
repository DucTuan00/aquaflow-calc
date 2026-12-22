// Bảng theo hàng của bảng tính (C.4, C.5, C.6): cột đầu là tên, hàng tiêu đề nhóm trải hết bảng.
import { Table } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { ComponentProps, ReactNode } from 'react';
import type { SheetLine } from '../../types/waterSystem';
import { CellView } from './CellView';

export interface LineColumn {
  title: string;
  width: number;
  /** Tên cột trên sheet; bỏ qua khi dùng `render`. */
  cell?: string;
  view?: Partial<ComponentProps<typeof CellView>>;
  render?: (line: SheetLine) => ReactNode;
  align?: 'left' | 'right' | 'center';
}

interface Props {
  lines: SheetLine[];
  nameTitle: string;
  nameWidth?: number;
  name: (line: SheetLine) => ReactNode;
  columns: LineColumn[];
  actions?: { width: number; render: (line: SheetLine) => ReactNode };
  emptyText?: string;
}

export function LineTable({ lines, nameTitle, nameWidth = 240, name, columns, actions, emptyText }: Props) {
  const span = 1 + columns.length + (actions ? 1 : 0);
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
      align: column.align ?? ('right' as const),
      onCell: hidden,
      render: (_: unknown, line: SheetLine) => {
        if (column.render) return column.render(line);
        const row = column.cell ? line.cells[column.cell] : undefined;
        return row ? <CellView row={row} compact {...column.view} /> : null;
      },
    })),
    ...(actions
      ? [{ title: 'Thao tác', width: actions.width, fixed: 'right' as const, onCell: hidden, render: (_: unknown, line: SheetLine) => actions.render(line) }]
      : []),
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
