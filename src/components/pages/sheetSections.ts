// Nhóm các ô của những bảng tính bố cục cố định (C.2, C.3, C.7, C.8) theo đúng thứ tự trình bày.
export type FixedSheetId = 'c2' | 'c3' | 'c7' | 'c8';

export const SHEET_SECTIONS: Record<FixedSheetId, [string, string[]][]> = {
  c2: [
    ['Lưu lượng tính toán', ['E5', 'E6']],
    ['Bể nước ngầm', ['E8', 'E9', 'E10', 'E11', 'E12']],
    ['Bể nước thô và bể nước tinh', ['G14', 'E14', 'E16']],
    ['Bể nước mái', ['E18', 'E23', 'E24', 'F24']],
    ['Ống cấp nước vào bể', ['E26', 'E27', 'E29', 'G28', 'E28', 'F29', 'E30']],
    ['Đồng hồ cấp nước', ['E32', 'F32', 'E33', 'E34', 'E35', 'E36', 'E37', 'E38', 'E39', 'F35', 'F39']],
  ],
  c3: [
    ['Bể nước mái', ['E7', 'E8', 'E9', 'E10', 'E6', 'E11', 'E12']],
    ['Bơm chuyển – lưu lượng', ['E14', 'E15', 'E16', 'E17', 'E18', 'G18', 'E19']],
    ['Bơm chuyển – ống đẩy', ['E21', 'F21', 'E22', 'E23', 'E24', 'E25', 'E26']],
    ['Bơm chuyển – ống hút', ['E28', 'F28', 'E29', 'E30', 'E31', 'E32', 'E33']],
    ['Bơm chuyển – cột áp', ['E35', 'E36', 'E37', 'G38', 'E38', 'E39', 'E40', 'G41', 'E41', 'E42', 'E43', 'F43']],
    ['Bơm tăng áp – lưu lượng', ['G46', 'E46', 'E47', 'G48', 'E48', 'E49']],
    ['Bơm tăng áp – ống đẩy', ['E51', 'F51', 'E52', 'E53', 'E54', 'E55', 'E56']],
    ['Bơm tăng áp – ống hút', ['E58', 'F58', 'E59', 'E60', 'E61', 'E62', 'E63']],
    ['Bơm tăng áp – cột áp', ['E65', 'E66', 'E67', 'G68', 'E68', 'E69', 'E70', 'G71', 'E71', 'E72', 'E73', 'F73']],
    ['Bình tích áp', ['E76', 'E75', 'E77', 'E78', 'E79', 'E80', 'F80', 'E81']],
  ],
  c7: [['', ['D5', 'G6', 'D6', 'D7', 'D9', 'D8']]],
  c8: [['', ['G6', 'D6', 'D7', 'D8', 'D9', 'D5', 'D11', 'D10']]],
};
