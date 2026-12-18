export interface UserScript {
  id: string;
  name: string;
  category:
    | "clean"
    | "case"
    | "insert"
    | "format"
    | "table"
    | "analyze"
    | "extract"
    | "privacy"
    | "markdown"
    | "business"
    | "advanced"
    | "vbs"
    | "online"
    | "custom";
  description: string;
  tags?: string[];
  code: string;
  builtin?: boolean;
  sourceUrl?: string;
}

export const SCRIPT_CATEGORIES: Record<UserScript["category"], string> = {
  clean: "1. Dọn dẹp & Chuẩn hóa (10)",
  vbs: "VBS / VBA Macro chuẩn (.vbs) (6)",
  case: "2. Chuyển đổi chữ & Tiếng Việt (10)",
  insert: "3. Chèn & Hành chính VN (10)",
  format: "4. Bố cục & Sắp xếp đoạn (10)",
  table: "5. Bảng biểu & Dữ liệu (10)",
  analyze: "6. Thống kê & Kiểm lỗi (10)",
  extract: "7. Trích xuất thông tin (10)",
  privacy: "8. Ẩn dữ liệu & Bảo mật (10)",
  markdown: "9. Markdown, HTML & Kỹ thuật (10)",
  business: "10. Tài chính & Kinh doanh (10)",
  advanced: "11. Macro Nâng cao & Tự động hóa (20)",
  online: "Tải từ Online / AI",
  custom: "Script cá nhân",
};

export const BUILTIN_SCRIPTS: UserScript[] = [
  // =========================================================================
  // NHÓM 1: DỌN DẸP & CHUẨN HÓA (01 - 10)
  // =========================================================================
  {
    id: "tpl-01-clean-spaces",
    name: "01. Chuẩn hóa khoảng trắng & dấu câu",
    category: "clean",
    description: "Xóa khoảng trắng thừa trước dấu phẩy/chấm và gom nhiều dấu cách liên tiếp thành 1.",
    tags: ["space", "dau cau", "clean"],
    builtin: true,
    code: `let html = doc.getHtml();
html = html.replace(/\\s+([,.;:!?])/g, '$1');
html = html.replace(/ {2,}/g, ' ');
doc.setHtml(html);
doc.log('Đã chuẩn hóa khoảng trắng & dấu câu.');`,
  },
  {
    id: "tpl-02-remove-empty-lines",
    name: "02. Xóa các dòng trống thừa",
    category: "clean",
    description: "Gom nhiều đoạn trống liên tiếp thành tối đa 1 dòng trống.",
    tags: ["empty", "dong trong"],
    builtin: true,
    code: `const cleaned = doc.getHtml().replace(/(<p>\\s*(<br\\s*\\/?>)?\\s*<\\/p>){2,}/gi, '<p></p>');
doc.setHtml(cleaned);
doc.log('Đã dọn sạch các dòng trống thừa.');`,
  },
  {
    id: "tpl-03-trim-paragraphs",
    name: "03. Xóa khoảng trắng đầu/cuối mỗi đoạn",
    category: "clean",
    description: "Cắt sạch khoảng trắng dư ở đầu và cuối từng đoạn văn.",
    tags: ["trim", "doan van"],
    builtin: true,
    code: `const html = doc.getHtml()
  .replace(/<p>\\s+/gi, '<p>')
  .replace(/\\s+<\\/p>/gi, '</p>');
doc.setHtml(html);
doc.log('Đã cắt gọn khoảng trắng đầu/cuối mỗi đoạn.');`,
  },
  {
    id: "tpl-04-join-broken-lines",
    name: "04. Nối các dòng bị ngắt vụn (copy từ PDF)",
    category: "clean",
    description: "Gộp các dòng ngắn bị xuống dòng giữa câu khi copy từ file PDF.",
    tags: ["pdf", "noi dong"],
    builtin: true,
    code: `const html = doc.getHtml().replace(/([^.!?:;>])<\\/p>\\s*<p>([a-zàáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ])/g, '$1 $2');
doc.setHtml(html);
doc.log('Đã nối các dòng bị ngắt vụn.');`,
  },
  {
    id: "tpl-05-smart-quotes",
    name: "05. Đổi nháy thẳng sang nháy cong “...”",
    category: "clean",
    description: "Chuyển dấu ngoặc kép thẳng thành ngoặc kép cong chuẩn xuất bản.",
    tags: ["quotes", "nhay cong"],
    builtin: true,
    code: `const parts = doc.getHtml().split(/(<[^>]+>)/g);
const out = parts.map(p => p.startsWith('<') ? p : p.replace(/"([^"]+)"/g, '“$1”')).join('');
doc.setHtml(out);
doc.log('Đã chuyển sang dấu nháy cong “...”.');`,
  },
  {
    id: "tpl-06-strip-inline-styles",
    name: "06. Gỡ định dạng màu/font rác khi copy web",
    category: "clean",
    description: "Xóa style màu sắc/font lộn xộn giữ nguyên nội dung đoạn văn sạch.",
    tags: ["web", "style", "font"],
    builtin: true,
    code: `const clean = doc.getHtml()
  .replace(/ style="[^"]*"/gi, '')
  .replace(/<span[^>]*>/gi, '')
  .replace(/<\\/span>/gi, '');
doc.setHtml(clean);
doc.log('Đã gỡ toàn bộ style rác từ web.');`,
  },
  {
    id: "tpl-07-normalize-dashes",
    name: "07. Chuẩn hóa dấu gạch nối -- thành —",
    category: "clean",
    description: "Đổi hai dấu gạch ngang (--) thành dấu gạch ngang dài chuẩn (—).",
    tags: ["dash", "gach ngang"],
    builtin: true,
    code: `const parts = doc.getHtml().split(/(<[^>]+>)/g);
const out = parts.map(p => p.startsWith('<') ? p : p.replace(/--+/g, '—')).join('');
doc.setHtml(out);
doc.log('Đã chuẩn hóa dấu gạch ngang dài.');`,
  },
  {
    id: "tpl-08-remove-zero-width",
    name: "08. Xóa ký tự ẩn (Zero-Width / BOM)",
    category: "clean",
    description: "Loại bỏ các ký tự vô hình gây lỗi tìm kiếm hoặc lỗi in ấn.",
    tags: ["zero-width", "bom", "ky tu an"],
    builtin: true,
    code: `const cleaned = doc.getHtml().replace(/[\\u200B-\\u200D\\uFEFF]/g, '');
doc.setHtml(cleaned);
doc.log('Đã xóa sạch ký tự vô hình.');`,
  },
  {
    id: "tpl-09-fix-brackets-spacing",
    name: "09. Chuẩn hóa khoảng trắng trong ngoặc ( )",
    category: "clean",
    description: "Xóa khoảng trắng dư ngay sau dấu '(' và ngay trước dấu ')'.",
    tags: ["ngoac", "brackets"],
    builtin: true,
    code: `const parts = doc.getHtml().split(/(<[^>]+>)/g);
const out = parts.map(p => p.startsWith('<') ? p : p.replace(/\\(\\s+/g, '(').replace(/\\s+\\)/g, ')')).join('');
doc.setHtml(out);
doc.log('Đã chuẩn hóa khoảng trắng trong dấu ngoặc.');`,
  },
  {
    id: "tpl-10-normalize-dates",
    name: "10. Chuẩn hóa ngày d/m/yyyy → dd/mm/yyyy",
    category: "clean",
    description: "Tự động thêm số 0 cho ngày/tháng 1 chữ số (vd: 5/3/2026 → 05/03/2026).",
    tags: ["date", "ngay thang"],
    builtin: true,
    code: `const parts = doc.getHtml().split(/(<[^>]+>)/g);
const out = parts.map(p => p.startsWith('<') ? p : p.replace(/\\b(\\d{1,2})\\/(\\d{1,2})\\/(\\d{4})\\b/g, (m, d, mo, y) => d.padStart(2,'0') + '/' + mo.padStart(2,'0') + '/' + y)).join('');
doc.setHtml(out);
doc.log('Đã chuẩn hóa định dạng ngày dd/mm/yyyy.');`,
  },

  // =========================================================================
  // NHÓM 2: CHUYỂN ĐỔI CHỮ & TIẾNG VIỆT (11 - 20)
  // =========================================================================
  {
    id: "tpl-11-title-case",
    name: "11. Viết Hoa Chữ Đầu Từ (Title Case)",
    category: "case",
    description: "Đổi đoạn đang bôi đen thành Viết Hoa Chữ Cái Đầu Mỗi Từ.",
    tags: ["title", "hoa"],
    builtin: true,
    code: `const sel = doc.getSelectedText();
if (!sel) { doc.log('Hãy bôi đen đoạn chữ cần đổi trước.'); }
else {
  const out = sel.toLowerCase().replace(/(^|\\s)(\\S)/g, (m, sp, ch) => sp + ch.toUpperCase());
  doc.replaceSelection(out);
  doc.log('Đã chuyển sang Title Case.');
}`,
  },
  {
    id: "tpl-12-uppercase",
    name: "12. Chuyển đoạn chọn thành CHỮ IN HOA",
    category: "case",
    description: "Viết hoa toàn bộ ký tự tiếng Việt trong đoạn đang chọn.",
    tags: ["upper", "in hoa"],
    builtin: true,
    code: `const sel = doc.getSelectedText();
if (!sel) { doc.log('Hãy bôi đen đoạn chữ cần viết hoa.'); }
else {
  doc.replaceSelection(sel.toUpperCase());
  doc.log('Đã chuyển thành CHỮ IN HOA.');
}`,
  },
  {
    id: "tpl-13-lowercase",
    name: "13. Chuyển đoạn chọn thành chữ thường",
    category: "case",
    description: "Đổi toàn bộ đoạn đang chọn về chữ thường.",
    tags: ["lower", "chu thuong"],
    builtin: true,
    code: `const sel = doc.getSelectedText();
if (!sel) { doc.log('Hãy bôi đen đoạn chữ cần chuyển về chữ thường.'); }
else {
  doc.replaceSelection(sel.toLowerCase());
  doc.log('Đã chuyển về chữ thường.');
}`,
  },
  {
    id: "tpl-14-sentence-case",
    name: "14. Tự viết hoa chữ cái đầu mỗi câu",
    category: "case",
    description: "Tự động viết hoa chữ cái đầu tiên sau dấu chấm/chấm hỏi/chấm than.",
    tags: ["sentence", "dau cau"],
    builtin: true,
    code: `const sel = doc.getSelectedText();
if (!sel) { doc.log('Hãy bôi đen đoạn văn cần chuẩn hóa chữ đầu câu.'); }
else {
  const out = sel.toLowerCase().replace(/(^|[.!?]\\s+)(\\S)/g, (m, p1, p2) => p1 + p2.toUpperCase());
  doc.replaceSelection(out);
  doc.log('Đã viết hoa chữ cái đầu mỗi câu.');
}`,
  },
  {
    id: "tpl-15-remove-vietnamese-tones",
    name: "15. Tiếng Việt có dấu → không dấu",
    category: "case",
    description: "Bỏ dấu tiếng Việt cho đoạn đang chọn (tiện tạo mã, tên file).",
    tags: ["khong dau", "vietnamese"],
    builtin: true,
    code: `const sel = doc.getSelectedText();
if (!sel) { doc.log('Hãy bôi đen đoạn chữ cần bỏ dấu.'); }
else {
  const noTone = sel.normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
  doc.replaceSelection(noTone);
  doc.log('Đã bỏ dấu tiếng Việt.');
}`,
  },
  {
    id: "tpl-16-toggle-case",
    name: "16. Đảo ngược chữ HOA ↔ thường",
    category: "case",
    description: "Chữ hoa thành chữ thường và ngược lại (chữa lỗi quên tắt CapsLock).",
    tags: ["capslock", "toggle"],
    builtin: true,
    code: `const sel = doc.getSelectedText();
if (!sel) { doc.log('Hãy bôi đen đoạn chữ cần đảo hoa/thường.'); }
else {
  const out = [...sel].map(c => c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()).join('');
  doc.replaceSelection(out);
  doc.log('Đã đảo ngược chữ hoa/thường.');
}`,
  },
  {
    id: "tpl-17-to-slug",
    name: "17. Chuyển tiêu đề thành URL slug",
    category: "case",
    description: "Đổi 'Báo cáo Quý 4' → 'bao-cao-quy-4' không dấu, nối gạch ngang.",
    tags: ["slug", "url", "seo"],
    builtin: true,
    code: `const sel = doc.getSelectedText();
if (!sel) { doc.log('Hãy bôi đen tiêu đề cần tạo slug.'); }
else {
  const slug = sel.normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').replace(/đ/gi, 'd')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  doc.replaceSelection(slug);
  doc.log('Đã tạo slug: ' + slug);
}`,
  },
  {
    id: "tpl-18-to-camelcase",
    name: "18. Chuyển cụm từ thành camelCase",
    category: "case",
    description: "Đổi đoạn chọn thành tên biến chuẩn camelCase.",
    tags: ["camelCase", "code"],
    builtin: true,
    code: `const sel = doc.getSelectedText();
if (!sel) { doc.log('Hãy bôi đen cụm từ cần đổi.'); }
else {
  const words = sel.normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const out = words.map((w, i) => i === 0 ? w : w[0].toUpperCase() + w.slice(1)).join('');
  doc.replaceSelection(out);
  doc.log('Đã chuyển sang camelCase: ' + out);
}`,
  },
  {
    id: "tpl-19-to-snakecase",
    name: "19. Chuyển cụm từ thành snake_case",
    category: "case",
    description: "Đổi đoạn chọn thành định dạng nối gạch dưới (snake_case).",
    tags: ["snake_case", "code"],
    builtin: true,
    code: `const sel = doc.getSelectedText();
if (!sel) { doc.log('Hãy bôi đen cụm từ cần đổi.'); }
else {
  const out = sel.normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').replace(/đ/gi, 'd')
    .toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  doc.replaceSelection(out);
  doc.log('Đã chuyển sang snake_case: ' + out);
}`,
  },
  {
    id: "tpl-20-to-constant-case",
    name: "20. Chuyển cụm từ thành CONSTANT_CASE",
    category: "case",
    description: "Đổi đoạn chọn thành tên hằng số IN_HOA_GACH_DUOI.",
    tags: ["constant", "code"],
    builtin: true,
    code: `const sel = doc.getSelectedText();
if (!sel) { doc.log('Hãy bôi đen cụm từ cần đổi.'); }
else {
  const out = sel.normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').replace(/đ/gi, 'd')
    .toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '');
  doc.replaceSelection(out);
  doc.log('Đã chuyển sang CONSTANT_CASE: ' + out);
}`,
  },

  // =========================================================================
  // NHÓM 3: CHÈN & HÀNH CHÍNH VN (21 - 30)
  // =========================================================================
  {
    id: "tpl-21-insert-datetime",
    name: "21. Chèn ngày tháng năm chuẩn VN",
    category: "insert",
    description: "Chèn nhanh 'Ngày ... tháng ... năm ...' ngay tại con trỏ.",
    tags: ["ngay", "date"],
    builtin: true,
    code: `const d = new Date();
const text = 'Ngày ' + d.getDate() + ' tháng ' + (d.getMonth() + 1) + ' năm ' + d.getFullYear();
doc.insertText(text);
doc.log('Đã chèn: ' + text);`,
  },
  {
    id: "tpl-22-insert-quoc-hieu",
    name: "22. Chèn Quốc hiệu & Tiêu ngữ chuẩn",
    category: "insert",
    description: "Chèn phần đầu văn bản hành chính Việt Nam căn giữa.",
    tags: ["quoc hieu", "hanh chinh"],
    builtin: true,
    code: `const block = '<p style="text-align: center"><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong></p>'
  + '<p style="text-align: center"><u><strong>Độc lập - Tự do - Hạnh phúc</strong></u></p><p></p>';
doc.insertText(block);
doc.log('Đã chèn Quốc hiệu & Tiêu ngữ.');`,
  },
  {
    id: "tpl-23-insert-sign-2col",
    name: "23. Chèn khung ký tên 2 bên (Lập / Duyệt)",
    category: "insert",
    description: "Chèn bảng 2 cột căn giữa cho Người lập biểu và Người phê duyệt.",
    tags: ["ky ten", "chu ky"],
    builtin: true,
    code: `const tbl = '<table><tbody><tr>'
  + '<td style="text-align: center"><strong>NGƯỜI LẬP</strong><br /><em>(Ký và ghi rõ họ tên)</em><br /><br /><br /></td>'
  + '<td style="text-align: center"><strong>NGƯỜI PHÊ DUYỆT</strong><br /><em>(Ký và ghi rõ họ tên)</em><br /><br /><br /></td>'
  + '</tr></tbody></table><p></p>';
doc.insertText(tbl);
doc.log('Đã chèn khung ký tên 2 bên.');`,
  },
  {
    id: "tpl-24-insert-sign-3col",
    name: "24. Chèn khung ký tên 3 bên (Lập / Kiểm tra / Giám đốc)",
    category: "insert",
    description: "Chèn bảng 3 cột chuẩn cho chứng từ/biên bản nội bộ.",
    tags: ["ky ten", "3 cot"],
    builtin: true,
    code: `const tbl = '<table><tbody><tr>'
  + '<td style="text-align: center"><strong>NGƯỜI LẬP</strong><br /><em>(Ký, ghi rõ họ tên)</em><br /><br /><br /></td>'
  + '<td style="text-align: center"><strong>KIỂM TRA</strong><br /><em>(Ký, ghi rõ họ tên)</em><br /><br /><br /></td>'
  + '<td style="text-align: center"><strong>GIÁM ĐỐC</strong><br /><em>(Ký, đóng dấu)</em><br /><br /><br /></td>'
  + '</tr></tbody></table><p></p>';
doc.insertText(tbl);
doc.log('Đã chèn khung ký tên 3 bên.');`,
  },
  {
    id: "tpl-25-insert-cong-van-header",
    name: "25. Chèn đầu trang Công văn (Cơ quan + Quốc hiệu)",
    category: "insert",
    description: "Chèn bảng đầu trang 2 cột chuẩn Nghị định 30/2020/NĐ-CP.",
    tags: ["cong van", "nd30"],
    builtin: true,
    code: `const d = new Date();
const tbl = '<table><tbody><tr>'
  + '<td style="text-align: center"><strong>TÊN CƠ QUAN / CÔNG TY</strong><br />Số: ..../CV-....</td>'
  + '<td style="text-align: center"><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><br /><u><strong>Độc lập - Tự do - Hạnh phúc</strong></u><br /><em>..., ngày ' + d.getDate() + ' tháng ' + (d.getMonth()+1) + ' năm ' + d.getFullYear() + '</em></td>'
  + '</tr></tbody></table><p></p>';
doc.insertText(tbl);
doc.log('Đã chèn đầu trang Công văn.');`,
  },
  {
    id: "tpl-26-insert-noi-nhan",
    name: "26. Chèn mục Nơi nhận & Lưu văn thư",
    category: "insert",
    description: "Chèn khối Nơi nhận chuẩn ở cuối văn bản hành chính.",
    tags: ["noi nhan", "cong van"],
    builtin: true,
    code: `const html = '<p><strong><em>Nơi nhận:</em></strong></p><p>- Như trên;</p><p>- Ban Giám đốc (để b/c);</p><p>- Lưu: VT, HC.</p>';
doc.insertText(html);
doc.log('Đã chèn khối Nơi nhận.');`,
  },
  {
    id: "tpl-27-insert-divider",
    name: "27. Chèn đường kẻ phân cách ngang",
    category: "insert",
    description: "Chèn thẻ <hr> phân tách rõ các phần trong tài liệu.",
    tags: ["hr", "divider"],
    builtin: true,
    code: `doc.insertText('<hr /><p></p>');
doc.log('Đã chèn đường kẻ ngang.');`,
  },
  {
    id: "tpl-28-insert-note-box",
    name: "28. Chèn hộp Ghi chú nổi bật (Lưu ý)",
    category: "insert",
    description: "Chèn khối blockquote ghi chú thông tin quan trọng.",
    tags: ["note", "ghi chu"],
    builtin: true,
    code: `doc.insertText('<blockquote><p><strong>💡 LƯU Ý:</strong> Nhập nội dung ghi chú quan trọng tại đây.</p></blockquote><p></p>');
doc.log('Đã chèn hộp Ghi chú.');`,
  },
  {
    id: "tpl-29-insert-warning-box",
    name: "29. Chèn hộp Cảnh báo quan trọng",
    category: "insert",
    description: "Chèn khối cảnh báo nổi bật cho tài liệu hướng dẫn/quy trình.",
    tags: ["warning", "canh bao"],
    builtin: true,
    code: `doc.insertText('<blockquote><p><strong>⚠️ CẢNH BÁO:</strong> Kiểm tra kỹ thông số trước khi phê duyệt hoặc bàn giao.</p></blockquote><p></p>');
doc.log('Đã chèn hộp Cảnh báo.');`,
  },
  {
    id: "tpl-30-insert-checklist",
    name: "30. Chèn danh sách Checklist 5 đầu việc",
    category: "insert",
    description: "Chèn nhanh mẫu danh sách kiểm tra công việc có ô vuông.",
    tags: ["checklist", "todo"],
    builtin: true,
    code: `const html = '<p><strong>DANH SÁCH KIỂM TRA CÔNG VIỆC</strong></p>'
  + '<p>☐ 1. Thu thập tài liệu đầu vào</p>'
  + '<p>☐ 2. Rà soát nội dung và số liệu</p>'
  + '<p>☐ 3. Trình duyệt cấp quản lý</p>'
  + '<p>☐ 4. Gửi bản chính thức cho đối tác</p>'
  + '<p>☐ 5. Lưu hồ sơ dự án</p>';
doc.insertText(html);
doc.log('Đã chèn Checklist 5 đầu việc.');`,
  },

  // =========================================================================
  // NHÓM 4: BỐ CỤC & SẮP XẾP ĐOẠN (31 - 40)
  // =========================================================================
  {
    id: "tpl-31-number-paragraphs",
    name: "31. Đánh số thứ tự 1. 2. 3. các đoạn văn",
    category: "format",
    description: "Tự động thêm số thứ tự 1., 2., 3. vào đầu mỗi đoạn văn không trống.",
    tags: ["number", "danh so"],
    builtin: true,
    code: `let n = 0;
const html = doc.getHtml().replace(/<p>([^<][^<]*)<\\/p>/g, (m, txt) => {
  if (!txt.trim()) return m;
  n++;
  return '<p>' + n + '. ' + txt.replace(/^\\d+\\.\\s*/, '') + '</p>';
});
doc.setHtml(html);
doc.log('Đã đánh số cho ' + n + ' đoạn văn.');`,
  },
  {
    id: "tpl-32-roman-number-paragraphs",
    name: "32. Đánh số La Mã I. II. III. các đoạn chọn",
    category: "format",
    description: "Bôi đen nhiều dòng để thêm số La Mã I., II., III. đầu dòng.",
    tags: ["roman", "la ma"],
    builtin: true,
    code: `const sel = doc.getSelectedText();
if (!sel) { doc.log('Hãy bôi đen các dòng cần đánh số La Mã.'); }
else {
  const toRoman = num => {
    const map = [[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']];
    let r = ''; for (const [v, s] of map) { while (num >= v) { r += s; num -= v; } } return r;
  };
  const lines = sel.split(/\\n+/).filter(Boolean).map((l, i) => '<p>' + toRoman(i + 1) + '. ' + l.trim() + '</p>').join('');
  doc.replaceSelection(lines);
  doc.log('Đã đánh số La Mã.');
}`,
  },
  {
    id: "tpl-33-letter-list",
    name: "33. Đánh chữ cái a) b) c) cho đoạn chọn",
    category: "format",
    description: "Thêm a), b), c)... vào đầu mỗi dòng đang chọn.",
    tags: ["alphabet", "a b c"],
    builtin: true,
    code: `const sel = doc.getSelectedText();
if (!sel) { doc.log('Hãy bôi đen các dòng cần đánh chữ cái.'); }
else {
  const lines = sel.split(/\\n+/).filter(Boolean).map((l, i) => '<p>' + String.fromCharCode(97 + (i % 26)) + ') ' + l.trim() + '</p>').join('');
  doc.replaceSelection(lines);
  doc.log('Đã đánh chữ cái a) b) c).');
}`,
  },
  {
    id: "tpl-34-strip-leading-numbers",
    name: "34. Gỡ bỏ số thứ tự / gạch đầu dòng ở đoạn chọn",
    category: "format",
    description: "Xóa sạch các tiền tố '1.', 'a)', '-', '•' ở đầu mỗi dòng đang chọn.",
    tags: ["strip", "bo danh so"],
    builtin: true,
    code: `const sel = doc.getSelectedText();
if (!sel) { doc.log('Hãy bôi đen các dòng cần gỡ ký hiệu đầu dòng.'); }
else {
  const lines = sel.split(/\\n+/).map(l => '<p>' + l.replace(/^\\s*(?:\\d+[.)]|[a-zA-Z][.)]|[-•*☐☑])\\s*/, '').trim() + '</p>').join('');
  doc.replaceSelection(lines);
  doc.log('Đã gỡ ký hiệu đầu dòng.');
}`,
  },
  {
    id: "tpl-35-add-bullet-dash",
    name: "35. Thêm gạch đầu dòng (- ) cho đoạn chọn",
    category: "format",
    description: "Biến các dòng bôi đen thành danh sách gạch đầu dòng gọn gàng.",
    tags: ["bullet", "gach dau dong"],
    builtin: true,
    code: `const sel = doc.getSelectedText();
if (!sel) { doc.log('Hãy bôi đen các dòng cần thêm gạch đầu dòng.'); }
else {
  const lines = sel.split(/\\n+/).filter(Boolean).map(l => '<p>- ' + l.replace(/^[-•*]\\s*/, '').trim() + '</p>').join('');
  doc.replaceSelection(lines);
  doc.log('Đã thêm gạch đầu dòng.');
}`,
  },
  {
    id: "tpl-36-sort-lines-asc",
    name: "36. Sắp xếp các dòng đang chọn A → Z",
    category: "format",
    description: "Sắp xếp danh sách theo bảng chữ cái tiếng Việt tăng dần.",
    tags: ["sort", "sap xep", "az"],
    builtin: true,
    code: `const sel = doc.getSelectedText();
if (!sel) { doc.log('Hãy bôi đen danh sách cần sắp xếp.'); }
else {
  const sorted = sel.split(/\\n+/).filter(Boolean).sort((a, b) => a.localeCompare(b, 'vi'));
  doc.replaceSelection(sorted.map(l => '<p>' + l + '</p>').join(''));
  doc.log('Đã sắp xếp ' + sorted.length + ' dòng theo A → Z.');
}`,
  },
  {
    id: "tpl-37-sort-lines-desc",
    name: "37. Sắp xếp các dòng đang chọn Z → A",
    category: "format",
    description: "Sắp xếp danh sách theo bảng chữ cái tiếng Việt giảm dần.",
    tags: ["sort", "za"],
    builtin: true,
    code: `const sel = doc.getSelectedText();
if (!sel) { doc.log('Hãy bôi đen danh sách cần sắp xếp.'); }
else {
  const sorted = sel.split(/\\n+/).filter(Boolean).sort((a, b) => b.localeCompare(a, 'vi'));
  doc.replaceSelection(sorted.map(l => '<p>' + l + '</p>').join(''));
  doc.log('Đã sắp xếp ' + sorted.length + ' dòng theo Z → A.');
}`,
  },
  {
    id: "tpl-38-reverse-lines",
    name: "38. Đảo ngược thứ tự các dòng đang chọn",
    category: "format",
    description: "Đưa dòng cuối lên đầu và dòng đầu xuống cuối.",
    tags: ["reverse", "dao nguoc"],
    builtin: true,
    code: `const sel = doc.getSelectedText();
if (!sel) { doc.log('Hãy bôi đen các dòng cần đảo thứ tự.'); }
else {
  const rev = sel.split(/\\n+/).filter(Boolean).reverse();
  doc.replaceSelection(rev.map(l => '<p>' + l + '</p>').join(''));
  doc.log('Đã đảo ngược ' + rev.length + ' dòng.');
}`,
  },
  {
    id: "tpl-39-deduplicate-lines",
    name: "39. Xóa các dòng bị trùng lặp trong đoạn chọn",
    category: "format",
    description: "Giữ lại mỗi dòng duy nhất một lần (giữ nguyên thứ tự đầu tiên).",
    tags: ["unique", "trung lap", "dedup"],
    builtin: true,
    code: `const sel = doc.getSelectedText();
if (!sel) { doc.log('Hãy bôi đen danh sách cần lọc trùng.'); }
else {
  const lines = sel.split(/\\n+/).filter(Boolean);
  const uniq = [...new Set(lines.map(l => l.trim()))];
  doc.replaceSelection(uniq.map(l => '<p>' + l + '</p>').join(''));
  doc.log('Đã lọc từ ' + lines.length + ' xuống còn ' + uniq.length + ' dòng duy nhất.');
}`,
  },
  {
    id: "tpl-40-justify-all",
    name: "40. Căn đều 2 bên toàn bộ các đoạn văn",
    category: "format",
    description: "Áp dụng text-align: justify cho tất cả thẻ <p> thông thường.",
    tags: ["justify", "can deu"],
    builtin: true,
    code: `const html = doc.getHtml().replace(/<p>/g, '<p style="text-align: justify">');
doc.setHtml(html);
doc.log('Đã căn đều 2 bên toàn bộ đoạn văn.');`,
  },

  // =========================================================================
  // NHÓM 5: BẢNG BIỂU & DỮ LIỆU (41 - 50)
  // =========================================================================
  {
    id: "tpl-41-kv-to-table",
    name: "41. Biến danh sách “Mục: Giá trị” thành Bảng",
    category: "table",
    description: "Bôi đen nhiều dòng dạng 'Họ tên: Nguyễn An' để tự dựng bảng 2 cột.",
    tags: ["table", "key value"],
    builtin: true,
    code: `const sel = doc.getSelectedText();
if (!sel) { doc.log('Hãy bôi đen các dòng có dạng "Tên: Giá trị".'); }
else {
  const rows = sel.split(/\\n+/).filter(Boolean).map(line => {
    const idx = line.indexOf(':');
    const k = idx >= 0 ? line.slice(0, idx).trim() : line.trim();
    const v = idx >= 0 ? line.slice(idx + 1).trim() : '';
    return '<tr><td><strong>' + k + '</strong></td><td>' + v + '</td></tr>';
  }).join('');
  doc.replaceSelection('<table><tbody>' + rows + '</tbody></table>');
  doc.log('Đã chuyển thành bảng 2 cột.');
}`,
  },
  {
    id: "tpl-42-csv-to-table",
    name: "42. Chuyển dữ liệu CSV (dấu phẩy) thành Bảng",
    category: "table",
    description: "Bôi đen đoạn văn bản phân tách bằng dấu phẩy để tạo bảng chuẩn.",
    tags: ["csv", "table"],
    builtin: true,
    code: `const sel = doc.getSelectedText();
if (!sel) { doc.log('Hãy bôi đen các dòng CSV (phân tách bởi dấu phẩy).'); }
else {
  const lines = sel.split(/\\n+/).filter(Boolean);
  const rows = lines.map((line, r) => {
    const tag = r === 0 ? 'th' : 'td';
    return '<tr>' + line.split(',').map(c => '<' + tag + '>' + c.trim() + '</' + tag + '>').join('') + '</tr>';
  }).join('');
  doc.replaceSelection('<table><tbody>' + rows + '</tbody></table>');
  doc.log('Đã tạo bảng từ ' + lines.length + ' dòng CSV.');
}`,
  },
  {
    id: "tpl-43-tsv-to-table",
    name: "43. Chuyển dữ liệu Tab / Excel copy thành Bảng",
    category: "table",
    description: "Bôi đen các dòng phân tách bằng phím Tab để dựng bảng HTML.",
    tags: ["tsv", "excel", "table"],
    builtin: true,
    code: `const sel = doc.getSelectedText();
if (!sel) { doc.log('Hãy bôi đen dữ liệu phân tách bằng Tab.'); }
else {
  const lines = sel.split(/\\n+/).filter(Boolean);
  const rows = lines.map((line, r) => {
    const tag = r === 0 ? 'th' : 'td';
    return '<tr>' + line.split('\\t').map(c => '<' + tag + '>' + c.trim() + '</' + tag + '>').join('') + '</tr>';
  }).join('');
  doc.replaceSelection('<table><tbody>' + rows + '</tbody></table>');
  doc.log('Đã tạo bảng từ dữ liệu Tab.');
}`,
  },
  {
    id: "tpl-44-insert-kpi-table",
    name: "44. Chèn bảng theo dõi Tiến độ / KPI dự án",
    category: "table",
    description: "Chèn nhanh bảng 5 cột: STT, Hạng mục, Phụ trách, Hạn chót, Trạng thái.",
    tags: ["kpi", "tien do"],
    builtin: true,
    code: `const html = '<table><tbody>'
  + '<tr><th>STT</th><th>Hạng mục công việc</th><th>Phụ trách</th><th>Hạn chót</th><th>Trạng thái</th></tr>'
  + '<tr><td>1</td><td>Khảo sát & phân tích</td><td></td><td></td><td>Đang thực hiện</td></tr>'
  + '<tr><td>2</td><td>Triển khai chính</td><td></td><td></td><td>Chưa bắt đầu</td></tr>'
  + '<tr><td>3</td><td>Nghiệm thu & bàn giao</td><td></td><td></td><td>Chưa bắt đầu</td></tr>'
  + '</tbody></table><p></p>';
doc.insertText(html);
doc.log('Đã chèn bảng Tiến độ / KPI.');`,
  },
  {
    id: "tpl-45-insert-quote-table",
    name: "45. Chèn bảng Báo giá sản phẩm / dịch vụ (VNĐ)",
    category: "table",
    description: "Chèn bảng báo giá 6 cột chuẩn: STT, Tên hạng mục, ĐVT, SL, Đơn giá, Thành tiền.",
    tags: ["bao gia", "tai chinh"],
    builtin: true,
    code: `const html = '<table><tbody>'
  + '<tr><th>STT</th><th>Tên hàng hóa / Dịch vụ</th><th>ĐVT</th><th>SL</th><th>Đơn giá (VNĐ)</th><th>Thành tiền</th></tr>'
  + '<tr><td>1</td><td></td><td>Gói</td><td>1</td><td>0</td><td>0</td></tr>'
  + '<tr><td>2</td><td></td><td>Gói</td><td>1</td><td>0</td><td>0</td></tr>'
  + '<tr><td colspan="5"><strong>TỔNG CỘNG (chưa VAT)</strong></td><td><strong>0</strong></td></tr>'
  + '</tbody></table><p></p>';
doc.insertText(html);
doc.log('Đã chèn bảng Báo giá.');`,
  },
  {
    id: "tpl-46-insert-meeting-table",
    name: "46. Chèn bảng Lịch họp & Phân công hành động",
    category: "table",
    description: "Chèn bảng ghi nhận kết luận cuộc họp (Action Items).",
    tags: ["hop", "action items"],
    builtin: true,
    code: `const html = '<table><tbody>'
  + '<tr><th>Nội dung kết luận</th><th>Người thực hiện</th><th>Thời hạn</th><th>Ghi chú</th></tr>'
  + '<tr><td></td><td></td><td></td><td></td></tr>'
  + '<tr><td></td><td></td><td></td><td></td></tr>'
  + '</tbody></table><p></p>';
doc.insertText(html);
doc.log('Đã chèn bảng Phân công sau họp.');`,
  },
  {
    id: "tpl-47-insert-compare-table",
    name: "47. Chèn bảng So sánh 2 phương án",
    category: "table",
    description: "Chèn bảng so sánh Tiêu chí / Phương án A / Phương án B.",
    tags: ["so sanh", "compare"],
    builtin: true,
    code: `const html = '<table><tbody>'
  + '<tr><th>Tiêu chí đánh giá</th><th>Phương án A</th><th>Phương án B</th></tr>'
  + '<tr><td>Chi phí</td><td></td><td></td></tr>'
  + '<tr><td>Thời gian triển khai</td><td></td><td></td></tr>'
  + '<tr><td>Ưu điểm nổi bật</td><td></td><td></td></tr>'
  + '<tr><td>Rủi ro / Hạn chế</td><td></td><td></td></tr>'
  + '</tbody></table><p></p>';
doc.insertText(html);
doc.log('Đã chèn bảng So sánh 2 phương án.');`,
  },
  {
    id: "tpl-48-insert-staff-table",
    name: "48. Chèn bảng Danh sách nhân sự tham gia",
    category: "table",
    description: "Chèn bảng 5 cột: STT, Họ tên, Chức vụ, SĐT, Email.",
    tags: ["nhan su", "danh sach"],
    builtin: true,
    code: `const html = '<table><tbody>'
  + '<tr><th>STT</th><th>Họ và tên</th><th>Chức vụ / Vai trò</th><th>Số điện thoại</th><th>Email</th></tr>'
  + '<tr><td>1</td><td></td><td></td><td></td><td></td></tr>'
  + '<tr><td>2</td><td></td><td></td><td></td><td></td></tr>'
  + '</tbody></table><p></p>';
doc.insertText(html);
doc.log('Đã chèn bảng Danh sách nhân sự.');`,
  },
  {
    id: "tpl-49-count-tables-rows",
    name: "49. Thống kê số lượng Bảng và Hàng trong tài liệu",
    category: "table",
    description: "Đếm tổng số bảng, tổng số dòng <tr> và ô dữ liệu trong văn bản.",
    tags: ["count", "table"],
    builtin: true,
    code: `const html = doc.getHtml();
const tables = (html.match(/<table\\b/gi) || []).length;
const rows = (html.match(/<tr\\b/gi) || []).length;
const cells = (html.match(/<t[dh]\\b/gi) || []).length;
doc.log('Số bảng: ' + tables);
doc.log('Tổng số hàng: ' + rows);
doc.log('Tổng số ô: ' + cells);`,
  },
  {
    id: "tpl-50-pipe-to-table",
    name: "50. Chuyển danh sách phân tách dấu “|” thành Bảng",
    category: "table",
    description: "Bôi đen các dòng dạng 'Cột 1 | Cột 2 | Cột 3' (Markdown table) để dựng bảng.",
    tags: ["pipe", "markdown", "table"],
    builtin: true,
    code: `const sel = doc.getSelectedText();
if (!sel) { doc.log('Hãy bôi đen các dòng phân tách bởi dấu |.'); }
else {
  const lines = sel.split(/\\n+/).filter(l => l.trim() && !/^[|\\s:-]+$/.test(l));
  const rows = lines.map((line, r) => {
    const tag = r === 0 ? 'th' : 'td';
    const cells = line.replace(/^\\||\\|$/g, '').split('|');
    return '<tr>' + cells.map(c => '<' + tag + '>' + c.trim() + '</' + tag + '>').join('') + '</tr>';
  }).join('');
  doc.replaceSelection('<table><tbody>' + rows + '</tbody></table>');
  doc.log('Đã chuyển bảng dấu | thành bảng chuẩn.');
}`,
  },

  // =========================================================================
  // NHÓM 6: THỐNG KÊ & KIỂM LỖI (51 - 60)
  // =========================================================================
  {
    id: "tpl-51-doc-overview",
    name: "51. Thống kê tổng quan & Thời gian đọc",
    category: "analyze",
    description: "Tính số từ, số ký tự, số đoạn và ước tính thời gian đọc bài viết.",
    tags: ["thong ke", "word count"],
    builtin: true,
    code: `const text = doc.getText();
const words = (text.match(/[\\p{L}\\p{N}]+/gu) || []).length;
const chars = text.length;
const paras = (doc.getHtml().match(/<p\\b/gi) || []).length;
const mins = Math.max(1, Math.ceil(words / 220));
doc.log('Số từ: ' + words);
doc.log('Số ký tự: ' + chars);
doc.log('Số đoạn văn: ' + paras);
doc.log('Thời gian đọc ước tính: ~' + mins + ' phút');`,
  },
  {
    id: "tpl-52-top-words",
    name: "52. Thống kê Top 15 từ lặp nhiều nhất",
    category: "analyze",
    description: "Tìm các từ khóa xuất hiện nhiều nhất để rà soát lỗi lặp từ.",
    tags: ["lap tu", "keyword"],
    builtin: true,
    code: `const words = doc.getText().toLowerCase().match(/[\\p{L}\\p{N}]+/gu) || [];
const freq = {};
for (const w of words) { if (w.length < 2) continue; freq[w] = (freq[w] || 0) + 1; }
const top = Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 15);
doc.log('Tổng từ: ' + words.length);
top.forEach(([w, c], i) => doc.log((i + 1) + '. ' + w + ' (' + c + ' lần)'));`,
  },
  {
    id: "tpl-53-sentence-stats",
    name: "53. Đếm số câu & độ dài trung bình mỗi câu",
    category: "analyze",
    description: "Đánh giá độ dễ đọc dựa trên số từ trung bình trên mỗi câu.",
    tags: ["cau", "readability"],
    builtin: true,
    code: `const sentences = doc.getText().split(/[.!?]+/).map(s => s.trim()).filter(Boolean);
const totalWords = sentences.reduce((acc, s) => acc + (s.match(/[\\p{L}\\p{N}]+/gu) || []).length, 0);
const avg = sentences.length ? (totalWords / sentences.length).toFixed(1) : 0;
doc.log('Tổng số câu: ' + sentences.length);
doc.log('Độ dài trung bình: ' + avg + ' từ/câu');`,
  },
  {
    id: "tpl-54-find-long-sentences",
    name: "54. Tìm các câu quá dài (> 35 từ) cần tách",
    category: "analyze",
    description: "Liệt kê các câu dài khó đọc để biên tập lại cho súc tích.",
    tags: ["cau dai", "bien tap"],
    builtin: true,
    code: `const sentences = doc.getText().split(/(?<=[.!?])\\s+/).map(s => s.trim()).filter(Boolean);
const longOnes = sentences.filter(s => (s.match(/[\\p{L}\\p{N}]+/gu) || []).length > 35);
doc.log('Tìm thấy ' + longOnes.length + ' câu dài trên 35 từ:');
longOnes.slice(0, 10).forEach((s, i) => doc.log((i + 1) + '. [' + (s.match(/[\\p{L}\\p{N}]+/gu) || []).length + ' từ] ' + s.slice(0, 90) + '...'));`,
  },
  {
    id: "tpl-55-find-duplicate-adjacent",
    name: "55. Phát hiện lỗi gõ lặp 2 từ liền nhau",
    category: "analyze",
    description: "Tìm các lỗi đánh máy như 'của của', 'và và', 'các các'.",
    tags: ["chinh ta", "lap tu"],
    builtin: true,
    code: `const matches = [...doc.getText().matchAll(/\\b([\\p{L}]{2,})\\s+\\1\\b/giu)].map(m => m[0]);
if (matches.length === 0) doc.log('Tuyệt vời! Không phát hiện lỗi gõ lặp từ liền nhau.');
else {
  doc.log('Phát hiện ' + matches.length + ' chỗ lặp từ liền nhau:');
  matches.forEach((m, i) => doc.log((i + 1) + '. "' + m + '"'));
}`,
  },
  {
    id: "tpl-56-list-headings",
    name: "56. Liệt kê dàn ý toàn bộ tiêu đề (H1 - H3)",
    category: "analyze",
    description: "Kiểm tra nhanh cấu trúc mục lục các thẻ H1, H2, H3 trong bài.",
    tags: ["heading", "dan y", "toc"],
    builtin: true,
    code: `const matches = [...doc.getHtml().matchAll(/<(h[1-3])[^>]*>(.*?)<\\/\\1>/gi)];
if (matches.length === 0) doc.log('Tài liệu chưa có tiêu đề H1-H3 nào.');
else matches.forEach((m, i) => {
  const txt = m[2].replace(/<[^>]+>/g, '').trim();
  doc.log((i + 1) + '. [' + m[1].toUpperCase() + '] ' + txt);
});`,
  },
  {
    id: "tpl-57-count-media",
    name: "57. Đếm số Hình ảnh, Bảng và Liên kết",
    category: "analyze",
    description: "Kiểm kê các thành phần đa phương tiện trong văn bản.",
    tags: ["image", "link", "media"],
    builtin: true,
    code: `const html = doc.getHtml();
doc.log('Hình ảnh (<img>): ' + (html.match(/<img\\b/gi) || []).length);
doc.log('Bảng (<table>): ' + (html.match(/<table\\b/gi) || []).length);
doc.log('Siêu liên kết (<a>): ' + (html.match(/<a\\b/gi) || []).length);`,
  },
  {
    id: "tpl-58-keyword-density",
    name: "58. Kiểm tra mật độ từ khóa (từ đang chọn)",
    category: "analyze",
    description: "Bôi đen 1 từ khóa để xem số lần xuất hiện và tỷ lệ % trong bài.",
    tags: ["seo", "keyword"],
    builtin: true,
    code: `const kw = doc.getSelectedText().trim().toLowerCase();
if (!kw) { doc.log('Hãy bôi đen từ khóa cần kiểm tra mật độ.'); }
else {
  const text = doc.getText().toLowerCase();
  const totalWords = (text.match(/[\\p{L}\\p{N}]+/gu) || []).length || 1;
  const count = text.split(kw).length - 1;
  doc.log('Từ khóa: "' + kw + '"');
  doc.log('Số lần xuất hiện: ' + count);
  doc.log('Mật độ: ' + ((count / totalWords) * 100).toFixed(2) + '%');
}`,
  },
  {
    id: "tpl-59-check-empty-paragraphs",
    name: "59. Kiểm tra số lượng đoạn trống & dấu cách đôi",
    category: "analyze",
    description: "Quét nhanh các lỗi trình bày trước khi xuất bản hoặc in.",
    tags: ["lint", "kiem loi"],
    builtin: true,
    code: `const html = doc.getHtml();
const emptyP = (html.match(/<p>\\s*(<br\\s*\\/?>)?\\s*<\\/p>/gi) || []).length;
const dblSpace = (doc.getText().match(/ {2,}/g) || []).length;
doc.log('Số đoạn trống: ' + emptyP);
doc.log('Số vị trí có 2+ dấu cách liền nhau: ' + dblSpace);`,
  },
  {
    id: "tpl-60-char-breakdown",
    name: "60. Thống kê chi tiết chữ cái, chữ số, khoảng trắng",
    category: "analyze",
    description: "Phân tích tỷ lệ ký tự chữ, số và ký tự không tính khoảng trắng.",
    tags: ["ky tu", "chars"],
    builtin: true,
    code: `const t = doc.getText();
doc.log('Tổng ký tự (có khoảng trắng): ' + t.length);
doc.log('Tổng ký tự (không khoảng trắng): ' + t.replace(/\\s/g, '').length);
doc.log('Chữ số (0-9): ' + (t.match(/\\d/g) || []).length);
doc.log('Dấu câu: ' + (t.match(/[.,;:!?]/g) || []).length);`,
  },

  // =========================================================================
  // NHÓM 7: TRÍCH XUẤT THÔNG TIN (61 - 70)
  // =========================================================================
  {
    id: "tpl-61-extract-contacts",
    name: "61. Trích xuất toàn bộ Email & SĐT Việt Nam",
    category: "extract",
    description: "Liệt kê nhanh tất cả địa chỉ email và số điện thoại có trong bài.",
    tags: ["email", "phone", "sdt"],
    builtin: true,
    code: `const text = doc.getText();
const emails = [...new Set(text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}/g) || [])];
const phones = [...new Set(text.match(/(?:\\+84|0)[35789][0-9 .\\-]{7,11}/g) || [])];
doc.log('Email (' + emails.length + '): ' + (emails.join(', ') || 'Không có'));
doc.log('SĐT (' + phones.length + '): ' + (phones.join(', ') || 'Không có'));`,
  },
  {
    id: "tpl-62-extract-urls",
    name: "62. Trích xuất toàn bộ đường dẫn (URL / Link)",
    category: "extract",
    description: "Lọc ra toàn bộ link http/https có trong nội dung tài liệu.",
    tags: ["url", "link"],
    builtin: true,
    code: `const text = doc.getText() + ' ' + doc.getHtml();
const urls = [...new Set(text.match(/https?:\\/\\/[^\\s"'<>]+/g) || [])];
if (urls.length === 0) doc.log('Không tìm thấy đường dẫn URL nào.');
else { doc.log('Tìm thấy ' + urls.length + ' đường dẫn:'); urls.forEach((u, i) => doc.log((i + 1) + '. ' + u)); }`,
  },
  {
    id: "tpl-63-extract-numbers",
    name: "63. Trích xuất toàn bộ con số & số tiền trong bài",
    category: "extract",
    description: "Liệt kê tất cả các số liệu xuất hiện trong văn bản để đối chiếu.",
    tags: ["so lieu", "numbers"],
    builtin: true,
    code: `const nums = doc.getText().match(/\\d[\\d.,]*/g) || [];
doc.log('Tìm thấy ' + nums.length + ' con số:');
doc.log(nums.slice(0, 50).join(' | '));`,
  },
  {
    id: "tpl-64-extract-dates",
    name: "64. Trích xuất tất cả mốc ngày tháng trong bài",
    category: "extract",
    description: "Lọc các mốc thời gian dạng dd/mm/yyyy hoặc dd-mm-yyyy.",
    tags: ["date", "moc thoi gian"],
    builtin: true,
    code: `const dates = [...new Set(doc.getText().match(/\\b\\d{1,2}[\\/\\-]\\d{1,2}[\\/\\-]\\d{2,4}\\b/g) || [])];
doc.log('Các mốc ngày (' + dates.length + '): ' + (dates.join(', ') || 'Không có'));`,
  },
  {
    id: "tpl-65-extract-hashtags",
    name: "65. Trích xuất toàn bộ Hashtag (#tag)",
    category: "extract",
    description: "Liệt kê tất cả thẻ #hashtag trong nội dung bài viết.",
    tags: ["hashtag", "social"],
    builtin: true,
    code: `const tags = [...new Set(doc.getText().match(/#[\\p{L}\\p{N}_]+/gu) || [])];
doc.log('Hashtags (' + tags.length + '): ' + (tags.join(' ') || 'Không có'));`,
  },
  {
    id: "tpl-66-extract-mentions",
    name: "66. Trích xuất toàn bộ @Mentions / tài khoản",
    category: "extract",
    description: "Tìm tất cả tên người dùng gắn thẻ @username trong văn bản.",
    tags: ["mention", "user"],
    builtin: true,
    code: `const list = [...new Set(doc.getText().match(/(?<!\\S)@[\\w.-]+/g) || [])];
doc.log('Mentions (' + list.length + '): ' + (list.join(', ') || 'Không có'));`,
  },
  {
    id: "tpl-67-extract-id-numbers",
    name: "67. Trích xuất số CCCD (12 số) & MST (10 số)",
    category: "extract",
    description: "Tìm nhanh mã số thuế 10 chữ số hoặc căn cước công dân 12 chữ số.",
    tags: ["cccd", "mst", "thue"],
    builtin: true,
    code: `const text = doc.getText();
const cccd = [...new Set(text.match(/\\b\\d{12}\\b/g) || [])];
const mst = [...new Set(text.match(/\\b\\d{10}(?:-\\d{3})?\\b/g) || [])];
doc.log('CCCD 12 số (' + cccd.length + '): ' + (cccd.join(', ') || 'Không có'));
doc.log('MST 10 số (' + mst.length + '): ' + (mst.join(', ') || 'Không có'));`,
  },
  {
    id: "tpl-68-extract-quoted-text",
    name: "68. Trích xuất các câu trích dẫn trong ngoặc kép",
    category: "extract",
    description: "Lấy toàn bộ nội dung nằm giữa dấu “...” hoặc \"...\".",
    tags: ["quote", "trich dan"],
    builtin: true,
    code: `const quotes = [...doc.getText().matchAll(/["“]([^"”]{3,})["”]/g)].map(m => m[1]);
doc.log('Tìm thấy ' + quotes.length + ' trích dẫn:');
quotes.forEach((q, i) => doc.log((i + 1) + '. “' + q + '”'));`,
  },
  {
    id: "tpl-69-extract-acronyms",
    name: "69. Liệt kê tất cả từ viết tắt IN HOA (2–6 chữ)",
    category: "extract",
    description: "Tiện tạo bảng giải thích từ viết tắt cho báo cáo/đề án.",
    tags: ["viet tat", "acronym"],
    builtin: true,
    code: `const acs = [...new Set(doc.getText().match(/\\b[A-ZĐ]{2,6}\\b/g) || [])].sort();
doc.log('Từ viết tắt (' + acs.length + '): ' + (acs.join(', ') || 'Không có'));`,
  },
  {
    id: "tpl-70-extract-sentences-with-keyword",
    name: "70. Lọc tất cả các câu có chứa từ đang chọn",
    category: "extract",
    description: "Bôi đen 1 từ khóa để trích ra mọi câu liên quan trong toàn tài liệu.",
    tags: ["filter", "tim cau"],
    builtin: true,
    code: `const kw = doc.getSelectedText().trim().toLowerCase();
if (!kw) { doc.log('Hãy bôi đen từ khóa cần lọc câu.'); }
else {
  const found = doc.getText().split(/(?<=[.!?])\\s+/).filter(s => s.toLowerCase().includes(kw));
  doc.log('Tìm thấy ' + found.length + ' câu chứa "' + kw + '":');
  found.forEach((s, i) => doc.log((i + 1) + '. ' + s.trim()));
}`,
  },

  // =========================================================================
  // NHÓM 8: ẨN DỮ LIỆU & BẢO MẬT (71 - 80)
  // =========================================================================
  {
    id: "tpl-71-mask-emails",
    name: "71. Ẩn toàn bộ địa chỉ Email (***@***)",
    category: "privacy",
    description: "Che toàn bộ email cá nhân trước khi chia sẻ tài liệu mẫu.",
    tags: ["mask", "email", "bao mat"],
    builtin: true,
    code: `const parts = doc.getHtml().split(/(<[^>]+>)/g);
const out = parts.map(p => p.startsWith('<') ? p : p.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}/g, '[EMAIL ĐÃ ẨN]')).join('');
doc.setHtml(out);
doc.log('Đã ẩn toàn bộ địa chỉ Email.');`,
  },
  {
    id: "tpl-72-mask-phones",
    name: "72. Ẩn SĐT Việt Nam (chỉ giữ 3 số cuối)",
    category: "privacy",
    description: "Đổi 0912345678 thành *******678 để bảo vệ thông tin khách hàng.",
    tags: ["mask", "sdt", "privacy"],
    builtin: true,
    code: `const parts = doc.getHtml().split(/(<[^>]+>)/g);
const out = parts.map(p => p.startsWith('<') ? p : p.replace(/(?:\\+84|0)[35789][0-9 .\\-]{7,11}/g, m => '*******' + m.replace(/\\D/g, '').slice(-3))).join('');
doc.setHtml(out);
doc.log('Đã ẩn toàn bộ số điện thoại (giữ 3 số cuối).');`,
  },
  {
    id: "tpl-73-mask-cccd",
    name: "73. Ẩn số CCCD / CMND (12 chữ số)",
    category: "privacy",
    description: "Che số căn cước công dân thành ********1234.",
    tags: ["cccd", "mask"],
    builtin: true,
    code: `const parts = doc.getHtml().split(/(<[^>]+>)/g);
const out = parts.map(p => p.startsWith('<') ? p : p.replace(/\\b\\d{8}(\\d{4})\\b/g, '********$1')).join('');
doc.setHtml(out);
doc.log('Đã ẩn toàn bộ số CCCD 12 chữ số.');`,
  },
  {
    id: "tpl-74-mask-card-numbers",
    name: "74. Ẩn số thẻ ngân hàng (16 số)",
    category: "privacy",
    description: "Che dãy 16 chữ số thẻ thanh toán thành ****-****-****-1234.",
    tags: ["card", "bank", "mask"],
    builtin: true,
    code: `const parts = doc.getHtml().split(/(<[^>]+>)/g);
const out = parts.map(p => p.startsWith('<') ? p : p.replace(/\\b(?:\\d{4}[ -]?){3}(\\d{4})\\b/g, '****-****-****-$1')).join('');
doc.setHtml(out);
doc.log('Đã ẩn số thẻ ngân hàng.');`,
  },
  {
    id: "tpl-75-mask-ips",
    name: "75. Ẩn toàn bộ địa chỉ IPv4 nội bộ",
    category: "privacy",
    description: "Thay các địa chỉ IP (vd 192.168.1.10) bằng [IP ĐÃ ẨN].",
    tags: ["ip", "network", "security"],
    builtin: true,
    code: `const parts = doc.getHtml().split(/(<[^>]+>)/g);
const out = parts.map(p => p.startsWith('<') ? p : p.replace(/\\b(?:\\d{1,3}\\.){3}\\d{1,3}\\b/g, '[IP ĐÃ ẨN]')).join('');
doc.setHtml(out);
doc.log('Đã ẩn toàn bộ địa chỉ IPv4.');`,
  },
  {
    id: "tpl-76-strip-hyperlinks",
    name: "76. Gỡ toàn bộ siêu liên kết (giữ nguyên chữ)",
    category: "privacy",
    description: "Xóa thẻ <a> nhưng giữ lại phần chữ hiển thị sạch sẽ.",
    tags: ["unlink", "a"],
    builtin: true,
    code: `const html = doc.getHtml().replace(/<a\\b[^>]*>(.*?)<\\/a>/gi, '$1');
doc.setHtml(html);
doc.log('Đã gỡ toàn bộ siêu liên kết.');`,
  },
  {
    id: "tpl-77-remove-bracket-notes",
    name: "77. Xóa các ghi chú nội bộ trong ngoặc vuông [...]",
    category: "privacy",
    description: "Loại bỏ nhanh các ghi chú nháp dạng [cần kiểm tra], [note...] trước khi gửi khách.",
    tags: ["note", "xoa nhap"],
    builtin: true,
    code: `const parts = doc.getHtml().split(/(<[^>]+>)/g);
const out = parts.map(p => p.startsWith('<') ? p : p.replace(/\\[[^\\]]+\\]/g, '')).join('');
doc.setHtml(out);
doc.log('Đã xóa toàn bộ ghi chú trong ngoặc vuông [...].');`,
  },
  {
    id: "tpl-78-anonymize-selection",
    name: "78. Ẩn danh mọi vị trí trùng với đoạn đang chọn",
    category: "privacy",
    description: "Bôi đen tên công ty hoặc họ tên để thay toàn bài thành [ĐÃ ẨN DANH].",
    tags: ["anonymize", "thay the"],
    builtin: true,
    code: `const sel = doc.getSelectedText().trim();
if (!sel) { doc.log('Hãy bôi đen tên/từ cần ẩn danh toàn bài.'); }
else {
  doc.replaceAll(sel, '[ĐÃ ẨN DANH]');
  doc.log('Đã ẩn danh toàn bộ "' + sel + '".');
}`,
  },
  {
    id: "tpl-79-stamp-confidential",
    name: "79. Gắn nhãn [TÀI LIỆU MẬT - LƯU HÀNH NỘI BỘ]",
    category: "privacy",
    description: "Thêm dải cảnh báo bảo mật nổi bật lên đầu văn bản.",
    tags: ["mat", "confidential"],
    builtin: true,
    code: `const stamp = '<p style="text-align: center"><strong style="color: #dc2626">[ TÀI LIỆU MẬT — CHỈ LƯU HÀNH NỘI BỘ ]</strong></p>';
doc.setHtml(stamp + doc.getHtml());
doc.log('Đã gắn nhãn TÀI LIỆU MẬT lên đầu trang.');`,
  },
  {
    id: "tpl-80-mask-money",
    name: "80. Ẩn toàn bộ số tiền (VNĐ / đ / USD)",
    category: "privacy",
    description: "Thay các giá trị tiền tệ thành [GIÁ ĐÃ ẨN] khi làm mẫu báo giá.",
    tags: ["money", "gia", "mask"],
    builtin: true,
    code: `const parts = doc.getHtml().split(/(<[^>]+>)/g);
const out = parts.map(p => p.startsWith('<') ? p : p.replace(/\\b\\d[\\d.,]*\\s*(?:VNĐ|VND|đ|USD|\\$)\\b/gi, '[GIÁ ĐÃ ẨN]')).join('');
doc.setHtml(out);
doc.log('Đã ẩn toàn bộ số tiền.');`,
  },

  // =========================================================================
  // NHÓM 9: MARKDOWN, HTML & KỸ THUẬT (81 - 90)
  // =========================================================================
  {
    id: "tpl-81-md-headings",
    name: "81. Chuyển cú pháp # ## ### Markdown → Tiêu đề",
    category: "markdown",
    description: "Tự động đổi các đoạn bắt đầu bằng #, ##, ### sang H1, H2, H3.",
    tags: ["markdown", "heading"],
    builtin: true,
    code: `let html = doc.getHtml()
  .replace(/<p>###\\s+(.+?)<\\/p>/g, '<h3>$1</h3>')
  .replace(/<p>##\\s+(.+?)<\\/p>/g, '<h2>$1</h2>')
  .replace(/<p>#\\s+(.+?)<\\/p>/g, '<h1>$1</h1>');
doc.setHtml(html);
doc.log('Đã chuyển đổi tiêu đề Markdown sang H1/H2/H3.');`,
  },
  {
    id: "tpl-82-md-bold-italic",
    name: "82. Chuyển **đậm** và *nghiêng* Markdown → Định dạng",
    category: "markdown",
    description: "Tự động định dạng in đậm và in nghiêng từ cú pháp Markdown.",
    tags: ["markdown", "bold", "italic"],
    builtin: true,
    code: `const parts = doc.getHtml().split(/(<[^>]+>)/g);
const out = parts.map(p => {
  if (p.startsWith('<')) return p;
  return p.replace(/\\*\\*([^*]+)\\*\\*/g, '<strong>$1</strong>').replace(/\\*([^*]+)\\*/g, '<em>$1</em>');
}).join('');
doc.setHtml(out);
doc.log('Đã chuyển **đậm** và *nghiêng* Markdown.');`,
  },
  {
    id: "tpl-83-md-links",
    name: "83. Chuyển [Tên link](URL) Markdown → Liên kết bấm được",
    category: "markdown",
    description: "Biến cú pháp link Markdown thành thẻ <a> thực thụ.",
    tags: ["markdown", "link"],
    builtin: true,
    code: `const parts = doc.getHtml().split(/(<[^>]+>)/g);
const out = parts.map(p => p.startsWith('<') ? p : p.replace(/\\[([^\\]]+)\\]\\((https?:\\/\\/[^)]+)\\)/g, '<a href="$2">$1</a>')).join('');
doc.setHtml(out);
doc.log('Đã chuyển link Markdown sang thẻ <a>.');`,
  },
  {
    id: "tpl-84-wrap-code-block",
    name: "84. Bọc đoạn chọn vào khung Code (<pre><code>)",
    category: "markdown",
    description: "Biến đoạn mã đang bôi đen thành khung code monospace gọn đẹp.",
    tags: ["code", "pre"],
    builtin: true,
    code: `const sel = doc.getSelectedText();
if (!sel) { doc.log('Hãy bôi đen đoạn mã nguồn cần đóng khung.'); }
else {
  const esc = sel.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  doc.replaceSelection('<pre><code>' + esc + '</code></pre>');
  doc.log('Đã bọc đoạn chọn vào khung Code.');
}`,
  },
  {
    id: "tpl-85-export-markdown-log",
    name: "85. Xem bản chuyển đổi Markdown nhanh (trong Log)",
    category: "markdown",
    description: "Chuyển nhanh tiêu đề và đoạn văn sang Markdown để copy ra GitHub/Notion.",
    tags: ["markdown", "export"],
    builtin: true,
    code: `const md = doc.getHtml()
  .replace(/<h1[^>]*>(.*?)<\\/h1>/gi, '# $1\\n\\n')
  .replace(/<h2[^>]*>(.*?)<\\/h2>/gi, '## $1\\n\\n')
  .replace(/<h3[^>]*>(.*?)<\\/h3>/gi, '### $1\\n\\n')
  .replace(/<strong[^>]*>(.*?)<\\/strong>/gi, '**$1**')
  .replace(/<em[^>]*>(.*?)<\\/em>/gi, '*$1*')
  .replace(/<p[^>]*>(.*?)<\\/p>/gi, '$1\\n\\n')
  .replace(/<[^>]+>/g, '').trim();
doc.log(md);`,
  },
  {
    id: "tpl-86-plain-text-only",
    name: "86. Chuyển toàn bộ tài liệu về chữ thuần sạch",
    category: "markdown",
    description: "Gỡ mọi định dạng phức tạp, chỉ giữ lại các đoạn văn <p> sạch.",
    tags: ["plain", "reset"],
    builtin: true,
    code: `const html = doc.getText().split(/\\n+/).filter(Boolean).map(l => '<p>' + l.replace(/&/g,'&amp;').replace(/</g,'&lt;') + '</p>').join('');
doc.setHtml(html);
doc.log('Đã đưa tài liệu về chữ thuần sạch.');`,
  },
  {
    id: "tpl-87-pretty-json",
    name: "87. Làm đẹp JSON (Pretty Print) đoạn chọn",
    category: "markdown",
    description: "Định dạng lại chuỗi JSON nén thành JSON thụt lề 2 khoảng trắng.",
    tags: ["json", "format"],
    builtin: true,
    code: `const sel = doc.getSelectedText().trim();
if (!sel) { doc.log('Hãy bôi đen chuỗi JSON cần làm đẹp.'); }
else {
  const pretty = JSON.stringify(JSON.parse(sel), null, 2);
  const esc = pretty.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  doc.replaceSelection('<pre><code>' + esc + '</code></pre>');
  doc.log('Đã format JSON thành công.');
}`,
  },
  {
    id: "tpl-88-base64-encode",
    name: "88. Mã hóa Base64 cho đoạn đang chọn",
    category: "markdown",
    description: "Encode chuỗi UTF-8/Tiếng Việt sang Base64.",
    tags: ["base64", "encode"],
    builtin: true,
    code: `const sel = doc.getSelectedText();
if (!sel) { doc.log('Hãy bôi đen chuỗi cần mã hóa Base64.'); }
else {
  const b64 = btoa(unescape(encodeURIComponent(sel)));
  doc.replaceSelection(b64);
  doc.log('Đã mã hóa Base64.');
}`,
  },
  {
    id: "tpl-89-base64-decode",
    name: "89. Giải mã Base64 cho đoạn đang chọn",
    category: "markdown",
    description: "Decode chuỗi Base64 về lại văn bản tiếng Việt đọc được.",
    tags: ["base64", "decode"],
    builtin: true,
    code: `const sel = doc.getSelectedText().trim();
if (!sel) { doc.log('Hãy bôi đen chuỗi Base64 cần giải mã.'); }
else {
  const txt = decodeURIComponent(escape(atob(sel)));
  doc.replaceSelection(txt);
  doc.log('Đã giải mã Base64.');
}`,
  },
  {
    id: "tpl-90-insert-toc",
    name: "90. Tự động tạo & chèn Mục lục từ H1–H3",
    category: "markdown",
    description: "Quét toàn bộ tiêu đề H1, H2, H3 và chèn danh sách Mục lục tại con trỏ.",
    tags: ["toc", "muc luc"],
    builtin: true,
    code: `const matches = [...doc.getHtml().matchAll(/<(h[1-3])[^>]*>(.*?)<\\/\\1>/gi)];
if (matches.length === 0) { doc.log('Chưa có tiêu đề H1-H3 nào để tạo mục lục.'); }
else {
  const items = matches.map(m => {
    const indent = m[1].toLowerCase() === 'h1' ? '' : m[1].toLowerCase() === 'h2' ? '  • ' : '    - ';
    return '<p>' + indent + m[2].replace(/<[^>]+>/g, '').trim() + '</p>';
  }).join('');
  doc.insertText('<p><strong>MỤC LỤC</strong></p>' + items + '<hr />');
  doc.log('Đã chèn Mục lục gồm ' + matches.length + ' mục.');
}`,
  },

  // =========================================================================
  // NHÓM 10: TÀI CHÍNH, KINH DOANH & TIỆN ÍCH (91 - 100)
  // =========================================================================
  {
    id: "tpl-91-format-vnd",
    name: "91. Định dạng số đang chọn thành tiền VNĐ",
    category: "business",
    description: "Đổi '15000000' thành '15.000.000 VNĐ'.",
    tags: ["vnd", "tien", "format"],
    builtin: true,
    code: `const sel = doc.getSelectedText().replace(/[^\\d]/g, '');
if (!sel) { doc.log('Hãy bôi đen một con số (vd: 15000000).'); }
else {
  const formatted = Number(sel).toLocaleString('vi-VN') + ' VNĐ';
  doc.replaceSelection(formatted);
  doc.log('Đã định dạng: ' + formatted);
}`,
  },
  {
    id: "tpl-92-sum-selected-numbers",
    name: "92. Cộng tổng tất cả các con số trong đoạn chọn",
    category: "business",
    description: "Bôi đen đoạn chứa nhiều số tiền/số lượng để tính tổng tự động.",
    tags: ["sum", "tong", "tinh toan"],
    builtin: true,
    code: `const sel = doc.getSelectedText();
if (!sel) { doc.log('Hãy bôi đen đoạn chứa các con số cần cộng tổng.'); }
else {
  const nums = (sel.match(/\\d[\\d.,]*/g) || []).map(s => Number(s.replace(/[.,](?=\\d{3}\\b)/g, '').replace(',', '.'))).filter(n => !isNaN(n));
  const sum = nums.reduce((a, b) => a + b, 0);
  doc.log('Số phần tử: ' + nums.length);
  doc.log('TỔNG CỘNG: ' + sum.toLocaleString('vi-VN'));
}`,
  },
  {
    id: "tpl-93-calc-vat-10",
    name: "93. Tính thuế VAT 10% từ số tiền đang chọn",
    category: "business",
    description: "Tính nhanh tiền VAT 10% và tổng thanh toán sau thuế.",
    tags: ["vat", "thue", "10%"],
    builtin: true,
    code: `const raw = Number(doc.getSelectedText().replace(/[^\\d]/g, ''));
if (!raw) { doc.log('Hãy bôi đen số tiền trước thuế.'); }
else {
  const vat = Math.round(raw * 0.1);
  doc.log('Trước thuế: ' + raw.toLocaleString('vi-VN') + ' VNĐ');
  doc.log('VAT 10%: ' + vat.toLocaleString('vi-VN') + ' VNĐ');
  doc.log('Tổng cộng: ' + (raw + vat).toLocaleString('vi-VN') + ' VNĐ');
}`,
  },
  {
    id: "tpl-94-calc-vat-8",
    name: "94. Tính thuế VAT 8% từ số tiền đang chọn",
    category: "business",
    description: "Tính nhanh tiền VAT 8% và tổng thanh toán sau thuế.",
    tags: ["vat", "thue", "8%"],
    builtin: true,
    code: `const raw = Number(doc.getSelectedText().replace(/[^\\d]/g, ''));
if (!raw) { doc.log('Hãy bôi đen số tiền trước thuế.'); }
else {
  const vat = Math.round(raw * 0.08);
  doc.log('Trước thuế: ' + raw.toLocaleString('vi-VN') + ' VNĐ');
  doc.log('VAT 8%: ' + vat.toLocaleString('vi-VN') + ' VNĐ');
  doc.log('Tổng cộng: ' + (raw + vat).toLocaleString('vi-VN') + ' VNĐ');
}`,
  },
  {
    id: "tpl-95-insert-deadline-7d",
    name: "95. Chèn hạn chót (+7 ngày kể từ hôm nay)",
    category: "business",
    description: "Tự động cộng thêm 7 ngày và chèn ngày hạn hoàn thành chuẩn VN.",
    tags: ["deadline", "han chot"],
    builtin: true,
    code: `const d = new Date(Date.now() + 7 * 86400000);
const txt = 'Hạn hoàn thành: ' + String(d.getDate()).padStart(2,'0') + '/' + String(d.getMonth()+1).padStart(2,'0') + '/' + d.getFullYear();
doc.insertText(txt);
doc.log('Đã chèn: ' + txt);`,
  },
  {
    id: "tpl-96-highlight-todos",
    name: "96. Tô nổi bật mọi từ khóa TODO / CHÚ Ý",
    category: "business",
    description: "Tự động đánh dấu highlight vàng tất cả chữ TODO hoặc CHÚ Ý trong bài.",
    tags: ["todo", "highlight"],
    builtin: true,
    code: `const parts = doc.getHtml().split(/(<[^>]+>)/g);
const out = parts.map(p => p.startsWith('<') ? p : p.replace(/\\b(TODO|CHÚ Ý|FIXME)\\b/gi, '<mark>$1</mark>')).join('');
doc.setHtml(out);
doc.log('Đã tô nổi bật các từ khóa TODO / CHÚ Ý.');`,
  },
  {
    id: "tpl-97-lines-to-comma",
    name: "97. Gộp danh sách nhiều dòng thành 1 dòng (dấu phẩy)",
    category: "business",
    description: "Bôi đen danh sách dọc để nối gọn thành 'Mục 1, Mục 2, Mục 3'.",
    tags: ["join", "comma", "gop dong"],
    builtin: true,
    code: `const sel = doc.getSelectedText();
if (!sel) { doc.log('Hãy bôi đen nhiều dòng cần gộp.'); }
else {
  const joined = sel.split(/\\n+/).map(s => s.trim()).filter(Boolean).join(', ');
  doc.replaceSelection(joined);
  doc.log('Đã gộp thành 1 dòng nối bằng dấu phẩy.');
}`,
  },
  {
    id: "tpl-98-split-sentences-to-lines",
    name: "98. Tách 1 đoạn văn dài thành từng câu riêng dòng",
    category: "business",
    description: "Bôi đen đoạn văn dài để tách mỗi câu thành 1 dòng dễ rà soát.",
    tags: ["split", "tach cau"],
    builtin: true,
    code: `const sel = doc.getSelectedText();
if (!sel) { doc.log('Hãy bôi đen đoạn văn cần tách câu.'); }
else {
  const html = sel.split(/(?<=[.!?])\\s+/).filter(Boolean).map(s => '<p>' + s.trim() + '</p>').join('');
  doc.replaceSelection(html);
  doc.log('Đã tách đoạn văn thành từng câu riêng dòng.');
}`,
  },
  {
    id: "tpl-99-wrap-quotes-lines",
    name: "99. Bọc ngoặc kép “...” cho từng dòng đang chọn",
    category: "business",
    description: "Thêm ngoặc kép cho từng mục trong danh sách bôi đen.",
    tags: ["wrap", "ngoac kep"],
    builtin: true,
    code: `const sel = doc.getSelectedText();
if (!sel) { doc.log('Hãy bôi đen các dòng cần bọc ngoặc kép.'); }
else {
  const html = sel.split(/\\n+/).filter(Boolean).map(l => '<p>“' + l.trim() + '”</p>').join('');
  doc.replaceSelection(html);
  doc.log('Đã bọc ngoặc kép từng dòng.');
}`,
  },
  {
    id: "tpl-100-insert-handover-template",
    name: "100. Chèn nhanh mẫu Biên bản bàn giao rút gọn",
    category: "business",
    description: "Chèn đầy đủ khung Biên bản bàn giao (Bên giao, Bên nhận, Nội dung, Ký tên).",
    tags: ["bien ban", "ban giao"],
    builtin: true,
    code: `const d = new Date();
const html = '<h2 style="text-align: center">BIÊN BẢN BÀN GIAO</h2>'
  + '<p><em>Hôm nay, ngày ' + d.getDate() + ' tháng ' + (d.getMonth()+1) + ' năm ' + d.getFullYear() + ', chúng tôi gồm:</em></p>'
  + '<p><strong>Bên giao:</strong> ..................................................</p>'
  + '<p><strong>Bên nhận:</strong> ..................................................</p>'
  + '<p><strong>Nội dung bàn giao:</strong></p>'
  + '<table><tbody><tr><th>STT</th><th>Hạng mục / Tài sản</th><th>SL</th><th>Tình trạng</th></tr>'
  + '<tr><td>1</td><td></td><td>1</td><td>Tốt</td></tr></tbody></table>'
  + '<p>Biên bản được lập thành 02 bản có giá trị như nhau.</p>'
  + '<table><tbody><tr><td style="text-align: center"><strong>ĐẠI DIỆN BÊN GIAO</strong><br /><br /><br /></td><td style="text-align: center"><strong>ĐẠI DIỆN BÊN NHẬN</strong><br /><br /><br /></td></tr></tbody></table>';
doc.insertText(html);
doc.log('Đã chèn mẫu Biên bản bàn giao.');`,
  },

  // =========================================================================
  // NHÓM 11: MACRO NÂNG CAO & TỰ ĐỘNG HÓA (101 - 120)
  // =========================================================================
  {
    id: "tpl-101-auto-nd30-clean",
    name: "101. Chuẩn hóa nhanh toàn văn bản theo NĐ 30/2020",
    category: "advanced",
    description: "Gộp 4 bước: xóa trắng thừa, xóa dòng trống đôi, đổi nháy cong và căn đều 2 bên.",
    tags: ["nd30", "hanh chinh", "all-in-one"],
    builtin: true,
    code: `let html = doc.getHtml();
html = html.replace(/\\s+([,.;:!?])/g, '$1').replace(/ {2,}/g, ' ');
html = html.replace(/(<p>\\s*(<br\\s*\\/?>)?\\s*<\\/p>){2,}/gi, '<p></p>');
html = html.replace(/<p>/g, '<p style="text-align: justify">');
doc.setHtml(html);
doc.log('Đã chuẩn hóa toàn văn bản theo chuẩn NĐ 30.');`,
  },
  {
    id: "tpl-102-bold-contract-clauses",
    name: "102. Tự động in đậm các mục “Điều 1.”, “Điều 2.”, “Khoản 1.”",
    category: "advanced",
    description: "Làm nổi bật toàn bộ tiêu đề điều khoản trong Hợp đồng / Quyết định bằng 1 cú bấm.",
    tags: ["hop dong", "dieu khoan", "bold"],
    builtin: true,
    code: `const html = doc.getHtml().replace(/(<p[^>]*>)\\s*((?:Điều|Khoản|Mục)\\s+\\d+[.:]?)/gi, '$1<strong>$2</strong>');
doc.setHtml(html);
doc.log('Đã tự động in đậm tất cả tiêu đề Điều / Khoản / Mục.');`,
  },
  {
    id: "tpl-103-bold-roman-headings",
    name: "103. Tự động in đậm các mục La Mã I., II., III. đầu đoạn",
    category: "advanced",
    description: "In đậm nhanh các đề mục lớn mở đầu bằng số La Mã trong báo cáo.",
    tags: ["la ma", "bold", "bao cao"],
    builtin: true,
    code: `const html = doc.getHtml().replace(/(<p[^>]*>)\\s*((?:I|II|III|IV|V|VI|VII|VIII|IX|X)\\.\\s+[^<]+)/g, '$1<strong>$2</strong>');
doc.setHtml(html);
doc.log('Đã in đậm các mục La Mã đầu đoạn.');`,
  },
  {
    id: "tpl-104-vnd-number-to-words",
    name: "104. Đọc số tiền VNĐ đang chọn thành chữ Tiếng Việt",
    category: "advanced",
    description: "Bôi đen số tiền (vd: 15500000) để chèn phần 'Bằng chữ: Mười lăm triệu năm trăm nghìn đồng'.",
    tags: ["bang chu", "tien", "vnd", "doc so"],
    builtin: true,
    code: `const raw = doc.getSelectedText().replace(/[^\\d]/g, '');
if (!raw) { doc.log('Hãy bôi đen số tiền (vd: 15500000).'); }
else {
  const num = Number(raw);
  const dv = ['không','một','hai','ba','bốn','năm','sáu','bảy','tám','chín'];
  const read3 = (n, full) => {
    const tr = Math.floor(n / 100), ch = Math.floor((n % 100) / 10), d = n % 10;
    let s = '';
    if (tr > 0 || full) s += dv[tr] + ' trăm ';
    if (ch > 1) s += dv[ch] + ' mươi ' + (d === 1 ? 'mốt' : d === 5 ? 'lăm' : d > 0 ? dv[d] : '');
    else if (ch === 1) s += 'mười ' + (d === 5 ? 'lăm' : d > 0 ? dv[d] : '');
    else if (d > 0) s += (tr > 0 || full ? 'lẻ ' : '') + dv[d];
    return s.trim();
  };
  const units = ['', 'nghìn', 'triệu', 'tỷ', 'nghìn tỷ'];
  let n = num, idx = 0, parts = [];
  if (n === 0) parts = ['không'];
  while (n > 0) {
    const g = n % 1000;
    if (g > 0) parts.unshift(read3(g, n >= 1000) + (units[idx] ? ' ' + units[idx] : ''));
    n = Math.floor(n / 1000); idx++;
  }
  const res = parts.join(' ').replace(/\\s+/g, ' ').trim();
  const cap = res.charAt(0).toUpperCase() + res.slice(1) + ' đồng';
  doc.replaceSelection(num.toLocaleString('vi-VN') + ' VNĐ (Bằng chữ: ' + cap + ')');
  doc.log('Bằng chữ: ' + cap);
}`,
  },
  {
    id: "tpl-105-semicolon-to-bullets",
    name: "105. Tách đoạn chọn theo dấu chấm phẩy (;) thành danh sách",
    category: "advanced",
    description: "Biến câu liệt kê dài ngăn cách bằng ';' thành từng dòng gạch đầu dòng dễ đọc.",
    tags: ["split", "danh sach"],
    builtin: true,
    code: `const sel = doc.getSelectedText();
if (!sel) { doc.log('Hãy bôi đen đoạn liệt kê có dấu chấm phẩy (;).'); }
else {
  const html = sel.split(';').map(s => s.trim()).filter(Boolean).map(s => '<p>- ' + s + '</p>').join('');
  doc.replaceSelection(html);
  doc.log('Đã tách thành danh sách gạch đầu dòng.');
}`,
  },
  {
    id: "tpl-106-dots-to-placeholder",
    name: "106. Đổi dấu chấm điền tay (…… / ....) thành [Điền thông tin]",
    category: "advanced",
    description: "Chuyển các dãy chấm lửng cũ sang nhãn rõ ràng dễ tìm và điền nhanh.",
    tags: ["placeholder", "dien tay"],
    builtin: true,
    code: `const parts = doc.getHtml().split(/(<[^>]+>)/g);
const out = parts.map(p => p.startsWith('<') ? p : p.replace(/[…\\.]{4,}/g, '[Điền thông tin]')).join('');
doc.setHtml(out);
doc.log('Đã chuyển dãy chấm lửng sang [Điền thông tin].');`,
  },
  {
    id: "tpl-107-count-unfilled-blanks",
    name: "107. Kiểm tra còn bao nhiêu chỗ trống (… / [Điền]) chưa điền",
    category: "advanced",
    description: "Rà soát nhanh trước khi in/gửi hợp đồng để không bị sót chỗ chưa điền.",
    tags: ["kiem tra", "soat loi"],
    builtin: true,
    code: `const t = doc.getText();
const dots = (t.match(/[…\\.]{3,}/g) || []).length;
const tags = (t.match(/\\[Điền[^\\]]*\\]/gi) || []).length;
if (dots + tags === 0) doc.log('Tuyệt vời! Không còn chỗ trống nào bị bỏ sót.');
else doc.log('Cảnh báo: Còn ' + dots + ' chỗ dấu chấm (...) và ' + tags + ' nhãn [Điền...] chưa điền!');`,
  },
  {
    id: "tpl-108-highlight-unfilled-blanks",
    name: "108. Tô đỏ nổi bật tất cả chỗ trống (...) cần điền",
    category: "advanced",
    description: "Tự động tô nền vàng / chữ đỏ cho mọi chỗ còn chấm lửng để điền không sót.",
    tags: ["highlight", "chua dien"],
    builtin: true,
    code: `const parts = doc.getHtml().split(/(<[^>]+>)/g);
const out = parts.map(p => p.startsWith('<') ? p : p.replace(/([…\\.]{3,}|\\[Điền[^\\]]*\\])/gi, '<mark>$1</mark>')).join('');
doc.setHtml(out);
doc.log('Đã đánh dấu nổi bật toàn bộ chỗ còn trống.');`,
  },
  {
    id: "tpl-109-date-to-vietnamese-words",
    name: "109. Đổi ngày dd/mm/yyyy → “ngày dd tháng mm năm yyyy”",
    category: "advanced",
    description: "Chuẩn hóa ngày tháng trong đoạn chọn sang văn phong hành chính trang trọng.",
    tags: ["ngay thang", "hanh chinh"],
    builtin: true,
    code: `const sel = doc.getSelectedText();
if (!sel) { doc.log('Hãy bôi đen ngày dạng dd/mm/yyyy (vd: 17/12/2026).'); }
else {
  const out = sel.replace(/\\b(\\d{1,2})\\/(\\d{1,2})\\/(\\d{4})\\b/g, 'ngày $1 tháng $2 năm $3');
  doc.replaceSelection(out);
  doc.log('Đã chuyển sang: ' + out);
}`,
  },
  {
    id: "tpl-110-days-between-dates",
    name: "110. Tính số ngày giữa 2 mốc ngày trong đoạn chọn",
    category: "advanced",
    description: "Bôi đen đoạn có 2 ngày dạng dd/mm/yyyy (vd: 01/01/2026 đến 15/02/2026) để tính số ngày.",
    tags: ["tinh ngay", "deadline"],
    builtin: true,
    code: `const sel = doc.getSelectedText() || doc.getText();
const m = [...sel.matchAll(/\\b(\\d{1,2})\\/(\\d{1,2})\\/(\\d{4})\\b/g)];
if (m.length < 2) { doc.log('Cần ít nhất 2 mốc ngày dd/mm/yyyy trong đoạn chọn.'); }
else {
  const toD = x => new Date(Number(x[3]), Number(x[2]) - 1, Number(x[1]));
  const diff = Math.round(Math.abs(toD(m[1]) - toD(m[0])) / 86400000);
  doc.log('Từ ' + m[0][0] + ' đến ' + m[1][0] + ': ' + diff + ' ngày.');
}`,
  },
  {
    id: "tpl-111-stats-numbers",
    name: "111. Tính Trung bình / Nhỏ nhất / Lớn nhất các số đang chọn",
    category: "advanced",
    description: "Thống kê nhanh bộ số liệu ngay trong văn bản mà không cần mở Excel.",
    tags: ["avg", "min", "max", "thong ke"],
    builtin: true,
    code: `const sel = doc.getSelectedText();
if (!sel) { doc.log('Hãy bôi đen các con số cần thống kê.'); }
else {
  const nums = (sel.match(/\\d[\\d.,]*/g) || []).map(s => Number(s.replace(/[.,](?=\\d{3}\\b)/g, '').replace(',', '.'))).filter(n => !isNaN(n));
  if (!nums.length) { doc.log('Không tìm thấy số hợp lệ.'); }
  else {
    const sum = nums.reduce((a, b) => a + b, 0);
    doc.log('Số lượng: ' + nums.length);
    doc.log('Tổng: ' + sum.toLocaleString('vi-VN'));
    doc.log('Trung bình: ' + (sum / nums.length).toLocaleString('vi-VN', { maximumFractionDigits: 2 }));
    doc.log('Nhỏ nhất: ' + Math.min(...nums).toLocaleString('vi-VN') + ' | Lớn nhất: ' + Math.max(...nums).toLocaleString('vi-VN'));
  }
}`,
  },
  {
    id: "tpl-112-calc-discount",
    name: "112. Tính chiết khấu nhanh (vd bôi đen “10000000 -15%”)",
    category: "advanced",
    description: "Tính số tiền giảm giá và giá sau chiết khấu ngay trong báo giá.",
    tags: ["chiet khau", "giam gia", "discount"],
    builtin: true,
    code: `const sel = doc.getSelectedText().trim();
const m = sel.match(/([\\d.,]+)\\s*[-]?\\s*(\\d+(?:\\.\\d+)?)%/);
if (!m) { doc.log('Hãy bôi đen theo dạng: 10000000 -15%'); }
else {
  const base = Number(m[1].replace(/[.,](?=\\d{3}\\b)/g, ''));
  const pct = Number(m[2]);
  const disc = Math.round(base * pct / 100);
  const net = base - disc;
  doc.log('Giá gốc: ' + base.toLocaleString('vi-VN') + ' VNĐ');
  doc.log('Giảm ' + pct + '%: -' + disc.toLocaleString('vi-VN') + ' VNĐ');
  doc.log('Còn lại: ' + net.toLocaleString('vi-VN') + ' VNĐ');
}`,
  },
  {
    id: "tpl-113-insert-bank-info",
    name: "113. Chèn khối thông tin chuyển khoản ngân hàng chuẩn",
    category: "advanced",
    description: "Chèn khung thông tin STK, Chủ tài khoản, Ngân hàng và Nội dung chuyển khoản.",
    tags: ["ngan hang", "bank", "thanh toan"],
    builtin: true,
    code: `const html = '<blockquote><p><strong>💳 THÔNG TIN CHUYỂN KHOẢN</strong></p>'
  + '<p>• Chủ tài khoản: <strong>………………………………………………</strong></p>'
  + '<p>• Số tài khoản: <strong>………………………………</strong></p>'
  + '<p>• Ngân hàng: <strong>……………………………………</strong> (Chi nhánh: ……………)</p>'
  + '<p>• Nội dung CK: <em>[Tên công ty/Khách hàng] thanh toán HĐ số ...</em></p></blockquote><p></p>';
doc.insertText(html);
doc.log('Đã chèn khối thông tin chuyển khoản.');`,
  },
  {
    id: "tpl-114-insert-weekly-schedule",
    name: "114. Chèn bảng Lịch làm việc Tuần (Thứ 2 → Thứ 7)",
    category: "advanced",
    description: "Tạo nhanh bảng kế hoạch làm việc Sáng / Chiều cả tuần.",
    tags: ["lich tuan", "schedule"],
    builtin: true,
    code: `const html = '<table><tbody>'
  + '<tr><th>Thứ</th><th>Buổi sáng (08:00 - 12:00)</th><th>Buổi chiều (13:30 - 17:30)</th><th>Ghi chú</th></tr>'
  + '<tr><td><strong>Thứ 2</strong></td><td></td><td></td><td></td></tr>'
  + '<tr><td><strong>Thứ 3</strong></td><td></td><td></td><td></td></tr>'
  + '<tr><td><strong>Thứ 4</strong></td><td></td><td></td><td></td></tr>'
  + '<tr><td><strong>Thứ 5</strong></td><td></td><td></td><td></td></tr>'
  + '<tr><td><strong>Thứ 6</strong></td><td></td><td></td><td></td></tr>'
  + '<tr><td><strong>Thứ 7</strong></td><td></td><td></td><td></td></tr>'
  + '</tbody></table><p></p>';
doc.insertText(html);
doc.log('Đã chèn bảng Lịch làm việc Tuần.');`,
  },
  {
    id: "tpl-115-insert-sign-4col",
    name: "115. Chèn khung ký duyệt 4 cấp (Lập / Kiểm / Kế toán / GĐ)",
    category: "advanced",
    description: "Khung ký chứng từ doanh nghiệp 4 cột căn giữa gọn đẹp.",
    tags: ["ky ten", "4 cot", "chung tu"],
    builtin: true,
    code: `const html = '<table><tbody><tr>'
  + '<td style="text-align: center"><strong>NGƯỜI LẬP</strong><br /><br /><br /></td>'
  + '<td style="text-align: center"><strong>KIỂM SOÁT</strong><br /><br /><br /></td>'
  + '<td style="text-align: center"><strong>KẾ TOÁN TRƯỞNG</strong><br /><br /><br /></td>'
  + '<td style="text-align: center"><strong>GIÁM ĐỐC</strong><br /><br /><br /></td>'
  + '</tr></tbody></table><p></p>';
doc.insertText(html);
doc.log('Đã chèn khung ký duyệt 4 cấp.');`,
  },
  {
    id: "tpl-116-center-table-headers",
    name: "116. Căn giữa toàn bộ ô tiêu đề bảng (<th>) trong bài",
    category: "advanced",
    description: "Chuẩn hóa nhanh tất cả hàng tiêu đề bảng thành căn giữa đẹp mắt.",
    tags: ["table", "can giua"],
    builtin: true,
    code: `const html = doc.getHtml().replace(/<th([^>]*)>/gi, '<th$1 style="text-align: center">');
doc.setHtml(html);
doc.log('Đã căn giữa toàn bộ tiêu đề bảng.');`,
  },
  {
    id: "tpl-117-bullets-to-summary-table",
    name: "117. Biến tất cả gạch đầu dòng trong bài thành Bảng tóm tắt",
    category: "advanced",
    description: "Thu gom các ý liệt kê <li> thành bảng 3 cột: STT, Nội dung, Trạng thái.",
    tags: ["table", "tom tat"],
    builtin: true,
    code: `const items = [...doc.getHtml().matchAll(/<li[^>]*>(.*?)<\\/li>/gi)].map(m => m[1].replace(/<[^>]+>/g, '').trim()).filter(Boolean);
if (!items.length) { doc.log('Không tìm thấy danh sách gạch đầu dòng nào.'); }
else {
  const rows = items.map((t, i) => '<tr><td>' + (i + 1) + '</td><td>' + t + '</td><td>Đang theo dõi</td></tr>').join('');
  doc.insertText('<table><tbody><tr><th>STT</th><th>Nội dung tóm tắt</th><th>Trạng thái</th></tr>' + rows + '</tbody></table><p></p>');
  doc.log('Đã tạo bảng tóm tắt gồm ' + items.length + ' mục.');
}`,
  },
  {
    id: "tpl-118-extract-action-items",
    name: "118. Lọc toàn bộ dòng việc cần làm (TODO / Cần / Hạn)",
    category: "advanced",
    description: "Trích nhanh mọi câu có chứa từ khóa hành động ra hộp Log để theo dõi.",
    tags: ["todo", "action", "viec can lam"],
    builtin: true,
    code: `const lines = doc.getText().split(/\\n+/).map(s => s.trim()).filter(Boolean);
const actions = lines.filter(l => /\\b(TODO|FIXME|Cần|Phải|Hạn|Deadline|Giao cho)\\b/i.test(l));
if (!actions.length) doc.log('Không tìm thấy dòng việc cần làm nào.');
else {
  doc.log('Tìm thấy ' + actions.length + ' đầu việc:');
  actions.forEach((a, i) => doc.log((i + 1) + '. ' + a));
}`,
  },
  {
    id: "tpl-119-export-tables-csv",
    name: "119. Xuất toàn bộ Bảng trong văn bản sang CSV (trong Log)",
    category: "advanced",
    description: "Chuyển nhanh dữ liệu bảng trong tài liệu sang định dạng CSV để dán vào Sheet Studio / Excel.",
    tags: ["csv", "excel", "table", "export"],
    builtin: true,
    code: `const rows = [...doc.getHtml().matchAll(/<tr[^>]*>([\\s\\S]*?)<\\/tr>/gi)];
if (!rows.length) { doc.log('Tài liệu chưa có bảng nào.'); }
else {
  const csv = rows.map(r => {
    const cells = [...r[1].matchAll(/<t[dh][^>]*>([\\s\\S]*?)<\\/t[dh]>/gi)].map(c => {
      const txt = c[1].replace(/<[^>]+>/g, ' ').replace(/\\s+/g, ' ').trim();
      return txt.includes(',') ? '"' + txt.replace(/"/g, '""') + '"' : txt;
    });
    return cells.join(',');
  }).join('\\n');
  doc.log(csv);
}`,
  },
  {
    id: "tpl-120-preflight-check",
    name: "120. Kiểm tra chất lượng toàn diện trước khi gửi (Preflight)",
    category: "advanced",
    description: "Quét 1 lần: số từ, bảng, ảnh, khoảng trắng đôi, chỗ trống chưa điền (...), lỗi lặp từ.",
    tags: ["preflight", "kiem tra", "qa"],
    builtin: true,
    code: `const text = doc.getText();
const html = doc.getHtml();
const words = (text.match(/[\\p{L}\\p{N}]+/gu) || []).length;
const tables = (html.match(/<table\\b/gi) || []).length;
const imgs = (html.match(/<img\\b/gi) || []).length;
const blanks = (text.match(/[…\\.]{3,}/g) || []).length;
const dblSpaces = (text.match(/ {2,}/g) || []).length;
const dupWords = (text.match(/\\b([\\p{L}]{2,})\\s+\\1\\b/giu) || []).length;
doc.log('=== KIỂM TRA TRƯỚC KHI GỬI ===');
doc.log('• Độ dài: ' + words + ' từ | Bảng: ' + tables + ' | Ảnh: ' + imgs);
doc.log('• Chỗ trống chưa điền (...): ' + blanks + (blanks ? ' ⚠️' : ' ✅'));
doc.log('• Dấu cách đôi thừa: ' + dblSpaces + (dblSpaces ? ' ⚠️' : ' ✅'));
doc.log('• Lỗi gõ lặp từ liền nhau: ' + dupWords + (dupWords ? ' ⚠️' : ' ✅'));`,
  },
];
