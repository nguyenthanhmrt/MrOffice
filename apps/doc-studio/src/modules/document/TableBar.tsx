import { Editor } from "@tiptap/react";
import {
  ArrowDownToLine,
  ArrowLeftToLine,
  ArrowRightToLine,
  ArrowUpToLine,
  Columns,
  Merge,
  Rows,
  Split,
  Trash2,
} from "lucide-react";

const CELL_COLORS: Array<{ label: string; value: string | null; swatch: string }> = [
  { label: "Không màu", value: null, swatch: "transparent" },
  { label: "Xám nhạt", value: "#f1f5f9", swatch: "#f1f5f9" },
  { label: "Xanh nhạt", value: "#dbeafe", swatch: "#dbeafe" },
  { label: "Vàng nhạt", value: "#fef9c3", swatch: "#fef9c3" },
  { label: "Xanh lá nhạt", value: "#dcfce7", swatch: "#dcfce7" },
  { label: "Hồng nhạt", value: "#fee2e2", swatch: "#fee2e2" },
];

interface TableBarProps {
  editor: Editor | null;
}

export function TableBar({ editor }: TableBarProps) {
  if (!editor || !editor.isActive("table")) return null;

  return (
    <div className="find-bar no-print" style={{ background: "var(--bg-active)" }}>
      <span style={{ fontWeight: 700, fontSize: 12.5, color: "var(--accent)", marginRight: 4 }}>
        Công cụ Bảng:
      </span>
      <button type="button" className="btn" onClick={() => editor.chain().focus().addRowBefore().run()}>
        <ArrowUpToLine size={13} /> +Hàng trên
      </button>
      <button type="button" className="btn" onClick={() => editor.chain().focus().addRowAfter().run()}>
        <ArrowDownToLine size={13} /> +Hàng dưới
      </button>
      <button type="button" className="btn" onClick={() => editor.chain().focus().deleteRow().run()}>
        <Rows size={13} /> Xóa hàng
      </button>
      <span className="toolbar-sep" />
      <button type="button" className="btn" onClick={() => editor.chain().focus().addColumnBefore().run()}>
        <ArrowLeftToLine size={13} /> +Cột trái
      </button>
      <button type="button" className="btn" onClick={() => editor.chain().focus().addColumnAfter().run()}>
        <ArrowRightToLine size={13} /> +Cột phải
      </button>
      <button type="button" className="btn" onClick={() => editor.chain().focus().deleteColumn().run()}>
        <Columns size={13} /> Xóa cột
      </button>
      <span className="toolbar-sep" />
      <button type="button" className="btn" onClick={() => editor.chain().focus().mergeCells().run()}>
        <Merge size={13} /> Gộp ô
      </button>
      <button type="button" className="btn" onClick={() => editor.chain().focus().splitCell().run()}>
        <Split size={13} /> Tách ô
      </button>
      <span className="toolbar-sep" />
      <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>Nền ô:</span>
      <div style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
        {CELL_COLORS.map((c) => (
          <button
            key={c.label}
            type="button"
            title={c.label}
            onClick={() => editor.chain().focus().setCellAttribute("backgroundColor", c.value).run()}
            style={{
              width: 20,
              height: 20,
              borderRadius: 4,
              border: "1px solid var(--border)",
              background: c.swatch === "transparent" ? "var(--bg-surface)" : c.swatch,
              cursor: "pointer",
              fontSize: 10,
              lineHeight: 1,
              padding: 0,
            }}
          >
            {c.value === null ? "×" : ""}
          </button>
        ))}
      </div>
      <span className="toolbar-sep" />
      <button
        type="button"
        className="btn"
        style={{ color: "var(--danger)" }}
        onClick={() => editor.chain().focus().deleteTable().run()}
      >
        <Trash2 size={13} /> Xóa bảng
      </button>
    </div>
  );
}
