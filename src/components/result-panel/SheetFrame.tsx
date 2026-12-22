// Khung chung của một mục C.x: tiêu đề, trạng thái, chú giải, khối nội dung và chi tiết phép tính.
import { FunctionOutlined, RollbackOutlined } from '@ant-design/icons';
import { App, Button, Card, Flex, Space, Tooltip, Typography } from 'antd';
import { createContext, type ReactNode, useContext, useMemo, useState } from 'react';
import { defaultValueFor } from '../../constants/defaults';
import { sheetCode } from '../../engine/rows';
import { getAt } from '../../state/paths';
import { useProject } from '../../state/ProjectContext';
import type { CalcRow, SheetResult } from '../../types/waterSystem';
import { CalcDetailDrawer } from './CalcDetailDrawer';
import { Legend } from './Legend';
import { StatusTag } from './StatusTag';

const DetailContext = createContext<(key: string) => void>(() => undefined);

/** Mở "Xem chi tiết phép tính" tại một ô. */
export const useDetail = () => useContext(DetailContext);

export function SheetFrame({ sheet, extra, children }: { sheet: SheetResult; extra?: ReactNode; children: ReactNode }) {
  const [detail, setDetail] = useState<{ open: boolean; key: string | null }>({ open: false, key: null });
  const open = useMemo(() => (key: string) => setDetail({ open: true, key }), []);

  return (
    <DetailContext.Provider value={open}>
      <Flex vertical gap={12}>
        <Flex justify="space-between" align="center" wrap gap={8}>
          <Space wrap>
            <Typography.Title level={4} style={{ margin: 0 }}>
              {sheetCode(sheet.id)} {sheet.title}
            </Typography.Title>
            <StatusTag status={sheet.status} />
          </Space>
          <Space wrap>
            {extra}
            <Button icon={<FunctionOutlined />} onClick={() => setDetail({ open: true, key: null })}>
              Xem chi tiết phép tính
            </Button>
          </Space>
        </Flex>
        <Legend />
        {children}
      </Flex>
      <CalcDetailDrawer
        sheet={sheet}
        open={detail.open}
        focusKey={detail.key}
        onClose={() => setDetail({ open: false, key: null })}
      />
    </DetailContext.Provider>
  );
}

/** Nút đưa các giá trị mặc định và nhập tay của một khối về ban đầu (có hỏi xác nhận). */
export function RestoreButton({ rows, title, label = 'Khôi phục mặc định' }: { rows: CalcRow[]; title: string; label?: string }) {
  const { input, update } = useProject();
  const { modal, message } = App.useApp();
  const paths = [...new Set(rows.filter((row) => row.path && (row.role !== 'input' || row.overridable)).map((row) => row.path!))];
  const changed = paths.filter((path) => getAt(input, path) !== defaultValueFor(input, path));

  const restore = () =>
    modal.confirm({
      title: `Khôi phục mặc định – ${title}`,
      content: `${changed.length} giá trị đã sửa hoặc nhập tay sẽ trở về mặc định.`,
      okText: 'Khôi phục',
      cancelText: 'Hủy',
      onOk: () => {
        update((draft) => {
          for (const path of changed) {
            const keys = path.split('.');
            const last = keys.pop()!;
            const target = getAt(draft, keys.join('.')) as Record<string, unknown>;
            target[last] = defaultValueFor(draft, path);
          }
        });
        message.success('Đã khôi phục giá trị mặc định');
      },
    });

  return (
    <Tooltip title={changed.length === 0 ? 'Đang là giá trị mặc định' : undefined}>
      <Button size="small" icon={<RollbackOutlined />} disabled={changed.length === 0} onClick={restore}>
        {label}
      </Button>
    </Tooltip>
  );
}

export function Block({ title, extra, children }: { title: string; extra?: ReactNode; children: ReactNode }) {
  return (
    <Card size="small" title={title} extra={extra} className="block">
      {children}
    </Card>
  );
}
