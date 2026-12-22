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
        token: { colorPrimary: '#0b5cad', colorInfo: '#0b5cad', borderRadius: 4 },
        components: { Layout: { headerBg: '#ffffff', bodyBg: '#f3f6f9', siderBg: '#ffffff' } },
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
