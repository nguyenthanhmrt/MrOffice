import { useState } from "react";
import { Editor } from "@tiptap/react";
import { Code2, Play, Plus, Save, Trash2, X } from "lucide-react";

interface UserScript {
  id: string;
  name: string;
  code: string;
  builtin?: boolean;
}

const SCRIPTS_KEY = "doc_studio_user_scripts_v1";

const BUILTIN_SCRIPTS: UserScript[] = [
  {
    id: "builtin-clean-spaces",
    name: "Chuẩn hóa khoảng trắng & dấu câu",
    builtin: true,
    code: `// Xóa khoảng trắng thừa và chuẩn hóa dấu chấm/phẩy
let html = doc.getHtml();
html = html.replace(/\\s+([,.;:!?])/g, '$1');
html = html.replace(/ {2,}/g, ' ');
doc.setHtml(html);
doc.log('Đã chuẩn hóa khoảng trắng & dấu câu.');`,
  },
  {
    id: "builtin-insert-date",
    name: "Chèn ngày giờ hiện tại",
    builtin: true,
    code: `const now = new Date();
const vn = now.toLocaleString('vi-VN');
doc.insertText('Ngày ' + vn);
doc.log('Đã chèn: ' + vn);`,
  },
  {
    id: "builtin-remove-empty-lines",
    name: "Xóa các dòng trống thừa",
    builtin: true,
    code: `const cleaned = doc.getHtml().replace(/(<p><\\/p>){2,}/g, '<p></p>');
doc.setHtml(cleaned);
doc.log('Đã dọn sạch các dòng trống thừa.');`,
  },
  {
    id: "builtin-title-case",
    name: "Viết Hoa Chữ Cái Đầu Từ (đoạn chọn)",
    builtin: true,
    code: `const sel = doc.getSelectedText();
if (!sel) {
  doc.log('Hãy bôi đen đoạn văn bản cần đổi chữ trước.');
} else {
  const out = sel.replace(/(^|\\s)(\\S)/g, (m, sp, ch) => sp + ch.toUpperCase());
  doc.replaceSelection(out);
  doc.log('Đã chuyển sang Title Case.');
}`,
  },
  {
    id: "builtin-word-stats",
    name: "Thống kê Top 10 từ lặp nhiều nhất",
    builtin: true,
    code: `const words = doc.getText().toLowerCase().match(/[\\p{L}\\p{N}]+/gu) || [];
const freq = {};
for (const w of words) {
  if (w.length < 2) continue;
  freq[w] = (freq[w] || 0) + 1;
}
const top = Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 10);
doc.log('Tổng số từ: ' + words.length);
top.forEach(([w, c], i) => doc.log((i + 1) + '. ' + w + ' (' + c + ' lần)'));`,
  },
];

function loadCustomScripts(): UserScript[] {
  try {
    const raw = localStorage.getItem(SCRIPTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

interface ScriptPanelProps {
  open: boolean;
  editor: Editor | null;
  onClose: () => void;
}

export function ScriptPanel({ open, editor, onClose }: ScriptPanelProps) {
  const [customScripts, setCustomScripts] = useState<UserScript[]>(() => loadCustomScripts());
  const allScripts = [...BUILTIN_SCRIPTS, ...customScripts];
  const [selectedId, setSelectedId] = useState<string>(BUILTIN_SCRIPTS[0].id);
  const current = allScripts.find((s) => s.id === selectedId) ?? allScripts[0];

  const [editName, setEditName] = useState(current.name);
  const [editCode, setEditCode] = useState(current.code);
  const [logs, setLogs] = useState<string[]>([]);

  if (!open) return null;

  const saveCustomList = (next: UserScript[]) => {
    setCustomScripts(next);
    try {
      localStorage.setItem(SCRIPTS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const selectScript = (s: UserScript) => {
    setSelectedId(s.id);
    setEditName(s.name);
    setEditCode(s.code);
    setLogs([]);
  };

  const handleNewScript = () => {
    const item: UserScript = {
      id: `user-${Date.now()}`,
      name: "Script mới",
      code: `// API có sẵn: doc.getText(), doc.getHtml(), doc.setHtml(html),\n// doc.insertText(text), doc.getSelectedText(), doc.replaceSelection(text), doc.log(msg)\ndoc.log('Xin chào từ Script!');`,
    };
    const next = [...customScripts, item];
    saveCustomList(next);
    selectScript(item);
  };

  const handleSaveCurrent = () => {
    if (current.builtin) {
      // Fork built-in into a new custom script
      const forked: UserScript = {
        id: `user-${Date.now()}`,
        name: `${editName} (tùy chỉnh)`,
        code: editCode,
      };
      const next = [...customScripts, forked];
      saveCustomList(next);
      selectScript(forked);
      setLogs(["Đã lưu thành script cá nhân mới."]);
      return;
    }
    const next = customScripts.map((s) =>
      s.id === current.id ? { ...s, name: editName, code: editCode } : s
    );
    saveCustomList(next);
    setLogs(["Đã lưu script."]);
  };

  const handleDeleteCurrent = () => {
    if (current.builtin) return;
    const next = customScripts.filter((s) => s.id !== current.id);
    saveCustomList(next);
    selectScript(BUILTIN_SCRIPTS[0]);
  };

  const handleRun = () => {
    if (!editor) return;
    const outLogs: string[] = [];
    const docApi = {
      getText: () => editor.getText(),
      getHtml: () => editor.getHTML(),
      setHtml: (html: string) => editor.commands.setContent(html, true),
      insertText: (text: string) => editor.chain().focus().insertContent(text).run(),
      getSelectedText: () => {
        const { from, to } = editor.state.selection;
        return from === to ? "" : editor.state.doc.textBetween(from, to, "\n");
      },
      replaceSelection: (text: string) =>
        editor.chain().focus().deleteSelection().insertContent(text).run(),
      replaceAll: (from: string, to: string) => {
        const html = editor.getHTML();
        const parts = html.split(/(<[^>]+>)/g);
        const updated = parts
          .map((p) => (p.startsWith("<") ? p : p.split(from).join(to)))
          .join("");
        editor.commands.setContent(updated, true);
      },
      log: (msg: unknown) => outLogs.push(String(msg)),
    };

    try {
      const fn = new Function("doc", `"use strict";\n${editCode}`);
      fn(docApi);
      if (outLogs.length === 0) outLogs.push("Chạy script hoàn tất.");
      setLogs(outLogs);
    } catch (err) {
      setLogs([`Lỗi khi chạy script: ${String(err)}`]);
    }
  };

  return (
    <aside
      className="no-print"
      style={{
        width: 340,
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
          padding: "10px 12px",
          borderBottom: "1px solid var(--border)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          fontWeight: 700,
          fontSize: 13.5,
        }}
      >
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <Code2 size={15} color="var(--accent)" /> Script / Macro tự động
        </span>
        <button type="button" className="btn btn-icon" onClick={onClose} style={{ width: 26, height: 26, minWidth: 26 }}>
          <X size={14} />
        </button>
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: 12, display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ display: "flex", gap: 6 }}>
          <select
            className="input-field"
            style={{ flex: 1 }}
            value={selectedId}
            onChange={(e) => {
              const found = allScripts.find((s) => s.id === e.target.value);
              if (found) selectScript(found);
            }}
          >
            <optgroup label="Script mẫu có sẵn">
              {BUILTIN_SCRIPTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </optgroup>
            {customScripts.length > 0 && (
              <optgroup label="Script cá nhân">
                {customScripts.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
          <button type="button" className="btn btn-icon" onClick={handleNewScript} title="Tạo script mới">
            <Plus size={15} />
          </button>
        </div>

        <input
          className="input-field"
          value={editName}
          onChange={(e) => setEditName(e.target.value)}
          placeholder="Tên script..."
        />

        <textarea
          className="input-field"
          rows={11}
          value={editCode}
          onChange={(e) => setEditCode(e.target.value)}
          style={{ fontFamily: "Consolas, Courier New, monospace", fontSize: 12, lineHeight: 1.45 }}
        />

        <div style={{ display: "flex", gap: 6 }}>
          <button type="button" className="btn btn-primary" style={{ flex: 1 }} onClick={handleRun}>
            <Play size={14} /> Chạy Script
          </button>
          <button type="button" className="btn" onClick={handleSaveCurrent} title="Lưu script">
            <Save size={14} /> Lưu
          </button>
          {!current.builtin && (
            <button type="button" className="btn btn-icon" onClick={handleDeleteCurrent} title="Xóa script" style={{ color: "var(--danger)" }}>
              <Trash2 size={14} />
            </button>
          )}
        </div>

        {logs.length > 0 && (
          <div
            style={{
              padding: 8,
              borderRadius: 6,
              background: "var(--bg-surface-2)",
              border: "1px solid var(--border)",
              fontFamily: "Consolas, monospace",
              fontSize: 12,
              whiteSpace: "pre-wrap",
              maxHeight: 150,
              overflowY: "auto",
            }}
          >
            {logs.join("\n")}
          </div>
        )}
      </div>
    </aside>
  );
}
