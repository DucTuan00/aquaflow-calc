import { App as AntApp, ConfigProvider } from 'antd';
// Dùng bản ESM: bản "antd/locale/vi_VN" là CommonJS nên Vite 8 import ra sai dạng.
import viVN from 'antd/es/locale/vi_VN';
import { AppShell } from './components/layout/AppShell';
import { NavigationProvider } from './state/navigation';
import { ProjectProvider } from './state/ProjectContext';

export default function App() {
  return (
    <ConfigProvider
      locale={viVN}
      // addonAfter được dùng có chủ đích: gom cảnh báo deprecated thành một console.warn.
      warning={{ strict: false }}
      theme={{
        token: {
          colorPrimary: '#1565d8',
          colorInfo: '#1565d8',
          colorSuccess: '#159a5b',
          colorText: '#1c2b4a',
          colorTextSecondary: '#5a6b8c',
          colorBorder: '#d5deee',
          borderRadius: 8,
          controlHeight: 34,
          fontFamily: "'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, 'Helvetica Neue', Arial, sans-serif",
        },
        components: {
          Layout: { headerBg: '#f4f7fd', bodyBg: '#f4f7fd', siderBg: '#f9fbff', lightTriggerBg: '#f9fbff', lightTriggerColor: '#1c2b4a' },
          Menu: { itemBg: 'transparent', itemHeight: 46, itemBorderRadius: 10, itemSelectedBg: '#e3eefe', itemSelectedColor: '#1565d8' },
        },
      }}
    >
      <AntApp>
        <ProjectProvider>
          <NavigationProvider>
            <AppShell />
          </NavigationProvider>
        </ProjectProvider>
      </AntApp>
    </ConfigProvider>
  );
}
