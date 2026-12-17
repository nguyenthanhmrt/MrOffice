export interface UserScript {
  id: string;
  name: string;
  category: "clean" | "case" | "insert" | "analyze" | "custom";
  description: string;
  code: string;
  builtin?: boolean;
}

export const SCRIPT_CATEGORIES: Record<UserScript["category"], string> = {
  clean: "Dọn dẹp & Chuẩn hóa",
  case: "Chuyển đổi chữ",
  insert: "Chèn & Bố cục",
  analyze: "Thống kê & Trích xuất",
  custom: "Script cá nhân",
};

export const BUILTIN_SCRIPTS: UserScript[] = [
  // === NHÓM 1: DỌN DẸP & CHUẨN HÓA (6 mẫu) ===
  {
    id: "tpl-01-clean-spaces",
    name: "01. Chuẩn hóa khoảng trắng & dấu câu",
    category: "clean",
    description: "Xóa khoảng trắng thừa trước dấu phẩy/chấm và gom nhiều dấu cách liên tiếp thành 1.",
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
    builtin: true,
    code: `const cleaned = doc.getHtml().replace(/(<p>\\s*(<br\\s*\\/?>)?\\s*<\\/p>){2,}/gi, '<p></p>');
doc.setHtml(cleaned);
doc.log('Đã dọn sạch các dòng trống thừa.');`,
  },
  {
    id: "tpl-03-trim-paragraphs",
    name: "03. Xóa khoảng trắng đầu/cuối mỗi đoạn",
    category: "clean",
    description: "Cắt sạch khoảng trắng dư ở đầu và cuối từng thẻ <p>.",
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
    builtin: true,
    code: `const parts = doc.getHtml().split(/(<[^>]+>)/g);
const out = parts.map(p => {
  if (p.startsWith('<')) return p;
  return p.replace(/"([^"]+)"/g, '“$1”');
}).join('');
doc.setHtml(out);
doc.log('Đã chuyển sang dấu nháy cong “...”.');`,
  },
  {
    id: "tpl-06-strip-inline-styles",
    name: "06. Gỡ định dạng màu/font rác khi copy web",
    category: "clean",
    description: "Xóa style màu sắc/font lộn xộn giữ nguyên nội dung đoạn văn sạch.",
    builtin: true,
    code: `const clean = doc.getHtml()
  .replace(/ style="[^"]*"/gi, '')
  .replace(/<span[^>]*>/gi, '')
  .replace(/<\\/span>/gi, '');
doc.setHtml(clean);
doc.log('Đã gỡ toàn bộ style rác từ web.');`,
  },

  // === NHÓM 2: CHUYỂN ĐỔI CHỮ (5 mẫu) ===
  {
    id: "tpl-07-title-case",
    name: "07. Viết Hoa Chữ Đầu Từ (Title Case)",
    category: "case",
    description: "Đổi đoạn đang bôi đen thành Viết Hoa Chữ Cái Đầu Mỗi Từ.",
    builtin: true,
    code: `const sel = doc.getSelectedText();
if (!sel) {
  doc.log('Hãy bôi đen đoạn chữ cần đổi trước.');
} else {
  const out = sel.toLowerCase().replace(/(^|\\s)(\\S)/g, (m, sp, ch) => sp + ch.toUpperCase());
  doc.replaceSelection(out);
  doc.log('Đã chuyển đoạn chọn sang Title Case.');
}`,
  },
  {
    id: "tpl-08-uppercase",
    name: "08. Chuyển đoạn chọn thành CHỮ IN HOA",
    category: "case",
    description: "Viết hoa toàn bộ ký tự tiếng Việt trong đoạn đang chọn.",
    builtin: true,
    code: `const sel = doc.getSelectedText();
if (!sel) {
  doc.log('Hãy bôi đen đoạn chữ cần viết hoa.');
} else {
  doc.replaceSelection(sel.toUpperCase());
  doc.log('Đã chuyển thành CHỮ IN HOA.');
}`,
  },
  {
    id: "tpl-09-lowercase",
    name: "09. Chuyển đoạn chọn thành chữ thường",
    category: "case",
    description: "Đổi toàn bộ đoạn đang chọn về chữ thường.",
    builtin: true,
    code: `const sel = doc.getSelectedText();
if (!sel) {
  doc.log('Hãy bôi đen đoạn chữ cần chuyển về chữ thường.');
} else {
  doc.replaceSelection(sel.toLowerCase());
  doc.log('Đã chuyển về chữ thường.');
}`,
  },
  {
    id: "tpl-10-sentence-case",
    name: "10. Tự viết hoa chữ cái đầu mỗi câu",
    category: "case",
    description: "Tự động viết hoa chữ cái đầu tiên sau dấu chấm/chấm hỏi/chấm than.",
    builtin: true,
    code: `const sel = doc.getSelectedText();
if (!sel) {
  doc.log('Hãy bôi đen đoạn văn cần chuẩn hóa chữ đầu câu.');
} else {
  const out = sel.toLowerCase().replace(/(^|[.!?]\\s+)(\\S)/g, (m, p1, p2) => p1 + p2.toUpperCase());
  doc.replaceSelection(out);
  doc.log('Đã viết hoa chữ cái đầu mỗi câu.');
}`,
  },
  {
    id: "tpl-11-remove-vietnamese-tones",
    name: "11. Chuyển Tiếng Việt có dấu → không dấu",
    category: "case",
    description: "Bỏ dấu tiếng Việt cho đoạn đang chọn (tiện tạo mã, tên file, slug).",
    builtin: true,
    code: `const sel = doc.getSelectedText();
if (!sel) {
  doc.log('Hãy bôi đen đoạn chữ cần bỏ dấu.');
} else {
  const noTone = sel.normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
  doc.replaceSelection(noTone);
  doc.log('Đã bỏ dấu tiếng Việt.');
}`,
  },

  // === NHÓM 3: CHÈN & BỐ CỤC (5 mẫu) ===
  {
    id: "tpl-12-insert-datetime",
    name: "12. Chèn ngày giờ hiện tại chuẩn VN",
    category: "insert",
    description: "Chèn nhanh ngày tháng năm hiện tại ngay tại vị trí con trỏ.",
    builtin: true,
    code: `const d = new Date();
const text = 'Ngày ' + d.getDate() + ' tháng ' + (d.getMonth() + 1) + ' năm ' + d.getFullYear();
doc.insertText(text);
doc.log('Đã chèn: ' + text);`,
  },
  {
    id: "tpl-13-insert-quoc-hieu",
    name: "13. Chèn Quốc hiệu & Tiêu ngữ chuẩn",
    category: "insert",
    description: "Chèn nhanh phần đầu văn bản hành chính Việt Nam căn giữa.",
    builtin: true,
    code: `const block = '<p style="text-align: center"><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong></p>'
  + '<p style="text-align: center"><u><strong>Độc lập - Tự do - Hạnh phúc</strong></u></p><p></p>';
doc.insertText(block);
doc.log('Đã chèn Quốc hiệu & Tiêu ngữ.');`,
  },
  {
    id: "tpl-14-insert-sign-block",
    name: "14. Chèn khung ký tên 2 bên (Lập / Duyệt)",
    category: "insert",
    description: "Chèn bảng 2 cột căn giữa cho Người lập biểu và Người phê duyệt.",
    builtin: true,
    code: `const tbl = '<table><tbody><tr>'
  + '<td style="text-align: center"><strong>NGƯỜI LẬP</strong><br /><em>(Ký và ghi rõ họ tên)</em><br /><br /><br /></td>'
  + '<td style="text-align: center"><strong>NGƯỜI PHÊ DUYỆT</strong><br /><em>(Ký và ghi rõ họ tên)</em><br /><br /><br /></td>'
  + '</tr></tbody></table><p></p>';
doc.insertText(tbl);
doc.log('Đã chèn khung ký tên 2 bên.');`,
  },
  {
    id: "tpl-15-number-paragraphs",
    name: "15. Đánh số thứ tự 1. 2. 3. các đoạn văn",
    category: "insert",
    description: "Tự động thêm số thứ tự 1., 2., 3. vào đầu mỗi đoạn văn không trống.",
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
    id: "tpl-16-kv-to-table",
    name: "16. Biến danh sách “Mục: Giá trị” thành Bảng",
    category: "insert",
    description: "Bôi đen nhiều dòng dạng 'Họ tên: Nguyễn An' để tự dựng thành bảng 2 cột.",
    builtin: true,
    code: `const sel = doc.getSelectedText();
if (!sel) {
  doc.log('Hãy bôi đen các dòng có dạng "Tên: Giá trị".');
} else {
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

  // === NHÓM 4: THỐNG KÊ & TRÍCH XUẤT (4 mẫu) ===
  {
    id: "tpl-17-doc-overview",
    name: "17. Thống kê tổng quan & Thời gian đọc",
    category: "analyze",
    description: "Tính số từ, số ký tự, số đoạn và ước tính thời gian đọc bài viết.",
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
    id: "tpl-18-top-words",
    name: "18. Thống kê Top 15 từ lặp nhiều nhất",
    category: "analyze",
    description: "Tìm các từ khóa xuất hiện nhiều nhất để rà soát lỗi lặp từ.",
    builtin: true,
    code: `const words = doc.getText().toLowerCase().match(/[\\p{L}\\p{N}]+/gu) || [];
const freq = {};
for (const w of words) {
  if (w.length < 2) continue;
  freq[w] = (freq[w] || 0) + 1;
}
const top = Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 15);
doc.log('Tổng từ: ' + words.length);
top.forEach(([w, c], i) => doc.log((i + 1) + '. ' + w + ' (' + c + ' lần)'));`,
  },
  {
    id: "tpl-19-extract-contacts",
    name: "19. Trích xuất toàn bộ Email & SĐT trong bài",
    category: "analyze",
    description: "Liệt kê nhanh tất cả địa chỉ email và số điện thoại Việt Nam có trong tài liệu.",
    builtin: true,
    code: `const text = doc.getText();
const emails = [...new Set(text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}/g) || [])];
const phones = [...new Set(text.match(/(?:\\+84|0)[35789][0-9 .\\-]{7,11}/g) || [])];
doc.log('Email (' + emails.length + '): ' + (emails.join(', ') || 'Không có'));
doc.log('SĐT (' + phones.length + '): ' + (phones.join(', ') || 'Không có'));`,
  },
  {
    id: "tpl-20-extract-urls",
    name: "20. Trích xuất toàn bộ đường dẫn (URL/Link)",
    category: "analyze",
    description: "Lọc ra toàn bộ link http/https có trong nội dung tài liệu.",
    builtin: true,
    code: `const text = doc.getText() + ' ' + doc.getHtml();
const urls = [...new Set(text.match(/https?:\\/\\/[^\\s"'<>]+/g) || [])];
if (urls.length === 0) {
  doc.log('Không tìm thấy đường dẫn URL nào.');
} else {
  doc.log('Tìm thấy ' + urls.length + ' đường dẫn:');
  urls.forEach((u, i) => doc.log((i + 1) + '. ' + u));
}`,
  },
];
