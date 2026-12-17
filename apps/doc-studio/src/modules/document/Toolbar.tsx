import { useState } from "react";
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
  MessageSquare,
  Mic,
  MicOff,
  Minus,
  Omega,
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
  const [symbolsOpen, setSymbolsOpen] = useState(false);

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

  return (
    <div className="no-print" style={{ background: "var(--bg-surface)", borderBottom: "1px solid var(--border)", flexShrink: 0 }}>
      {/* Ribbon tab strip + quick file actions */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "4px 12px 0",
          borderBottom: "1px solid var(--border)",
          gap: 8,
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 2 }}>
          {(
            [
              ["home", "Trang đầu"],
              ["insert", "Chèn"],
              ["layout", "Bố cục trang"],
              ["review", "Soát lỗi & Nâng cao"],
            ] as Array<[RibbonTab, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              style={{
                border: "none",
                background: tab === key ? "var(--bg-app)" : "transparent",
                color: tab === key ? "var(--accent)" : "var(--text-secondary)",
                fontWeight: tab === key ? 700 : 500,
                fontSize: 12.5,
                padding: "6px 12px",
                borderTopLeftRadius: 6,
                borderTopRightRadius: 6,
                borderBottom: tab === key ? "2px solid var(--accent)" : "2px solid transparent",
                cursor: "pointer",
              }}
            >
              {label}
            </button>
          ))}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 4, paddingBottom: 4, flexWrap: "wrap" }}>
          <button type="button" className="btn" onClick={onNew} title="Tab tài liệu mới (Ctrl+N)">
            <FilePlus2 size={13} /> Mới
          </button>
          <button type="button" className="btn" onClick={onOpenTemplates} title="Tạo từ mẫu văn bản Việt Nam có sẵn">
            <LayoutTemplate size={13} /> Mẫu văn bản
          </button>
          <button type="button" className="btn" onClick={onOpen} title="Mở tài liệu (Ctrl+O)">
            <FolderOpen size={13} /> Mở
          </button>
          <button type="button" className="btn btn-primary" onClick={onSave} title="Lưu (Ctrl+S)">
            <Save size={13} /> Lưu
          </button>
          <button type="button" className="btn" onClick={onSaveAs}>
            Lưu thành...
          </button>
          <button type="button" className="btn" onClick={onExportDocx} title="Xuất ra Microsoft Word (.docx)">
            <FileDown size={13} /> Xuất Word
          </button>
          <button type="button" className="btn" onClick={onExportPdf} title="In / Xuất PDF (Ctrl+P)">
            <Printer size={13} /> Xuất PDF
          </button>
          <span className="toolbar-sep" />
          <button
            type="button"
            className={`btn ${voiceListening ? "btn-primary" : ""}`}
            style={voiceListening ? { background: "var(--danger)", borderColor: "var(--danger)" } : undefined}
            onClick={onToggleVoice}
            title="Nhập liệu giọng nói Tiếng Việt (Ctrl+Shift+S)"
          >
            {voiceListening ? <MicOff size={13} /> : <Mic size={13} />}
            {voiceListening ? "Đang nghe..." : "Giọng nói"}
          </button>
          <button
            type="button"
            className={`btn ${rightPanel === "ai" ? "btn-primary" : ""}`}
            onClick={() => onToggleRightPanel("ai")}
            title="Trợ lý AI (Help me write)"
          >
            <Sparkles size={13} /> AI
          </button>
          <button
            type="button"
            className={`btn ${rightPanel === "script" ? "btn-primary" : ""}`}
            onClick={() => onToggleRightPanel("script")}
            title="Chạy Script / Macro tự động"
          >
            <Code2 size={13} /> Script
          </button>
          <button
            type="button"
            className={`btn btn-icon ${rightPanel === "comments" ? "active" : ""}`}
            onClick={() => onToggleRightPanel("comments")}
            title="Bình luận & Lịch sử phiên bản"
          >
            <MessageSquare size={15} />
          </button>
          <button
            type="button"
            className={`btn btn-icon ${outlineOpen ? "active" : ""}`}
            onClick={onToggleOutline}
            title="Ẩn/hiện Mục lục (Outline)"
          >
            <ListTree size={15} />
          </button>
          <button type="button" className="btn btn-icon" onClick={onToggleFind} title="Tìm & thay thế (Ctrl+F)">
            <Search size={15} />
          </button>
        </div>
      </div>

      {/* Ribbon content */}
      {tab === "home" && (
        <div className="sub-toolbar" style={{ borderBottom: "none" }}>
          <button
            type="button"
            className="btn btn-icon"
            onClick={() => editor.chain().focus().undo().run()}
            disabled={!editor.can().undo()}
            title="Hoàn tác (Ctrl+Z)"
          >
            <Undo2 size={15} />
          </button>
          <button
            type="button"
            className="btn btn-icon"
            onClick={() => editor.chain().focus().redo().run()}
            disabled={!editor.can().redo()}
            title="Làm lại (Ctrl+Y)"
          >
            <Redo2 size={15} />
          </button>
          <button
            type="button"
            className={`btn btn-icon ${formatPainterActive ? "active" : ""}`}
            onClick={onToggleFormatPainter}
            title="Sao chép định dạng (Format Painter): bấm để copy kiểu chữ, rồi bôi chọn đoạn đích"
          >
            <Paintbrush size={15} />
          </button>

          <span className="toolbar-sep" />

          <select
            className="input-field"
            style={{ padding: "3px 6px", height: 30, width: 132 }}
            value={currentFont}
            onChange={(e) => {
              const v = e.target.value;
              if (!v) editor.chain().focus().unsetFontFamily().run();
              else editor.chain().focus().setFontFamily(v).run();
            }}
            title="Font chữ"
          >
            <option value="">Font mặc định</option>
            {FONTS.map((f) => (
              <option key={f} value={f} style={{ fontFamily: f }}>
                {f}
              </option>
            ))}
          </select>

          <select
            className="input-field"
            style={{ padding: "3px 6px", height: 30, width: 68 }}
            value={FONT_SIZES.includes(currentSize) ? currentSize : "12pt"}
            onChange={(e) => editor.chain().focus().setFontSize(e.target.value).run()}
            title="Cỡ chữ"
          >
            {FONT_SIZES.map((sz) => (
              <option key={sz} value={sz}>
                {sz.replace("pt", "")}
              </option>
            ))}
          </select>
          <button type="button" className="btn btn-icon" onClick={() => stepFontSize(1)} title="Tăng cỡ chữ" style={{ fontSize: 11.5, fontWeight: 700 }}>
            A+
          </button>
          <button type="button" className="btn btn-icon" onClick={() => stepFontSize(-1)} title="Giảm cỡ chữ" style={{ fontSize: 11.5, fontWeight: 700 }}>
            A-
          </button>

          <select
            className="input-field"
            style={{ padding: "3px 6px", height: 30 }}
            value={headingValue}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (v === 0) editor.chain().focus().setParagraph().run();
              else editor.chain().focus().toggleHeading({ level: v as 1 | 2 | 3 }).run();
            }}
            title="Kiểu đoạn"
          >
            <option value="0">Đoạn thường</option>
            <option value="1">Tiêu đề 1</option>
            <option value="2">Tiêu đề 2</option>
            <option value="3">Tiêu đề 3</option>
          </select>

          <span className="toolbar-sep" />

          <button type="button" className={`btn btn-icon ${editor.isActive("bold") ? "active" : ""}`} onClick={() => editor.chain().focus().toggleBold().run()} title="In đậm (Ctrl+B)">
            <Bold size={15} />
          </button>
          <button type="button" className={`btn btn-icon ${editor.isActive("italic") ? "active" : ""}`} onClick={() => editor.chain().focus().toggleItalic().run()} title="In nghiêng (Ctrl+I)">
            <Italic size={15} />
          </button>
          <button type="button" className={`btn btn-icon ${editor.isActive("underline") ? "active" : ""}`} onClick={() => editor.chain().focus().toggleUnderline().run()} title="Gạch chân (Ctrl+U)">
            <Underline size={15} />
          </button>
          <button type="button" className={`btn btn-icon ${editor.isActive("strike") ? "active" : ""}`} onClick={() => editor.chain().focus().toggleStrike().run()} title="Gạch ngang">
            <Strikethrough size={15} />
          </button>
          <button type="button" className={`btn btn-icon ${editor.isActive("subscript") ? "active" : ""}`} onClick={() => editor.chain().focus().toggleSubscript().run()} title="Chỉ số dưới (H₂O)">
            <SubIcon size={15} />
          </button>
          <button type="button" className={`btn btn-icon ${editor.isActive("superscript") ? "active" : ""}`} onClick={() => editor.chain().focus().toggleSuperscript().run()} title="Chỉ số trên (x²)">
            <SupIcon size={15} />
          </button>

          <input
            type="color"
            title="Màu chữ"
            style={{ width: 28, height: 28, padding: 2, border: "1px solid var(--border)", borderRadius: 6, background: "var(--bg-surface)", cursor: "pointer" }}
            onChange={(e) => editor.chain().focus().setColor(e.target.value).run()}
          />
          <button type="button" className={`btn btn-icon ${editor.isActive("highlight") ? "active" : ""}`} onClick={() => editor.chain().focus().toggleHighlight({ color: "#fef08a" }).run()} title="Tô sáng chữ">
            <Highlighter size={15} />
          </button>
          <button
            type="button"
            className="btn btn-icon"
            onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()}
            title="Xóa toàn bộ định dạng"
          >
            <Eraser size={15} />
          </button>

          <span className="toolbar-sep" />

          <button type="button" className={`btn btn-icon ${editor.isActive({ textAlign: "left" }) ? "active" : ""}`} onClick={() => editor.chain().focus().setTextAlign("left").run()} title="Căn trái">
            <AlignLeft size={15} />
          </button>
          <button type="button" className={`btn btn-icon ${editor.isActive({ textAlign: "center" }) ? "active" : ""}`} onClick={() => editor.chain().focus().setTextAlign("center").run()} title="Căn giữa">
            <AlignCenter size={15} />
          </button>
          <button type="button" className={`btn btn-icon ${editor.isActive({ textAlign: "right" }) ? "active" : ""}`} onClick={() => editor.chain().focus().setTextAlign("right").run()} title="Căn phải">
            <AlignRight size={15} />
          </button>
          <button type="button" className={`btn btn-icon ${editor.isActive({ textAlign: "justify" }) ? "active" : ""}`} onClick={() => editor.chain().focus().setTextAlign("justify").run()} title="Căn đều 2 bên">
            <AlignJustify size={15} />
          </button>

          <select
            className="input-field"
            style={{ padding: "3px 5px", height: 30, width: 72 }}
            defaultValue="1.68"
            onChange={(e) => editor.chain().focus().setLineHeight(e.target.value).run()}
            title="Giãn dòng"
          >
            <option value="1.0">Dòng 1.0</option>
            <option value="1.15">Dòng 1.15</option>
            <option value="1.5">Dòng 1.5</option>
            <option value="1.68">Chuẩn</option>
            <option value="2.0">Dòng 2.0</option>
          </select>

          <button type="button" className="btn btn-icon" onClick={() => editor.chain().focus().outdent().run()} title="Giảm thụt lề">
            <IndentDecrease size={15} />
          </button>
          <button type="button" className="btn btn-icon" onClick={() => editor.chain().focus().indent().run()} title="Tăng thụt lề">
            <IndentIncrease size={15} />
          </button>

          <span className="toolbar-sep" />

          <button type="button" className={`btn btn-icon ${editor.isActive("bulletList") ? "active" : ""}`} onClick={() => editor.chain().focus().toggleBulletList().run()} title="Danh sách chấm">
            <List size={15} />
          </button>
          <button type="button" className={`btn btn-icon ${editor.isActive("orderedList") ? "active" : ""}`} onClick={() => editor.chain().focus().toggleOrderedList().run()} title="Danh sách số">
            <ListOrdered size={15} />
          </button>
          <button type="button" className={`btn btn-icon ${editor.isActive("taskList") ? "active" : ""}`} onClick={() => editor.chain().focus().toggleTaskList().run()} title="Hộp kiểm việc cần làm (Checklist)">
            <CheckSquare size={15} />
          </button>

          <span className="toolbar-sep" />

          <button
            type="button"
            className="btn"
            style={{ fontSize: 11.5, padding: "3px 8px" }}
            onClick={onOpenStylePresets}
            title="Áp dụng Bộ Phong cách chuẩn 1-Click (Nghị định 30, Báo cáo, Luận văn, Xuất bản)"
          >
            ✨ Bộ Style
          </button>

          <select
            className="input-field"
            style={{ padding: "2px 4px", height: 30, width: 88, fontSize: 11.5 }}
            defaultValue=""
            onChange={(e) => {
              const v = e.target.value;
              if (v === "0") editor.chain().focus().setParagraphSpacing("0pt", "0pt").run();
              else if (v === "6") editor.chain().focus().setParagraphSpacing("0pt", "6pt").run();
              else if (v === "12") editor.chain().focus().setParagraphSpacing("6pt", "12pt").run();
              else if (v === "18") editor.chain().focus().setParagraphSpacing("10pt", "18pt").run();
              e.target.value = "";
            }}
            title="Khoảng cách trước / sau đoạn văn"
          >
            <option value="">Giãn đoạn</option>
            <option value="0">Khít (0pt)</option>
            <option value="6">Chuẩn (6pt)</option>
            <option value="12">Thoáng (12pt)</option>
            <option value="18">Rộng (18pt)</option>
          </select>

          <button
            type="button"
            className="btn"
            style={{ fontSize: 11.5, padding: "3px 7px" }}
            onClick={() => editor.chain().focus().toggleFirstLineIndent().run()}
            title="Thụt dòng đầu đoạn 1.27cm (chuẩn Nghị định 30/2020)"
          >
            ⇥ Đầu dòng
          </button>

          <select
            className="input-field"
            style={{ padding: "2px 4px", height: 30, width: 80, fontSize: 11.5 }}
            defaultValue=""
            onChange={(e) => {
              const v = e.target.value;
              editor.chain().focus().setLetterSpacing(v === "normal" ? null : v).run();
              e.target.value = "";
            }}
            title="Giãn khoảng cách chữ (Letter Spacing)"
          >
            <option value="">Giãn chữ</option>
            <option value="normal">Mặc định</option>
            <option value="0.5px">Rộng nhẹ</option>
            <option value="1.5px">Rộng</option>
            <option value="3px">Tiêu đề</option>
          </select>

          <button
            type="button"
            className="btn"
            style={{ fontSize: 11.5, padding: "3px 7px" }}
            onClick={() => editor.chain().focus().toggleDropCap().run()}
            title="Chữ cái lớn nghệ thuật đầu đoạn (Drop Cap)"
          >
            DropCap
          </button>

          <select
            className="input-field"
            style={{ padding: "2px 4px", height: 30, width: 66, fontSize: 11.5 }}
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
            title="Chuyển đổi chữ HOA / thường cho đoạn đang chọn"
          >
            <option value="">Aa</option>
            <option value="upper">IN HOA</option>
            <option value="lower">chữ thường</option>
            <option value="title">Viết Hoa Từ</option>
            <option value="sentence">Đầu câu</option>
          </select>
        </div>
      )}

      {tab === "insert" && (
        <div className="sub-toolbar" style={{ borderBottom: "none", gap: 8 }}>
          <button
            type="button"
            className="btn"
            onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
          >
            <Table size={14} /> Bảng 3×3
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => editor.chain().focus().insertTable({ rows: 5, cols: 4, withHeaderRow: true }).run()}
          >
            <Table size={14} /> Bảng 5×4
          </button>
          <button type="button" className="btn" onClick={onInsertImage}>
            <ImagePlus size={14} /> Chèn hình ảnh
          </button>
          <button type="button" className="btn" onClick={onOpenSignature}>
            <PenTool size={14} /> Chữ ký tay
          </button>
          <button type="button" className="btn" onClick={onOpenMathDiagram}>
            <Sigma size={14} /> Toán & Sơ đồ
          </button>
          <button type="button" className="btn" onClick={onInsertToc}>
            <BookOpen size={14} /> Mục lục tự động
          </button>
          <button type="button" className="btn" onClick={onInsertFootnote}>
            <SupIcon size={14} /> Chú thích cuối trang
          </button>
          <button type="button" className="btn" onClick={handleInsertLink}>
            <Link2 size={14} /> Liên kết
          </button>
          <button type="button" className="btn" onClick={() => editor.chain().focus().toggleBlockquote().run()}>
            <Quote size={14} /> Trích dẫn
          </button>
          <button type="button" className="btn" onClick={() => editor.chain().focus().setHorizontalRule().run()}>
            <Minus size={14} /> Đường kẻ ngang
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => editor.chain().focus().insertPageBreak().run()}
          >
            Ngắt trang (Page Break)
          </button>
          <div style={{ position: "relative" }}>
            <button
              type="button"
              className={`btn ${symbolsOpen ? "active" : ""}`}
              onClick={() => setSymbolsOpen((v) => !v)}
            >
              <Omega size={14} /> Ký tự đặc biệt
            </button>
            {symbolsOpen && (
              <div
                style={{
                  position: "absolute",
                  top: "100%",
                  left: 0,
                  marginTop: 6,
                  padding: 8,
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border)",
                  borderRadius: 8,
                  boxShadow: "0 10px 26px rgba(0,0,0,0.2)",
                  display: "grid",
                  gridTemplateColumns: "repeat(8, 30px)",
                  gap: 4,
                  zIndex: 50,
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
          <button
            type="button"
            className="btn"
            onClick={() =>
              editor
                .chain()
                .focus()
                .insertContent(
                  '<blockquote><p><strong>📌 HỘP VĂN BẢN (TEXT BOX)</strong></p><p>Nhập nội dung nổi bật tại đây...</p></blockquote><p></p>'
                )
                .run()
            }
            title="Chèn Hộp văn bản nổi bật (Text Box)"
          >
            Hộp văn bản
          </button>
        </div>
      )}

      {tab === "layout" && (
        <div className="sub-toolbar" style={{ borderBottom: "none", gap: 10 }}>
          <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5 }}>
            Khổ giấy:
            <select
              className="input-field"
              style={{ padding: "3px 6px", height: 30 }}
              value={pageSetup.paper_size}
              onChange={(e) =>
                onPageSetupChange({ ...pageSetup, paper_size: e.target.value as PageSetup["paper_size"] })
              }
            >
              <option value="A4">A4 (210 × 297 mm)</option>
              <option value="A5">A5 (148 × 210 mm)</option>
              <option value="Letter">Letter</option>
            </select>
          </label>

          <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5 }}>
            Hướng:
            <select
              className="input-field"
              style={{ padding: "3px 6px", height: 30 }}
              value={pageSetup.orientation}
              onChange={(e) =>
                onPageSetupChange({ ...pageSetup, orientation: e.target.value as PageSetup["orientation"] })
              }
            >
              <option value="portrait">Dọc (Portrait)</option>
              <option value="landscape">Ngang (Landscape)</option>
            </select>
          </label>

          <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5 }}>
            Lề:
            <select
              className="input-field"
              style={{ padding: "3px 6px", height: 30 }}
              value={pageSetup.margin_left_mm}
              onChange={(e) => {
                const mm = Number(e.target.value);
                onPageSetupChange({
                  ...pageSetup,
                  margin_top_mm: mm,
                  margin_right_mm: mm,
                  margin_bottom_mm: mm,
                  margin_left_mm: mm,
                });
              }}
            >
              <option value={12}>Hẹp (12 mm)</option>
              <option value={20}>Chuẩn (20 mm)</option>
              <option value={30}>Rộng (30 mm)</option>
            </select>
          </label>

          <input
            className="input-field"
            style={{ width: 150, height: 30 }}
            placeholder="Đầu trang (Header)..."
            value={pageSetup.header_text}
            onChange={(e) => onPageSetupChange({ ...pageSetup, header_text: e.target.value })}
          />
          <input
            className="input-field"
            style={{ width: 150, height: 30 }}
            placeholder="Chân trang (Footer)..."
            value={pageSetup.footer_text}
            onChange={(e) => onPageSetupChange({ ...pageSetup, footer_text: e.target.value })}
          />
          <label style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12.5 }}>
            <input
              type="checkbox"
              checked={pageSetup.show_page_numbers}
              onChange={(e) =>
                onPageSetupChange({ ...pageSetup, show_page_numbers: e.target.checked })
              }
            />
            Hiện số trang khi in
          </label>
          <button
            type="button"
            className={`btn ${showRuler ? "active" : ""}`}
            onClick={onToggleRuler}
          >
            <RulerIcon size={14} /> Thước kẻ
          </button>

          <span className="toolbar-sep" />

          <label style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12 }}>
            Cột:
            <select
              className="input-field"
              style={{ padding: "2px 6px", height: 30 }}
              value={pageSetup.columns ?? 1}
              onChange={(e) =>
                onPageSetupChange({ ...pageSetup, columns: Number(e.target.value) as 1 | 2 | 3 })
              }
            >
              <option value={1}>1 cột</option>
              <option value={2}>2 cột</option>
              <option value={3}>3 cột</option>
            </select>
          </label>

          <label style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12 }}>
            Viền trang:
            <select
              className="input-field"
              style={{ padding: "2px 6px", height: 30 }}
              value={pageSetup.page_border ?? "none"}
              onChange={(e) =>
                onPageSetupChange({
                  ...pageSetup,
                  page_border: e.target.value as PageSetup["page_border"],
                })
              }
            >
              <option value="none">Không viền</option>
              <option value="single">Viền đơn</option>
              <option value="double">Viền đôi trang trọng</option>
              <option value="dashed">Viền nét đứt</option>
            </select>
          </label>

          <label style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12 }}>
            Nền giấy:
            <select
              className="input-field"
              style={{ padding: "2px 6px", height: 30 }}
              value={pageSetup.page_bg ?? ""}
              onChange={(e) => onPageSetupChange({ ...pageSetup, page_bg: e.target.value })}
            >
              <option value="">Trắng chuẩn</option>
              <option value="#fdfbf7">Kem đọc sách</option>
              <option value="#f8fafc">Xám nhẹ</option>
              <option value="#f0f9ff">Xanh dịu mắt</option>
            </select>
          </label>

          <input
            className="input-field"
            style={{ width: 135, height: 30, fontSize: 12 }}
            placeholder="Watermark (vd: MẬT)..."
            value={pageSetup.watermark ?? ""}
            onChange={(e) => onPageSetupChange({ ...pageSetup, watermark: e.target.value })}
            title="Chữ mờ chéo nền trang (hiện cả khi in PDF)"
          />
          <button
            type="button"
            className="btn"
            style={{ fontSize: 11.5, padding: "3px 8px" }}
            onClick={onOpenStylePresets}
          >
            ✨ Bộ Style chuẩn
          </button>
        </div>
      )}

      {tab === "review" && (
        <div className="sub-toolbar" style={{ borderBottom: "none", gap: 6 }}>
          <button
            type="button"
            className="btn"
            style={{ color: "#15803d" }}
            onClick={() =>
              editor
                .chain()
                .focus()
                .setColor("#15803d")
                .toggleHighlight({ color: "#dcfce7" })
                .run()
            }
            title="Đánh dấu đoạn đang chọn là Đề xuất thêm (xanh lá)"
          >
            + Đề xuất thêm
          </button>
          <button
            type="button"
            className="btn"
            style={{ color: "#b91c1c" }}
            onClick={() =>
              editor
                .chain()
                .focus()
                .setColor("#b91c1c")
                .toggleStrike()
                .toggleHighlight({ color: "#fee2e2" })
                .run()
            }
            title="Đánh dấu đoạn đang chọn là Đề xuất xóa (đỏ gạch ngang)"
          >
            − Đề xuất xóa
          </button>
          <button type="button" className="btn" onClick={onAcceptAllSuggestions} title="Chấp nhận toàn bộ đề xuất thêm/xóa">
            <CheckCheck size={14} /> Chấp nhận tất cả
          </button>
          <button type="button" className="btn" onClick={onRejectAllSuggestions} title="Từ chối toàn bộ đề xuất thêm/xóa">
            <XCircle size={14} /> Từ chối tất cả
          </button>

          <span className="toolbar-sep" />

          <button type="button" className="btn" onClick={onOpenMailMerge} title="Trộn thư hàng loạt từ CSV ra Word (.docx)">
            <FileSpreadsheet size={14} /> Trộn thư (CSV → Word)
          </button>
          <button
            type="button"
            className={`btn ${hasPassword ? "btn-primary" : ""}`}
            onClick={onConfigurePassword}
            title="Đặt hoặc gỡ mật khẩu mã hóa AES-256 cho file .rodoc"
          >
            <Lock size={14} /> {hasPassword ? "Đã khóa AES-256" : "Khóa mật khẩu"}
          </button>

          <span className="toolbar-sep" />

          <button
            type="button"
            className={`btn ${readingAloud ? "btn-primary" : ""}`}
            onClick={onToggleReadAloud}
            title="Đọc soát lỗi thành tiếng (Tiếng Việt)"
          >
            {readingAloud ? <VolumeX size={14} /> : <Volume2 size={14} />}
            {readingAloud ? "Dừng đọc" : "Đọc soát lỗi"}
          </button>
          <button type="button" className="btn" onClick={onToggleFocusMode} title="Chế độ Tập trung (F11)">
            <Maximize size={14} /> Tập trung (F11)
          </button>
        </div>
      )}
    </div>
  );
}
