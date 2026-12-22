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

## Giao diện

Mỗi mục C.x chỉ hiện những gì cần **nhập** và **kết quả**. Phần còn lại nằm ở hai nơi:

- **Hiệu chỉnh chuyên sâu** (mặc định đóng): hệ số, vật liệu, PN, chọn cỡ tay và các giá trị mặc định khác; tiêu đề ghi số giá trị đã sửa.
- **Xem chi tiết phép tính:** mọi ô của bảng tính, gồm hằng số, giá trị liên kết, công thức và địa chỉ ô.

C.4, C.5, C.6 là danh sách mỗi tuyến, trục, khu vực một dòng; thành phần và thiết bị sửa trong ngăn "Sửa". Điền riêng phần Nhập (kể cả ngăn "Sửa") là đủ để ra mọi kết quả. Ô còn trống có viền vàng; màu đỏ chỉ dành cho giá trị sai. Cách chia ô giữa các phần khai báo ở `src/components/pages/simpleView.ts`.

Sơ đồ nguyên lý: xem mục bên dưới.

## Sơ đồ nguyên lý

Hai bản vẽ riêng, cấp nước và thoát nước. Mỗi bản xuất được PNG, SVG (`so-do-cap-nuoc`, `so-do-thoat-nuoc`); file Excel chứa cả hai ở sheet `SoDoNguyenLy`, mỗi bản một trang in, khổ A4 dọc, chuyển sang A3 dọc khi chữ in trên A4 nhỏ hơn khoảng 6 pt. Nhà cao mở ở mức chữ đọc được, nhìn từ trên xuống; nút "Vừa màn hình" thu trọn bản vẽ.

### Chia zone cấp nước

Xếp loại nhà theo số tầng nổi. "Level" là thứ tự đếm từ tầng thấp nhất (gồm hầm) lên.

| Số tầng nổi | Cách chia |
|---|---|
| dưới 5 | một ống đứng cho cả nhà, không bơm tăng áp |
| 5 đến 10 | zone 1 là 3 level cao nhất (bơm tăng áp), còn lại R level tự chảy: R ≤ 3 một zone; R 4–6 chia 3 + phần còn lại; R ≥ 7 chia 4 + phần còn lại |
| 11 đến 39 | zone 1 là 3 level cao nhất (bơm tăng áp), còn lại chia đều thành zone tối đa 5 level, phần dư dồn cho zone trên |
| từ 40 | hai đoạn: bể trung gian ở level 20; mỗi đoạn có zone tăng áp 3 level trên cùng, còn lại chia như nhà 11–39 tầng |

C.3 chỉ tính một cấp bơm chuyển, một bể mái và một cụm tăng áp, nên bể trung gian, bơm tăng áp đoạn dưới và bơm chuyển thứ hai ghi "chưa tính".

Kết hợp với C.4 (nguồn đường kính duy nhất): khi các trục tăng áp, tự chảy đã khai tầng phủ mỗi level đúng một lần, zone cao nhất của mỗi đoạn là tăng áp và không trục nào vắt qua hai đoạn (nhà dưới 5 tầng: một phạm vi, tự chảy), sơ đồ vẽ theo C.4, cho phép nhiều trục song song cùng phạm vi. Ngược lại sơ đồ tự chia theo bảng trên, chỉ lấy tên và đường kính của trục C.4 trùng đúng loại và phạm vi; trục không trùng ghi "D chưa có".

### Thoát nước

Căn cứ TCVN 4474:1987 (ống thông hơi cao hơn mái 0,7 m, một ống chung cho nhiều ống đứng, ống kiểm tra, bơm nước thải có dự phòng, nước mưa ra hệ thống thoát mưa ngoài nhà) và bài giải pháp thông hơi của Đại học Kiến trúc Hà Nội (số 54-2024).

- Trục xí, rửa, máy giặt, bếp và đường kính theo C.5; trục mưa riêng theo C.6.
- Dưới 5 tầng: không có ống đứng thông hơi, ống thoát kéo vượt mái 0,7 m.
- Từ 5 tầng: một ống đứng thông hơi chung, nối với các ống đứng thoát ở đỉnh, cách 5 tầng một lần và ở tầng 1.
- Ống kiểm tra ở tầng 1 và tầng trên cùng; nhà trên 5 tầng thì 3 tầng một cái.
- Xí qua bể tự hoại, bếp qua bể tách mỡ, nước xám vào thẳng hố ga nước thải; nước mưa ra hố ga riêng.
- Có tầng hầm: hố thu ở hầm thấp nhất, 1 bơm chìm làm việc và 1 dự phòng. Thoát sàn hầm chưa tính.

## Đường kính thoát tối thiểu

| Ống | Đường kính ngoài nhỏ nhất |
|---|---|
| Ống đứng thoát xí hoặc tiểu | D110 |
| Ống đứng nước xám (rửa, máy giặt, bếp) | D90 |
| Ống ngang có thoát xí | D110 |
| Ống ngang khác, ống thông hơi | Không giới hạn |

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
- **Bảng tra** (ống PPR, đồng hồ, βmax, trị số a và K, đương lượng, bảng 7-5, đường kính tối thiểu của ống thoát, thoát mưa): `src/engine/lookupTables.ts`. Số liệu trích từ sheet `C.0 Database`; `lookupTables.test.ts` đối chiếu lại với bảng tính.
- **Giá trị mặc định và dữ liệu mẫu:** `src/constants/defaults.ts`.
- **Điều kiện đầu vào:** `src/engine/validation.ts`.
- **Chữ tĩnh, độ rộng cột, ô gộp của file Excel:** `src/services/excel/layouts.ts`.
- **Sơ đồ nguyên lý:** `src/components/schematic/` (`schematicData.ts` lấy số liệu, `zoning.ts` chia zone, `layout.ts` và `parts/` bố trí).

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
