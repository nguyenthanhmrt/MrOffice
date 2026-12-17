import { useState } from "react";
import { Editor } from "@tiptap/react";
import { Code2, Maximize2, Play, Plus, Save, Search, Trash2, X } from "lucide-react";
import { BUILTIN_SCRIPTS, SCRIPT_CATEGORIES, UserScript } from "./scriptTemplates";

const SCRIPTS_KEY = "doc_studio_user_scripts_v1";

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
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [expanded, setExpanded] = useState(false);

  const current = allScripts.find((s) => s.id === selectedId) ?? allScripts[0];
  const [editName, setEditName] = useState(current.name);
  const [editCode, setEditCode] = useState(current.code);
  const [logs, setLogs] = useState<string[]>([]);

  if (!open) return null;

  const filteredScripts = allScripts.filter((s) => {
    const matchCat = categoryFilter === "all" || s.category === categoryFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchQ =
      !q ||
      s.name.toLowerCase().includes(q) ||
      s.description.toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  const saveCustomList = (next: UserScript[]) => {
    setCustomScripts(next);
    try {
      localStorage.setItem(SCRIPTS_KEY, JSON.stringify(next));
    } catch {}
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
      name: "Script cá nhân mới",
      category: "custom",
      description: "Script tự viết bởi người dùng.",
      code: `// API có sẵn:
// doc.getText(), doc.getHtml(), doc.setHtml(html)
// doc.insertText(text), doc.getSelectedText(), doc.replaceSelection(text)
// doc.replaceAll(from, to), doc.log(msg)
doc.log('Xin chào từ Script!');`,
    };
    const next = [...customScripts, item];
    saveCustomList(next);
    setCategoryFilter("all");
    selectScript(item);
  };

  const handleSaveCurrent = () => {
    if (current.builtin) {
      const forked: UserScript = {
        id: `user-${Date.now()}`,
        name: `${editName} (tùy chỉnh)`,
        category: "custom",
        description: current.description,
        code: editCode,
      };
      const next = [...customScripts, forked];
      saveCustomList(next);
      selectScript(forked);
      setLogs(["Đã lưu bản tùy chỉnh vào mục Script cá nhân."]);
      return;
    }
    const next = customScripts.map((s) =>
      s.id === current.id ? { ...s, name: editName, code: editCode } : s
    );
    saveCustomList(next);
    setLogs(["Đã lưu thay đổi script."]);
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

  const editorBody = (
    <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: expanded ? "row" : "column", gap: 10, padding: 12, overflow: "hidden" }}>
      {/* Template browser */}
      <div
        style={{
          width: expanded ? 290 : "100%",
          maxHeight: expanded ? "100%" : 210,
          display: "flex",
          flexDirection: "column",
          gap: 6,
          flexShrink: 0,
        }}
      >
        <div style={{ display: "flex", gap: 6 }}>
          <div style={{ position: "relative", flex: 1, display: "flex", alignItems: "center" }}>
            <Search size={13} style={{ position: "absolute", left: 8, color: "var(--text-muted)" }} />
            <input
              className="input-field"
              style={{ width: "100%", paddingLeft: 26, fontSize: 12 }}
              placeholder={`Tìm trong ${allScripts.length} mẫu script...`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <button type="button" className="btn btn-icon" onClick={handleNewScript} title="Tạo script mới">
            <Plus size={14} />
          </button>
        </div>

        <select
          className="input-field"
          style={{ fontSize: 12 }}
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
        >
          <option value="all">Tất cả nhóm ({allScripts.length} mẫu)</option>
          {Object.entries(SCRIPT_CATEGORIES).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>

        <div
          style={{
            flex: 1,
            overflowY: "auto",
            border: "1px solid var(--border)",
            borderRadius: 6,
            background: "var(--bg-surface-2)",
            padding: 4,
            display: "flex",
            flexDirection: "column",
            gap: 2,
          }}
        >
          {filteredScripts.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => selectScript(s)}
              style={{
                textAlign: "left",
                border: "none",
                borderRadius: 5,
                padding: "6px 8px",
                cursor: "pointer",
                background: s.id === current.id ? "var(--bg-active)" : "transparent",
                color: s.id === current.id ? "var(--accent)" : "var(--text-primary)",
                fontSize: 12,
              }}
            >
              <div style={{ fontWeight: s.id === current.id ? 700 : 500 }}>{s.name}</div>
              <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 1 }}>{s.description}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Code editor + Run controls */}
      <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", gap: 8 }}>
        <input
          className="input-field"
          value={editName}
          onChange={(e) => setEditName(e.target.value)}
          placeholder="Tên script..."
        />

        <textarea
          className="input-field"
          style={{
            flex: 1,
            minHeight: expanded ? 280 : 150,
            fontFamily: "Consolas, Courier New, monospace",
            fontSize: 12,
            lineHeight: 1.5,
            resize: "none",
          }}
          value={editCode}
          onChange={(e) => setEditCode(e.target.value)}
          onKeyDown={(e) => {
            if (e.ctrlKey && e.key === "Enter") {
              e.preventDefault();
              handleRun();
            }
          }}
        />

        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <button type="button" className="btn btn-primary" style={{ flex: 1 }} onClick={handleRun} title="Chạy script (Ctrl+Enter)">
            <Play size={14} /> Chạy Script (Ctrl+Enter)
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
              maxHeight: 130,
              overflowY: "auto",
            }}
          >
            {logs.join("\n")}
          </div>
        )}
      </div>
    </div>
  );

  if (expanded) {
    return (
      <div className="modal-backdrop no-print" onClick={() => setExpanded(false)}>
        <div
          className="modal-card"
          style={{ width: "min(960px, 95vw)", height: "min(680px, 90vh)" }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="modal-header">
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <Code2 size={16} color="var(--accent)" /> Trình Edit Script — {BUILTIN_SCRIPTS.length} mẫu có sẵn
            </span>
            <div style={{ display: "flex", gap: 6 }}>
              <button type="button" className="btn" onClick={() => setExpanded(false)}>
                Thu gọn về bảng bên
              </button>
              <button type="button" className="btn btn-icon" onClick={onClose}>
                <X size={15} />
              </button>
            </div>
          </div>
          {editorBody}
        </div>
      </div>
    );
  }

  return (
    <aside
      className="no-print"
      style={{
        width: 360,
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
          <Code2 size={15} color="var(--accent)" /> Script ({BUILTIN_SCRIPTS.length} mẫu)
        </span>
        <div style={{ display: "flex", gap: 4 }}>
          <button
            type="button"
            className="btn btn-icon"
            onClick={() => setExpanded(true)}
            title="Phóng to trình soạn thảo Script"
            style={{ width: 26, height: 26, minWidth: 26 }}
          >
            <Maximize2 size={13} />
          </button>
          <button type="button" className="btn btn-icon" onClick={onClose} style={{ width: 26, height: 26, minWidth: 26 }}>
            <X size={14} />
          </button>
        </div>
      </div>
      {editorBody}
    </aside>
  );
}
