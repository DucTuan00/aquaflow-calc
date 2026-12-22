// Khung chung của một mục C.x theo giao diện đơn giản: đầu trang, Nhập và Kết quả, Hiệu chỉnh
// chuyên sâu (mặc định đóng), chi tiết phép tính và nút sang mục kế tiếp.
import { ArrowRightOutlined, FunctionOutlined } from '@ant-design/icons';
import { Button, Collapse, Flex, Tag, Typography } from 'antd';
import { type ReactNode, useEffect, useState } from 'react';
import { sheetCode } from '../../engine/rows';
import { type PageId, useNavigation } from '../../state/navigation';
import { useProject } from '../../state/ProjectContext';
import type { SheetId, SheetResult } from '../../types/waterSystem';
import { pageTitle } from '../layout/pageTitles';
import { advancedRows, locate } from '../pages/simpleView';
import { CalcDetailDrawer } from '../result-panel/CalcDetailDrawer';
import { Legend } from '../result-panel/Legend';
import { cellKind } from '../result-panel/rowStyle';
import { editedPaths, RestoreButton } from '../result-panel/SheetFrame';
import { StatusTag } from '../result-panel/StatusTag';

const ORDER: PageId[] = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'schematic'];

interface Props {
  sheet: SheetResult;
  /** Một câu nói trang này để làm gì. */
  purpose: string;
  /** Phần Nhập và Kết quả đặt hai cột; trang dạng danh sách dùng `children`. */
  input?: ReactNode;
  result?: ReactNode;
  children?: ReactNode;
  advanced: ReactNode;
  /** Mở drawer Sửa của một tuyến/trục/khu vực (khi bấm cảnh báo tới ô nằm trong đó). */
  onEdit?: (id: string) => void;
}

export function SimpleFrame({ sheet, purpose, input, result, children, advanced, onEdit }: Props) {
  const { input: project, calculation } = useProject();
  const { focus, navigate } = useNavigation();
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState<{ open: boolean; key: string | null }>({ open: false, key: null });
  const id: SheetId = sheet.id;
  const hidden = advancedRows(calculation, id);
  const edited = editedPaths(project, hidden);
  const next = ORDER[ORDER.indexOf(id) + 1];

  // Đưa người dùng tới đúng chỗ của ô được chọn từ cảnh báo hoặc liên kết nguồn.
  useEffect(() => {
    if (!focus) return;
    setDetail({ open: false, key: null });
    const place = locate(calculation, id, focus.key);
    if (place.kind === 'detail') {
      setDetail({ open: true, key: place.key });
      return;
    }
    if (place.kind === 'advanced') setOpen(true);
    if (place.kind === 'edit') onEdit?.(place.id);
    // Ô được hiện dưới khóa khác (trường dùng chung): cuộn tới khóa đó.
    if (place.key !== focus.key) navigate(id, place.key);
    // Chỉ chạy khi người dùng chọn một ô, không chạy lại mỗi lần tính.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus]);

  return (
    <>
      <Flex vertical gap={16} className="simple-page">
        <Flex justify="space-between" align="flex-start" wrap gap={8}>
          <div>
            <Flex align="center" wrap gap={8}>
              <span className="page-code">{sheetCode(id)}</span>
              <Typography.Title level={3} className="page-title">
                {sheet.title}
              </Typography.Title>
              <StatusTag status={sheet.status} />
            </Flex>
            <Typography.Text type="secondary">{purpose}</Typography.Text>
          </div>
          <Button icon={<FunctionOutlined />} onClick={() => setDetail({ open: true, key: null })}>
            Xem chi tiết phép tính
          </Button>
        </Flex>

        {input !== undefined && (
          <div className="simple-columns">
            <div className="simple-input">{input}</div>
            <div className="simple-result">{result}</div>
          </div>
        )}
        {children}

        <Collapse
          className="advanced"
          activeKey={open ? ['advanced'] : []}
          onChange={(keys) => setOpen(keys.length > 0)}
          items={[
            {
              key: 'advanced',
              label: (
                <Flex align="center" gap={8} wrap>
                  <strong>Hiệu chỉnh chuyên sâu</strong>
                  {edited.length > 0 ? (
                    <Tag color="warning">{edited.length} giá trị đã sửa</Tag>
                  ) : (
                    <Typography.Text type="secondary">Đang dùng giá trị mặc định</Typography.Text>
                  )}
                </Flex>
              ),
              children: (
                <Flex vertical gap={12}>
                  <Flex justify="space-between" align="flex-start" gap={12} wrap>
                    <Legend kinds={new Set(hidden.map(cellKind))} />
                    <RestoreButton paths={edited} title={`hiệu chỉnh của ${sheetCode(id)}`} />
                  </Flex>
                  {advanced}
                </Flex>
              ),
            },
          ]}
        />

        {next && (
          <Flex justify="flex-end">
            <Button type="primary" ghost icon={<ArrowRightOutlined />} iconPosition="end" onClick={() => navigate(next)}>
              Tiếp theo: {pageTitle(next)}
            </Button>
          </Flex>
        )}
      </Flex>
      <CalcDetailDrawer sheet={sheet} open={detail.open} focusKey={detail.key} onClose={() => setDetail({ open: false, key: null })} />
    </>
  );
}
