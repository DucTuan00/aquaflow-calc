// Khung chung của một mục C.x theo giao diện đơn giản: khung Nhập liệu và khung Kết quả, Hiệu chỉnh
// chuyên sâu (mặc định đóng), chi tiết phép tính và nút sang mục kế tiếp.
import { ArrowRightOutlined, BarChartOutlined, CalculatorOutlined, CheckCircleFilled, EditFilled } from '@ant-design/icons';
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
import { Skyline } from './graphics';
import { missingItems } from './missing';
import { Panel } from './Panel';

const ORDER: PageId[] = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'schematic'];

interface Props {
  sheet: SheetResult;
  /** Một câu nói trang này để làm gì. */
  purpose: string;
  /** Phần Nhập và Kết quả đặt hai cột; trang dạng danh sách dùng `children`. */
  input?: ReactNode;
  result?: ReactNode;
  /** Dòng phụ dưới tiêu đề khung Kết quả. */
  resultHint?: string;
  children?: ReactNode;
  advanced: ReactNode;
  /** Mở drawer Sửa của một tuyến/trục/khu vực (khi bấm cảnh báo tới ô nằm trong đó). */
  onEdit?: (id: string) => void;
}

/** Huy hiệu ở đầu khung Nhập liệu: còn thiếu ô nào, đã đủ, hoặc trạng thái không đạt / cần kiểm tra. */
function SheetState({ sheet }: { sheet: SheetResult }) {
  const { calculation } = useProject();
  const items = missingItems(calculation, sheet.id);
  const empty = items.filter((item) => item.empty).length;
  if (empty > 0) {
    return (
      <Tag color="warning" className="state-badge">
        Còn {empty} ô cần nhập
      </Tag>
    );
  }
  if (sheet.status === 'pass' && items.length === 0) {
    return (
      <Tag color="success" icon={<CheckCircleFilled />} className="state-badge">
        Đã nhập đầy đủ
      </Tag>
    );
  }
  return <StatusTag status={sheet.status} />;
}

export function SimpleFrame({ sheet, purpose, input, result, resultHint = 'Tổng hợp kết quả', children, advanced, onEdit }: Props) {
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

  const detailButton = (
    <Button icon={<CalculatorOutlined />} onClick={() => setDetail({ open: true, key: null })}>
      Xem chi tiết phép tính
    </Button>
  );

  return (
    <>
      <Flex vertical gap={16} className="simple-page">
        {input !== undefined ? (
          <>
            <div className="simple-columns">
              <div className="simple-input">
                <Panel icon={<EditFilled />} title="Nhập liệu" subtitle={purpose} extra={<SheetState sheet={sheet} />}>
                  {input}
                </Panel>
              </div>
              <div className="simple-result">
                <Flex justify="flex-end">{detailButton}</Flex>
                <Panel tone="green" icon={<BarChartOutlined />} title="Kết quả" subtitle={resultHint}>
                  {result}
                  <Skyline />
                </Panel>
              </div>
            </div>
            {children}
          </>
        ) : (
          <Panel
            icon={<EditFilled />}
            title="Nhập liệu"
            subtitle={purpose}
            extra={
              <>
                <SheetState sheet={sheet} />
                {detailButton}
              </>
            }
          >
            {children}
          </Panel>
        )}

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
