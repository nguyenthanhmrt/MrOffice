import { BubbleMenu, Editor } from "@tiptap/react";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  Bold,
  Highlighter,
  Italic,
  Sparkles,
  Strikethrough,
  Underline,
} from "lucide-react";
import { useT } from "../../lib/i18n";

interface TextBubbleMenuProps {
  editor: Editor | null;
  onOpenAi: () => void;
}

export function TextBubbleMenu({ editor, onOpenAi }: TextBubbleMenuProps) {
  const t = useT();
  if (!editor) return null;

  return (
    <BubbleMenu
      editor={editor}
      tippyOptions={{ duration: 120, placement: "top" }}
      shouldShow={({ editor: ed, state }) => {
        if (state.selection.empty) return false;
        if (ed.isActive("image")) return false;
        return true;
      }}
    >
      <div
        className="no-print"
        style={{
          display: "flex",
          alignItems: "center",
          gap: 2,
          padding: "4px 6px",
          borderRadius: 8,
          background: "var(--bg-surface)",
          border: "1px solid var(--border)",
          boxShadow: "0 8px 24px rgba(15,23,42,0.22)",
        }}
      >
        <button
          type="button"
          className={`btn btn-icon ${editor.isActive("bold") ? "active" : ""}`}
          style={{ padding: 4 }}
          onClick={() => editor.chain().focus().toggleBold().run()}
          title="In đậm (Ctrl+B)"
        >
          <Bold size={13} />
        </button>
        <button
          type="button"
          className={`btn btn-icon ${editor.isActive("italic") ? "active" : ""}`}
          style={{ padding: 4 }}
          onClick={() => editor.chain().focus().toggleItalic().run()}
          title="In nghiêng (Ctrl+I)"
        >
          <Italic size={13} />
        </button>
        <button
          type="button"
          className={`btn btn-icon ${editor.isActive("underline") ? "active" : ""}`}
          style={{ padding: 4 }}
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          title="Gạch chân (Ctrl+U)"
        >
          <Underline size={13} />
        </button>
        <button
          type="button"
          className={`btn btn-icon ${editor.isActive("strike") ? "active" : ""}`}
          style={{ padding: 4 }}
          onClick={() => editor.chain().focus().toggleStrike().run()}
          title="Gạch ngang"
        >
          <Strikethrough size={13} />
        </button>
        <button
          type="button"
          className={`btn btn-icon ${editor.isActive("highlight") ? "active" : ""}`}
          style={{ padding: 4 }}
          onClick={() => editor.chain().focus().toggleHighlight({ color: "#fef08a" }).run()}
          title="Đánh dấu nổi bật (Highlight)"
        >
          <Highlighter size={13} />
        </button>

        <span style={{ width: 1, height: 16, background: "var(--border)", margin: "0 2px" }} />

        {["#dc2626", "#2563eb", "#111827"].map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => editor.chain().focus().setColor(c).run()}
            title={`Đổi màu chữ (${c})`}
            style={{
              width: 16,
              height: 16,
              borderRadius: "50%",
              background: c,
              border: "1px solid #cbd5e1",
              cursor: "pointer",
              margin: "0 1px",
            }}
          />
        ))}

        <span style={{ width: 1, height: 16, background: "var(--border)", margin: "0 2px" }} />

        <button
          type="button"
          className="btn btn-icon"
          style={{ padding: 4 }}
          onClick={() => editor.chain().focus().setTextAlign("left").run()}
          title="Căn trái"
        >
          <AlignLeft size={13} />
        </button>
        <button
          type="button"
          className="btn btn-icon"
          style={{ padding: 4 }}
          onClick={() => editor.chain().focus().setTextAlign("center").run()}
          title="Căn giữa"
        >
          <AlignCenter size={13} />
        </button>
        <button
          type="button"
          className="btn btn-icon"
          style={{ padding: 4 }}
          onClick={() => editor.chain().focus().setTextAlign("justify").run()}
          title="Căn đều"
        >
          <AlignJustify size={13} />
        </button>

        <span style={{ width: 1, height: 16, background: "var(--border)", margin: "0 2px" }} />

        <button
          type="button"
          className="btn btn-primary"
          style={{ padding: "2px 7px", fontSize: 11 }}
          onClick={onOpenAi}
          title="Mở Trợ lý AI sửa/viết lại đoạn đang chọn"
        >
          <Sparkles size={11} /> {t("AI sửa", "AI Edit")}
        </button>
      </div>
    </BubbleMenu>
  );
}
