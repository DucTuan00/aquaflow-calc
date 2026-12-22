import { DatabaseOutlined, FileExcelOutlined, UndoOutlined } from '@ant-design/icons';
import { Button, Layout, Space } from 'antd';

interface AppHeaderProps {
  projectName: string;
  exporting: boolean;
  exportDisabled: boolean;
  onLoadSample: () => void;
  onReset: () => void;
  onExport: () => void;
}

export function AppHeader({
  projectName,
  exporting,
  exportDisabled,
  onLoadSample,
  onReset,
  onExport,
}: AppHeaderProps) {
  return (
    <Layout.Header className="app-header">
      <div className="app-title">
        <strong>AquaFlow Calc</strong>
        <span title={projectName}>{projectName}</span>
      </div>
      <Space wrap>
        <Button icon={<DatabaseOutlined />} onClick={onLoadSample}>
          Nạp dữ liệu mẫu
        </Button>
        <Button icon={<UndoOutlined />} onClick={onReset}>
          Đặt lại mặc định
        </Button>
        <Button
          type="primary"
          icon={<FileExcelOutlined />}
          loading={exporting}
          disabled={exportDisabled}
          onClick={onExport}
          // Nút bị khóa vẫn phải đọc được trên nền xanh đậm của header.
          style={exportDisabled ? { background: '#d9d9d9', color: '#595959' } : undefined}
        >
          Xuất Excel (.xlsx)
        </Button>
      </Space>
    </Layout.Header>
  );
}
