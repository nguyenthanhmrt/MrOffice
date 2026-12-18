import { useEffect, useState } from "react";
import { Editor } from "@tiptap/react";
import { Check, GitCompare, History, MessageSquarePlus, RotateCcw, Trash2, X } from "lucide-react";
import { DocComment, DocVersion } from "../../lib/tauriApi";
import { useT } from "../../lib/i18n";

function htmlToWords(html: string): string[] {
  const plain = html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
  return plain ? plain.split(" ") : [];
}

function computeWordDiff(oldHtml: string, newHtml: string): Array<{ type: "same" | "add" | "del"; word: string }> {
  const a = htmlToWords(oldHtml);
  const b = htmlToWords(newHtml);
  // Bounded LCS for crisp, fast word diff
  const m = Math.min(a.length, 400);
  const n = Math.min(b.length, 400);
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const out: Array<{ type: "same" | "add" | "del"; word: string }> = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      out.push({ type: "same", word: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      out.push({ type: "del", word: a[i] });
      i++;
    } else {
      out.push({ type: "add", word: b[j] });
      j++;
    }
  }
  while (i < m) out.push({ type: "del", word: a[i++] });
  while (j < n) out.push({ type: "add", word: b[j++] });
  return out;
}

interface CommentsVersionsPanelProps {
  open: boolean;
  initialSubTab?: "comments" | "versions";
  editor: Editor | null;
  comments: DocComment[];
  versions: DocVersion[];
  onAddComment: (quote: string, text: string) => void;
  onToggleResolveComment: (id: string) => void;
  onDeleteComment: (id: string) => void;
  onSaveVersion: (label: string) => void;
  onRestoreVersion: (ver: DocVersion) => void;
  onClose: () => void;
}

export function CommentsVersionsPanel({
  open,
  initialSubTab = "comments",
  editor,
  comments,
  versions,
  onAddComment,
  onToggleResolveComment,
  onDeleteComment,
  onSaveVersion,
  onRestoreVersion,
  onClose,
}: CommentsVersionsPanelProps) {
  const t = useT();
  const [subTab, setSubTab] = useState<"comments" | "versions">(initialSubTab);
  const [commentText, setCommentText] = useState("");
  const [versionLabel, setVersionLabel] = useState("");
  const [diffVersion, setDiffVersion] = useState<DocVersion | null>(null);

  useEffect(() => {
    if (open) setSubTab(initialSubTab);
  }, [open, initialSubTab]);

  if (!open) return null;

  const handleAddComment = () => {
    if (!commentText.trim()) return;
    let quote = "";
    if (editor) {
      const { from, to } = editor.state.selection;
      if (from !== to) {
        quote = editor.state.doc.textBetween(from, to, " ").slice(0, 100);
      }
    }
    onAddComment(quote || "(Ghi chú chung)", commentText.trim());
    setCommentText("");
  };

  const handleCreateSnapshot = () => {
    const label = versionLabel.trim() || `Phiên bản lúc ${new Date().toLocaleTimeString("vi-VN")}`;
    onSaveVersion(label);
    setVersionLabel("");
  };

  return (
    <aside
      className="no-print"
      style={{
        width: 310,
        borderLeft: "1px solid var(--border)",
        background: "var(--bg-surface)",
        display: "flex",
        flexDirection: "column",
        flexShrink: 0,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          padding: "8px 10px",
          borderBottom: "1px solid var(--border)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 6,
        }}
      >
        <div style={{ display: "flex", gap: 4 }}>
          <button
            type="button"
            className={`btn ${subTab === "comments" ? "btn-primary" : ""}`}
            onClick={() => setSubTab("comments")}
            style={{ fontSize: 12, padding: "4px 8px" }}
          >
            <MessageSquarePlus size={13} /> {t("Bình luận", "Comments")} ({comments.filter((c) => !c.resolved).length})
          </button>
          <button
            type="button"
            className={`btn ${subTab === "versions" ? "btn-primary" : ""}`}
            onClick={() => setSubTab("versions")}
            style={{ fontSize: 12, padding: "4px 8px" }}
          >
            <History size={13} /> {t("Phiên bản", "Versions")} ({versions.length})
          </button>
        </div>
        <button type="button" className="btn btn-icon" onClick={onClose} style={{ width: 24, height: 24, minWidth: 24 }}>
          <X size={14} />
        </button>
      </div>

      {subTab === "comments" ? (
        <div style={{ flex: 1, overflowY: "auto", padding: 12, display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
            {t("Bôi đen đoạn văn bản rồi nhập ghi chú bên dưới (lưu kèm trong file .rodoc).", "Select text and add a comment below (saved inside .rodoc files).")}
          </div>
          <textarea
            className="input-field"
            rows={2}
            placeholder={t("Nhập bình luận / nhắc việc...", "Write a comment or note...")}
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
          />
          <button type="button" className="btn btn-primary" onClick={handleAddComment}>
            {t("Thêm bình luận", "Add Comment")}
          </button>

          {comments.length === 0 ? (
            <div style={{ fontSize: 12.5, color: "var(--text-muted)", textAlign: "center", padding: 16 }}>
              {t("Chưa có bình luận nào.", "No comments yet.")}
            </div>
          ) : (
            comments.map((c) => (
              <div
                key={c.id}
                style={{
                  padding: 10,
                  borderRadius: 8,
                  border: "1px solid var(--border)",
                  background: "var(--bg-surface-2)",
                  opacity: c.resolved ? 0.55 : 1,
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                }}
              >
                <div
                  style={{
                    fontSize: 11.5,
                    color: "var(--accent)",
                    borderLeft: "2px solid var(--accent)",
                    paddingLeft: 6,
                    fontStyle: "italic",
                  }}
                >
                  “{c.quote}”
                </div>
                <div style={{ fontSize: 13 }}>{c.text}</div>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 11, color: "var(--text-muted)" }}>
                  <span>{c.created_at}</span>
                  <div style={{ display: "flex", gap: 4 }}>
                    <button
                      type="button"
                      className="btn"
                      style={{ padding: "2px 6px", fontSize: 11 }}
                      onClick={() => onToggleResolveComment(c.id)}
                    >
                      <Check size={12} /> {c.resolved ? "Mở lại" : "Xong"}
                    </button>
                    <button
                      type="button"
                      className="btn btn-icon"
                      style={{ width: 22, height: 22, minWidth: 22, color: "var(--danger)" }}
                      onClick={() => onDeleteComment(c.id)}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <div style={{ flex: 1, overflowY: "auto", padding: 12, display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
            Chụp mốc phiên bản để dễ dàng quay lại trạng thái cũ bất cứ lúc nào (lưu trong <code>.rodoc</code>).
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <input
              className="input-field"
              style={{ flex: 1 }}
              placeholder="Tên mốc (vd: Bản nháp 1)..."
              value={versionLabel}
              onChange={(e) => setVersionLabel(e.target.value)}
            />
            <button type="button" className="btn btn-primary" onClick={handleCreateSnapshot}>
              Lưu mốc
            </button>
          </div>

          {versions.length === 0 ? (
            <div style={{ fontSize: 12.5, color: "var(--text-muted)", textAlign: "center", padding: 16 }}>
              Chưa có mốc phiên bản nào.
            </div>
          ) : (
            versions.map((v) => (
              <div
                key={v.id}
                style={{
                  padding: 10,
                  borderRadius: 8,
                  border: "1px solid var(--border)",
                  background: "var(--bg-surface-2)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {v.label}
                  </div>
                  <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{v.saved_at}</div>
                </div>
                <div style={{ display: "flex", gap: 4 }}>
                  <button
                    type="button"
                    className="btn"
                    style={{ fontSize: 11.5, padding: "4px 7px" }}
                    onClick={() => setDiffVersion(diffVersion?.id === v.id ? null : v)}
                    title="So sánh với bản hiện tại"
                  >
                    <GitCompare size={12} /> So sánh
                  </button>
                  <button
                    type="button"
                    className="btn"
                    style={{ fontSize: 11.5, padding: "4px 7px" }}
                    onClick={() => onRestoreVersion(v)}
                  >
                    <RotateCcw size={12} /> Khôi phục
                  </button>
                </div>
              </div>
            ))
          )}

          {diffVersion && editor && (
            <div
              style={{
                padding: 10,
                borderRadius: 8,
                border: "1px solid var(--accent)",
                background: "var(--bg-surface-2)",
                display: "flex",
                flexDirection: "column",
                gap: 6,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontWeight: 700 }}>
                <span>So sánh: {diffVersion.label} → Hiện tại</span>
                <button type="button" className="btn btn-icon" style={{ width: 20, height: 20, minWidth: 20 }} onClick={() => setDiffVersion(null)}>
                  <X size={12} />
                </button>
              </div>
              <div style={{ fontSize: 12.5, lineHeight: 1.6, maxHeight: 220, overflowY: "auto" }}>
                {computeWordDiff(diffVersion.html, editor.getHTML()).map((d, idx) => (
                  <span
                    key={idx}
                    style={
                      d.type === "add"
                        ? { background: "#dcfce7", color: "#166534", padding: "0 2px", borderRadius: 2 }
                        : d.type === "del"
                        ? { background: "#fee2e2", color: "#991b1b", textDecoration: "line-through", padding: "0 2px", borderRadius: 2 }
                        : undefined
                    }
                  >
                    {d.word}{" "}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
