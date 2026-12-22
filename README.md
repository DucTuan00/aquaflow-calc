# AquaFlow Calc (bản demo)

Ứng dụng web chỉ có frontend: tính toán, vẽ sơ đồ nguyên lý và xuất Excel cho hệ thống cấp thoát
nước tòa nhà. Không backend, không lưu dữ liệu. **Công thức và hệ số đang là giả định.**

## Chạy

```bash
npm install
npm run dev        # chạy bản phát triển
npm run typecheck
npm test
npm run build      # đóng gói vào dist/
npm run preview
npm run template   # tạo lại public/templates/water-calc-template.xlsx
```

## Khi có spec và biểu mẫu chính thức

- Công thức: `src/engine/calculations.ts`; hằng số và bảng tra DN: `src/engine/lookupTables.ts`.
  Tìm `TODO: Thay bằng công thức thực tế theo spec`.
- Công thức trong file Excel: hàm `buildFormulas` ở `src/services/excelExport.ts` (phải khớp với
  engine), và chuỗi công thức minh họa ở `ROW_DEFINITIONS` trong `calculations.ts`.
- Miền giá trị đầu vào, giá trị mặc định, dữ liệu mẫu: `src/constants/defaults.ts`.
- File mẫu Excel: đặt vào `public/templates/water-calc-template.xlsx` rồi đổi `USE_TEMPLATE = true`
  trong `src/services/excelExport.ts`. Mã hiện lấy sheet theo tên (`ThongSoDauVao`, `BangTra`,
  `BangTinh`, `SoDoNguyenLy`) và ghi vào vị trí ô cố định, nên cần chỉnh theo bố cục mẫu mới.
- Tài liệu tham khảo cục bộ (spec, CAD, Excel mẫu): `_references/` (không đẩy lên git).
