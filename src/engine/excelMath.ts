// Các hàm làm tròn theo đúng cách Excel xử lý: chuẩn hóa 15 chữ số có nghĩa trước khi làm tròn
// để sai số dấu phẩy động không đẩy kết quả sang bậc kế tiếp (10.000000000000002 → 10).

export function normalize(value: number): number {
  return Number.isFinite(value) ? Number(value.toPrecision(15)) : value;
}

/** Áp một phép làm tròn nguyên ở vị trí thập phân `digits` (âm = hàng chục, hàng trăm). */
function atDigits(value: number, digits: number, round: (scaled: number) => number): number {
  const factor = 10 ** Math.abs(digits);
  const scaled = normalize(digits >= 0 ? Math.abs(value) * factor : Math.abs(value) / factor);
  const rounded = round(scaled);
  return Math.sign(value) * (digits >= 0 ? rounded / factor : rounded * factor);
}

/** ROUNDUP: làm tròn ra xa số 0. */
export function roundUp(value: number, digits: number): number {
  return atDigits(value, digits, Math.ceil);
}

/** ROUND: nửa đơn vị làm tròn ra xa số 0. */
export function round(value: number, digits: number): number {
  return atDigits(value, digits, Math.round);
}

/** CEILING với bội số dương. */
export function ceiling(value: number, significance: number): number {
  return normalize(Math.ceil(normalize(value / significance)) * significance);
}

/** MROUND với số và bội số dương. */
export function mround(value: number, multiple: number): number {
  return normalize(Math.round(normalize(value / multiple)) * multiple);
}
