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
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [matchIdx, setMatchIdx] = useState(0);
  const [status, setStatus] = useState("");

  if (!open || !editor) return null;

  const findAllRanges = (q: string): Array<{ from: number; to: number }> => {
    if (!q) return [];
    const needle = caseSensitive ? q : q.toLowerCase();
    const ranges: Array<{ from: number; to: number }> = [];
    editor.state.doc.descendants((node, pos) => {
      if (!node.isText || !node.text) return;
      const hay = caseSensitive ? node.text : node.text.toLowerCase();
      let idx = hay.indexOf(needle);
      while (idx !== -1) {
        ranges.push({ from: pos + idx, to: pos + idx + q.length });
        idx = hay.indexOf(needle, idx + Math.max(1, needle.length));
      }
    });
    return ranges;
  };

  const jumpToMatch = (dir: 1 | -1) => {
    if (!query) {
      setStatus("");
      return;
    }
    const ranges = findAllRanges(query);
    if (ranges.length === 0) {
      setStatus(t("Không tìm thấy", "No matches"));
      return;
    }
    const nextIdx = ((matchIdx + dir) % ranges.length + ranges.length) % ranges.length;
    setMatchIdx(nextIdx);
    const hit = ranges[nextIdx];
    editor.chain().focus().setTextSelection({ from: hit.from, to: hit.to }).scrollIntoView().run();
    setStatus(`${nextIdx + 1} / ${ranges.length}`);
  };

  const handleFindCount = () => {
    if (!query) {
      setStatus("");
      return;
    }
    const ranges = findAllRanges(query);
    if (ranges.length === 0) {
      setStatus(t("Không tìm thấy", "No matches"));
      return;
    }
    setMatchIdx(0);
    editor.chain().focus().setTextSelection({ from: ranges[0].from, to: ranges[0].to }).scrollIntoView().run();
    setStatus(`1 / ${ranges.length}`);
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
    const escapedRe = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(escapedRe, caseSensitive ? "g" : "gi");
    let count = 0;
    const updated = parts
      .map((part) => {
        if (part.startsWith("<")) return part;
        const decoded = decodeHtml(part);
        const matches = decoded.match(re);
        if (matches && matches.length > 0) {
          count += matches.length;
          return encodeHtml(decoded.replace(re, () => replacement));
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
        onChange={(e) => { setQuery(e.target.value); setMatchIdx(0); }}
        onKeyDown={(e) => {
          if (e.key === "Enter") jumpToMatch(e.shiftKey ? -1 : 1);
          else if (e.key === "Escape") onClose();
        }}
      />
      <button type="button" className="btn" onClick={handleFindCount}>
        {t("Tìm", "Find")}
      </button>
      <button type="button" className="btn btn-icon" onClick={() => jumpToMatch(-1)} title={t("Kết quả trước (Shift+Enter)", "Previous match")}>▲</button>
      <button type="button" className="btn btn-icon" onClick={() => jumpToMatch(1)} title={t("Kết quả tiếp (Enter)", "Next match")}>▼</button>
      <button
        type="button"
        className={`btn btn-icon ${caseSensitive ? "active" : ""}`}
        onClick={() => setCaseSensitive((v) => !v)}
        title={t("Phân biệt HOA/thường", "Match case")}
        style={{ fontSize: 11, fontWeight: 700 }}
      >
        Aa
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
