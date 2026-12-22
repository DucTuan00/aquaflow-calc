// C.0 Tổng quan: thông tin công trình, chỉ tiêu chính, trạng thái hạng mục và cảnh báo.
import { RightOutlined } from '@ant-design/icons';
import { Button, Card, Col, Flex, Form, Input, List, Row, Statistic, Tag, Typography } from 'antd';
import { formatValue, sheetCode } from '../../engine/rows';
import { summarize } from '../../engine/summary';
import { useNavigation } from '../../state/navigation';
import { useProject } from '../../state/ProjectContext';
import type { SheetResult } from '../../types/waterSystem';
import { FieldError, FieldInput } from '../input-panel/ValueEditor';
import { RestoreButton } from '../result-panel/SheetFrame';
import { StatusTag } from '../result-panel/StatusTag';
import { collectWarnings, type Warning } from '../result-panel/warnings';

const INFO_FIELDS = [
  ['info.floors', 'Số tầng nổi'],
  ['info.basements', 'Số tầng hầm'],
  ['info.floorHeight', 'Chiều cao tầng điển hình (m)'],
] as const;

const WARNING_TAG: Record<Warning['level'], { color: string; text: string }> = {
  error: { color: 'error', text: 'Lỗi nhập liệu' },
  fail: { color: 'error', text: 'Không đạt' },
  check: { color: 'warning', text: 'Cần kiểm tra dữ liệu' },
};

export function OverviewPage() {
  const { input, calculation, setValue } = useProject();
  const { navigate } = useNavigation();
  const sheets = Object.values(calculation.sheets);
  const warnings = collectWarnings(calculation);
  const allRows = sheets.flatMap((sheet) => sheet.rows);

  return (
    <Flex vertical gap={12}>
      <Flex justify="space-between" align="center" wrap gap={8}>
        <Typography.Title level={4} style={{ margin: 0 }}>
          C.0 Tổng quan
        </Typography.Title>
        <RestoreButton rows={allRows} title="toàn dự án" label="Khôi phục mặc định toàn dự án" />
      </Flex>

      <Card size="small" title="Thông tin công trình">
        <Form layout="vertical" component="div">
          <Row gutter={12}>
            <Col xs={24} lg={12}>
              <Form.Item label="Tên dự án">
                <Input aria-label="Tên dự án" value={input.info.projectName} placeholder="Nhập tên dự án" onChange={(e) => setValue('info.projectName', e.target.value)} />
              </Form.Item>
            </Col>
            {INFO_FIELDS.map(([path, label]) => (
              <Col key={path} xs={8} lg={4}>
                <Form.Item label={label} help="Dùng cho sơ đồ">
                  <FieldInput path={path} label={label} />
                  <FieldError path={path} />
                </Form.Item>
              </Col>
            ))}
          </Row>
        </Form>
      </Card>

      <Card size="small" title="Chỉ tiêu chính">
        <Row gutter={[12, 12]}>
          {summarize(calculation).map((kpi) => (
            <Col key={kpi.label} xs={12} md={8} xl={6}>
              <button type="button" className="kpi" onClick={() => navigate(kpi.sheet, kpi.cells[0]?.key)}>
                <Statistic
                  title={`${kpi.label} (${sheetCode(kpi.sheet)})`}
                  valueRender={() => (kpi.value === null ? <StatusTag status="check" /> : <span className="kpi-value">{formatValue(kpi.value, kpi.digits)}</span>)}
                  value={0}
                  suffix={kpi.value === null ? undefined : kpi.unit}
                />
              </button>
            </Col>
          ))}
        </Row>
      </Card>

      <Row gutter={[12, 12]}>
        <Col xs={24} xl={9}>
          <Card size="small" title="Danh mục hạng mục">
            <List<SheetResult>
              size="small"
              dataSource={sheets}
              renderItem={(sheet) => (
                <List.Item className="nav-item" onClick={() => navigate(sheet.id)} extra={<StatusTag status={sheet.status} />}>
                  <Button type="link" size="small" icon={<RightOutlined />} iconPosition="end" className="nav-link">
                    {sheetCode(sheet.id)} {sheet.title}
                  </Button>
                </List.Item>
              )}
            />
          </Card>
        </Col>
        <Col xs={24} xl={15}>
          <Card size="small" title={`Cảnh báo (${warnings.length})`}>
            <List<Warning>
              size="small"
              className="warning-list"
              dataSource={warnings}
              locale={{ emptyText: 'Không có cảnh báo' }}
              renderItem={(warning) => (
                <List.Item key={warning.key} className="nav-item">
                  <button type="button" className="warning" onClick={() => navigate(warning.page, warning.target)}>
                    <Tag color={WARNING_TAG[warning.level].color}>{WARNING_TAG[warning.level].text}</Tag>
                    <span>
                      {warning.text}
                      {warning.detail && <Typography.Text type="secondary"> · {warning.detail}</Typography.Text>}
                    </span>
                  </button>
                </List.Item>
              )}
            />
          </Card>
        </Col>
      </Row>
    </Flex>
  );
}
