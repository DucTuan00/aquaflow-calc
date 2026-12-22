// Những gì mọi trang C.x dùng chung: giá trị đã sửa và khôi phục mặc định.
import { RollbackOutlined } from '@ant-design/icons';
import { App, Button, Tooltip } from 'antd';
import { defaultValueFor } from '../../constants/defaults';
import { getAt } from '../../state/paths';
import { useProject } from '../../state/ProjectContext';
import type { CalcRow, ProjectInput } from '../../types/waterSystem';

/** Ô sửa được đang khác giá trị ban đầu. Nhãn "đã sửa" và số đếm trên tiêu đề dùng chung hàm này. */
export function isEdited(input: ProjectInput, row: CalcRow): boolean {
  return row.path !== null && (getAt(input, row.path) ?? null) !== (defaultValueFor(input, row.path) ?? null);
}

export function editedPaths(input: ProjectInput, rows: CalcRow[]): string[] {
  return [...new Set(rows.filter((row) => isEdited(input, row)).map((row) => row.path!))];
}

/** Trường mặc định hoặc tự tính đã sửa; không tính ô người dùng phải tự nhập. */
export function changedDefaults(input: ProjectInput, rows: CalcRow[]): string[] {
  return editedPaths(input, rows.filter((row) => row.role !== 'input' || row.overridable));
}

/** Nút đưa các giá trị mặc định và nhập tay của một khối về ban đầu (có hỏi xác nhận). */
export function RestoreButton({ paths, title, label = 'Khôi phục mặc định' }: { paths: string[]; title: string; label?: string }) {
  const { update } = useProject();
  const { modal, message } = App.useApp();

  const restore = () =>
    modal.confirm({
      title: `Khôi phục mặc định – ${title}`,
      content: `${paths.length} giá trị đã sửa hoặc nhập tay sẽ trở về mặc định.`,
      okText: 'Khôi phục',
      cancelText: 'Hủy',
      onOk: () => {
        update((draft) => {
          for (const path of paths) {
            const keys = path.split('.');
            const last = keys.pop()!;
            const target = getAt(draft, keys.join('.')) as Record<string, unknown>;
            target[last] = defaultValueFor(draft, path);
          }
        });
        message.success('Đã khôi phục giá trị mặc định');
      },
    });

  return (
    <Tooltip title={paths.length === 0 ? 'Đang là giá trị mặc định' : undefined}>
      <Button size="small" icon={<RollbackOutlined />} disabled={paths.length === 0} onClick={restore}>
        {label}
      </Button>
    </Tooltip>
  );
}
