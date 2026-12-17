import { useEffect, useRef, useState } from "react";
import { Editor } from "@tiptap/react";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  BookOpen,
  CheckCheck,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Code2,
  Eraser,
  FileDown,
  FilePlus2,
  FileSpreadsheet,
  FolderOpen,
  Highlighter,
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
  Search,
  Sigma,
  Sparkles,
  Strikethrough,
  Subscript as SubIcon,
  Superscript as SupIcon,
  Table,
  Underline,
  Undo2,
  Volume2,
  VolumeX,
  XCircle,
} from "lucide-react";
import { PageSetup } from "../../lib/tauriApi";
import { UI_TEXT, useAppLang } from "../../lib/i18n";

type RibbonTab = "home" | "insert" | "layout" | "review";

const FONTS = [
  "Times New Roman",
  "Arial",
  "Calibri",
  "Segoe UI",
  "Cambria",
  "Georgia",
  "Tahoma",
  "Courier New",
];

const FONT_SIZES = ["8pt", "9pt", "10pt", "11pt", "12pt", "13pt", "14pt", "16pt", "18pt", "20pt", "24pt", "28pt", "36pt", "48pt"];

const SPECIAL_CHARS = [
  "±", "×", "÷", "≤", "≥", "≠", "≈", "°",
  "→", "←", "↔", "✓", "✗", "☐", "☑", "★",
  "©", "®", "™", "§", "•", "…", "₫", "€",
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
  voiceListening: boolean;
  onToggleVoice: () => void;
  showRuler: boolean;
  onToggleRuler: () => void;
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
  voiceListening,
  onToggleVoice,
  showRuler,
  onToggleRuler,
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
  const [symbolsOpen, setSymbolsOpen] = useState(false);
  const fileMenuRef = useRef<HTMLDivElement | null>(null);
  const [lang] = useAppLang();
  const t = UI_TEXT[lang];

  useEffect(() => {
    if (!fileMenuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (fileMenuRef.current && !fileMenuRef.current.contains(e.target as Node)) {
        setFileMenuOpen(false);
      }
    };
    window.addEventListener("mousedown", onOutside);
    return () => window.removeEventListener("mousedown", onOutside);
  }, [fileMenuOpen]);

  if (!editor) return null;

  const headingValue = editor.isActive("heading", { level: 1 })
    ? "1"
    : editor.isActive("heading", { level: 2 })
    ? "2"
    : editor.isActive("heading", { level: 3 })
    ? "3"
    : "0";

  const currentFont = (editor.getAttributes("textStyle").fontFamily as string) || "";
  const currentSize = (editor.getAttributes("textStyle").fontSize as string) || "12pt";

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

          {(
            [
              ["home", t.tabHome],
              ["insert", t.tabInsert],
              ["layout", t.tabLayout],
              ["review", t.tabReview],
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
          {/* Group 1: Thao tác */}
          <div className="ribbon-group">
            <div className="ribbon-group-content">
              <div className="ribbon-row">
                <button type="button" className="btn btn-icon ribbon-icon-sm" onClick={() => editor.chain().focus().undo().run()} disabled={!editor.can().undo()} title="Hoàn tác (Ctrl+Z)">
                  <Undo2 size={14} />
                </button>
                <button type="button" className="btn btn-icon ribbon-icon-sm" onClick={() => editor.chain().focus().redo().run()} disabled={!editor.can().redo()} title="Làm lại (Ctrl+Y)">
                  <Redo2 size={14} />
                </button>
              </div>
              <div className="ribbon-row">
                <button type="button" className={`btn btn-icon ribbon-icon-sm ${formatPainterActive ? "active" : ""}`} onClick={onToggleFormatPainter} title="Sao chép định dạng (Format Painter)">
                  <Paintbrush size={14} />
                </button>
                <button type="button" className="btn btn-icon ribbon-icon-sm" onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()} title="Xóa toàn bộ định dạng">
                  <Eraser size={14} />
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
                  style={{ padding: "2px 6px", height: 27, width: 132, fontSize: 12 }}
                  value={currentFont}
                  onChange={(e) => {
                    if (!e.target.value) editor.chain().focus().unsetFontFamily().run();
                    else editor.chain().focus().setFontFamily(e.target.value).run();
                  }}
                  title="Phông chữ"
                >
                  <option value="">{lang === "en" ? "Default Font" : "Mặc định"}</option>
                  {FONTS.map((f) => (
                    <option key={f} value={f}>{f}</option>
                  ))}
                </select>
                <select
                  className="input-field"
                  style={{ padding: "2px 4px", height: 27, width: 64, fontSize: 12 }}
                  value={FONT_SIZES.includes(currentSize) ? currentSize : "12pt"}
                  onChange={(e) => editor.chain().focus().setFontSize(e.target.value).run()}
                  title="Cỡ chữ"
                >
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
                <button type="button" className="btn btn-icon ribbon-icon-sm" onClick={() => editor.chain().focus().outdent().run()} title="Giảm thụt lề"><IndentDecrease size={14} /></button>
                <button type="button" className="btn btn-icon ribbon-icon-sm" onClick={() => editor.chain().focus().indent().run()} title="Tăng thụt lề"><IndentIncrease size={14} /></button>
                <button type="button" className="btn ribbon-btn-sm" onClick={() => editor.chain().focus().toggleFirstLineIndent().run()} title="Thụt dòng đầu đoạn 1.27cm (chuẩn NĐ30)">⇥ 1.27cm</button>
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
                <button type="button" className="btn btn-primary ribbon-btn-sm" style={{ width: "100%" }} onClick={onOpenStylePresets}>
                  {t.stylePresetsBtn}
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
              <div className="ribbon-row">
                <button type="button" className="btn ribbon-btn-sm" onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}>
                  <Table size={13} /> {lang === "en" ? "Table 3×3" : "Bảng 3×3"}
                </button>
                <button type="button" className="btn ribbon-btn-sm" onClick={() => editor.chain().focus().insertTable({ rows: 5, cols: 4, withHeaderRow: true }).run()}>
                  <Table size={13} /> {lang === "en" ? "Table 5×4" : "Bảng 5×4"}
                </button>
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
              <div className="ribbon-row" style={{ position: "relative" }}>
                <button type="button" className="btn ribbon-btn-sm" style={{ width: "100%" }} onClick={() => setSymbolsOpen((v) => !v)}>
                  {t.specialChars}
                </button>
                {symbolsOpen && (
                  <div
                    style={{
                      position: "absolute",
                      top: 32,
                      left: 0,
                      padding: 8,
                      background: "var(--bg-surface)",
                      border: "1px solid var(--border)",
                      borderRadius: 8,
                      boxShadow: "0 10px 26px rgba(0,0,0,0.2)",
                      display: "grid",
                      gridTemplateColumns: "repeat(8, 30px)",
                      gap: 4,
                      zIndex: 80,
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
                  value={pageSetup.margin_left_mm}
                  onChange={(e) => {
                    const mm = Number(e.target.value);
                    onPageSetupChange({ ...pageSetup, margin_top_mm: mm, margin_right_mm: mm, margin_bottom_mm: mm, margin_left_mm: mm });
                  }}
                  title="Margins"
                >
                  <option value={12}>{lang === "en" ? "Narrow (12mm)" : "Lề hẹp (12mm)"}</option>
                  <option value={20}>{lang === "en" ? "Normal (20mm)" : "Lề chuẩn (20mm)"}</option>
                  <option value={30}>{lang === "en" ? "Wide (30mm)" : "Lề rộng (30mm)"}</option>
                </select>
                <button type="button" className={`btn ribbon-btn-sm ${showRuler ? "active" : ""}`} onClick={onToggleRuler}>
                  <RulerIcon size={13} /> {t.ruler}
                </button>
              </div>
            </div>
            <div className="ribbon-group-label">{t.grpPageSetup}</div>
          </div>

          <div className="ribbon-group">
            <div className="ribbon-group-content">
              <div className="ribbon-row">
                <input
                  className="input-field"
                  style={{ width: 155, height: 27, fontSize: 12 }}
                  placeholder="Đầu trang (Header)..."
                  value={pageSetup.header_text}
                  onChange={(e) => onPageSetupChange({ ...pageSetup, header_text: e.target.value })}
                />
                <label style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12 }}>
                  <input
                    type="checkbox"
                    checked={pageSetup.show_page_numbers}
                    onChange={(e) => onPageSetupChange({ ...pageSetup, show_page_numbers: e.target.checked })}
                  />
                  {t.pageNumbers}
                </label>
              </div>
              <div className="ribbon-row">
                <input
                  className="input-field"
                  style={{ width: 230, height: 27, fontSize: 12 }}
                  placeholder="Chân trang (Footer)..."
                  value={pageSetup.footer_text}
                  onChange={(e) => onPageSetupChange({ ...pageSetup, footer_text: e.target.value })}
                />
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
            </div>
            <div className="ribbon-group-label">{t.grpPresets}</div>
          </div>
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
    </div>
  );
}
