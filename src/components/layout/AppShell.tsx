// Khung ứng dụng: menu mục, đầu trang (dự án, trạng thái lưu, thao tác) và cảnh báo.
import { ExperimentOutlined, FileAddOutlined, FolderOutlined, MenuOutlined } from '@ant-design/icons';
import { Alert, Button, Drawer, Flex, Grid, Layout, Space, Tooltip, Typography } from 'antd';
import { type ReactNode, useEffect, useState } from 'react';
import { APP_NAME } from '../../constants/app';
import { UNNAMED_PROJECT } from '../../services/projectStorage';
import { type PageId, useNavigation } from '../../state/navigation';
import { type SaveState, useProject } from '../../state/ProjectContext';
import { ColdPage } from '../pages/ColdPage';
import { DatabasePage } from '../pages/DatabasePage';
import { DrainagePage } from '../pages/DrainagePage';
import { FixedSheetPage } from '../pages/FixedSheetPage';
import { OverviewPage } from '../pages/OverviewPage';
import { SchematicPage } from '../pages/SchematicPage';
import { StormPage } from '../pages/StormPage';
import { WaterPage } from '../pages/WaterPage';
import { ExportButton } from './ExportButton';
import { ProjectDrawer, useProjectSwitch } from './ProjectDrawer';
import { SideMenu, usePageTitle } from './SideMenu';

function renderPage(page: PageId): ReactNode {
  switch (page) {
    case 'c0':
      return <OverviewPage />;
    case 'c1':
      return <WaterPage />;
    case 'c4':
      return <ColdPage />;
    case 'c5':
      return <DrainagePage />;
    case 'c6':
      return <StormPage />;
    case 'c2':
    case 'c3':
    case 'c7':
    case 'c8':
      return <FixedSheetPage key={page} id={page} />;
    case 'schematic':
      return <SchematicPage />;
    case 'database':
      return <DatabasePage />;
  }
}

function SaveStatus({ state }: { state: SaveState }) {
  if (state.status === 'saving') return <span className="save-status">Đang lưu…</span>;
  if (state.status === 'saved') {
    const time = new Date(state.at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    return <span className="save-status">Đã lưu lúc {time}</span>;
  }
  if (state.status === 'error') return <span className="save-status save-error">Không lưu được: {state.error}</span>;
  return null;
}

/** Cuộn tới ô được chọn từ cảnh báo hoặc liên kết nguồn và làm nổi ô đó. */
function useFocusedCell() {
  const { page, focus } = useNavigation();
  useEffect(() => {
    if (!focus) {
      window.scrollTo({ top: 0 });
      return undefined;
    }
    let element: Element | null = null;
    const timer = window.setTimeout(() => {
      element = document.querySelector(`[data-row="${CSS.escape(focus.key)}"]`);
      element?.scrollIntoView({ block: 'center', inline: 'center' });
      element?.classList.add('flash');
    }, 60);
    const clear = window.setTimeout(() => element?.classList.remove('flash'), 2600);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(clear);
      element?.classList.remove('flash');
    };
  }, [page, focus]);
}

export function AppShell() {
  const { input, saveState, conflict, notices, dismissNotices, reloadProject, createProject } = useProject();
  const { page } = useNavigation();
  const screens = Grid.useBreakpoint();
  const narrow = screens.lg === false;
  const small = screens.xl === false;
  const [collapsed, setCollapsed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [projectsOpen, setProjectsOpen] = useState(false);
  const switchTo = useProjectSwitch();
  const title = usePageTitle(page);
  useFocusedCell();

  const headerButton = (label: string, icon: ReactNode, onClick: () => void) => (
    <Tooltip title={small ? label : undefined}>
      <Button icon={icon} onClick={onClick} aria-label={label}>
        {small ? null : label}
      </Button>
    </Tooltip>
  );

  return (
    <Layout className="app">
      {!narrow && (
        <Layout.Sider theme="light" width={232} collapsible collapsed={collapsed} onCollapse={setCollapsed} className="app-sider">
          <div className="brand">{collapsed ? 'AF' : APP_NAME}</div>
          <SideMenu collapsed={collapsed} />
        </Layout.Sider>
      )}
      <Drawer title={APP_NAME} placement="left" width={264} open={narrow && menuOpen} onClose={() => setMenuOpen(false)} styles={{ body: { padding: 0 } }}>
        <SideMenu onSelect={() => setMenuOpen(false)} />
      </Drawer>

      <Layout>
        <Layout.Header className="app-header">
          <Flex align="center" gap={10} className="header-title">
            {narrow && <Button icon={<MenuOutlined />} aria-label="Mở menu" onClick={() => setMenuOpen(true)} />}
            <Flex vertical className="header-text">
              <Typography.Text strong ellipsis className="project-name">
                {input.info.projectName.trim() || UNNAMED_PROJECT}
              </Typography.Text>
              <span className="header-sub">
                {title} · <SaveStatus state={saveState} />
              </span>
            </Flex>
          </Flex>
          <Space>
            {headerButton('Dự án', <FolderOutlined />, () => setProjectsOpen(true))}
            {headerButton('Dự án mới', <FileAddOutlined />, () => switchTo(() => createProject('empty')))}
            {headerButton('Nạp dữ liệu mẫu', <ExperimentOutlined />, () => switchTo(() => createProject('sample')))}
            <ExportButton compact={screens.sm === false} />
          </Space>
        </Layout.Header>

        <Layout.Content className="app-content">
          {conflict && (
            <Alert
              type="warning"
              showIcon
              className="banner"
              message="Dự án này vừa được sửa hoặc xóa ở một tab khác. Tab này đã ngừng tự lưu để không ghi đè."
              action={
                <Button size="small" onClick={reloadProject}>
                  Tải lại bản mới nhất
                </Button>
              }
            />
          )}
          {saveState.status === 'error' && (
            <Alert type="error" showIcon className="banner" message={`Không lưu được dự án: ${saveState.error}. Hãy xuất Excel để giữ kết quả trước khi đóng trang.`} />
          )}
          {notices.length > 0 && (
            <Alert type="error" showIcon closable className="banner" onClose={dismissNotices} message={notices.map((notice) => <div key={notice}>{notice}</div>)} />
          )}
          {renderPage(page)}
        </Layout.Content>
      </Layout>
      <ProjectDrawer open={projectsOpen} onClose={() => setProjectsOpen(false)} />
    </Layout>
  );
}
