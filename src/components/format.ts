/** Định dạng số kiểu Việt Nam với số chữ số thập phân cố định. */
export function formatNumber(value: number, digits: number): string {
  return value.toLocaleString('vi-VN', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}
