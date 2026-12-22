import { ApartmentOutlined, DashboardOutlined, DatabaseOutlined } from '@ant-design/icons';
import { Menu } from 'antd';
import type { ItemType } from 'antd/es/menu/interface';
import { sheetCode } from '../../engine/rows';
import { type PageId, useNavigation } from '../../state/navigation';
import { useProject } from '../../state/ProjectContext';
import type { CalcStatus } from '../../types/waterSystem';
import { STATUS_TEXT } from '../result-panel/rowStyle';

const SYMBOLS: Record<CalcStatus, string> = { pass: '✓', fail: '✕', check: '!' };

/** Dấu trạng thái có ký hiệu riêng, không chỉ phân biệt bằng màu. */
function StatusDot({ status }: { status: CalcStatus }) {
  return (
    <span className={`dot dot-${status}`} title={STATUS_TEXT[status]} aria-label={STATUS_TEXT[status]}>
      {SYMBOLS[status]}
    </span>
  );
}

const SHORT_TITLES = {
  c1: 'Nhu cầu dùng nước',
  c2: 'Bể, đồng hồ, ống cấp',
  c3: 'Bơm nước',
  c4: 'Thủy lực cấp nước',
  c5: 'Thủy lực thoát nước',
  c6: 'Thoát nước mưa',
  c7: 'Bể tự hoại',
  c8: 'Bể tách mỡ',
} as const;

export function usePageTitle(page: PageId): string {
  if (page === 'c0') return 'C.0 Tổng quan';
  if (page === 'schematic') return 'Sơ đồ nguyên lý';
  if (page === 'database') return 'C.0 Database';
  return `${sheetCode(page)} ${SHORT_TITLES[page]}`;
}

export function SideMenu({ collapsed, onSelect }: { collapsed?: boolean; onSelect?: () => void }) {
  const { calculation } = useProject();
  const { page, navigate } = useNavigation();

  const items: ItemType[] = [
    { key: 'c0', icon: <DashboardOutlined />, label: 'C.0 Tổng quan' },
    ...Object.values(calculation.sheets).map((sheet) => ({
      key: sheet.id,
      icon: <span className="menu-code">{sheetCode(sheet.id)}</span>,
      title: `${sheetCode(sheet.id)} ${sheet.title} – ${STATUS_TEXT[sheet.status]}`,
      label: (
        <span className="menu-label">
          <span>{SHORT_TITLES[sheet.id]}</span>
          <StatusDot status={sheet.status} />
        </span>
      ),
    })),
    { type: 'divider' },
    { key: 'schematic', icon: <ApartmentOutlined />, label: 'Sơ đồ nguyên lý' },
    { key: 'database', icon: <DatabaseOutlined />, label: 'C.0 Database' },
  ];

  return (
    <Menu
      mode="inline"
      inlineCollapsed={collapsed}
      selectedKeys={[page]}
      items={items}
      onClick={({ key }) => {
        navigate(key as PageId);
        onSelect?.();
      }}
    />
  );
}
