import { Drawer, Table, Typography } from 'antd';
import { useEffect, useRef } from 'react';
import { formatValue, sheetCode } from '../../engine/rows';
import type { CalcRow, SheetResult } from '../../types/waterSystem';
import { SourceLink } from './CellView';
import { detailGroups } from './detailGroups';
import { StatusTag } from './StatusTag';

interface Props {
  sheet: SheetResult;
  open: boolean;
  focusKey: string | null;
  onClose: () => void;
}

type Item = { key: string; section: string } | { key: string; row: CalcRow };

const COLUMNS = 5;

/** Mọi ô tính của một mục: công thức, công thức thay số, hằng số và nguồn. */
export function CalcDetailDrawer({ sheet, open, focusKey, onClose }: Props) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const items: Item[] = detailGroups(sheet).flatMap((group, index) => [
    ...(group.title ? [{ key: `group-${index}`, section: group.title }] : []),
    ...group.rows.map((row) => ({ key: row.key, row })),
  ]);

  useEffect(() => {
    if (!open || !focusKey) return undefined;
    // Chờ Drawer mở xong rồi mới cuộn tới dòng cần xem.
    const timer = window.setTimeout(() => {
      bodyRef.current?.querySelector(`[data-row-key="${focusKey}"]`)?.scrollIntoView({ block: 'center' });
    }, 320);
    return () => window.clearTimeout(timer);
  }, [open, focusKey]);

  const column = (title: string, width: number | undefined, render: (row: CalcRow) => React.ReactNode, first = false) => ({
    title,
    width,
    onCell: (item: Item) => ('section' in item ? { colSpan: first ? COLUMNS : 0, className: 'section-cell' } : {}),
    render: (_: unknown, item: Item) => ('section' in item ? item.section : render(item.row)),
  });

  return (
    <Drawer
      title={`Chi tiết phép tính – ${sheetCode(sheet.id)} ${sheet.title}`}
      open={open}
      onClose={onClose}
      width="min(960px, 100vw)"
      destroyOnHidden
    >
      <div ref={bodyRef}>
        <Table<Item>
          size="small"
          bordered
          pagination={false}
          rowKey="key"
          dataSource={items}
          scroll={{ x: 760 }}
          rowClassName={(item) => (item.key === focusKey ? 'row-focus' : '')}
          locale={{ emptyText: 'Chưa có phép tính' }}
          columns={[
            column('Ô', 56, (row) => (row.auxiliary ? '—' : row.cell), true),
            column('Hạng mục', 230, (row) => (
              <>
                {row.label}
                {row.symbol && <Typography.Text type="secondary"> ({row.symbol})</Typography.Text>}
              </>
            )),
            column('Công thức và thay số', undefined, (row) => (
              <div className="formula">
                {row.source ? <SourceLink row={row} /> : <div>{row.formula}</div>}
                {!row.source && row.substitution && <Typography.Text type="secondary">{row.substitution}</Typography.Text>}
                {!row.formula && !row.source && (
                  <Typography.Text type="secondary">
                    {row.path ? (row.role === 'default' ? 'Giá trị mặc định, sửa được' : 'Người dùng nhập') : 'Cố định'}
                  </Typography.Text>
                )}
                {row.reason && <Typography.Text type="danger">{row.reason}</Typography.Text>}
              </div>
            )),
            column('Giá trị', 130, (row) => (
              <div className="detail-value">
                {row.value === null ? (row.reason ? <StatusTag status="check" /> : '—') : formatValue(row.value, row.digits)}
                {row.status && row.value !== null && <StatusTag status={row.status} />}
              </div>
            )),
            column('Đơn vị', 80, (row) => row.unit),
          ]}
        />
      </div>
    </Drawer>
  );
}
