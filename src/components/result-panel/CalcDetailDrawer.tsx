import { Drawer, Table, Typography } from 'antd';
import { useEffect, useRef } from 'react';
import { formatValue, sheetCode } from '../../engine/rows';
import type { CalcRow, SheetResult } from '../../types/waterSystem';
import { SourceLink } from './CellView';
import { StatusTag } from './StatusTag';

interface Props {
  sheet: SheetResult;
  open: boolean;
  focusKey: string | null;
  onClose: () => void;
}

/** Công thức minh họa, công thức thay số và nguồn của từng ô tính trong một mục. */
export function CalcDetailDrawer({ sheet, open, focusKey, onClose }: Props) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const rows = sheet.rows.filter((row) => row.formula || row.source || row.role === 'result' || row.role === 'override');

  useEffect(() => {
    if (!open || !focusKey) return undefined;
    // Chờ Drawer mở xong rồi mới cuộn tới dòng cần xem.
    const timer = window.setTimeout(() => {
      bodyRef.current?.querySelector(`[data-row-key="${focusKey}"]`)?.scrollIntoView({ block: 'center' });
    }, 320);
    return () => window.clearTimeout(timer);
  }, [open, focusKey]);

  return (
    <Drawer
      title={`Chi tiết phép tính – ${sheetCode(sheet.id)} ${sheet.title}`}
      open={open}
      onClose={onClose}
      width="min(960px, 100vw)"
      destroyOnHidden
    >
      <div ref={bodyRef}>
        <Table<CalcRow>
          size="small"
          bordered
          pagination={false}
          rowKey="key"
          dataSource={rows}
          scroll={{ x: 760 }}
          rowClassName={(row) => (row.key === focusKey ? 'row-focus' : '')}
          locale={{ emptyText: 'Chưa có phép tính' }}
          columns={[
            { title: 'Ô', width: 56, render: (_, row) => (row.auxiliary ? '—' : row.cell) },
            {
              title: 'Hạng mục',
              width: 230,
              render: (_, row) => (
                <>
                  {row.label}
                  {row.symbol && <Typography.Text type="secondary"> ({row.symbol})</Typography.Text>}
                </>
              ),
            },
            {
              title: 'Công thức và thay số',
              render: (_, row) => (
                <div className="formula">
                  {row.source ? <SourceLink row={row} /> : <div>{row.formula}</div>}
                  {!row.source && row.substitution && <Typography.Text type="secondary">{row.substitution}</Typography.Text>}
                  {row.reason && <Typography.Text type="danger">{row.reason}</Typography.Text>}
                </div>
              ),
            },
            {
              title: 'Giá trị',
              width: 130,
              align: 'right',
              render: (_, row) =>
                row.value === null ? (row.reason ? <StatusTag status="check" /> : '—') : formatValue(row.value, row.digits),
            },
            { title: 'Đơn vị', width: 80, dataIndex: 'unit' },
          ]}
        />
      </div>
    </Drawer>
  );
}
