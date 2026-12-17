# MrOffice Suite — Bộ Ứng Dụng Văn Phòng Cá Nhân Viết Bằng Rust

> **Phát triển bởi Nguyễn Thanh** • 100% Offline-First • Nhẹ, Nhanh, Bảo mật • Đa ngôn ngữ **Tiếng Việt / English** • **6 Theme màu sắc**

**MrOffice Pro v3.0.0 (Commercial All-in-One)** là nền tảng văn phòng Windows viết bằng **Rust + Tauri v2 + React + TypeScript**, hợp nhất trọn bộ **Word + Excel + PowerPoint + PDF Pro + Image Studio** vào **DUY NHẤT 1 file thực thi `MrOffice.exe`** (kèm bộ cài đặt Windows **`MrOffice-Setup-v3.0.0.exe`**) — mở, tạo mới và chỉnh sửa mọi định dạng (`.docx`, `.xlsx`, `.csv`, `.pptx`, `.roslide`, `.pdf`, ảnh) trong cùng một giao diện thống nhất!

| Chế độ trong `MrOffice.exe` | Định dạng hỗ trợ | Tính năng nổi bật |
| :--- | :--- | :--- |
| **Văn bản (Word)** | `.docx`, `.doc`, `.md`, `.txt`, `.rodoc` | Ribbon Office 365, **40 mẫu VN**, **120 Script**, **So sánh Diff**, **→ PowerPoint 1 chạm**, KaTeX, AES-256, AI |
| **Bảng tính (Excel)** | `.xlsx`, `.xls`, `.ods`, `.csv`, `.rosheet` | **58 hàm Rust** + **Công thức liên Sheet**, **Undo/Redo**, **Copy/Paste dịch công thức**, **Auto-Fill**, **Pivot Table**, **Data Bars**, **30 Macro**, **→ Word/Slide**, AI |
| **Trình chiếu (PowerPoint)** | **Mở & Xuất `.pptx`**, `.roslide`, `.html` | **100 Mẫu có hiệu ứng**, **Smart Snap Guides**, **Undo/Redo**, **Icon**, **Click-to-Reveal (`F5`)**, **30 Script**, AI |
| **PDF Pro & Ảnh** | `.pdf`, `.png`, `.jpg`, `.webp`... | Sửa PDF trực tiếp, Mở khóa, PDF→Word, Cắt/tách nền, Chữ ký số |

📥 **Tải bản thương mại v3.0.0 (`MrOffice.exe` chạy ngay hoặc `MrOffice-Setup-v3.0.0.exe` cài đặt Windows):** [GitHub Releases](https://github.com/nguyenthanhmrt/MrOffice/releases/latest)

---

## 1. MrOffice — Văn bản, PDF Pro & Chỉnh sửa Ảnh (`apps/doc-studio`)

### Soạn thảo Văn bản chuẩn Word
- Đọc & lưu `.docx`, `.doc`, `.md`, `.txt`, `.rodoc` (có mã hóa **AES-256** đặt mật khẩu).
- Giao diện **Menu & Ribbon nhóm kiểu Office 365** (có thể thu gọn), Bubble Menu nổi khi bôi đen.
- Định dạng cao cấp: **Style Presets** (Nghị định 30/2020/NĐ-CP, Báo cáo Doanh nghiệp, Luận văn, Sách), giãn dòng/đoạn, thụt đầu dòng `1.27 cm`, giãn ký tự, Drop Cap, Ngắt trang, Chia cột, Watermark, Viền trang, Màu giấy, công thức Toán học **KaTeX**, Mail Merge từ CSV.
- **40 Mẫu văn bản hành chính & doanh nghiệp Việt Nam** sẵn sàng tìm kiếm và sử dụng ngay.
- **120 Script / Macro tự động** tích hợp sẵn (có nút chạy 1 chạm `▶`) + tìm kiếm script online từ GitHub/URL + AI tự viết script.
- Hỗ trợ đặt làm ứng dụng mặc định mở file `.docx`, `.doc`, `.md`, `.pdf`, `.rodoc` trên Windows qua script [`scripts/set-default-doc-studio.ps1`](scripts/set-default-doc-studio.ps1).

### PDF Pro & Chỉnh sửa trực tiếp
- Xem PDF sắc nét, **Gộp / Tách / Xoay / Xóa / Đổi thứ tự trang**, chèn Watermark, đánh số trang, nén dung lượng, sửa Metadata.
- **Mở khóa PDF (Unlock)** gỡ giới hạn in/copy hoặc mở bằng mật khẩu người dùng.
- **Chỉnh sửa PDF trực tiếp**: bấm sửa text gốc trên trang PDF, đổi font (8 font), B/I/U, căn lề, đổi màu chữ & màu nền che, kéo thả/xóa khung, đóng dấu & chèn chữ ký nền trong suốt (`/SMask`).
- Chuyển đổi **PDF → Word (`.docx`)**, xuất ảnh PNG độ phân giải 2x, gộp nhiều ảnh thành PDF.

### Image Studio & Chữ ký số
- Chèn ảnh bằng Kéo-Thả hoặc Dán (`Ctrl+V`), chỉnh kích thước trực tiếp trong văn bản.
- Cắt ảnh theo tỷ lệ (1:1, 4:3, 16:9, **ảnh thẻ 3×4 / 4×6**, cắt tròn), xóa nền trắng, làm mờ che thông tin (Mosaic), vẽ khung đỏ & đánh số bước.
- **Chữ ký & Con dấu**: ký tay nét mực mượt (Bezier/Calligraphy), tách nền ảnh chữ ký chụp, tạo con dấu đỏ tròn/vuông, lưu kho chữ ký cá nhân.

### Tự động cập nhật (Auto-Update)
- Tự động kiểm tra bản phát hành mới trên **GitHub Releases** khi mở ứng dụng, hiện thông báo cập nhật 1 chạm hoặc kiểm tra thủ công trong **Cài đặt**.

---

## 2. MrOffice Sheet — Bảng tính chuẩn Excel (`apps/sheet-studio`)

- Mở & lưu trực tiếp **Excel `.xlsx`**, `.xls`, `.ods`, `.csv`, `.rosheet`; định dạng tiền tệ VNĐ (`₫`), phần trăm (`%`), căn lề, màu nền/chữ, sắp xếp A→Z / Z→A, lọc nhanh, cố định dòng tiêu đề 1 (Freeze Header), kéo đổi độ rộng cột, quản lý nhiều Sheet.
- **58 Hàm xử lý trên Rust Engine** + **Thư viện hàm `fx`** (tìm kiếm & chèn 1 chạm):
  - *Tra cứu:* `VLOOKUP`, `HLOOKUP`, `XLOOKUP`, `INDEX`, `MATCH`
  - *Logic:* `IF`, `IFS`, `IFERROR`, `AND`, `OR`, `NOT`, `XOR`, `ISBLANK`, `ISNUMBER`, `ISTEXT`
  - *Toán học:* `SUM`, `SUMIF`, `SUMPRODUCT`, `PRODUCT`, `ROUND`, `ROUNDUP`, `ROUNDDOWN`, `INT`, `MOD`, `ABS`, `SQRT`, `POWER`, `PI`, `SIGN`, `LOG`, `LN`, `EXP`, `RAND`, `RANDBETWEEN`
  - *Thống kê:* `AVERAGE`, `AVERAGEIF`, `MEDIAN`, `COUNT`, `COUNTA`, `COUNTBLANK`, `COUNTIF`, `MIN`, `MAX`, `LARGE`, `SMALL`, `RANK`
  - *Văn bản:* `CONCAT`, `TEXTJOIN`, `LEFT`, `RIGHT`, `MID`, `LEN`, `TRIM`, `UPPER`, `LOWER`, `PROPER`, `FIND`, `SEARCH`, `SUBSTITUTE`, `REPLACE`, `REPT`, `VALUE`
  - *Ngày giờ & Tài chính:* `TODAY`, `NOW`, `YEAR`, `MONTH`, `DAY`, `WEEKDAY`, `DATEDIF`, `PMT`, `FV`, `PV`
- **Biểu đồ trực quan** (Cột, Đường, Tròn) vẽ trực tiếp từ dữ liệu bảng.
- **30 Macro tự động + Trình viết JS Macro (có Hoàn tác):** tô tiêu đề, kẻ sọc Zebra, tô đỏ số âm, Highlight Top 3, xóa khoảng trắng thừa, xóa/đánh dấu dòng trùng, tự thêm dòng `=SUM`, tính VAT 8%/10%, tỷ trọng %, tách Họ & Tên, cùng 5 mẫu kế toán/hành chính VN (Bảng lương BHXH, Bảng kê VAT, Kho Nhập-Xuất-Tồn, Sổ quỹ Thu-Chi, Tính lãi vay trả góp `=PMT`).
- **Trợ lý AI Bảng tính (4 chế độ):** Tạo công thức Excel, Phân tích dữ liệu, **Viết & Chạy Macro AI**, và **Tạo bảng mẫu tự động**.

---

## 3. MrOffice Slide — Trình chiếu PowerPoint (`apps/slide-studio`)

- **Thư viện 100 Mẫu PowerPoint có sẵn đầy đủ hiệu ứng**, chia thành **10 lĩnh vực** (10 mẫu/nhóm): Kinh doanh, Marketing, Giáo dục, Công nghệ & AI, Hành chính & Cơ quan VN, Sáng tạo & Thiết kế, Y tế & Sức khỏe, Bất động sản & Xây dựng, Sự kiện & Du lịch, Cá nhân.
- **Trình chỉnh sửa 16:9 trực quan:** kéo thả di chuyển, kéo góc thay đổi kích thước, nhấp đúp sửa chữ, chèn Chữ / Khung bo góc / Hình tròn / Thẻ KPI / Ảnh từ máy, quản lý thứ tự slide và ghi chú diễn giả (Speaker Notes).
- **Hệ thống Hiệu ứng đầy đủ:**
  - **9 kiểu chuyển cảnh slide:** Fade, Slide Left/Right/Up, Zoom In/Out, 3D Flip, Blur Morph.
  - **9 kiểu hiệu ứng xuất hiện khối:** Fade In, Fly Left/Right/Up, Zoom Pop, Bounce, Rotate In, Pulse (tùy chỉnh độ trễ & tốc độ, xem thử ngay trên canvas).
- **Chế độ Trình chiếu Toàn màn hình (`F5`):** điều khiển bàn phím (`←`/`→`/`Space`/`Esc`), đồng hồ đếm giờ, con trỏ Laser, xem Ghi chú diễn giả.
- **30 Script / Macro tự động (có Hoàn tác):** áp dụng hiệu ứng toàn bài, đổi chủ đề màu, tự tạo Slide Mục lục, chèn Slide KPI / Timeline 4 bước / So sánh 2 cột / Trích dẫn, chèn Footer + số trang, tự điền ghi chú diễn giả.
- **Trợ lý AI PowerPoint (4 chế độ):** **Tạo cả bộ 3–12 Slide bằng AI**, Viết lại Slide, Soạn Lời thuyết trình, và Viết & Chạy Script AI.
- **Xuất tệp bằng Rust:** lưu `.roslide`, xuất **PowerPoint `.pptx`** chuẩn OpenXML mở được trực tiếp trên Microsoft PowerPoint, và xuất **`.html`** trình chiếu độc lập.

---

## Tính năng chung toàn hệ sinh thái MrOffice

- **Đa ngôn ngữ:** chuyển đổi tức thì giữa **Tiếng Việt (`VN`)** và **English (`EN`)** trên mọi ứng dụng.
- **6 Chủ đề màu sắc (Themes):** Sáng, Tối (Slate), Giấy ấm (Sepia), Đại dương (Ocean), Rừng xanh (Forest), Đêm sâu (Midnight).
- **Trợ lý AI đa nhà cung cấp:** hỗ trợ **Google Gemini** (`gemini-3.5-flash-lite`, `gemini-2.5-pro`, `gemini-2.0-flash`), **Anthropic Claude**, **OpenAI**, **Kira AI**, và **Ollama (Offline 100%)**. API Key chỉ lưu cục bộ trên máy người dùng (`localStorage`), không gửi về bất kỳ máy chủ trung gian nào.

---

## Cấu trúc thư mục

```text
rust-office/
├── apps/
│   ├── doc-studio/        # MrOffice (Văn bản + PDF Pro + Ảnh + Auto-Update)
│   ├── sheet-studio/      # MrOffice Sheet (Excel + 58 hàm Rust + 30 Macro + AI)
│   └── slide-studio/      # MrOffice Slide (PowerPoint + 100 Mẫu + 30 Script + AI)
├── scripts/
│   └── set-default-doc-studio.ps1   # Đăng ký mở mặc định .docx/.doc/.md/.pdf trên Windows
└── README.md
```

---

## Hướng dẫn Build & Kiểm thử từ mã nguồn

### Yêu cầu môi trường
- **Rust** (stable toolchain) & **Cargo**
- **Node.js** 18+ & **npm**
- **Windows WebView2 Runtime** (có sẵn trên Windows 10/11)

### Chạy Unit Test Rust
```powershell
# MrOffice (23 tests)
Set-Location apps\doc-studio\src-tauri; cargo test

# MrOffice Sheet (4 tests)
Set-Location apps\sheet-studio\src-tauri; cargo test

# MrOffice Slide (1 test: .roslide, .pptx, .html)
Set-Location apps\slide-studio\src-tauri; cargo test
```

### Build file `.exe` chạy độc lập (Offline)
```powershell
# 1. MrOffice
Set-Location apps\doc-studio; npm install; npx tauri build --no-bundle

# 2. MrOffice Sheet
Set-Location apps\sheet-studio; npm install; npx tauri build --no-bundle

# 3. MrOffice Slide
Set-Location apps\slide-studio; npm install; npx tauri build --no-bundle
```
Các file thực thi sau khi build nằm tại `apps/<app-name>/src-tauri/target/release/`.

---

## Lịch sử phiên bản

- **v3.0.0 Pro (Commercial Edition)** — Nâng cấp toàn diện & đóng gói thương mại (NSIS Windows Installer + Portable `.exe`): Thanh lệnh nhanh **`Ctrl+K`**, Liên thông 1 chạm **Excel → Word / Slide** & **Word → PowerPoint**, **Import `.pptx`** trực tiếp, **Công thức liên Sheet**, **Undo/Redo + Copy/Paste dịch công thức + Auto-Fill + Pivot Table + Data Bars** cho Excel, **Smart Snap Guides + Icon + Click-to-Reveal (`F5`)** cho PowerPoint, **So sánh Diff View** cho Word, **Khôi phục tự động (Crash Recovery)** toàn bộ ứng dụng, Changelog Auto-Update (29/29 unit test Rust PASS).
- **v2.0.0** — **Hợp nhất All-in-One vào duy nhất 1 file `MrOffice.exe`:** tích hợp trọn bộ **Word + Excel (58 hàm, 30 Macro, AI) + PowerPoint (100 Mẫu có hiệu ứng, 30 Script, F5, PPTX, AI) + PDF Pro + Image Studio** với tự động nhận diện định dạng khi mở file, đồng bộ ngôn ngữ Việt/Anh & 6 Theme, và Auto-Update qua GitHub Releases (28/28 unit test Rust PASS).
- **v1.2.0** — Ra mắt **MrOffice Slide (PowerPoint)** với 100 mẫu có sẵn kèm hiệu ứng, 30 Script/Macro, xuất `.pptx` / `.html` và Trợ lý AI tạo cả bộ slide.
- **v1.1.0** — Nâng cấp **MrOffice Sheet (Excel)** với 58 hàm Rust Engine + thư viện `fx`, 30 Macro tự động và Trợ lý AI đa nhà cung cấp (4 chế độ).
- **v1.0.0** — Phát hành **MrOffice** (Văn bản + PDF Pro + Image Studio + Auto-Update) & **MrOffice Sheet** với đa ngôn ngữ Việt/Anh và 6 Theme màu sắc.

---

**Tác giả:** Nguyễn Thanh • Repository: [nguyenthanhmrt/MrOffice](https://github.com/nguyenthanhmrt/MrOffice)
