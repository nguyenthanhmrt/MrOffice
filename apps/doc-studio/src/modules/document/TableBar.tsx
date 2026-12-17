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
import { useT } from "../../lib/i18n";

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
  const t = useT();
  if (!editor || !editor.isActive("table")) return null;

  return (
    <div className="find-bar no-print" style={{ background: "var(--bg-active)" }}>
      <span style={{ fontWeight: 700, fontSize: 12.5, color: "var(--accent)", marginRight: 4 }}>
        {t("Công cụ Bảng:", "Table Tools:")}
      </span>
      <button type="button" className="btn" onClick={() => editor.chain().focus().addRowBefore().run()}>
        <ArrowUpToLine size={13} /> {t("+Hàng trên", "+Row Above")}
      </button>
      <button type="button" className="btn" onClick={() => editor.chain().focus().addRowAfter().run()}>
        <ArrowDownToLine size={13} /> {t("+Hàng dưới", "+Row Below")}
      </button>
      <button type="button" className="btn" onClick={() => editor.chain().focus().deleteRow().run()}>
        <Rows size={13} /> {t("Xóa hàng", "Del Row")}
      </button>
      <span className="toolbar-sep" />
      <button type="button" className="btn" onClick={() => editor.chain().focus().addColumnBefore().run()}>
        <ArrowLeftToLine size={13} /> {t("+Cột trái", "+Col Left")}
      </button>
      <button type="button" className="btn" onClick={() => editor.chain().focus().addColumnAfter().run()}>
        <ArrowRightToLine size={13} /> {t("+Cột phải", "+Col Right")}
      </button>
      <button type="button" className="btn" onClick={() => editor.chain().focus().deleteColumn().run()}>
        <Columns size={13} /> {t("Xóa cột", "Del Col")}
      </button>
      <span className="toolbar-sep" />
      <button type="button" className="btn" onClick={() => editor.chain().focus().mergeCells().run()}>
        <Merge size={13} /> {t("Gộp ô", "Merge")}
      </button>
      <button type="button" className="btn" onClick={() => editor.chain().focus().splitCell().run()}>
        <Split size={13} /> {t("Tách ô", "Split")}
      </button>
      <span className="toolbar-sep" />
      <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>{t("Nền ô:", "Shading:")}</span>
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
        <Trash2 size={13} /> {t("Xóa bảng", "Delete Table")}
      </button>
    </div>
  );
}
