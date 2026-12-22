# AquaFlow Calc

Website tính toán cấp thoát nước tòa nhà theo bảng tính Phụ lục C (C.1–C.8): nhập liệu, xem phép tính, sơ đồ nguyên lý và xuất Excel. Chỉ có frontend, không có máy chủ và cơ sở dữ liệu.

## Chạy

Cần Node.js 22.12 trở lên hoặc 24.

```bash
npm install
npm run dev        # bản phát triển
npm run typecheck
npm test
npm run build      # đóng gói vào dist/
npm run preview    # chạy thử bản đóng gói
```

Trên Windows, nếu `npm test` báo `Cannot read properties of undefined (reading 'config')` thì thư mục hiện hành đang có ký tự ổ đĩa viết thường (`d:\...`); chuyển vào bằng `D:\...` rồi chạy lại.

## Kiến trúc

| Thư mục | Nội dung |
|---|---|
| `src/types/` | Kiểu dữ liệu đầu vào, kết quả và số liệu sơ đồ |
| `src/engine/` | Tính toán thuần TypeScript, không phụ thuộc React. `sheets/c1…c8` là từng hạng mục |
| `src/constants/` | Giá trị mặc định, dữ liệu mẫu, tên và phiên bản |
| `src/state/` | Dự án đang mở, tự lưu, điều hướng theo mục |
| `src/components/` | Giao diện: `layout`, `pages`, `input-panel`, `result-panel`, `schematic` |
| `src/services/` | Xuất Excel (`excelExport.ts`, `excel/`) và lưu dự án (`projectStorage.ts`) |

Mỗi giá trị tính ra là một `CalcRow` mang đủ: kết quả, công thức hiển thị, công thức thay số, ô Excel tương ứng và công thức Excel. Giao diện, hộp "Xem chi tiết phép tính" và file Excel cùng đọc từ đó, nên không có nơi nào tính lại.

## Sửa công thức và bảng tra

- **Công thức:** `src/engine/sheets/c*.ts`. Mỗi dòng có ba phần phải sửa cùng nhau: `compute` (tính trên web), `formula` (chữ hiển thị), `excel` (công thức trong file xuất).
- **Bảng tra** (ống PPR, đồng hồ, βmax, trị số a và K, đương lượng, bảng 7-5, đường kính tối thiểu của ống đứng, thoát mưa): `src/engine/lookupTables.ts`. Số liệu trích từ sheet `C.0 Database`; `lookupTables.test.ts` đối chiếu lại với bảng tính.
- **Giá trị mặc định và dữ liệu mẫu:** `src/constants/defaults.ts`.
- **Điều kiện đầu vào:** `src/engine/validation.ts`.
- **Chữ tĩnh, độ rộng cột, ô gộp của file Excel:** `src/services/excel/layouts.ts`.
- **Sơ đồ nguyên lý:** `src/components/schematic/` (`schematicData.ts` lấy số liệu, `layout.ts` và `parts/` bố trí).

Kết quả khách xác nhận về các công thức của bảng tính và những điểm còn mở được ghi ở [docs/DIEM_CAN_XAC_NHAN.md](docs/DIEM_CAN_XAC_NHAN.md).

## Kiểm thử

`npm test` gồm kiểm tra công thức, nhập liệu từ dự án trống, lưu trữ, file Excel và bố cục sơ đồ. Bài đối chiếu từng ô công thức với bảng tính gốc chỉ chạy khi có file trong `_references/excel-samples/` (ưu tiên file có đuôi `_Fixed.xlsx`); thư mục `_references/` là tài liệu riêng, không được đưa lên git, nên trên máy khác các bài này được bỏ qua.

Khi cố ý đổi một công thức, bài đối chiếu sẽ báo đúng ô đó khác bảng tính; cập nhật danh sách ngoại lệ trong `src/engine/workbook.test.ts` kèm lý do.

## Dữ liệu của người dùng

- Dự án được tự lưu trong **localStorage của trình duyệt** (các khóa bắt đầu bằng `aquaflow:`). Không gửi đi đâu.
- Chỉ lưu số liệu đầu vào; kết quả được tính lại khi mở.
- Có thể giữ nhiều dự án, mở và xóa trong mục "Dự án".
- Dự án lưu bằng website 1.0 được chuyển sang định dạng mới khi mở; bản đã lưu chỉ được ghi lại khi dự án có thay đổi.
- Dữ liệu gắn với một trình duyệt trên một máy: đổi máy hoặc trình duyệt thì không thấy; xóa dữ liệu trang web hoặc dùng chế độ ẩn danh thì mất. Muốn giữ bản lâu dài, hãy xuất Excel (file Excel không nạp ngược lại được vào website).
- Nếu trình duyệt chặn hoặc hết dung lượng, website vẫn tính được và báo ở đầu trang là chưa lưu.
