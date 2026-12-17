import { useState } from "react";
import { Editor } from "@tiptap/react";
import { Replace, Search, X } from "lucide-react";
import { useT } from "../../lib/i18n";

interface FindReplaceBarProps {
  editor: Editor | null;
  open: boolean;
  onClose: () => void;
}

export function FindReplaceBar({ editor, open, onClose }: FindReplaceBarProps) {
  const t = useT();
  const [query, setQuery] = useState("");
  const [replacement, setReplacement] = useState("");
  const [status, setStatus] = useState("");

  if (!open || !editor) return null;

  const handleFindCount = () => {
    if (!query) {
      setStatus("");
      return;
    }
    const text = editor.getText();
    const matches = text.split(query).length - 1;
    setStatus(matches > 0 ? t(`Tìm thấy ${matches} kết quả`, `Found ${matches} matches`) : t("Không tìm thấy", "No matches"));
  };

  const decodeHtml = (s: string) =>
    s
      .replace(/&nbsp;/g, " ")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&amp;/g, "&");

  const encodeHtml = (s: string) =>
    s
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const handleReplaceAll = () => {
    if (!query) return;
    const html = editor.getHTML();
    const parts = html.split(/(<[^>]+>)/g);
    let count = 0;
    const updated = parts
      .map((part) => {
        if (part.startsWith("<")) return part;
        const decoded = decodeHtml(part);
        const pieces = decoded.split(query);
        if (pieces.length > 1) {
          count += pieces.length - 1;
          return encodeHtml(pieces.join(replacement));
        }
        return part;
      })
      .join("");
    if (count > 0) {
      editor.commands.setContent(updated, true);
      setStatus(t(`Đã thay thế ${count} vị trí`, `Replaced ${count} occurrences`));
    } else {
      setStatus(t("Không tìm thấy để thay thế", "Nothing to replace"));
    }
  };

  return (
    <div className="find-bar no-print">
      <Search size={15} />
      <input
        className="input-field"
        placeholder={t("Tìm kiếm...", "Find...")}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && handleFindCount()}
      />
      <button type="button" className="btn" onClick={handleFindCount}>
        {t("Tìm", "Find")}
      </button>
      <input
        className="input-field"
        placeholder={t("Thay bằng...", "Replace with...")}
        value={replacement}
        onChange={(e) => setReplacement(e.target.value)}
      />
      <button type="button" className="btn" onClick={handleReplaceAll}>
        <Replace size={14} /> {t("Thay tất cả", "Replace All")}
      </button>
      {status && <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>{status}</span>}
      <button type="button" className="btn btn-icon" onClick={onClose} style={{ marginLeft: "auto" }}>
        <X size={15} />
      </button>
    </div>
  );
}
