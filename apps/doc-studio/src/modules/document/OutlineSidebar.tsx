import { Editor } from "@tiptap/react";
import { ListTree, X } from "lucide-react";
import { useT } from "../../lib/i18n";

export interface HeadingItem {
  level: number;
  text: string;
  pos: number;
}

interface OutlineSidebarProps {
  open: boolean;
  headings: HeadingItem[];
  editor: Editor | null;
  onClose: () => void;
}

export function OutlineSidebar({ open, headings, editor, onClose }: OutlineSidebarProps) {
  const t = useT();
  if (!open) return null;

  const jumpToHeading = (pos: number) => {
    if (!editor) return;
    editor.chain().focus().setTextSelection(pos + 1).run();
    const dom = editor.view.nodeDOM(pos) as HTMLElement | null;
    if (dom && typeof dom.scrollIntoView === "function") {
      dom.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  return (
    <aside
      className="no-print"
      style={{
        width: 230,
        borderRight: "1px solid var(--border)",
        background: "var(--bg-surface)",
        display: "flex",
        flexDirection: "column",
        flexShrink: 0,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          padding: "10px 12px",
          borderBottom: "1px solid var(--border)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          fontWeight: 700,
          fontSize: 13,
        }}
      >
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <ListTree size={15} /> {t("Mục lục (Outline)", "Document Outline")}
        </span>
        <button type="button" className="btn btn-icon" onClick={onClose} style={{ minWidth: 24, height: 24, padding: 2 }}>
          <X size={14} />
        </button>
      </div>
      <div style={{ flex: 1, overflowY: "auto", padding: 8, display: "flex", flexDirection: "column", gap: 3 }}>
        {headings.length === 0 ? (
          <div style={{ fontSize: 12, color: "var(--text-muted)", padding: 8 }}>
            {t("Dùng Tiêu đề 1–3 để tự động tạo mục lục điều hướng nhanh.", "Use Heading 1–3 styles to automatically build quick navigation.")}
          </div>
        ) : (
          headings.map((h, i) => (
            <button
              key={`${h.pos}-${i}`}
              type="button"
              onClick={() => jumpToHeading(h.pos)}
              style={{
                textAlign: "left",
                border: "none",
                background: "transparent",
                color: "var(--text-primary)",
                padding: "5px 8px",
                paddingLeft: 8 + (h.level - 1) * 14,
                borderRadius: 5,
                cursor: "pointer",
                fontSize: h.level === 1 ? 13 : 12.5,
                fontWeight: h.level === 1 ? 600 : 400,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "var(--bg-hover)")}
              onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
              title={h.text}
            >
              {h.text || "(Tiêu đề trống)"}
            </button>
          ))
        )}
      </div>
    </aside>
  );
}
