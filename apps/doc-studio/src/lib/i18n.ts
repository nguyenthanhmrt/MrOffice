import { useCallback, useEffect, useState } from "react";

export type AppLang = "vi" | "en";

const LANG_KEY = "doc_studio_lang_v1";

export function loadLang(): AppLang {
  try {
    const val = localStorage.getItem(LANG_KEY);
    if (val === "en" || val === "vi") return val;
  } catch {}
  return "vi";
}

export function saveLang(lang: AppLang): void {
  try {
    localStorage.setItem(LANG_KEY, lang);
    window.dispatchEvent(new CustomEvent("doc-studio-lang-changed", { detail: lang }));
  } catch {}
}

export function useAppLang(): [AppLang, (next: AppLang) => void] {
  const [lang, setLangState] = useState<AppLang>(() => loadLang());

  useEffect(() => {
    const onSync = () => setLangState(loadLang());
    window.addEventListener("doc-studio-lang-changed", onSync);
    return () => window.removeEventListener("doc-studio-lang-changed", onSync);
  }, []);

  const setLang = (next: AppLang) => {
    setLangState(next);
    saveLang(next);
  };

  return [lang, setLang];
}

export function useT(): (vi: string, en: string) => string {
  const [lang] = useAppLang();
  return useCallback((vi: string, en: string) => (lang === "en" ? en : vi), [lang]);
}

export const UI_TEXT = {
  vi: {
    // TopBar
    homeTooltip: "Màn hình Khởi động (Trang chủ / Tạo mới / Tệp gần đây / Cài đặt)",
    docTab: "Văn bản",
    sheetTab: "Bảng tính",
    slideTab: "Trình chiếu",
    pdfTab: "PDF",
    imageTab: "Hình ảnh",
    recent: "Gần đây",
    themeLabel: "Giao diện",
    langSwitchTooltip: "Chuyển ngôn ngữ Tiếng Việt / English",

    // Ribbon & File Menu
    fileBtn: "Tệp",
    fileNew: "Tài liệu mới",
    fileTemplates: "Tạo từ mẫu văn bản VN",
    fileOpen: "Mở tệp...",
    fileSave: "Lưu tài liệu",
    fileSaveAs: "Lưu thành...",
    fileExportWord: "Xuất định dạng .docx",
    fileExportPdf: "In / Xuất PDF",

    tabHome: "Trang chủ",
    tabInsert: "Chèn",
    tabLayout: "Bố cục trang",
    tabReview: "Soát lỗi & Nâng cao",

    quickSave: "Lưu",
    quickVoice: "Giọng nói",
    quickVoiceListening: "Đang nghe...",
    quickAi: "AI",
    quickScript: "Script",

    grpActions: "Thao tác",
    grpFont: "Phông chữ",
    grpParagraph: "Đoạn văn",
    grpStyles: "Kiểu & Phong cách",
    grpTablesMedia: "Bảng & Ảnh",
    grpAdvanced: "Chuyên sâu",
    grpRefPage: "Tham chiếu & Trang",
    grpSymbols: "Ký tự & Trích dẫn",
    grpPageSetup: "Thiết lập trang",
    grpHeaderFooter: "Đầu & Chân trang",
    grpColumnsDecor: "Cột & Trang trí",
    grpPresets: "Phong cách",
    grpTrackChanges: "Theo dõi thay đổi",
    grpMailSecurity: "Trộn thư & Bảo mật",
    grpReadFocus: "Đọc & Tập trung",

    stylePresetsBtn: "✨ Bộ Style chuẩn 1-Click",
    insertImage: "Chèn hình ảnh",
    signatureStamp: "Chữ ký & Con dấu",
    mathDiagram: "Toán & Sơ đồ",
    textBox: "Hộp văn bản (Text Box)",
    tocAuto: "Mục lục tự động",
    footnote: "Chú thích cuối trang",
    hyperlink: "Liên kết",
    pageBreak: "Ngắt trang",
    quote: "Trích dẫn",
    hrLine: "Đường kẻ ngang",
    specialChars: "Ω Ký tự đặc biệt",
    ruler: "Thước kẻ",
    pageNumbers: "Số trang",
    vnTemplates: "Mẫu văn bản VN",
    suggestAdd: "+ Đề xuất thêm",
    suggestDel: "− Đề xuất xóa",
    acceptAll: "Chấp nhận tất cả",
    rejectAll: "Từ chối tất cả",
    mailMerge: "Trộn thư hàng loạt (CSV → .docx)",
    passwordLock: "Khóa mật khẩu (.rodoc)",
    passwordLocked: "Đã khóa mật khẩu AES-256",
    readAloud: "Đọc soát lỗi (VN)",
    stopRead: "Dừng đọc",
    focusMode: "Chế độ Tập trung (F11)",
  },
  en: {
    // TopBar
    homeTooltip: "Start Screen (Home / New / Recent / Settings)",
    docTab: "Docs",
    sheetTab: "Sheets",
    slideTab: "Slides",
    pdfTab: "PDF",
    imageTab: "Image",
    recent: "Recent",
    themeLabel: "Theme",
    langSwitchTooltip: "Switch language Vietnamese / English",

    // Ribbon & File Menu
    fileBtn: "File",
    fileNew: "New Document",
    fileTemplates: "Create from Templates",
    fileOpen: "Open File...",
    fileSave: "Save Document",
    fileSaveAs: "Save As...",
    fileExportWord: "Export .docx Document",
    fileExportPdf: "Print / Export PDF",

    tabHome: "Home",
    tabInsert: "Insert",
    tabLayout: "Page Layout",
    tabReview: "Review & Pro",

    quickSave: "Save",
    quickVoice: "Voice",
    quickVoiceListening: "Listening...",
    quickAi: "AI",
    quickScript: "Scripts",

    grpActions: "Actions",
    grpFont: "Font",
    grpParagraph: "Paragraph",
    grpStyles: "Styles",
    grpTablesMedia: "Tables & Media",
    grpAdvanced: "Advanced",
    grpRefPage: "References & Page",
    grpSymbols: "Symbols & Quotes",
    grpPageSetup: "Page Setup",
    grpHeaderFooter: "Header & Footer",
    grpColumnsDecor: "Columns & Decor",
    grpPresets: "Presets",
    grpTrackChanges: "Track Changes",
    grpMailSecurity: "Mail Merge & Lock",
    grpReadFocus: "Read & Focus",

    stylePresetsBtn: "✨ 1-Click Style Presets",
    insertImage: "Insert Image",
    signatureStamp: "Signature & Stamp",
    mathDiagram: "Math & Diagram",
    textBox: "Text Box",
    tocAuto: "Table of Contents",
    footnote: "Footnote",
    hyperlink: "Link",
    pageBreak: "Page Break",
    quote: "Quote",
    hrLine: "Divider",
    specialChars: "Ω Symbols",
    ruler: "Ruler",
    pageNumbers: "Page #",
    vnTemplates: "Doc Templates",
    suggestAdd: "+ Suggest Add",
    suggestDel: "− Suggest Delete",
    acceptAll: "Accept All",
    rejectAll: "Reject All",
    mailMerge: "Mail Merge (CSV → .docx)",
    passwordLock: "Password Lock (.rodoc)",
    passwordLocked: "AES-256 Locked",
    readAloud: "Read Aloud",
    stopRead: "Stop Reading",
    focusMode: "Focus Mode (F11)",
  },
} as const;
