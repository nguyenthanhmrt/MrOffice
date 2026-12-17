import { Editor } from "@tiptap/react";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  FileDown,
  FilePlus2,
  FolderOpen,
  Highlighter,
  ImagePlus,
  Italic,
  List,
  ListOrdered,
  Minus,
  Printer,
  Quote,
  Redo2,
  Save,
  Search,
  Strikethrough,
  Table,
  Underline,
  Undo2,
} from "lucide-react";

interface ToolbarProps {
  editor: Editor | null;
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
  onNew,
  onOpen,
  onSave,
  onSaveAs,
  onExportDocx,
  onExportPdf,
  onInsertImage,
  onToggleFind,
}: ToolbarProps) {
  if (!editor) return null;

  const headingValue = editor.isActive("heading", { level: 1 })
    ? "1"
    : editor.isActive("heading", { level: 2 })
    ? "2"
    : editor.isActive("heading", { level: 3 })
    ? "3"
    : "0";

  return (
    <div className="sub-toolbar no-print">
      <button type="button" className="btn" onClick={onNew} title="Tài liệu mới (Ctrl+N)">
        <FilePlus2 size={14} /> Mới
      </button>
      <button type="button" className="btn" onClick={onOpen} title="Mở tài liệu (Ctrl+O)">
        <FolderOpen size={14} /> Mở
      </button>
      <button type="button" className="btn btn-primary" onClick={onSave} title="Lưu (Ctrl+S)">
        <Save size={14} /> Lưu
      </button>
      <button type="button" className="btn" onClick={onSaveAs} title="Lưu thành file khác">
        Lưu thành...
      </button>
      <button type="button" className="btn" onClick={onExportDocx} title="Xuất ra Microsoft Word (.docx)">
        <FileDown size={14} /> Xuất Word
      </button>
      <button type="button" className="btn" onClick={onExportPdf} title="In / Xuất PDF khổ A4 (Ctrl+P)">
        <Printer size={14} /> Xuất PDF
      </button>

      <span className="toolbar-sep" />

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

      <span className="toolbar-sep" />

      <select
        className="input-field"
        style={{ padding: "4px 6px", height: 30 }}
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

      <button
        type="button"
        className={`btn btn-icon ${editor.isActive("bold") ? "active" : ""}`}
        onClick={() => editor.chain().focus().toggleBold().run()}
        title="In đậm (Ctrl+B)"
      >
        <Bold size={15} />
      </button>
      <button
        type="button"
        className={`btn btn-icon ${editor.isActive("italic") ? "active" : ""}`}
        onClick={() => editor.chain().focus().toggleItalic().run()}
        title="In nghiêng (Ctrl+I)"
      >
        <Italic size={15} />
      </button>
      <button
        type="button"
        className={`btn btn-icon ${editor.isActive("underline") ? "active" : ""}`}
        onClick={() => editor.chain().focus().toggleUnderline().run()}
        title="Gạch chân (Ctrl+U)"
      >
        <Underline size={15} />
      </button>
      <button
        type="button"
        className={`btn btn-icon ${editor.isActive("strike") ? "active" : ""}`}
        onClick={() => editor.chain().focus().toggleStrike().run()}
        title="Gạch ngang"
      >
        <Strikethrough size={15} />
      </button>

      <input
        type="color"
        title="Màu chữ"
        style={{ width: 28, height: 28, padding: 2, border: "1px solid var(--border)", borderRadius: 6, background: "var(--bg-surface)", cursor: "pointer" }}
        onChange={(e) => editor.chain().focus().setColor(e.target.value).run()}
      />
      <button
        type="button"
        className={`btn btn-icon ${editor.isActive("highlight") ? "active" : ""}`}
        onClick={() => editor.chain().focus().toggleHighlight({ color: "#fef08a" }).run()}
        title="Tô sáng chữ"
      >
        <Highlighter size={15} />
      </button>

      <span className="toolbar-sep" />

      <button
        type="button"
        className={`btn btn-icon ${editor.isActive({ textAlign: "left" }) ? "active" : ""}`}
        onClick={() => editor.chain().focus().setTextAlign("left").run()}
        title="Căn trái"
      >
        <AlignLeft size={15} />
      </button>
      <button
        type="button"
        className={`btn btn-icon ${editor.isActive({ textAlign: "center" }) ? "active" : ""}`}
        onClick={() => editor.chain().focus().setTextAlign("center").run()}
        title="Căn giữa"
      >
        <AlignCenter size={15} />
      </button>
      <button
        type="button"
        className={`btn btn-icon ${editor.isActive({ textAlign: "right" }) ? "active" : ""}`}
        onClick={() => editor.chain().focus().setTextAlign("right").run()}
        title="Căn phải"
      >
        <AlignRight size={15} />
      </button>
      <button
        type="button"
        className={`btn btn-icon ${editor.isActive({ textAlign: "justify" }) ? "active" : ""}`}
        onClick={() => editor.chain().focus().setTextAlign("justify").run()}
        title="Căn đều"
      >
        <AlignJustify size={15} />
      </button>

      <span className="toolbar-sep" />

      <button
        type="button"
        className={`btn btn-icon ${editor.isActive("bulletList") ? "active" : ""}`}
        onClick={() => editor.chain().focus().toggleBulletList().run()}
        title="Danh sách chấm"
      >
        <List size={15} />
      </button>
      <button
        type="button"
        className={`btn btn-icon ${editor.isActive("orderedList") ? "active" : ""}`}
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
        title="Danh sách số"
      >
        <ListOrdered size={15} />
      </button>
      <button
        type="button"
        className={`btn btn-icon ${editor.isActive("blockquote") ? "active" : ""}`}
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
        title="Trích dẫn"
      >
        <Quote size={15} />
      </button>
      <button
        type="button"
        className="btn btn-icon"
        onClick={() =>
          editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
        }
        title="Chèn bảng 3x3"
      >
        <Table size={15} />
      </button>
      <button type="button" className="btn btn-icon" onClick={onInsertImage} title="Chèn ảnh từ máy">
        <ImagePlus size={15} />
      </button>
      <button
        type="button"
        className="btn btn-icon"
        onClick={() =>
          editor
            .chain()
            .focus()
            .insertContent('<hr data-page-break="true" /><p></p>')
            .run()
        }
        title="Chèn ngắt trang khi in PDF"
      >
        <Minus size={15} />
      </button>
      <button type="button" className="btn btn-icon" onClick={onToggleFind} title="Tìm & thay thế (Ctrl+F)">
        <Search size={15} />
      </button>
    </div>
  );
}
