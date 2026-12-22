// Xuất Excel từ mục bất kỳ; khóa khi còn lỗi nhập liệu và nói rõ lỗi nào.
import { DownloadOutlined } from '@ant-design/icons';
import { App, Button, List, Tooltip } from 'antd';
import { useState } from 'react';
import { useNavigation } from '../../state/navigation';
import { useProject } from '../../state/ProjectContext';
import { issueLocation } from '../result-panel/warnings';

export function ExportButton({ compact }: { compact?: boolean }) {
  const { input, calculation } = useProject();
  const { navigate } = useNavigation();
  const { modal, message } = App.useApp();
  const [busy, setBusy] = useState(false);

  const showIssues = () => {
    const dialog = modal.error({
      title: `Chưa thể xuất Excel: còn ${calculation.issues.length} lỗi nhập liệu`,
      width: 640,
      okText: 'Đóng',
      content: (
        <List
          size="small"
          className="issue-list"
          dataSource={calculation.issues}
          renderItem={(issue) => (
            <List.Item>
              <Button
                type="link"
                className="issue-link"
                onClick={() => {
                  const location = issueLocation(calculation, issue);
                  dialog.destroy();
                  navigate(location.page, location.target);
                }}
              >
                {issue.field}: {issue.cause}. {issue.fix}
              </Button>
            </List.Item>
          )}
        />
      ),
    });
  };

  const run = async () => {
    if (calculation.issues.length > 0) {
      showIssues();
      return;
    }
    setBusy(true);
    try {
      const [{ downloadExcel }, { renderSchematicImages }] = await Promise.all([
        import('../../services/excelExport'),
        import('../schematic/exportImage'),
      ]);
      // Ảnh sơ đồ lỗi thì vẫn xuất bảng tính và nói rõ.
      let failed = false;
      const schematic = await renderSchematicImages(input, calculation).catch((error: unknown) => {
        console.error(error);
        failed = true;
        return undefined;
      });
      await downloadExcel(input, calculation, { schematic });
      if (failed) message.warning('Đã xuất file Excel, nhưng không dựng được ảnh sơ đồ');
      else message.success('Đã xuất file Excel');
    } catch (error) {
      console.error(error);
      message.error('Xuất Excel thất bại. Hãy thử lại.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Tooltip title={compact ? 'Xuất Excel (.xlsx)' : undefined}>
      <Button type="primary" icon={<DownloadOutlined />} loading={busy} onClick={run} aria-label="Xuất Excel">
        {compact ? null : 'Xuất Excel (.xlsx)'}
      </Button>
    </Tooltip>
  );
}
