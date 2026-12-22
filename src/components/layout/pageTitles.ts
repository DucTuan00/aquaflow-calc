// Tên ngắn của các mục, dùng cho menu, đầu trang và nút "Tiếp theo".
import { sheetCode } from '../../engine/rows';
import type { PageId } from '../../state/navigation';

export const SHORT_TITLES = {
  c1: 'Nhu cầu dùng nước',
  c2: 'Bể, đồng hồ, ống cấp',
  c3: 'Bơm nước',
  c4: 'Thủy lực cấp nước',
  c5: 'Thủy lực thoát nước',
  c6: 'Thoát nước mưa',
  c7: 'Bể tự hoại',
  c8: 'Bể tách mỡ',
} as const;

export function pageTitle(page: PageId): string {
  if (page === 'c0') return 'C.0 Tổng quan';
  if (page === 'schematic') return 'Sơ đồ nguyên lý';
  if (page === 'database') return 'C.0 Database';
  return `${sheetCode(page)} ${SHORT_TITLES[page]}`;
}
