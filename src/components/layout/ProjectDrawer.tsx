// Danh sách dự án lưu trong trình duyệt.
import { DeleteOutlined, FileAddOutlined, FolderOpenOutlined, ExperimentOutlined } from '@ant-design/icons';
import { App, Button, Drawer, Flex, List, Tag, Typography } from 'antd';
import { UNNAMED_PROJECT, type ProjectMeta } from '../../services/projectStorage';
import { useProject } from '../../state/ProjectContext';

export const formatTime = (iso: string) =>
  iso ? new Date(iso).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) : '';

/** Đổi dự án; nếu phần đang sửa không lưu được thì hỏi trước để không mất dữ liệu. */
export function useProjectSwitch() {
  const { flush } = useProject();
  const { modal } = App.useApp();
  return (action: () => void) => {
    if (flush()) action();
    else {
      modal.confirm({
        title: 'Dự án đang mở chưa lưu được',
        content: 'Chuyển sang dự án khác sẽ mất những thay đổi chưa lưu.',
        okText: 'Vẫn chuyển',
        cancelText: 'Ở lại',
        onOk: action,
      });
    }
  };
}

export function ProjectDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { id: projectId, listProjects, openProject, createProject, deleteProject } = useProject();
  const { modal, message } = App.useApp();
  const switchTo = useProjectSwitch();
  const projects = open ? listProjects() : [];

  const openOne = (project: ProjectMeta) =>
    switchTo(() => {
      const error = openProject(project.id);
      if (error) message.error(`Không mở được "${project.name}": ${error}. Dữ liệu được giữ nguyên.`);
      else {
        onClose();
        message.success(`Đã mở "${project.name}"`);
      }
    });

  const create = (kind: 'empty' | 'sample') =>
    switchTo(() => {
      createProject(kind);
      onClose();
      message.success(kind === 'sample' ? 'Đã tạo dự án từ dữ liệu mẫu' : `Đã tạo dự án mới (${UNNAMED_PROJECT.toLowerCase()})`);
    });

  const remove = (project: ProjectMeta) =>
    modal.confirm({
      title: `Xóa dự án "${project.name}"?`,
      content: 'Dữ liệu của dự án trong trình duyệt sẽ bị xóa và không khôi phục được.',
      okText: 'Xóa dự án',
      okButtonProps: { danger: true },
      cancelText: 'Hủy',
      onOk: () => {
        deleteProject(project.id);
        message.success(`Đã xóa "${project.name}"`);
      },
    });

  return (
    <Drawer title="Dự án" open={open} onClose={onClose} width="min(480px, 100vw)">
      <Flex gap={8} wrap style={{ marginBottom: 12 }}>
        <Button type="primary" icon={<FileAddOutlined />} onClick={() => create('empty')}>
          Tạo dự án trống
        </Button>
        <Button icon={<ExperimentOutlined />} onClick={() => create('sample')}>
          Tạo từ dữ liệu mẫu
        </Button>
      </Flex>
      <Typography.Paragraph type="secondary">
        Dự án được tự động lưu trong trình duyệt này. Xóa dữ liệu trình duyệt sẽ mất các dự án; hãy xuất Excel để giữ bản sao.
      </Typography.Paragraph>
      <List<ProjectMeta>
        bordered
        size="small"
        dataSource={projects}
        locale={{ emptyText: 'Chưa có dự án nào được lưu' }}
        renderItem={(project) => (
          <List.Item
            actions={[
              <Button
                key="open"
                size="small"
                icon={<FolderOpenOutlined />}
                disabled={project.id === projectId}
                aria-label={`Mở dự án ${project.name}`}
                onClick={() => openOne(project)}
              >
                Mở
              </Button>,
              <Button key="delete" size="small" danger icon={<DeleteOutlined />} aria-label={`Xóa dự án ${project.name}`} onClick={() => remove(project)} />,
            ]}
          >
            <List.Item.Meta
              title={
                <>
                  {project.name} {project.id === projectId && <Tag color="processing">Đang mở</Tag>}
                </>
              }
              description={project.updatedAt ? `Sửa lúc ${formatTime(project.updatedAt)}` : undefined}
            />
          </List.Item>
        )}
      />
    </Drawer>
  );
}
