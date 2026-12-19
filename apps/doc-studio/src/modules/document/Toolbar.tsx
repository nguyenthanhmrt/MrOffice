import { useEffect, useRef, useState } from "react";
import { Editor } from "@tiptap/react";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  BookOpen,
  CalendarDays,
  CheckCheck,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Code2,
  Copy,
  Eraser,
  FileDown,
  FilePlus2,
  FileSpreadsheet,
  FolderOpen,
  Highlighter,
  History,
  ImagePlus,
  IndentDecrease,
  IndentIncrease,
  Italic,
  LayoutTemplate,
  Link2,
  List,
  ListOrdered,
  ListTree,
  Lock,
  Maximize,
  Menu,
  MessageSquare,
  Mic,
  MicOff,
  Minus,
  Paintbrush,
  PenTool,
  Printer,
  Quote,
  Redo2,
  Ruler as RulerIcon,
  Save,
  Scissors,
  Search,
  Sigma,
  Sparkles,
  Strikethrough,
  Subscript as SubIcon,
  Superscript as SupIcon,
  Table,
  Trash2,
  Underline,
  Undo2,
  Volume2,
  VolumeX,
  XCircle,
} from "lucide-react";
import { PageSetup } from "../../lib/tauriApi";
import { UI_TEXT, useAppLang } from "../../lib/i18n";
import { HelpTab } from "../../components/HelpModal";
import { loadUiTypography, saveUiTypography, UI_FONT_OPTIONS, UiTypography } from "../../lib/storage";

type RibbonTab = "home" | "insert" | "layout" | "table" | "review" | "view" | "addons" | "help";

const FONTS = [
  "Times New Roman",
  "Arial",
  "Calibri",
  "Cambria",
  "Tahoma",
  "Segoe UI",
  "Verdana",
  "Georgia",
  "Palatino Linotype",
  "Book Antiqua",
  "Trebuchet MS",
  "Garamond",
  "Lucida Sans Unicode",
  "Consolas",
  "Courier New",
];

const FONT_SIZES = [
  "8pt", "9pt", "10pt", "10.5pt", "11pt", "12pt", "13pt", "14pt", "15pt",
  "16pt", "18pt", "20pt", "22pt", "24pt", "26pt", "28pt", "32pt", "36pt", "48pt", "72pt",
];

const SPECIAL_CHARS = [
  "“", "”", "–", "—", "…", "☐", "☑", "✓",
  "±", "×", "÷", "≤", "≥", "≠", "≈", "°",
  "→", "←", "↔", "✗", "★", "§", "•", "₫",
  "©", "®", "™", "€", "I.", "II.", "III.", "IV.",
];

interface ToolbarProps {
  editor: Editor | null;
  pageSetup: PageSetup;
  onPageSetupChange: (next: PageSetup) => void;
  formatPainterActive: boolean;
  onToggleFormatPainter: () => void;
  outlineOpen: boolean;
  onToggleOutline: () => void;
  rightPanel: "none" | "ai" | "script" | "comments";
  onToggleRightPanel: (panel: "ai" | "script" | "comments") => void;
  onOpenHistory: () => void;
  voiceListening: boolean;
  onToggleVoice: () => void;
  showRuler: boolean;
  onToggleRuler: () => void;
  pinnedRuler: boolean;
  onTogglePinnedRuler: () => void;
  showInvisibles: boolean;
  onToggleInvisibles: () => void;
  showPageGuides: boolean;
  onTogglePageGuides: () => void;
  showGridlines: boolean;
  onToggleGridlines: () => void;
  viewMode: "print" | "web" | "read";
  onChangeViewMode: (mode: "print" | "web" | "read") => void;
  zoom: number;
  onChangeZoom: (z: number) => void;
  onOpenDiffCompare: () => void;
  onCheckNd30: () => void;
  onOpenNumToWords: () => void;
  onResetDefaults: () => void;
  onOpenHelp: (tab: HelpTab) => void;
  readingAloud: boolean;
  onToggleReadAloud: () => void;
  hasPassword: boolean;
  onConfigurePassword: () => void;
  onToggleFocusMode: () => void;
  onOpenSignature: () => void;
  onOpenMathDiagram: () => void;
  onOpenMailMerge: () => void;
  onInsertToc: () => void;
  onInsertFootnote: () => void;
  onAcceptAllSuggestions: () => void;
  onRejectAllSuggestions: () => void;
  onOpenTemplates: () => void;
  onOpenStylePresets: () => void;
  onNew: () => void;
  onOpen: () => void;
  onSave: () => void;
  onSaveAs: () => void;
  onExportDocx: () => void;
  onExportPdf: () => void;
  onInsertImage: () => void;
  onToggleFind: () => void;
}

export function Toolbar({
  editor,
  pageSetup,
  onPageSetupChange,
  formatPainterActive,
  onToggleFormatPainter,
  outlineOpen,
  onToggleOutline,
  rightPanel,
  onToggleRightPanel,
  onOpenHistory,
  voiceListening,
  onToggleVoice,
  showRuler,
  onToggleRuler,
  pinnedRuler,
  onTogglePinnedRuler,
  showInvisibles,
  onToggleInvisibles,
  showPageGuides,
  onTogglePageGuides,
  showGridlines,
  onToggleGridlines,
  viewMode,
  onChangeViewMode,
  zoom,
  onChangeZoom,
  onOpenDiffCompare,
  onCheckNd30,
  onOpenNumToWords,
  onResetDefaults,
  onOpenHelp,
  readingAloud,
  onToggleReadAloud,
  hasPassword,
  onConfigurePassword,
  onToggleFocusMode,
  onOpenSignature,
  onOpenMathDiagram,
  onOpenMailMerge,
  onInsertToc,
  onInsertFootnote,
  onAcceptAllSuggestions,
  onRejectAllSuggestions,
  onOpenTemplates,
  onOpenStylePresets,
  onNew,
  onOpen,
  onSave,
  onSaveAs,
  onExportDocx,
  onExportPdf,
  onInsertImage,
  onToggleFind,
}: ToolbarProps) {
  const [tab, setTab] = useState<RibbonTab>("home");
  const [collapsed, setCollapsed] = useState(false);
  const [fileMenuOpen, setFileMenuOpen] = useState(false);
  const [editMenuOpen, setEditMenuOpen] = useState(false);
  const [symbolsOpen, setSymbolsOpen] = useState(false);
  const [symbolsAnchor, setSymbolsAnchor] = useState<{ top: number; left: number }>({ top: 120, left: 120 });
  const [tablePickerOpen, setTablePickerOpen] = useState(false);
  const [tableAnchor, setTableAnchor] = useState<{ top: number; left: number }>({ top: 120, left: 120 });
  const [hoverTable, setHoverTable] = useState<{ r: number; c: number }>({ r: 4, c: 4 });
  const [customRows, setCustomRows] = useState(6);
  const [customCols, setCustomCols] = useState(5);
  const [tableHeaderRow, setTableHeaderRow] = useState(true);
  const fileMenuRef = useRef<HTMLDivElement | null>(null);
  const editMenuRef = useRef<HTMLDivElement | null>(null);
  const tablePickerRef = useRef<HTMLDivElement | null>(null);
  const tableBtnRef = useRef<HTMLButtonElement | null>(null);
  const symbolsRef = useRef<HTMLDivElement | null>(null);
  const symbolsBtnRef = useRef<HTMLButtonElement | null>(null);
  const [lang] = useAppLang();
  const t = UI_TEXT[lang];
  const [uiTypo, setUiTypo] = useState<UiTypography>(() => loadUiTypography());

  const updateUiTypo = (patch: Partial<UiTypography>) => {
    const next = { ...uiTypo, ...patch };
    setUiTypo(next);
    saveUiTypography(next);
  };

  useEffect(() => {
    if (!fileMenuOpen && !editMenuOpen && !tablePickerOpen && !symbolsOpen) return;
    const onOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (fileMenuOpen && fileMenuRef.current && !fileMenuRef.current.contains(target)) {
        setFileMenuOpen(false);
      }
      if (editMenuOpen && editMenuRef.current && !editMenuRef.current.contains(target)) {
        setEditMenuOpen(false);
      }
      if (tablePickerOpen && tablePickerRef.current && !tablePickerRef.current.contains(target)) {
        setTablePickerOpen(false);
      }
      if (symbolsOpen && symbolsRef.current && !symbolsRef.current.contains(target)) {
        setSymbolsOpen(false);
      }
    };
    window.addEventListener("mousedown", onOutside);
    return () => window.removeEventListener("mousedown", onOutside);
  }, [fileMenuOpen, editMenuOpen, tablePickerOpen, symbolsOpen]);

  if (!editor) return null;

  const isInTable = editor.isActive("table");

  const insertCustomTable = (rows: number, cols: number) => {
    const r = Math.max(1, Math.min(100, Math.round(rows) || 3));
    const c = Math.max(1, Math.min(25, Math.round(cols) || 3));
    editor.chain().focus().insertTable({ rows: r, cols: c, withHeaderRow: tableHeaderRow }).run();
    setTablePickerOpen(false);
    setTab("table");
  };

  const insertVnDate = (formal: boolean) => {
    const now = new Date();
    const d = String(now.getDate()).padStart(2, "0");
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const y = now.getFullYear();
    const text = formal ? `ngày ${d} tháng ${m} năm ${y}` : `${d}/${m}/${y}`;
    editor.chain().focus().insertContent(text).run();
  };

  const insertVnQuocHieu = () => {
    const now = new Date();
    const d = String(now.getDate()).padStart(2, "0");
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const y = now.getFullYear();
    editor
      .chain()
      .focus()
      .insertContent(
        `<table data-borderless="true"><tbody><tr>` +
        `<td style="text-align: center"><p>TÊN CƠ QUAN CHỦ QUẢN</p><p><strong>TÊN CƠ QUAN BAN HÀNH</strong></p><p>──────────</p><p>Số: …/……-……</p></td>` +
        `<td style="text-align: center"><p><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong></p><p><strong>Độc lập - Tự do - Hạnh phúc</strong></p><p>─────────────────</p><p><em>……, ngày ${d} tháng ${m} năm ${y}</em></p></td>` +
        `</tr></tbody></table><p></p>`
      )
      .run();
  };

  const insertSignBlock = (authority: "THỦ TRƯỞNG" | "KT." | "TM." | "TL." = "THỦ TRƯỞNG") => {
    const titleHtml =
      authority === "KT."
        ? `<p><strong>KT. THỦ TRƯỞNG CƠ QUAN</strong></p><p><strong>PHÓ THỦ TRƯỞNG</strong></p>`
        : authority === "TM."
          ? `<p><strong>TM. ỦY BAN / HỘI ĐỒNG</strong></p><p><strong>CHỦ TỊCH</strong></p>`
          : authority === "TL."
            ? `<p><strong>TL. THỦ TRƯỞNG CƠ QUAN</strong></p><p><strong>CHÁNH VĂN PHÒNG</strong></p>`
            : `<p><strong>THỦ TRƯỞNG ĐƠN VỊ</strong></p>`;
    editor
      .chain()
      .focus()
      .insertContent(
        `<table data-borderless="true"><tbody><tr>` +
        `<td><p><strong><em>Nơi nhận:</em></strong></p><p><span style="font-size: 11pt">- Như trên;<br />- Lãnh đạo (để b/c);<br />- Lưu: VT, HC.</span></p></td>` +
        `<td style="text-align: center">${titleHtml}<p><em>(Ký, ghi rõ họ tên và đóng dấu)</em></p><p></p><p></p></td>` +
        `</tr></tbody></table><p></p>`
      )
      .run();
  };

  const insertMultilevelOutline = () => {
    editor
      .chain()
      .focus()
      .insertContent(
        `<p><strong>I. MỤC ĐÍCH, YÊU CẦU</strong></p>` +
        `<p style="text-indent: 1.27cm"><strong>1. Mục đích:</strong> ………………………………………………………</p>` +
        `<p style="margin-left: 32px">a) …………………………………………………………………………</p>` +
        `<p style="margin-left: 32px">b) …………………………………………………………………………</p>` +
        `<p style="text-indent: 1.27cm"><strong>2. Yêu cầu:</strong> ……………………………………………………………</p>` +
        `<p><strong>II. NỘI DUNG THỰC HIỆN</strong></p>` +
        `<p style="text-indent: 1.27cm">1. …………………………………………………………………………</p>` +
        `<p><strong>III. TỔ CHỨC THỰC HIỆN</strong></p><p></p>`
      )
      .run();
  };

  const applyNd30Standard = () => {
    editor.chain().focus().selectAll().setFontFamily("Times New Roman").setFontSize("13pt").setLineHeight("1.3").run();
    onPageSetupChange({
      ...pageSetup,
      paper_size: "A4",
      orientation: "portrait",
      margin_top_mm: 20,
      margin_bottom_mm: 20,
      margin_left_mm: 30,
      margin_right_mm: 15,
      show_page_numbers: true,
      page_number_position: "top-center",
      hide_first_page_number: true,
    });
  };

  const headingValue = editor.isActive("heading", { level: 1 })
    ? "1"
    : editor.isActive("heading", { level: 2 })
    ? "2"
    : editor.isActive("heading", { level: 3 })
    ? "3"
    : "0";

  const currentFont = (editor.getAttributes("textStyle").fontFamily as string) || "";
  const currentSize = (editor.getAttributes("textStyle").fontSize as string) || "13pt";

  const stepFontSize = (delta: number) => {
    const curNum = parseFloat(currentSize) || 12;
    const next = Math.max(8, Math.min(72, curNum + delta));
    editor.chain().focus().setFontSize(`${next}pt`).run();
  };

  const handleInsertLink = () => {
    const prev = (editor.getAttributes("link").href as string) || "https://";
    const url = window.prompt("Nhập đường dẫn liên kết (để trống để gỡ link):", prev);
    if (url === null) return;
    if (url.trim() === "") {
      editor.chain().focus().unsetLink().run();
    } else {
      editor.chain().focus().extendMarkRange("link").setLink({ href: url.trim() }).run();
    }
  };

  const runFileAction = (fn: () => void) => {
    setFileMenuOpen(false);
    fn();
  };

  const runEditAction = (fn: () => void) => {
    setEditMenuOpen(false);
    fn();
  };

  const insertTabStop = () => {
    if (!editor) return;
    const { selection } = editor.state;
    if (!selection.empty || selection.$from.parentOffset === 0) {
      editor.chain().focus().indent().run();
    } else {
      editor.chain().focus().insertContent("\u00A0\u00A0\u00A0\u00A0").run();
    }
  };

  return (
    <div className="ribbon-shell no-print">
      {/* Row 1: File Menu + Ribbon Tabs + Quick Access Right */}
      <div className="ribbon-tabbar">
        <div className="ribbon-tabs-left">
          <div ref={fileMenuRef} style={{ position: "relative" }}>
            <button
              type="button"
              className="ribbon-file-btn"
              onClick={() => setFileMenuOpen((v) => !v)}
              title="Menu Tệp / File Menu"
            >
              <Menu size={13} /> {t.fileBtn}
            </button>
            {fileMenuOpen && (
              <div className="file-menu-popover">
                <button type="button" className="file-menu-item" onClick={() => runFileAction(onNew)}>
                  <span className="file-menu-item-left"><FilePlus2 size={14} /> {t.fileNew}</span>
                  <span className="file-menu-shortcut">Ctrl+N</span>
                </button>
                <button type="button" className="file-menu-item" onClick={() => runFileAction(onOpenTemplates)}>
                  <span className="file-menu-item-left"><LayoutTemplate size={14} /> {t.fileTemplates}</span>
                </button>
                <button type="button" className="file-menu-item" onClick={() => runFileAction(onOpen)}>
                  <span className="file-menu-item-left"><FolderOpen size={14} /> {t.fileOpen}</span>
                  <span className="file-menu-shortcut">Ctrl+O</span>
                </button>
                <div className="file-menu-sep" />
                <button type="button" className="file-menu-item" onClick={() => runFileAction(onSave)}>
                  <span className="file-menu-item-left"><Save size={14} /> {t.fileSave}</span>
                  <span className="file-menu-shortcut">Ctrl+S</span>
                </button>
                <button type="button" className="file-menu-item" onClick={() => runFileAction(onSaveAs)}>
                  <span className="file-menu-item-left"><Save size={14} /> {t.fileSaveAs}</span>
                </button>
                <div className="file-menu-sep" />
                <button type="button" className="file-menu-item" onClick={() => runFileAction(onExportDocx)}>
                  <span className="file-menu-item-left"><FileDown size={14} /> {t.fileExportWord}</span>
                </button>
                <button type="button" className="file-menu-item" onClick={() => runFileAction(onExportPdf)}>
                  <span className="file-menu-item-left"><Printer size={14} /> {t.fileExportPdf}</span>
                  <span className="file-menu-shortcut">Ctrl+P</span>
                </button>
              </div>
            )}
          </div>

          <div ref={editMenuRef} style={{ position: "relative" }}>
            <button
              type="button"
              className={`ribbon-tab-btn ${editMenuOpen ? "active" : ""}`}
              onClick={() => setEditMenuOpen((v) => !v)}
              title={lang === "en" ? "Edit menu (Undo, Redo, History, Tab...)" : "Menu Chỉnh sửa (Hoàn tác, Làm lại, Lịch sử, Tab...)"}
            >
              {lang === "en" ? "Edit ▾" : "Chỉnh sửa ▾"}
            </button>
            {editMenuOpen && (
              <div className="file-menu-popover" style={{ minWidth: 245 }}>
                <button
                  type="button"
                  className="file-menu-item"
                  disabled={!editor.can().undo()}
                  onClick={() => runEditAction(() => editor.chain().focus().undo().run())}
                >
                  <span className="file-menu-item-left"><Undo2 size={14} /> {lang === "en" ? "Undo" : "Hoàn tác"}</span>
                  <span className="file-menu-shortcut">Ctrl+Z</span>
                </button>
                <button
                  type="button"
                  className="file-menu-item"
                  disabled={!editor.can().redo()}
                  onClick={() => runEditAction(() => editor.chain().focus().redo().run())}
                >
                  <span className="file-menu-item-left"><Redo2 size={14} /> {lang === "en" ? "Redo" : "Phục hồi / Làm lại"}</span>
                  <span className="file-menu-shortcut">Ctrl+Y</span>
                </button>
                <button
                  type="button"
                  className="file-menu-item"
                  onClick={() => runEditAction(onOpenHistory)}
                >
                  <span className="file-menu-item-left"><History size={14} /> {lang === "en" ? "Edit History & Versions" : "Lịch sử chỉnh sửa"}</span>
                  <span className="file-menu-shortcut">Ctrl+Alt+H</span>
                </button>
                <div className="file-menu-sep" />
                <button type="button" className="file-menu-item" onClick={() => runEditAction(() => document.execCommand("cut"))}>
                  <span className="file-menu-item-left"><Scissors size={14} /> {lang === "en" ? "Cut" : "Cắt"}</span>
                  <span className="file-menu-shortcut">Ctrl+X</span>
                </button>
                <button type="button" className="file-menu-item" onClick={() => runEditAction(() => document.execCommand("copy"))}>
                  <span className="file-menu-item-left"><Copy size={14} /> {lang === "en" ? "Copy" : "Sao chép"}</span>
                  <span className="file-menu-shortcut">Ctrl+C</span>
                </button>
                <button
                  type="button"
                  className="file-menu-item"
                  onClick={() =>
                    runEditAction(async () => {
                      try {
                        const txt = await navigator.clipboard.readText();
                        if (txt) editor.chain().focus().insertContent(txt).run();
                      } catch {
                        document.execCommand("paste");
                      }
                    })
                  }
                >
                  <span className="file-menu-item-left"><ClipboardPaste size={14} /> {lang === "en" ? "Paste" : "Dán"}</span>
                  <span className="file-menu-shortcut">Ctrl+V</span>
                </button>
                <div className="file-menu-sep" />
                <button type="button" className="file-menu-item" onClick={() => runEditAction(insertTabStop)}>
                  <span className="file-menu-item-left"><IndentIncrease size={14} /> {lang === "en" ? "Insert Tab / Indent" : "Chèn Tab / Thụt đầu dòng"}</span>
                  <span className="file-menu-shortcut">Tab</span>
                </button>
                <button type="button" className="file-menu-item" onClick={() => runEditAction(() => editor.chain().focus().outdent().run())}>
                  <span className="file-menu-item-left"><IndentDecrease size={14} /> {lang === "en" ? "Outdent" : "Giảm thụt lề"}</span>
                  <span className="file-menu-shortcut">Shift+Tab</span>
                </button>
                <div className="file-menu-sep" />
                <button type="button" className="file-menu-item" onClick={() => runEditAction(() => editor.chain().focus().selectAll().run())}>
                  <span className="file-menu-item-left"><CheckCheck size={14} /> {lang === "en" ? "Select All" : "Chọn tất cả"}</span>
                  <span className="file-menu-shortcut">Ctrl+A</span>
                </button>
                <button type="button" className="file-menu-item" onClick={() => runEditAction(onToggleFind)}>
                  <span className="file-menu-item-left"><Search size={14} /> {lang === "en" ? "Find & Replace" : "Tìm & Thay thế"}</span>
                  <span className="file-menu-shortcut">Ctrl+F</span>
                </button>
                <button type="button" className="file-menu-item" onClick={() => runEditAction(() => editor.chain().focus().unsetAllMarks().clearNodes().run())}>
                  <span className="file-menu-item-left"><Eraser size={14} /> {lang === "en" ? "Clear Formatting" : "Xóa định dạng"}</span>
                </button>
              </div>
            )}
          </div>

          {(
            [
              ["home", t.tabHome],
              ["insert", t.tabInsert],
              ["layout", t.tabLayout],
              ["table", lang === "en" ? (isInTable ? "Table ●" : "Table") : (isInTable ? "Bảng ●" : "Bảng")],
              ["review", t.tabReview],
              ["view", lang === "en" ? "View" : "Xem"],
              ["addons", lang === "en" ? "Add-ons" : "Tiện ích"],
              ["help", lang === "en" ? "Help" : "Trợ giúp"],
            ] as Array<[RibbonTab, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`ribbon-tab-btn ${tab === key && !collapsed ? "active" : ""}`}
              onClick={() => {
                setTab(key);
                setCollapsed(false);
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Quick Access Toolbar on Right */}
        <div className="ribbon-quick-right">
          <button
            type="button"
            className="btn btn-icon ribbon-icon-sm"
            onClick={() => editor.chain().focus().undo().run()}
            disabled={!editor.can().undo()}
            title={lang === "en" ? "Undo (Ctrl+Z)" : "Hoàn tác (Ctrl+Z)"}
          >
            <Undo2 size={14} />
          </button>
          <button
            type="button"
            className="btn btn-icon ribbon-icon-sm"
            onClick={() => editor.chain().focus().redo().run()}
            disabled={!editor.can().redo()}
            title={lang === "en" ? "Redo (Ctrl+Y)" : "Phục hồi / Làm lại (Ctrl+Y)"}
          >
            <Redo2 size={14} />
          </button>
          <button
            type="button"
            className="btn ribbon-btn-sm"
            onClick={onOpenHistory}
            title={lang === "en" ? "Edit History & Versions (Ctrl+Alt+H)" : "Lịch sử chỉnh sửa & Phiên bản (Ctrl+Alt+H)"}
          >
            <History size={13} /> {lang === "en" ? "History" : "Lịch sử"}
          </button>
          <button type="button" className="btn btn-primary ribbon-btn-sm" onClick={onSave} title="Ctrl+S">
            <Save size={13} /> {t.quickSave}
          </button>
          <button
            type="button"
            className={`btn ribbon-btn-sm ${voiceListening ? "btn-primary" : ""}`}
            style={voiceListening ? { background: "var(--danger)", borderColor: "var(--danger)" } : undefined}
            onClick={onToggleVoice}
            title="Ctrl+Shift+S"
          >
            {voiceListening ? <MicOff size={13} /> : <Mic size={13} />}
            {voiceListening ? t.quickVoiceListening : t.quickVoice}
          </button>
          <button
            type="button"
            className={`btn ribbon-btn-sm ${rightPanel === "ai" ? "btn-primary" : ""}`}
            onClick={() => onToggleRightPanel("ai")}
            title="AI Assistant"
          >
            <Sparkles size={13} /> {t.quickAi}
          </button>
          <button
            type="button"
            className={`btn ribbon-btn-sm ${rightPanel === "script" ? "btn-primary" : ""}`}
            onClick={() => onToggleRightPanel("script")}
            title="120+ Macros & Scripts"
          >
            <Code2 size={13} /> {t.quickScript}
          </button>
          <button
            type="button"
            className={`btn btn-icon ribbon-icon-sm ${rightPanel === "comments" ? "active" : ""}`}
            onClick={() => onToggleRightPanel("comments")}
            title="Bình luận & Lịch sử phiên bản"
          >
            <MessageSquare size={14} />
          </button>
          <button
            type="button"
            className={`btn btn-icon ribbon-icon-sm ${outlineOpen ? "active" : ""}`}
            onClick={onToggleOutline}
            title="Ẩn/hiện Mục lục (Outline)"
          >
            <ListTree size={14} />
          </button>
          <button type="button" className="btn btn-icon ribbon-icon-sm" onClick={onToggleFind} title="Tìm & thay thế (Ctrl+F)">
            <Search size={14} />
          </button>
          <button
            type="button"
            className="btn btn-icon ribbon-icon-sm"
            onClick={() => setCollapsed((v) => !v)}
            title={collapsed ? "Mở rộng thanh Ribbon" : "Thu gọn thanh Ribbon"}
          >
            {collapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
          </button>
        </div>
      </div>

      {/* Row 2: Grouped Ribbon Body */}
      {!collapsed && tab === "home" && (
        <div className="ribbon-body">
          {/* Group 1: Bảng tạm & Thao tác */}
          <div className="ribbon-group">
            <div className="ribbon-group-content">
              <div className="ribbon-row">
                <button type="button" className="btn btn-icon ribbon-icon-sm" onClick={() => editor.chain().focus().undo().run()} disabled={!editor.can().undo()} title={lang === "en" ? "Undo (Ctrl+Z)" : "Hoàn tác (Ctrl+Z)"}>
                  <Undo2 size={14} />
                </button>
                <button type="button" className="btn btn-icon ribbon-icon-sm" onClick={() => editor.chain().focus().redo().run()} disabled={!editor.can().redo()} title={lang === "en" ? "Redo (Ctrl+Y)" : "Làm lại (Ctrl+Y)"}>
                  <Redo2 size={14} />
                </button>
                <button type="button" className="btn btn-icon ribbon-icon-sm" onClick={() => document.execCommand("cut")} title={lang === "en" ? "Cut (Ctrl+X)" : "Cắt (Ctrl+X)"}>
                  <Scissors size={13} />
                </button>
                <button type="button" className="btn btn-icon ribbon-icon-sm" onClick={() => document.execCommand("copy")} title={lang === "en" ? "Copy (Ctrl+C)" : "Sao chép (Ctrl+C)"}>
                  <Copy size={13} />
                </button>
              </div>
              <div className="ribbon-row">
                <button
                  type="button"
                  className="btn btn-icon ribbon-icon-sm"
                  onClick={async () => {
                    try {
                      const txt = await navigator.clipboard.readText();
                      if (txt) editor.chain().focus().insertContent(txt).run();
                    } catch {
                      document.execCommand("paste");
                    }
                  }}
                  title={lang === "en" ? "Paste (Ctrl+V)" : "Dán (Ctrl+V)"}
                >
                  <ClipboardPaste size={13} />
                </button>
                <button type="button" className={`btn btn-icon ribbon-icon-sm ${formatPainterActive ? "active" : ""}`} onClick={onToggleFormatPainter} title={lang === "en" ? "Format Painter" : "Sao chép định dạng (Format Painter)"}>
                  <Paintbrush size={14} />
                </button>
                <button type="button" className="btn btn-icon ribbon-icon-sm" onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()} title={lang === "en" ? "Clear Formatting" : "Xóa toàn bộ định dạng"}>
                  <Eraser size={14} />
                </button>
                <button type="button" className="btn ribbon-btn-sm" style={{ padding: "0 5px", fontSize: 11 }} onClick={() => editor.chain().focus().selectAll().run()} title={lang === "en" ? "Select All (Ctrl+A)" : "Chọn tất cả (Ctrl+A)"}>
                  All
                </button>
              </div>
            </div>
            <div className="ribbon-group-label">{t.grpActions}</div>
          </div>

          {/* Group 2: Phông chữ */}
          <div className="ribbon-group">
            <div className="ribbon-group-content">
              <div className="ribbon-row">
                <select
                  className="input-field"
                  style={{ padding: "2px 6px", height: 27, width: 152, fontSize: 12, fontFamily: currentFont || "Times New Roman" }}
                  value={currentFont}
                  onChange={(e) => {
                    if (!e.target.value) editor.chain().focus().unsetFontFamily().run();
                    else editor.chain().focus().setFontFamily(e.target.value).run();
                  }}
                  title={lang === "en" ? "Font Family" : "Phông chữ (chuẩn Tiếng Việt)"}
                >
                  <option value="">{lang === "en" ? "Times New Roman (Default)" : "Times New Roman (Mặc định)"}</option>
                  {FONTS.map((f) => (
                    <option key={f} value={f} style={{ fontFamily: f }}>{f}</option>
                  ))}
                </select>
                <select
                  className="input-field"
                  style={{ padding: "2px 4px", height: 27, width: 68, fontSize: 12 }}
                  value={currentSize}
                  onChange={(e) => editor.chain().focus().setFontSize(e.target.value).run()}
                  title={lang === "en" ? "Font Size" : "Cỡ chữ"}
                >
                  {!FONT_SIZES.includes(currentSize) && <option value={currentSize}>{currentSize}</option>}
                  {FONT_SIZES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <button type="button" className="btn ribbon-btn-sm" onClick={() => stepFontSize(1)} title="Tăng cỡ chữ">A+</button>
                <button type="button" className="btn ribbon-btn-sm" onClick={() => stepFontSize(-1)} title="Giảm cỡ chữ">A-</button>
                <select
                  className="input-field"
                  style={{ padding: "2px 4px", height: 27, width: 58, fontSize: 11.5 }}
                  defaultValue=""
                  onChange={(e) => {
                    const mode = e.target.value;
                    e.target.value = "";
                    if (!mode) return;
                    const { from, to } = editor.state.selection;
                    if (from === to) return;
                    const sel = editor.state.doc.textBetween(from, to, "\n");
                    let out = sel;
                    if (mode === "upper") out = sel.toUpperCase();
                    else if (mode === "lower") out = sel.toLowerCase();
                    else if (mode === "title")
                      out = sel.toLowerCase().replace(/(^|\s)(\S)/g, (_m, sp, ch) => sp + ch.toUpperCase());
                    else if (mode === "sentence")
                      out = sel.toLowerCase().replace(/(^|[.!?]\s+)(\S)/g, (_m, p1, p2) => p1 + p2.toUpperCase());
                    editor.chain().focus().deleteSelection().insertContent(out).run();
                  }}
                  title="Chuyển đổi HOA / thường"
                >
                  <option value="">Aa</option>
                  <option value="upper">{lang === "en" ? "UPPERCASE" : "IN HOA"}</option>
                  <option value="lower">{lang === "en" ? "lowercase" : "chữ thường"}</option>
                  <option value="title">{lang === "en" ? "Title Case" : "Viết Hoa Từ"}</option>
                  <option value="sentence">{lang === "en" ? "Sentence case" : "Đầu câu"}</option>
                </select>
              </div>
              <div className="ribbon-row">
                <button type="button" className={`btn btn-icon ribbon-icon-sm ${editor.isActive("bold") ? "active" : ""}`} onClick={() => editor.chain().focus().toggleBold().run()} title="In đậm (Ctrl+B)"><Bold size={13} /></button>
                <button type="button" className={`btn btn-icon ribbon-icon-sm ${editor.isActive("italic") ? "active" : ""}`} onClick={() => editor.chain().focus().toggleItalic().run()} title="In nghiêng (Ctrl+I)"><Italic size={13} /></button>
                <button type="button" className={`btn btn-icon ribbon-icon-sm ${editor.isActive("underline") ? "active" : ""}`} onClick={() => editor.chain().focus().toggleUnderline().run()} title="Gạch chân (Ctrl+U)"><Underline size={13} /></button>
                <button type="button" className={`btn btn-icon ribbon-icon-sm ${editor.isActive("strike") ? "active" : ""}`} onClick={() => editor.chain().focus().toggleStrike().run()} title="Gạch ngang"><Strikethrough size={13} /></button>
                <button type="button" className={`btn btn-icon ribbon-icon-sm ${editor.isActive("subscript") ? "active" : ""}`} onClick={() => editor.chain().focus().toggleSubscript().run()} title="Chỉ số dưới"><SubIcon size={13} /></button>
                <button type="button" className={`btn btn-icon ribbon-icon-sm ${editor.isActive("superscript") ? "active" : ""}`} onClick={() => editor.chain().focus().toggleSuperscript().run()} title="Chỉ số trên"><SupIcon size={13} /></button>
                <label className="btn btn-icon ribbon-icon-sm" title="Màu chữ" style={{ position: "relative" }}>
                  <span style={{ fontWeight: 800, fontSize: 12, borderBottom: "2.5px solid #dc2626", lineHeight: 1 }}>A</span>
                  <input type="color" defaultValue="#dc2626" onChange={(e) => editor.chain().focus().setColor(e.target.value).run()} style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer" }} />
                </label>
                <button type="button" className={`btn btn-icon ribbon-icon-sm ${editor.isActive("highlight") ? "active" : ""}`} onClick={() => editor.chain().focus().toggleHighlight({ color: "#fef08a" }).run()} title="Tô nền nổi bật (Highlight)"><Highlighter size={13} /></button>
                <select
                  className="input-field"
                  style={{ padding: "2px 4px", height: 27, width: 78, fontSize: 11.5 }}
                  defaultValue=""
                  onChange={(e) => {
                    const v = e.target.value;
                    editor.chain().focus().setLetterSpacing(v === "normal" ? null : v).run();
                    e.target.value = "";
                  }}
                  title="Giãn chữ (Letter Spacing)"
                >
                  <option value="">{lang === "en" ? "Spacing" : "Giãn chữ"}</option>
                  <option value="normal">{lang === "en" ? "Normal" : "Mặc định"}</option>
                  <option value="0.5px">{lang === "en" ? "Loose" : "Rộng nhẹ"}</option>
                  <option value="1.5px">{lang === "en" ? "Wide" : "Rộng"}</option>
                  <option value="3px">{lang === "en" ? "Title" : "Tiêu đề"}</option>
                </select>
              </div>
            </div>
            <div className="ribbon-group-label">{t.grpFont}</div>
          </div>

          {/* Group 3: Đoạn văn */}
          <div className="ribbon-group">
            <div className="ribbon-group-content">
              <div className="ribbon-row">
                <button type="button" className={`btn btn-icon ribbon-icon-sm ${editor.isActive({ textAlign: "left" }) ? "active" : ""}`} onClick={() => editor.chain().focus().setTextAlign("left").run()} title="Căn trái"><AlignLeft size={14} /></button>
                <button type="button" className={`btn btn-icon ribbon-icon-sm ${editor.isActive({ textAlign: "center" }) ? "active" : ""}`} onClick={() => editor.chain().focus().setTextAlign("center").run()} title="Căn giữa"><AlignCenter size={14} /></button>
                <button type="button" className={`btn btn-icon ribbon-icon-sm ${editor.isActive({ textAlign: "right" }) ? "active" : ""}`} onClick={() => editor.chain().focus().setTextAlign("right").run()} title="Căn phải"><AlignRight size={14} /></button>
                <button type="button" className={`btn btn-icon ribbon-icon-sm ${editor.isActive({ textAlign: "justify" }) ? "active" : ""}`} onClick={() => editor.chain().focus().setTextAlign("justify").run()} title="Căn đều 2 bên"><AlignJustify size={14} /></button>
                <button type="button" className={`btn btn-icon ribbon-icon-sm ${editor.isActive("bulletList") ? "active" : ""}`} onClick={() => editor.chain().focus().toggleBulletList().run()} title="Danh sách chấm"><List size={14} /></button>
                <button type="button" className={`btn btn-icon ribbon-icon-sm ${editor.isActive("orderedList") ? "active" : ""}`} onClick={() => editor.chain().focus().toggleOrderedList().run()} title="Danh sách số"><ListOrdered size={14} /></button>
                <button type="button" className={`btn btn-icon ribbon-icon-sm ${editor.isActive("taskList") ? "active" : ""}`} onClick={() => editor.chain().focus().toggleTaskList().run()} title="Checklist"><CheckSquare size={14} /></button>
              </div>
              <div className="ribbon-row">
                <select
                  className="input-field"
                  style={{ padding: "2px 4px", height: 27, width: 70, fontSize: 11.5 }}
                  defaultValue="1.68"
                  onChange={(e) => editor.chain().focus().setLineHeight(e.target.value).run()}
                  title="Giãn dòng"
                >
                  <option value="1.0">{lang === "en" ? "Line 1.0" : "Dòng 1.0"}</option>
                  <option value="1.15">{lang === "en" ? "Line 1.15" : "Dòng 1.15"}</option>
                  <option value="1.5">{lang === "en" ? "Line 1.5" : "Dòng 1.5"}</option>
                  <option value="1.68">{lang === "en" ? "Default" : "Chuẩn"}</option>
                  <option value="2.0">{lang === "en" ? "Line 2.0" : "Dòng 2.0"}</option>
                </select>
                <select
                  className="input-field"
                  style={{ padding: "2px 4px", height: 27, width: 82, fontSize: 11.5 }}
                  defaultValue=""
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === "0") editor.chain().focus().setParagraphSpacing("0pt", "0pt").run();
                    else if (v === "6") editor.chain().focus().setParagraphSpacing("0pt", "6pt").run();
                    else if (v === "12") editor.chain().focus().setParagraphSpacing("6pt", "12pt").run();
                    else if (v === "18") editor.chain().focus().setParagraphSpacing("10pt", "18pt").run();
                    e.target.value = "";
                  }}
                  title="Giãn khoảng cách đoạn"
                >
                  <option value="">{lang === "en" ? "Para gap" : "Giãn đoạn"}</option>
                  <option value="0">{lang === "en" ? "Tight (0pt)" : "Khít (0pt)"}</option>
                  <option value="6">{lang === "en" ? "Normal (6pt)" : "Chuẩn (6pt)"}</option>
                  <option value="12">{lang === "en" ? "Relaxed (12pt)" : "Thoáng (12pt)"}</option>
                  <option value="18">{lang === "en" ? "Wide (18pt)" : "Rộng (18pt)"}</option>
                </select>
                <button type="button" className="btn btn-icon ribbon-icon-sm" onClick={() => editor.chain().focus().outdent().run()} title={lang === "en" ? "Outdent (Shift+Tab)" : "Giảm thụt lề (Shift+Tab)"}><IndentDecrease size={14} /></button>
                <button type="button" className="btn btn-icon ribbon-icon-sm" onClick={() => editor.chain().focus().indent().run()} title={lang === "en" ? "Indent (Tab)" : "Tăng thụt lề (Tab)"}><IndentIncrease size={14} /></button>
                <button type="button" className="btn ribbon-btn-sm" onClick={insertTabStop} title={lang === "en" ? "Insert Tab stop (Tab)" : "Chèn nút Tab / thụt lề (Tab)"}>Tab ⇥</button>
                <button type="button" className="btn ribbon-btn-sm" onClick={() => editor.chain().focus().toggleFirstLineIndent().run()} title="Thụt dòng đầu đoạn 1.27cm (chuẩn NĐ30)">1.27cm</button>
              </div>
            </div>
            <div className="ribbon-group-label">{t.grpParagraph}</div>
          </div>

          {/* Group 4: Kiểu & Phong cách */}
          <div className="ribbon-group">
            <div className="ribbon-group-content">
              <div className="ribbon-row">
                <select
                  className="input-field"
                  style={{ padding: "2px 6px", height: 27, width: 108, fontSize: 12 }}
                  value={headingValue}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (v === 0) editor.chain().focus().setParagraph().run();
                    else editor.chain().focus().toggleHeading({ level: v as 1 | 2 | 3 }).run();
                  }}
                  title="Kiểu đoạn / Tiêu đề"
                >
                  <option value="0">{lang === "en" ? "Normal text" : "Đoạn thường"}</option>
                  <option value="1">{lang === "en" ? "Heading 1" : "Tiêu đề 1"}</option>
                  <option value="2">{lang === "en" ? "Heading 2" : "Tiêu đề 2"}</option>
                  <option value="3">{lang === "en" ? "Heading 3" : "Tiêu đề 3"}</option>
                </select>
                <button type="button" className="btn ribbon-btn-sm" onClick={() => editor.chain().focus().toggleDropCap().run()} title="Chữ cái lớn đầu đoạn (Drop Cap)">
                  DropCap
                </button>
              </div>
              <div className="ribbon-row">
                <button type="button" className="btn btn-primary ribbon-btn-sm" onClick={onOpenStylePresets}>
                  {t.stylePresetsBtn}
                </button>
                <button type="button" className="btn ribbon-btn-sm" onClick={applyNd30Standard} title={lang === "en" ? "Apply VN Decree 30 Standard (Times New Roman 13pt, A4, 30/15/20/20mm, Top-center page #)" : "Áp chuẩn Nghị định 30 (Times New Roman 13pt, lề 30/15/20/20mm, số trang giữa lề trên ẩn trang 1)"}>
                  NĐ30
                </button>
                <button type="button" className="btn ribbon-btn-sm" onClick={onCheckNd30} title={lang === "en" ? "Audit & auto-fix NĐ30 formatting compliance" : "Kiểm tra & tự chuẩn hóa thể thức NĐ30"}>
                  ✓ {lang === "en" ? "Audit NĐ30" : "Rà NĐ30"}
                </button>
                <button type="button" className={`btn btn-icon ribbon-icon-sm ${showInvisibles ? "active" : ""}`} onClick={onToggleInvisibles} title={lang === "en" ? "Show/Hide formatting marks (¶)" : "Hiện/Ẩn ký tự định dạng (¶)"}>
                  ¶
                </button>
              </div>
            </div>
            <div className="ribbon-group-label">{t.grpStyles}</div>
          </div>
        </div>
      )}

      {!collapsed && tab === "insert" && (
        <div className="ribbon-body">
          <div className="ribbon-group">
            <div className="ribbon-group-content">
              <div className="ribbon-row" ref={tablePickerRef}>
                <button
                  ref={tableBtnRef}
                  type="button"
                  className={`btn ribbon-btn-sm ${tablePickerOpen ? "btn-primary" : ""}`}
                  style={{ width: "100%" }}
                  onClick={() => {
                    if (!tablePickerOpen && tableBtnRef.current) {
                      const rect = tableBtnRef.current.getBoundingClientRect();
                      setTableAnchor({ top: rect.bottom + 6, left: Math.min(rect.left, window.innerWidth - 295) });
                    }
                    setTablePickerOpen((v) => !v);
                  }}
                  title={lang === "en" ? "Insert Table (hover grid or custom rows × cols)" : "Chèn bảng tùy chọn số hàng × cột (tối đa 100×25)"}
                >
                  <Table size={13} /> {lang === "en" ? "Insert Table ▾" : "Chèn Bảng ▾"}
                </button>
                {tablePickerOpen && (
                  <div
                    style={{
                      position: "fixed",
                      top: tableAnchor.top,
                      left: tableAnchor.left,
                      padding: 14,
                      background: "var(--bg-surface)",
                      border: "1px solid var(--border)",
                      borderRadius: 12,
                      boxShadow: "0 18px 44px rgba(15, 23, 42, 0.28)",
                      zIndex: 1500,
                      width: 280,
                      display: "flex",
                      flexDirection: "column",
                      gap: 10,
                    }}
                  >
                    <div style={{ fontSize: 12.5, fontWeight: 700, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ color: "var(--accent)" }}>
                        {lang === "en" ? `Table ${hoverTable.r} × ${hoverTable.c}` : `Bảng ${hoverTable.r} hàng × ${hoverTable.c} cột`}
                      </span>
                      <span style={{ fontSize: 11, color: "var(--text-muted)" }}>{lang === "en" ? "Click to insert" : "Bấm để chèn"}</span>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(10, 22px)", gap: 3, justifyContent: "center" }}>
                      {Array.from({ length: 10 }, (_, ri) =>
                        Array.from({ length: 10 }, (_, ci) => {
                          const active = ri < hoverTable.r && ci < hoverTable.c;
                          return (
                            <div
                              key={`${ri}-${ci}`}
                              onMouseEnter={() => { setHoverTable({ r: ri + 1, c: ci + 1 }); setCustomRows(ri + 1); setCustomCols(ci + 1); }}
                              onClick={() => insertCustomTable(ri + 1, ci + 1)}
                              style={{
                                width: 22,
                                height: 22,
                                borderRadius: 3,
                                border: active ? "1.5px solid var(--accent)" : "1px solid var(--border)",
                                background: active ? "rgba(37, 99, 235, 0.22)" : "var(--bg-surface-2)",
                                cursor: "pointer",
                              }}
                            />
                          );
                        })
                      )}
                    </div>
                    <div style={{ borderTop: "1px solid var(--border)", paddingTop: 9, display: "flex", flexDirection: "column", gap: 7 }}>
                      <div style={{ fontSize: 11.5, fontWeight: 600, color: "var(--text-secondary)" }}>
                        {lang === "en" ? "Custom size (up to 100×25):" : "Hoặc nhập số hàng × cột bất kỳ (tới 100×25):"}
                      </div>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                        <label style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12 }}>
                          {lang === "en" ? "Rows:" : "Hàng:"}
                          <input type="number" min={1} max={100} className="input-field" style={{ width: 62, height: 28, fontSize: 12.5 }} value={customRows} onChange={(e) => setCustomRows(Number(e.target.value) || 1)} />
                        </label>
                        <label style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12 }}>
                          {lang === "en" ? "Cols:" : "Cột:"}
                          <input type="number" min={1} max={25} className="input-field" style={{ width: 62, height: 28, fontSize: 12.5 }} value={customCols} onChange={(e) => setCustomCols(Number(e.target.value) || 1)} />
                        </label>
                      </div>
                      <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, cursor: "pointer" }}>
                        <input type="checkbox" checked={tableHeaderRow} onChange={(e) => setTableHeaderRow(e.target.checked)} />
                        {lang === "en" ? "Include header row" : "Có hàng tiêu đề in đậm (Header)"}
                      </label>
                      <button type="button" className="btn btn-primary" style={{ justifyContent: "center", height: 30, fontSize: 12.5 }} onClick={() => insertCustomTable(customRows, customCols)}>
                        <Table size={14} /> {lang === "en" ? `Insert ${customRows}×${customCols} Table` : `Chèn bảng ${customRows} × ${customCols}`}
                      </button>
                    </div>
                  </div>
                )}
              </div>
              <div className="ribbon-row">
                <button type="button" className="btn btn-primary ribbon-btn-sm" style={{ width: "100%" }} onClick={onInsertImage}>
                  <ImagePlus size={13} /> {t.insertImage}
                </button>
              </div>
            </div>
            <div className="ribbon-group-label">{t.grpTablesMedia}</div>
          </div>

          <div className="ribbon-group">
            <div className="ribbon-group-content">
              <div className="ribbon-row">
                <button type="button" className="btn ribbon-btn-sm" onClick={insertVnQuocHieu} title={lang === "en" ? "Insert 2-col borderless VN Decree 30 Header" : "Chèn Quốc hiệu & Tiêu ngữ 2 cột không viền chuẩn NĐ30"}>
                  🇻🇳 {lang === "en" ? "NĐ30 Header" : "Quốc hiệu NĐ30"}
                </button>
                <button type="button" className="btn ribbon-btn-sm" onClick={() => insertSignBlock("KT.")} title={lang === "en" ? "Insert Recipients (11pt) + KT. Signature Block" : "Chèn khối Nơi nhận (11pt) + Ký thay (KT.) không viền"}>
                  ✍️ {lang === "en" ? "Recipients + KT." : "Nơi nhận + KT."}
                </button>
                <button type="button" className="btn ribbon-btn-sm" onClick={() => insertSignBlock("TM.")} title="Chèn khối Nơi nhận + Thay mặt (TM.)">
                  TM.
                </button>
                <button type="button" className="btn ribbon-btn-sm" onClick={() => insertSignBlock("TL.")} title="Chèn khối Nơi nhận + Thừa lệnh (TL.)">
                  TL.
                </button>
              </div>
              <div className="ribbon-row">
                <button type="button" className="btn ribbon-btn-sm" onClick={insertMultilevelOutline} title={lang === "en" ? "Insert multilevel outline (I. → 1. → a))" : "Chèn khung đề mục đa cấp hành chính (I. → 1. → a))"}>
                  I→1→a)
                </button>
                <button type="button" className="btn ribbon-btn-sm" onClick={() => editor.chain().focus().insertContent("……………………………………………").run()} title={lang === "en" ? "Insert fill-in dotted line" : "Chèn dòng chấm điền tay (……)"}>
                  ……
                </button>
                <select
                  className="input-field"
                  style={{ padding: "1px 4px", height: 26, fontSize: 11, width: 80 }}
                  defaultValue=""
                  onChange={(e) => {
                    const v = e.target.value;
                    e.target.value = "";
                    if (!v) return;
                    editor.chain().focus().insertContent(`<p style="text-align: right"><span style="color: #dc2626"><strong>[${v}]</strong></span></p>`).run();
                  }}
                  title="Chèn dấu Độ khẩn / Độ mật"
                >
                  <option value="">{lang === "en" ? "Stamp" : "Khẩn/Mật"}</option>
                  <option value="HỎA TỐC">HỎA TỐC</option>
                  <option value="THƯỢNG KHẨN">THƯỢNG KHẨN</option>
                  <option value="KHẨN">KHẨN</option>
                  <option value="MẬT">MẬT</option>
                  <option value="TỐI MẬT">TỐI MẬT</option>
                </select>
                <button type="button" className="btn ribbon-btn-sm" onClick={() => insertVnDate(true)} title={lang === "en" ? "Insert formal date" : "Chèn ngày tháng năm bằng chữ"}>
                  <CalendarDays size={13} /> {lang === "en" ? "Date" : "Ngày"}
                </button>
                <button type="button" className="btn ribbon-btn-sm" onClick={onOpenNumToWords} title={lang === "en" ? "Convert number to Vietnamese words (select a number or enter one)" : "Đổi số thành chữ Tiếng Việt (bôi đen số hoặc nhập mới)"}>
                  123→Chữ
                </button>
              </div>
            </div>
            <div className="ribbon-group-label">{lang === "en" ? "Civil Service Blocks" : "Hành chính NĐ30"}</div>
          </div>

          <div className="ribbon-group">
            <div className="ribbon-group-content">
              <div className="ribbon-row">
                <button type="button" className="btn ribbon-btn-sm" onClick={onOpenSignature}>
                  <PenTool size={13} /> {t.signatureStamp}
                </button>
                <button type="button" className="btn ribbon-btn-sm" onClick={onOpenMathDiagram}>
                  <Sigma size={13} /> {t.mathDiagram}
                </button>
              </div>
              <div className="ribbon-row">
                <button
                  type="button"
                  className="btn ribbon-btn-sm"
                  style={{ width: "100%" }}
                  onClick={() =>
                    editor
                      .chain()
                      .focus()
                      .insertContent(
                        '<blockquote><p><strong>📌 HỘP VĂN BẢN (TEXT BOX)</strong></p><p>Nhập nội dung nổi bật tại đây...</p></blockquote><p></p>'
                      )
                      .run()
                  }
                >
                  {t.textBox}
                </button>
              </div>
            </div>
            <div className="ribbon-group-label">{t.grpAdvanced}</div>
          </div>

          <div className="ribbon-group">
            <div className="ribbon-group-content">
              <div className="ribbon-row">
                <button type="button" className="btn ribbon-btn-sm" onClick={onInsertToc}>
                  <BookOpen size={13} /> {t.tocAuto}
                </button>
                <button type="button" className="btn ribbon-btn-sm" onClick={onInsertFootnote}>
                  <SupIcon size={13} /> {t.footnote}
                </button>
              </div>
              <div className="ribbon-row">
                <button type="button" className="btn ribbon-btn-sm" onClick={handleInsertLink}>
                  <Link2 size={13} /> {t.hyperlink}
                </button>
                <button type="button" className="btn ribbon-btn-sm" onClick={() => editor.chain().focus().insertPageBreak().run()}>
                  {t.pageBreak}
                </button>
              </div>
            </div>
            <div className="ribbon-group-label">{t.grpRefPage}</div>
          </div>

          <div className="ribbon-group">
            <div className="ribbon-group-content">
              <div className="ribbon-row">
                <button type="button" className="btn ribbon-btn-sm" onClick={() => editor.chain().focus().toggleBlockquote().run()}>
                  <Quote size={13} /> {t.quote}
                </button>
                <button type="button" className="btn ribbon-btn-sm" onClick={() => editor.chain().focus().setHorizontalRule().run()}>
                  <Minus size={13} /> {t.hrLine}
                </button>
              </div>
              <div className="ribbon-row" ref={symbolsRef}>
                <button
                  ref={symbolsBtnRef}
                  type="button"
                  className={`btn ribbon-btn-sm ${symbolsOpen ? "btn-primary" : ""}`}
                  style={{ width: "100%" }}
                  onClick={() => {
                    if (!symbolsOpen && symbolsBtnRef.current) {
                      const rect = symbolsBtnRef.current.getBoundingClientRect();
                      setSymbolsAnchor({ top: rect.bottom + 6, left: Math.min(rect.left, window.innerWidth - 295) });
                    }
                    setSymbolsOpen((v) => !v);
                  }}
                >
                  {t.specialChars}
                </button>
                {symbolsOpen && (
                  <div
                    style={{
                      position: "fixed",
                      top: symbolsAnchor.top,
                      left: symbolsAnchor.left,
                      padding: 10,
                      background: "var(--bg-surface)",
                      border: "1px solid var(--border)",
                      borderRadius: 10,
                      boxShadow: "0 14px 36px rgba(15, 23, 42, 0.25)",
                      display: "grid",
                      gridTemplateColumns: "repeat(8, 30px)",
                      gap: 4,
                      zIndex: 1500,
                    }}
                  >
                    {SPECIAL_CHARS.map((sym) => (
                      <button
                        key={sym}
                        type="button"
                        className="btn btn-icon"
                        style={{ width: 30, height: 30, minWidth: 30, fontSize: 15 }}
                        onClick={() => {
                          editor.chain().focus().insertContent(sym).run();
                          setSymbolsOpen(false);
                        }}
                      >
                        {sym}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="ribbon-group-label">{t.grpSymbols}</div>
          </div>
        </div>
      )}

      {!collapsed && tab === "layout" && (
        <div className="ribbon-body">
          <div className="ribbon-group">
            <div className="ribbon-group-content">
              <div className="ribbon-row">
                <select
                  className="input-field"
                  style={{ padding: "2px 6px", height: 27, fontSize: 12 }}
                  value={pageSetup.paper_size}
                  onChange={(e) => onPageSetupChange({ ...pageSetup, paper_size: e.target.value as PageSetup["paper_size"] })}
                  title="Khổ giấy"
                >
                  <option value="A4">{lang === "en" ? "A4 Paper" : "Khổ A4"}</option>
                  <option value="A5">{lang === "en" ? "A5 Paper" : "Khổ A5"}</option>
                  <option value="Letter">Letter</option>
                </select>
                <select
                  className="input-field"
                  style={{ padding: "2px 6px", height: 27, fontSize: 12 }}
                  value={pageSetup.orientation}
                  onChange={(e) => onPageSetupChange({ ...pageSetup, orientation: e.target.value as PageSetup["orientation"] })}
                  title="Orientation"
                >
                  <option value="portrait">{lang === "en" ? "Portrait" : "Giấy Dọc"}</option>
                  <option value="landscape">{lang === "en" ? "Landscape" : "Giấy Ngang"}</option>
                </select>
              </div>
              <div className="ribbon-row">
                <select
                  className="input-field"
                  style={{ padding: "2px 6px", height: 27, fontSize: 12 }}
                  value={
                    pageSetup.margin_left_mm === 30 && pageSetup.margin_right_mm === 15
                      ? "nd30"
                      : String(pageSetup.margin_left_mm)
                  }
                  onChange={(e) => {
                    if (e.target.value === "nd30") {
                      onPageSetupChange({ ...pageSetup, margin_top_mm: 20, margin_bottom_mm: 20, margin_left_mm: 30, margin_right_mm: 15 });
                    } else {
                      const mm = Number(e.target.value);
                      onPageSetupChange({ ...pageSetup, margin_top_mm: mm, margin_right_mm: mm, margin_bottom_mm: mm, margin_left_mm: mm });
                    }
                  }}
                  title={lang === "en" ? "Page Margins" : "Căn lề trang"}
                >
                  <option value="nd30">{lang === "en" ? "VN Decree 30 (30/15/20mm)" : "Chuẩn NĐ30 (30/15/20mm)"}</option>
                  <option value="12">{lang === "en" ? "Narrow (12mm)" : "Lề hẹp (12mm)"}</option>
                  <option value="20">{lang === "en" ? "Normal (20mm)" : "Lề chuẩn (20mm)"}</option>
                  <option value="30">{lang === "en" ? "Wide (30mm)" : "Lề rộng (30mm)"}</option>
                  {!["12", "20", "30"].includes(String(pageSetup.margin_left_mm)) && !(pageSetup.margin_left_mm === 30 && pageSetup.margin_right_mm === 15) && (
                    <option value={String(pageSetup.margin_left_mm)}>{lang === "en" ? `Custom (${pageSetup.margin_left_mm}mm)` : `Tùy chỉnh (${pageSetup.margin_left_mm}mm)`}</option>
                  )}
                </select>
                <button type="button" className={`btn ribbon-btn-sm ${showRuler ? "active" : ""}`} onClick={onToggleRuler}>
                  <RulerIcon size={13} /> {t.ruler}
                </button>
              </div>
            </div>
            <div className="ribbon-group-label">{t.grpPageSetup}</div>
          </div>

          {/* Detailed 4-side Margins in mm */}
          <div className="ribbon-group">
            <div className="ribbon-group-content">
              <div className="ribbon-row" style={{ fontSize: 11 }}>
                <label style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
                  {lang === "en" ? "T:" : "Trên:"}
                  <input type="number" min={5} max={60} className="input-field" style={{ width: 44, height: 25, fontSize: 11, padding: "0 3px" }} value={pageSetup.margin_top_mm} onChange={(e) => onPageSetupChange({ ...pageSetup, margin_top_mm: Math.max(5, Math.min(60, Number(e.target.value) || 20)) })} />
                </label>
                <label style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
                  {lang === "en" ? "B:" : "Dưới:"}
                  <input type="number" min={5} max={60} className="input-field" style={{ width: 44, height: 25, fontSize: 11, padding: "0 3px" }} value={pageSetup.margin_bottom_mm} onChange={(e) => onPageSetupChange({ ...pageSetup, margin_bottom_mm: Math.max(5, Math.min(60, Number(e.target.value) || 20)) })} />
                </label>
              </div>
              <div className="ribbon-row" style={{ fontSize: 11 }}>
                <label style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
                  {lang === "en" ? "L:" : "Trái:"}
                  <input type="number" min={5} max={60} className="input-field" style={{ width: 44, height: 25, fontSize: 11, padding: "0 3px" }} value={pageSetup.margin_left_mm} onChange={(e) => onPageSetupChange({ ...pageSetup, margin_left_mm: Math.max(5, Math.min(60, Number(e.target.value) || 30)) })} />
                </label>
                <label style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
                  {lang === "en" ? "R:" : "Phải:"}
                  <input type="number" min={5} max={60} className="input-field" style={{ width: 44, height: 25, fontSize: 11, padding: "0 3px" }} value={pageSetup.margin_right_mm} onChange={(e) => onPageSetupChange({ ...pageSetup, margin_right_mm: Math.max(5, Math.min(60, Number(e.target.value) || 15)) })} />
                </label>
              </div>
            </div>
            <div className="ribbon-group-label">{lang === "en" ? "Margins (mm)" : "Căn lề (mm)"}</div>
          </div>

          <div className="ribbon-group">
            <div className="ribbon-group-content">
              <div className="ribbon-row">
                <input
                  className="input-field"
                  style={{ width: 130, height: 27, fontSize: 12 }}
                  placeholder="Đầu trang (Header)..."
                  value={pageSetup.header_text}
                  onChange={(e) => onPageSetupChange({ ...pageSetup, header_text: e.target.value })}
                />
                <label style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11.5 }}>
                  <input
                    type="checkbox"
                    checked={pageSetup.show_page_numbers}
                    onChange={(e) => onPageSetupChange({ ...pageSetup, show_page_numbers: e.target.checked })}
                  />
                  {t.pageNumbers}
                </label>
                <label style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11.5 }} title="Ẩn số trang ở trang 1 (đánh từ trang 2 — chuẩn NĐ30)">
                  <input
                    type="checkbox"
                    checked={Boolean(pageSetup.hide_first_page_number)}
                    onChange={(e) => onPageSetupChange({ ...pageSetup, hide_first_page_number: e.target.checked })}
                  />
                  {lang === "en" ? "Hide p.1" : "Ẩn trang 1"}
                </label>
              </div>
              <div className="ribbon-row">
                <input
                  className="input-field"
                  style={{ width: 140, height: 27, fontSize: 12 }}
                  placeholder="Chân trang (Footer)..."
                  value={pageSetup.footer_text}
                  onChange={(e) => onPageSetupChange({ ...pageSetup, footer_text: e.target.value })}
                />
                <select
                  className="input-field"
                  style={{ height: 27, fontSize: 11.5, padding: "0 4px" }}
                  value={pageSetup.page_number_position ?? "bottom-center"}
                  onChange={(e) => onPageSetupChange({ ...pageSetup, page_number_position: e.target.value as PageSetup["page_number_position"] })}
                  title="Vị trí đánh số trang (NĐ30 dùng Giữa lề trên)"
                >
                  <option value="top-center">{lang === "en" ? "Top Center (NĐ30)" : "Giữa lề trên (NĐ30)"}</option>
                  <option value="bottom-center">{lang === "en" ? "Bottom Center" : "Giữa lề dưới"}</option>
                  <option value="bottom-right">{lang === "en" ? "Bottom Right" : "Phải lề dưới"}</option>
                </select>
              </div>
            </div>
            <div className="ribbon-group-label">{t.grpHeaderFooter}</div>
          </div>

          <div className="ribbon-group">
            <div className="ribbon-group-content">
              <div className="ribbon-row">
                <select
                  className="input-field"
                  style={{ padding: "2px 6px", height: 27, fontSize: 12 }}
                  value={pageSetup.columns ?? 1}
                  onChange={(e) => onPageSetupChange({ ...pageSetup, columns: Number(e.target.value) as 1 | 2 | 3 })}
                  title="Chia cột báo chí"
                >
                  <option value={1}>{lang === "en" ? "1 Column" : "1 cột"}</option>
                  <option value={2}>{lang === "en" ? "2 Columns" : "2 cột"}</option>
                  <option value={3}>{lang === "en" ? "3 Columns" : "3 cột"}</option>
                </select>
                <select
                  className="input-field"
                  style={{ padding: "2px 6px", height: 27, fontSize: 12 }}
                  value={pageSetup.page_border ?? "none"}
                  onChange={(e) => onPageSetupChange({ ...pageSetup, page_border: e.target.value as PageSetup["page_border"] })}
                  title="Page Border"
                >
                  <option value="none">{lang === "en" ? "No Border" : "Không viền"}</option>
                  <option value="single">{lang === "en" ? "Single" : "Viền đơn"}</option>
                  <option value="double">{lang === "en" ? "Double" : "Viền đôi"}</option>
                  <option value="dashed">{lang === "en" ? "Dashed" : "Viền chấm"}</option>
                </select>
                <select
                  className="input-field"
                  style={{ padding: "2px 6px", height: 27, fontSize: 12 }}
                  value={pageSetup.page_bg ?? ""}
                  onChange={(e) => onPageSetupChange({ ...pageSetup, page_bg: e.target.value })}
                  title="Paper Color"
                >
                  <option value="">{lang === "en" ? "White Paper" : "Giấy trắng"}</option>
                  <option value="#fdfbf7">{lang === "en" ? "Warm Cream" : "Giấy kem"}</option>
                  <option value="#f8fafc">{lang === "en" ? "Soft Gray" : "Xám nhẹ"}</option>
                  <option value="#f0f9ff">{lang === "en" ? "Light Blue" : "Xanh dịu"}</option>
                </select>
              </div>
              <div className="ribbon-row">
                <input
                  className="input-field"
                  style={{ flex: 1, height: 27, fontSize: 12 }}
                  placeholder="Chữ mờ Watermark (vd: BẢN NHÁP, MẬT)..."
                  value={pageSetup.watermark ?? ""}
                  onChange={(e) => onPageSetupChange({ ...pageSetup, watermark: e.target.value })}
                />
              </div>
            </div>
            <div className="ribbon-group-label">{t.grpColumnsDecor}</div>
          </div>

          <div className="ribbon-group">
            <div className="ribbon-group-content">
              <button type="button" className="btn btn-primary ribbon-btn-sm" onClick={onOpenStylePresets}>
                {t.stylePresetsBtn}
              </button>
              <button type="button" className="btn ribbon-btn-sm" onClick={onOpenTemplates}>
                <LayoutTemplate size={13} /> {t.vnTemplates}
              </button>
              <button
                type="button"
                className="btn ribbon-btn-sm"
                onClick={() => {
                  updateUiTypo({ fontFamily: "Segoe UI", fontSizePx: 13.5 });
                  onResetDefaults();
                }}
                title={lang === "en" ? "Reset document font, margins, page layout & menu font to default" : "Đặt lại phông chữ, cỡ chữ Menu và bố cục trang về mặc định ban đầu"}
              >
                ↺ {lang === "en" ? "Reset Default" : "Đặt lại mặc định"}
              </button>
            </div>
            <div className="ribbon-group-label">{t.grpPresets}</div>
          </div>
        </div>
      )}

      {!collapsed && tab === "table" && (
        <div className="ribbon-body">
          <div className="ribbon-group">
            <div className="ribbon-group-content">
              <div className="ribbon-row">
                <button type="button" className="btn ribbon-btn-sm" onClick={() => editor.chain().focus().addRowBefore().run()} disabled={!isInTable}>
                  + {lang === "en" ? "Row Above" : "Thêm dòng trên"}
                </button>
                <button type="button" className="btn ribbon-btn-sm" onClick={() => editor.chain().focus().addRowAfter().run()} disabled={!isInTable}>
                  + {lang === "en" ? "Row Below" : "Thêm dòng dưới"}
                </button>
              </div>
              <div className="ribbon-row">
                <button type="button" className="btn ribbon-btn-sm" onClick={() => editor.chain().focus().addColumnBefore().run()} disabled={!isInTable}>
                  + {lang === "en" ? "Col Left" : "Thêm cột trái"}
                </button>
                <button type="button" className="btn ribbon-btn-sm" onClick={() => editor.chain().focus().addColumnAfter().run()} disabled={!isInTable}>
                  + {lang === "en" ? "Col Right" : "Thêm cột phải"}
                </button>
              </div>
            </div>
            <div className="ribbon-group-label">{lang === "en" ? "Insert Rows & Cols" : "Thêm Hàng / Cột"}</div>
          </div>

          <div className="ribbon-group">
            <div className="ribbon-group-content">
              <div className="ribbon-row">
                <button type="button" className="btn ribbon-btn-sm" style={{ color: "var(--danger)" }} onClick={() => editor.chain().focus().deleteRow().run()} disabled={!isInTable}>
                  − {lang === "en" ? "Delete Row" : "Xóa dòng"}
                </button>
                <button type="button" className="btn ribbon-btn-sm" style={{ color: "var(--danger)" }} onClick={() => editor.chain().focus().deleteColumn().run()} disabled={!isInTable}>
                  − {lang === "en" ? "Delete Col" : "Xóa cột"}
                </button>
              </div>
              <div className="ribbon-row">
                <button type="button" className="btn ribbon-btn-sm" style={{ width: "100%", color: "var(--danger)" }} onClick={() => editor.chain().focus().deleteTable().run()} disabled={!isInTable}>
                  <Trash2 size={13} /> {lang === "en" ? "Delete Entire Table" : "Xóa toàn bộ bảng"}
                </button>
              </div>
            </div>
            <div className="ribbon-group-label">{lang === "en" ? "Delete" : "Xóa"}</div>
          </div>

          <div className="ribbon-group">
            <div className="ribbon-group-content">
              <div className="ribbon-row">
                <button type="button" className="btn ribbon-btn-sm" onClick={() => editor.chain().focus().mergeCells().run()} disabled={!isInTable}>
                  {lang === "en" ? "Merge Cells" : "Gộp ô (Merge)"}
                </button>
                <button type="button" className="btn ribbon-btn-sm" onClick={() => editor.chain().focus().splitCell().run()} disabled={!isInTable}>
                  {lang === "en" ? "Split Cell" : "Tách ô (Split)"}
                </button>
              </div>
              <div className="ribbon-row">
                <button type="button" className="btn ribbon-btn-sm" style={{ width: "100%" }} onClick={() => editor.chain().focus().toggleHeaderRow().run()} disabled={!isInTable}>
                  {lang === "en" ? "Toggle Header Row" : "Bật / Tắt hàng tiêu đề"}
                </button>
              </div>
            </div>
            <div className="ribbon-group-label">{lang === "en" ? "Merge & Header" : "Gộp ô & Tiêu đề"}</div>
          </div>

          <div className="ribbon-group">
            <div className="ribbon-group-content">
              <div className="ribbon-row">
                <button
                  type="button"
                  className={`btn ribbon-btn-sm ${editor.getAttributes("table").borderless ? "btn-primary" : ""}`}
                  onClick={() => editor.chain().focus().toggleTableBorderless().run()}
                  disabled={!isInTable}
                  title="Ẩn viền bảng khi in và xuất .docx (dùng cho Quốc hiệu, Khung ký tên)"
                >
                  {lang === "en" ? "Borderless" : "Ẩn viền bảng"}
                </button>
                <button type="button" className="btn ribbon-btn-sm" onClick={() => editor.chain().focus().setCellAttribute("verticalAlign", "top").run()} disabled={!isInTable} title="Căn trên ô">⬆</button>
                <button type="button" className="btn ribbon-btn-sm" onClick={() => editor.chain().focus().setCellAttribute("verticalAlign", "middle").run()} disabled={!isInTable} title="Căn giữa dọc ô">⬌</button>
                <button type="button" className="btn ribbon-btn-sm" onClick={() => editor.chain().focus().setCellAttribute("verticalAlign", "bottom").run()} disabled={!isInTable} title="Căn dưới ô">⬇</button>
              </div>
              <div className="ribbon-row" style={{ alignItems: "center", gap: 4 }}>
                <span style={{ fontSize: 11, color: "var(--text-muted)" }}>{lang === "en" ? "Fill:" : "Nền ô:"}</span>
                {[
                  { c: "#f1f5f9", lbl: "Xám nhạt" },
                  { c: "#dbeafe", lbl: "Xanh dương" },
                  { c: "#dcfce7", lbl: "Xanh lá" },
                  { c: "#fef9c3", lbl: "Vàng nhạt" },
                ].map((sw) => (
                  <button
                    key={sw.c}
                    type="button"
                    disabled={!isInTable}
                    onClick={() => editor.chain().focus().setCellAttribute("backgroundColor", sw.c).run()}
                    title={sw.lbl}
                    style={{ width: 18, height: 18, borderRadius: 4, border: "1px solid var(--border)", background: sw.c, cursor: isInTable ? "pointer" : "not-allowed" }}
                  />
                ))}
                <button type="button" className="btn ribbon-btn-sm" style={{ padding: "0 5px", fontSize: 11 }} disabled={!isInTable} onClick={() => editor.chain().focus().setCellAttribute("backgroundColor", null).run()} title="Xóa màu nền ô">✕</button>
              </div>
            </div>
            <div className="ribbon-group-label">{lang === "en" ? "Borders & Shading" : "Viền & Màu nền"}</div>
          </div>

          {!isInTable && (
            <div style={{ display: "flex", alignItems: "center", fontSize: 12, color: "var(--text-muted)", paddingLeft: 8 }}>
              {lang === "en" ? "Place cursor inside a table to edit, or open Insert → Insert Table." : "Đặt con trỏ vào bên trong bảng để chỉnh sửa, hoặc vào tab Chèn → Chèn Bảng ▾."}
            </div>
          )}
        </div>
      )}

      {!collapsed && tab === "review" && (
        <div className="ribbon-body">
          <div className="ribbon-group">
            <div className="ribbon-group-content">
              <div className="ribbon-row">
                <button
                  type="button"
                  className="btn ribbon-btn-sm"
                  style={{ color: "#15803d" }}
                  onClick={() => editor.chain().focus().setColor("#15803d").toggleHighlight({ color: "#dcfce7" }).run()}
                >
                  {t.suggestAdd}
                </button>
                <button
                  type="button"
                  className="btn ribbon-btn-sm"
                  style={{ color: "#b91c1c" }}
                  onClick={() => editor.chain().focus().setColor("#b91c1c").toggleStrike().toggleHighlight({ color: "#fee2e2" }).run()}
                >
                  {t.suggestDel}
                </button>
              </div>
              <div className="ribbon-row">
                <button type="button" className="btn ribbon-btn-sm" onClick={onAcceptAllSuggestions}>
                  <CheckCheck size={13} /> {t.acceptAll}
                </button>
                <button type="button" className="btn ribbon-btn-sm" onClick={onRejectAllSuggestions}>
                  <XCircle size={13} /> {t.rejectAll}
                </button>
              </div>
            </div>
            <div className="ribbon-group-label">{t.grpTrackChanges}</div>
          </div>

          <div className="ribbon-group">
            <div className="ribbon-group-content">
              <button type="button" className="btn ribbon-btn-sm" onClick={onOpenMailMerge}>
                <FileSpreadsheet size={13} /> {t.mailMerge}
              </button>
              <button type="button" className={`btn ribbon-btn-sm ${hasPassword ? "btn-primary" : ""}`} onClick={onConfigurePassword}>
                <Lock size={13} /> {hasPassword ? t.passwordLocked : t.passwordLock}
              </button>
            </div>
            <div className="ribbon-group-label">{t.grpMailSecurity}</div>
          </div>

          <div className="ribbon-group">
            <div className="ribbon-group-content">
              <button type="button" className={`btn ribbon-btn-sm ${readingAloud ? "btn-primary" : ""}`} onClick={onToggleReadAloud}>
                {readingAloud ? <VolumeX size={13} /> : <Volume2 size={13} />}
                {readingAloud ? t.stopRead : t.readAloud}
              </button>
              <button type="button" className="btn ribbon-btn-sm" onClick={onToggleFocusMode}>
                <Maximize size={13} /> {t.focusMode}
              </button>
            </div>
            <div className="ribbon-group-label">{t.grpReadFocus}</div>
          </div>
        </div>
      )}
      {!collapsed && tab === "view" && (
        <div className="ribbon-body">
          {/* Group 1: Document Views */}
          <div className="ribbon-group">
            <div className="ribbon-group-content">
              <div className="ribbon-row">
                <button
                  type="button"
                  className={`btn ribbon-btn-sm ${viewMode === "print" ? "btn-primary" : ""}`}
                  onClick={() => onChangeViewMode("print")}
                  title={lang === "en" ? "Print Layout (A4 Paper)" : "Bố cục In chuẩn trang A4"}
                >
                  📄 {lang === "en" ? "Print Layout" : "Bố cục In"}
                </button>
                <button
                  type="button"
                  className={`btn ribbon-btn-sm ${viewMode === "read" ? "btn-primary" : ""}`}
                  onClick={() => onChangeViewMode(viewMode === "read" ? "print" : "read")}
                  title={lang === "en" ? "Read Mode (Esc to exit)" : "Chế độ Đọc (khóa sửa, nhấn Esc để thoát)"}
                >
                  📖 {lang === "en" ? "Read Mode" : "Chế độ Đọc"}
                </button>
              </div>
              <div className="ribbon-row">
                <button
                  type="button"
                  className={`btn ribbon-btn-sm ${viewMode === "web" ? "btn-primary" : ""}`}
                  onClick={() => onChangeViewMode("web")}
                  title={lang === "en" ? "Web Layout (Full width)" : "Bố cục Web (rộng toàn màn hình cho bảng lớn)"}
                >
                  🌐 {lang === "en" ? "Web Layout" : "Bố cục Web"}
                </button>
                <button type="button" className="btn ribbon-btn-sm" onClick={onToggleFocusMode} title="F11">
                  <Maximize size={13} /> {t.focusMode}
                </button>
              </div>
            </div>
            <div className="ribbon-group-label">{lang === "en" ? "Views" : "Chế độ Xem"}</div>
          </div>

          {/* Group 2: Show */}
          <div className="ribbon-group">
            <div className="ribbon-group-content">
              <div className="ribbon-row">
                <button type="button" className={`btn ribbon-btn-sm ${showRuler ? "active" : ""}`} onClick={onToggleRuler}>
                  <RulerIcon size={13} /> {t.ruler}
                </button>
                <button
                  type="button"
                  className={`btn ribbon-btn-sm ${pinnedRuler ? "btn-primary" : ""}`}
                  disabled={!showRuler}
                  onClick={onTogglePinnedRuler}
                  title={lang === "en" ? "Pin horizontal & vertical rulers to viewport edges" : "Ghim thước ngang & dọc sát cạnh trên/trái màn hình khi cuộn"}
                >
                  📌 {lang === "en" ? "Pin Ruler" : "Ghim thước sát cạnh"}
                </button>
                <button type="button" className={`btn ribbon-btn-sm ${outlineOpen ? "active" : ""}`} onClick={onToggleOutline}>
                  <ListTree size={13} /> {lang === "en" ? "Outline" : "Mục lục"}
                </button>
              </div>
              <div className="ribbon-row">
                <button type="button" className={`btn ribbon-btn-sm ${showInvisibles ? "active" : ""}`} onClick={onToggleInvisibles} title="Hiện/Ẩn ký tự định dạng (¶)">
                  ¶ {lang === "en" ? "Marks" : "Ký tự ẩn"}
                </button>
                <button type="button" className={`btn ribbon-btn-sm ${showPageGuides ? "active" : ""}`} onClick={onTogglePageGuides} title="Hiện vạch phân trang A4">
                  {lang === "en" ? "A4 Guides" : "Vạch A4"}
                </button>
                <button type="button" className={`btn ribbon-btn-sm ${showGridlines ? "active" : ""}`} onClick={onToggleGridlines} title="Hiện lưới ô vuông căn chữ ký, ảnh, bảng">
                  # {lang === "en" ? "Grid" : "Lưới"}
                </button>
              </div>
            </div>
            <div className="ribbon-group-label">{lang === "en" ? "Show" : "Hiển thị"}</div>
          </div>

          {/* Group 2b: Menu Typography */}
          <div className="ribbon-group">
            <div className="ribbon-group-content">
              <div className="ribbon-row">
                <select
                  className="input-field"
                  style={{ height: 27, fontSize: 11.5, padding: "0 4px", width: 112 }}
                  value={uiTypo.fontFamily}
                  onChange={(e) => updateUiTypo({ fontFamily: e.target.value })}
                  title={lang === "en" ? "Menu Font Family" : "Kiểu chữ Menu giao diện"}
                >
                  {UI_FONT_OPTIONS.map((f) => (
                    <option key={f} value={f} style={{ fontFamily: f }}>{f}</option>
                  ))}
                </select>
              </div>
              <div className="ribbon-row">
                <button
                  type="button"
                  className="btn ribbon-btn-sm"
                  onClick={() => updateUiTypo({ fontSizePx: Math.max(11, +(uiTypo.fontSizePx - 1).toFixed(1)) })}
                  title={lang === "en" ? "Smaller Menu Text" : "Thu nhỏ chữ Menu"}
                >
                  A−
                </button>
                <button
                  type="button"
                  className={`btn ribbon-btn-sm ${Math.abs(uiTypo.fontSizePx - 13.5) < 0.2 ? "active" : ""}`}
                  onClick={() => updateUiTypo({ fontSizePx: 13.5 })}
                  title={lang === "en" ? "Reset Default Menu Size (13.5px)" : "Cỡ chữ Menu mặc định (13.5px)"}
                >
                  {uiTypo.fontSizePx}px
                </button>
                <button
                  type="button"
                  className="btn ribbon-btn-sm"
                  onClick={() => updateUiTypo({ fontSizePx: Math.min(18, +(uiTypo.fontSizePx + 1).toFixed(1)) })}
                  title={lang === "en" ? "Larger Menu Text" : "Phóng to chữ Menu"}
                >
                  A+
                </button>
                <button
                  type="button"
                  className="btn ribbon-btn-sm"
                  onClick={() => {
                    updateUiTypo({ fontFamily: "Segoe UI", fontSizePx: 13.5 });
                    onResetDefaults();
                  }}
                  title={lang === "en" ? "Reset Menu font, size & layout to defaults" : "Đặt lại phông chữ Menu & bố cục mặc định"}
                >
                  ↺ {lang === "en" ? "Reset" : "Mặc định"}
                </button>
              </div>
            </div>
            <div className="ribbon-group-label">{lang === "en" ? "Menu Font" : "Chữ Menu"}</div>
          </div>

          {/* Group 3: Zoom */}
          <div className="ribbon-group">
            <div className="ribbon-group-content">
              <div className="ribbon-row">
                <button type="button" className="btn ribbon-btn-sm" onClick={() => onChangeZoom(Math.max(50, zoom - 10))} title="Thu nhỏ -10%">−</button>
                <button type="button" className={`btn ribbon-btn-sm ${zoom === 100 ? "btn-primary" : ""}`} onClick={() => onChangeZoom(100)} title="Tỷ lệ chuẩn 100%">100%</button>
                <button type="button" className="btn ribbon-btn-sm" onClick={() => onChangeZoom(Math.min(200, zoom + 10))} title="Phóng to +10%">+</button>
              </div>
              <div className="ribbon-row">
                <button type="button" className={`btn ribbon-btn-sm ${zoom === 70 ? "active" : ""}`} onClick={() => onChangeZoom(70)} title="Thu gọn thấy trọn 1 trang A4">
                  {lang === "en" ? "One Page" : "1 Trang"}
                </button>
                <button type="button" className={`btn ribbon-btn-sm ${zoom === 120 ? "active" : ""}`} onClick={() => onChangeZoom(120)} title="Phóng rộng vừa màn hình">
                  {lang === "en" ? "Page Width" : "Vừa rộng"}
                </button>
              </div>
            </div>
            <div className="ribbon-group-label">{lang === "en" ? `Zoom (${zoom}%)` : `Thu phóng (${zoom}%)`}</div>
          </div>

          {/* Group 4: Compare & Smart Panels */}
          <div className="ribbon-group">
            <div className="ribbon-group-content">
              <div className="ribbon-row">
                <button type="button" className="btn ribbon-btn-sm" onClick={onOpenDiffCompare} title="So sánh đối chiếu 2 phiên bản văn bản">
                  ⇄ {lang === "en" ? "Compare" : "So sánh"}
                </button>
                <button type="button" className="btn ribbon-btn-sm" onClick={onOpenHistory} title="Lịch sử chỉnh sửa & Phiên bản">
                  <History size={13} /> {lang === "en" ? "History" : "Lịch sử"}
                </button>
                <button type="button" className="btn ribbon-btn-sm" onClick={onToggleFind}>
                  <Search size={13} /> {lang === "en" ? "Find" : "Tìm"}
                </button>
              </div>
              <div className="ribbon-row">
                <button type="button" className={`btn ribbon-btn-sm ${rightPanel === "ai" ? "btn-primary" : ""}`} onClick={() => onToggleRightPanel("ai")}>
                  <Sparkles size={13} /> {t.quickAi}
                </button>
                <button type="button" className={`btn ribbon-btn-sm ${rightPanel === "script" ? "btn-primary" : ""}`} onClick={() => onToggleRightPanel("script")}>
                  <Code2 size={13} /> {t.quickScript}
                </button>
                <button type="button" className={`btn ribbon-btn-sm ${readingAloud ? "btn-primary" : ""}`} onClick={onToggleReadAloud}>
                  {readingAloud ? <VolumeX size={13} /> : <Volume2 size={13} />} {readingAloud ? t.stopRead : t.readAloud}
                </button>
              </div>
            </div>
            <div className="ribbon-group-label">{lang === "en" ? "Compare & Panels" : "Đối chiếu & Công cụ"}</div>
          </div>
        </div>
      )}

      {!collapsed && tab === "addons" && (
        <div className="ribbon-body">
          <div className="ribbon-group">
            <div className="ribbon-group-content">
              <div className="ribbon-row">
                <button type="button" className={`btn ribbon-btn-sm ${rightPanel === "ai" ? "btn-primary" : ""}`} onClick={() => onToggleRightPanel("ai")}>
                  <Sparkles size={13} /> {lang === "en" ? "AI Writer & Editor" : "Trợ lý AI Soạn thảo"}
                </button>
                <button type="button" className={`btn ribbon-btn-sm ${rightPanel === "script" ? "btn-primary" : ""}`} onClick={() => onToggleRightPanel("script")}>
                  <Code2 size={13} /> {lang === "en" ? "126 Scripts & Macros" : "126 Script & Macro"}
                </button>
              </div>
              <div className="ribbon-row">
                <button type="button" className={`btn ribbon-btn-sm ${voiceListening ? "btn-primary" : ""}`} onClick={onToggleVoice}>
                  {voiceListening ? <MicOff size={13} /> : <Mic size={13} />} {lang === "en" ? "AI Voice Dictation" : "Nhập giọng nói AI"}
                </button>
                <button type="button" className={`btn ribbon-btn-sm ${readingAloud ? "btn-primary" : ""}`} onClick={onToggleReadAloud}>
                  {readingAloud ? <VolumeX size={13} /> : <Volume2 size={13} />} {lang === "en" ? "Read Aloud" : "Đọc to văn bản"}
                </button>
              </div>
            </div>
            <div className="ribbon-group-label">{lang === "en" ? "AI & Automation" : "AI & Tự động hóa"}</div>
          </div>

          <div className="ribbon-group">
            <div className="ribbon-group-content">
              <div className="ribbon-row">
                <button type="button" className="btn ribbon-btn-sm" onClick={onOpenSignature}>
                  <PenTool size={13} /> {lang === "en" ? "Signature & Stamp" : "Chữ ký & Con dấu"}
                </button>
                <button type="button" className="btn ribbon-btn-sm" onClick={onOpenMathDiagram}>
                  <Sigma size={13} /> {lang === "en" ? "Math & Diagrams" : "Công thức & Sơ đồ"}
                </button>
              </div>
              <div className="ribbon-row">
                <button type="button" className="btn ribbon-btn-sm" onClick={onOpenMailMerge}>
                  <FileSpreadsheet size={13} /> {lang === "en" ? "Mail Merge (CSV → .docx)" : "Trộn thư (CSV → .docx)"}
                </button>
                <button type="button" className={`btn ribbon-btn-sm ${hasPassword ? "btn-primary" : ""}`} onClick={onConfigurePassword}>
                  <Lock size={13} /> {lang === "en" ? "AES-256 Lock" : "Khóa mật khẩu AES-256"}
                </button>
              </div>
            </div>
            <div className="ribbon-group-label">{lang === "en" ? "Office Extensions" : "Tiện ích Văn phòng"}</div>
          </div>

          <div className="ribbon-group">
            <div className="ribbon-group-content">
              <div className="ribbon-row">
                <button type="button" className="btn btn-primary ribbon-btn-sm" onClick={onCheckNd30}>
                  ✓ {lang === "en" ? "Audit NĐ30" : "Rà NĐ30"}
                </button>
                <button type="button" className="btn ribbon-btn-sm" onClick={onOpenNumToWords} title="Đổi số tiền thành chữ Tiếng Việt chuẩn kế toán">
                  123→Chữ
                </button>
              </div>
              <div className="ribbon-row">
                <button type="button" className="btn ribbon-btn-sm" onClick={onOpenTemplates}>
                  <LayoutTemplate size={13} /> {lang === "en" ? "48 Document Templates" : "48 Mẫu Văn bản & Công chức"}
                </button>
              </div>
            </div>
            <div className="ribbon-group-label">{lang === "en" ? "Civil Service Pack" : "Gói Công chức"}</div>
          </div>
        </div>
      )}

      {!collapsed && tab === "help" && (
        <div className="ribbon-body">
          <div className="ribbon-group">
            <div className="ribbon-group-content">
              <div className="ribbon-row">
                <button type="button" className="btn btn-primary ribbon-btn-sm" onClick={() => onOpenHelp("guide")}>
                  <BookOpen size={13} /> {lang === "en" ? "User Guide" : "Hướng dẫn sử dụng"}
                </button>
                <button type="button" className="btn ribbon-btn-sm" onClick={() => onOpenHelp("nd30")}>
                  🇻🇳 {lang === "en" ? "VN Decree 30 Handbook" : "Cẩm nang NĐ 30/2020"}
                </button>
              </div>
              <div className="ribbon-row">
                <button type="button" className="btn ribbon-btn-sm" onClick={() => onOpenHelp("shortcuts")}>
                  ⌨️ {lang === "en" ? "Keyboard Shortcuts" : "Bảng Phím tắt"}
                </button>
                <button type="button" className="btn ribbon-btn-sm" onClick={onCheckNd30}>
                  ✓ {lang === "en" ? "Quick NĐ30 Check" : "Kiểm tra thể thức nhanh"}
                </button>
              </div>
            </div>
            <div className="ribbon-group-label">{lang === "en" ? "Documentation & Guides" : "Tài liệu & Hướng dẫn"}</div>
          </div>

          <div className="ribbon-group">
            <div className="ribbon-group-content">
              <div className="ribbon-row">
                <button type="button" className="btn ribbon-btn-sm" onClick={() => onOpenHelp("about")}>
                  🔄 {lang === "en" ? "Check for Updates" : "Kiểm tra cập nhật"}
                </button>
                <button type="button" className="btn ribbon-btn-sm" onClick={() => onOpenHelp("about")}>
                  ℹ️ {lang === "en" ? "About MrOffice Pro" : "Giới thiệu MrOffice Pro"}
                </button>
              </div>
              <div className="ribbon-row" style={{ fontSize: 11.5, color: "var(--text-muted)", paddingLeft: 4 }}>
                {lang === "en" ? "MrOffice Pro • Developed by Nguyễn Thanh" : "MrOffice Pro • Phát triển bởi Nguyễn Thanh"}
              </div>
            </div>
            <div className="ribbon-group-label">{lang === "en" ? "Support & Updates" : "Hỗ trợ & Cập nhật"}</div>
          </div>
        </div>
      )}
    </div>
  );
}
