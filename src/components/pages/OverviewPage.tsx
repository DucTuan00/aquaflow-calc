// C.0 Tổng quan: thông tin công trình, chỉ tiêu chính theo Cấp / Thoát và cảnh báo.
import { ArrowRightOutlined, BankFilled, BarChartOutlined, EditFilled, WarningFilled } from '@ant-design/icons';
import { Button, Card, Flex, Input, List, Tag, Typography } from 'antd';
import type { Calculation } from '../../engine/calculations';
import { formatValue } from '../../engine/rows';
import { type Kpi, summarize } from '../../engine/summary';
import { useNavigation } from '../../state/navigation';
import { useProject } from '../../state/ProjectContext';
import type { SheetId } from '../../types/waterSystem';
import { FieldError, FieldInput } from '../input-panel/ValueEditor';
import { pageTitle } from '../layout/pageTitles';
import { changedDefaults, editedPaths, RestoreButton } from '../result-panel/SheetFrame';
import { collectWarnings, type Warning } from '../result-panel/warnings';
import { DropIcon, WaveIcon } from '../simple/graphics';
import { missingItems } from '../simple/missing';
import { CardTitle, Panel, type Tone } from '../simple/Panel';
import { advancedRows } from './simpleView';

const INFO_FIELDS = [
  ['floors', 'Số tầng nổi', 'tầng'],
  ['basements', 'Số tầng hầm', 'tầng'],
  ['floorHeight', 'Chiều cao tầng', 'm'],
] as const;

const GROUPS: [title: string, sheets: SheetId[], tone: Tone, icon: JSX.Element][] = [
  ['Cấp nước', ['c1', 'c2', 'c3', 'c4'], 'blue', <DropIcon />],
  ['Thoát nước', ['c5', 'c6', 'c7', 'c8'], 'green', <WaveIcon />],
];

const WARNING_TAG: Record<Warning['level'], { color: string; text: string }> = {
  error: { color: 'error', text: 'Lỗi nhập liệu' },
  fail: { color: 'error', text: 'Không đạt' },
  check: { color: 'warning', text: 'Cần kiểm tra' },
};

/** Bỏ địa chỉ ô: chỉ còn tên mục. */
const noAddress = (text: string) => text.replace(/ · [A-Z]+\d+/g, '');

/**
 * Cảnh báo cho người mới đọc: lỗi nhập liệu và ô không đạt giữ nguyên; dữ liệu còn thiếu gom thành
 * một dòng mỗi mục thay vì liệt kê từng ô tính.
 */
function overviewWarnings(calculation: Calculation): Warning[] {
  const rows = new Map(Object.values(calculation.sheets).flatMap((sheet) => sheet.rows.map((row) => [row.key, row])));
  const problems = collectWarnings(calculation)
    // Ô đã có giá trị mà vẫn cần kiểm tra (nhập tay, chưa đối chiếu được) thì giữ lại.
    .filter((warning) => warning.level !== 'check' || rows.get(warning.target!)?.value != null)
    .map((warning) => ({
      ...warning,
      text: noAddress(warning.text),
      detail: warning.detail?.startsWith('Phép tính:') ? undefined : warning.detail && noAddress(warning.detail),
    }));

  const sheets = Object.keys(calculation.sheets) as SheetId[];
  const missing = sheets.flatMap((sheet): Warning[] => {
    const items = missingItems(calculation, sheet);
    const empty = items.filter((item) => item.empty);
    if (empty.length > 0) {
      const text = `${pageTitle(sheet)}: còn ${empty.length} ô cần nhập`;
      return [{ key: `missing-${sheet}`, level: 'check', page: sheet, target: empty[0].target?.key, text }];
    }
    // Nguyên nhân khác của chính mục này; lỗi nhập liệu đã liệt kê ở trên.
    return items
      .filter((item) => (!item.target || item.target.page === sheet) && !calculation.issues.some((issue) => item.text.startsWith(issue.field)))
      .map((item) => ({ key: `${sheet}-${item.text}`, level: 'check', page: sheet, target: item.target?.key, text: `${pageTitle(sheet)}: ${item.text}` }));
  });
  return [...problems, ...missing];
}

function KpiTile({ kpi }: { kpi: Kpi }) {
  const { navigate } = useNavigation();
  return (
    <button type="button" className="kpi" onClick={() => navigate(kpi.sheet, kpi.cells[0]?.key)}>
      <span className="kpi-label">{kpi.label}</span>
      {kpi.value === null ? (
        <span className="kpi-empty">—</span>
      ) : (
        <span>
          <span className={typeof kpi.value === 'string' ? 'kpi-value kpi-text' : 'kpi-value'}>{formatValue(kpi.value, kpi.digits)}</span>{' '}
          {kpi.unit}
        </span>
      )}
    </button>
  );
}

export function OverviewPage() {
  const { input, calculation, setValue } = useProject();
  const { navigate } = useNavigation();
  const warnings = overviewWarnings(calculation);
  const kpis = summarize(calculation);
  // Mọi giá trị đã sửa: trường mặc định, tự tính và mọi ô ở Hiệu chỉnh chuyên sâu của từng mục.
  const restorable = [
    ...new Set(
      Object.values(calculation.sheets).flatMap((sheet) => [
        ...changedDefaults(input, sheet.rows),
        ...editedPaths(input, advancedRows(calculation, sheet.id)),
      ]),
    ),
  ];

  return (
    <Flex vertical gap={16} className="simple-page">
      <Panel icon={<EditFilled />} title="Nhập liệu" subtitle="Thông tin công trình và các kết quả chính.">
        <Card size="small" className="input-card" title={<CardTitle icon={<BankFilled />}>Thông tin công trình</CardTitle>}>
          <div className="field-row">
            <div className="field field-wide">
              <div className="field-label">Tên dự án</div>
              <Input aria-label="Tên dự án" value={input.info.projectName} placeholder="Nhập tên dự án" onChange={(e) => setValue('info.projectName', e.target.value)} />
            </div>
            {INFO_FIELDS.map(([key, label, unit]) => (
              <div key={key} className="field" data-row={`path:info.${key}`}>
                <div className="field-label">{label}</div>
                <FieldInput path={`info.${key}`} label={label} unit={unit} missing />
                {input.info[key] !== null && <FieldError path={`info.${key}`} />}
              </div>
            ))}
          </div>
          <Typography.Text type="secondary" className="card-note">
            Số tầng và chiều cao tầng dùng để vẽ sơ đồ.
          </Typography.Text>
        </Card>
      </Panel>

      <Panel tone="green" icon={<BarChartOutlined />} title="Kết quả" subtitle="Chỉ tiêu chính, bấm vào để tới ô tương ứng">
        {GROUPS.map(([title, sheets, tone, icon]) => (
          <Card key={title} size="small" className={`result-card tone-${tone}`} title={<CardTitle icon={icon}>{title}</CardTitle>}>
            <div className="kpi-grid">
              {kpis
                .filter((kpi) => sheets.includes(kpi.sheet))
                .map((kpi) => (
                  <KpiTile key={kpi.label} kpi={kpi} />
                ))}
            </div>
          </Card>
        ))}
      </Panel>

      <Card size="small" className="input-card" title={<CardTitle icon={<WarningFilled />}>{`Cảnh báo (${warnings.length})`}</CardTitle>}>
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

      <Flex justify="space-between" align="center" wrap gap={8}>
        <RestoreButton paths={restorable} title="toàn dự án" label="Khôi phục mặc định toàn dự án" />
        <Button type="primary" ghost icon={<ArrowRightOutlined />} iconPosition="end" onClick={() => navigate('c1')}>
          Tiếp theo: {pageTitle('c1')}
        </Button>
      </Flex>
    </Flex>
  );
}
