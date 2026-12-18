import { Editor } from "@tiptap/react";
import {
  Calendar,
  CheckSquare,
  Heading1,
  Heading2,
  Heading3,
  Minus,
  Quote,
  Sparkles,
  Table,
  X,
} from "lucide-react";
import { useT } from "../../lib/i18n";

interface SlashMenuProps {
  open: boolean;
  editor: Editor | null;
  onClose: () => void;
  onOpenAi: () => void;
}

export function SlashMenu({ open, editor, onClose, onOpenAi }: SlashMenuProps) {
  const t = useT();
  if (!open || !editor) return null;

  const removeTriggerSlash = () => {
    const { from } = editor.state.selection;
    if (from > 1) {
      const prev = editor.state.doc.textBetween(from - 1, from);
      if (prev === "/") {
        editor.chain().focus().deleteRange({ from: from - 1, to: from }).run();
      }
    }
  };

  const runCmd = (fn: () => void) => {
    removeTriggerSlash();
    fn();
    onClose();
  };

  const items = [
    {
      label: t("Tiêu đề 1", "Heading 1"),
      icon: <Heading1 size={15} />,
      action: () => editor.chain().focus().toggleHeading({ level: 1 }).run(),
    },
    {
      label: t("Tiêu đề 2", "Heading 2"),
      icon: <Heading2 size={15} />,
      action: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
    },
    {
      label: t("Tiêu đề 3", "Heading 3"),
      icon: <Heading3 size={15} />,
      action: () => editor.chain().focus().toggleHeading({ level: 3 }).run(),
    },
    {
      label: t("Bảng 3×3", "Table 3×3"),
      icon: <Table size={15} />,
      action: () =>
        editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
    },
    {
      label: t("Checklist việc cần làm", "Task Checklist"),
      icon: <CheckSquare size={15} />,
      action: () => editor.chain().focus().toggleTaskList().run(),
    },
    {
      label: t("Chèn ngày hôm nay", "Insert Today's Date"),
      icon: <Calendar size={15} />,
      action: () =>
        editor
          .chain()
          .focus()
          .insertContent(new Date().toLocaleDateString("vi-VN"))
          .run(),
    },
    {
      label: t("Trích dẫn", "Blockquote"),
      icon: <Quote size={15} />,
      action: () => editor.chain().focus().toggleBlockquote().run(),
    },
    {
      label: "Ngắt trang (Page Break)",
      icon: <Minus size={15} />,
      action: () =>
        (editor.chain().focus() as any).insertPageBreak?.().run?.() ||
        editor.chain().focus().insertContent('<hr data-page-break="true" /><p></p>').run(),
    },
    {
      label: "Hỏi Trợ lý AI...",
      icon: <Sparkles size={15} color="var(--accent)" />,
      action: () => onOpenAi(),
    },
  ];

  return (
    <div
      className="no-print"
      style={{
        position: "fixed",
        left: "50%",
        top: 170,
        transform: "translateX(-50%)",
        width: 270,
        background: "var(--bg-surface)",
        border: "1px solid var(--border)",
        borderRadius: 10,
        boxShadow: "0 14px 36px rgba(0,0,0,0.22)",
        padding: 6,
        zIndex: 200,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "4px 8px 6px",
          fontSize: 11.5,
          fontWeight: 700,
          color: "var(--text-muted)",
          borderBottom: "1px solid var(--border)",
          marginBottom: 4,
        }}
      >
        <span>Chèn nhanh (lệnh /)</span>
        <button type="button" className="btn btn-icon" onClick={onClose} style={{ width: 20, height: 20, minWidth: 20, padding: 0 }}>
          <X size={12} />
        </button>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
        {items.map((item) => (
          <button
            key={item.label}
            type="button"
            className="btn"
            style={{ justifyContent: "flex-start", border: "none", background: "transparent" }}
            onClick={() => runCmd(item.action)}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
