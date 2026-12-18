import { useEffect, useRef, useState } from "react";
import { Editor } from "@tiptap/react";
import {
  Code2,
  Download,
  Globe,
  Link2,
  Loader2,
  Maximize2,
  Play,
  Plus,
  Save,
  Search,
  Sparkles,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { BUILTIN_SCRIPTS, SCRIPT_CATEGORIES, UserScript } from "./scriptTemplates";
import { isVbsMacro, runVbsDocumentMacro, VBS_MACRO_TEMPLATES } from "./vbsRunner";
import { OnlineScriptResult, tauriApi } from "../../lib/tauriApi";
import { open as openFileDialog } from "@tauri-apps/plugin-dialog";
import { readTextFile } from "@tauri-apps/plugin-fs";
import { getActiveAiCredentials, loadAiConfig } from "../../lib/aiConfig";
import { useT } from "../../lib/i18n";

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

function extractJsCode(raw: string): string {
  const fence = raw.match(/```(?:javascript|js)?\s*\n([\s\S]*?)```/i);
  return (fence ? fence[1] : raw).trim();
}

interface ScriptPanelProps {
  open: boolean;
  editor: Editor | null;
  onClose: () => void;
}

export function ScriptPanel({ open, editor, onClose }: ScriptPanelProps) {
  const t = useT();
  const [customScripts, setCustomScripts] = useState<UserScript[]>(() => loadCustomScripts());
  const allScripts = [...VBS_MACRO_TEMPLATES, ...BUILTIN_SCRIPTS, ...customScripts];
  const [activeTab, setActiveTab] = useState<"library" | "online">("library");
  const [selectedId, setSelectedId] = useState<string>(VBS_MACRO_TEMPLATES[0].id);
  const [vbsRunning, setVbsRunning] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [expanded, setExpanded] = useState(false);

  const current = allScripts.find((s) => s.id === selectedId) ?? allScripts[0];
  const [editName, setEditName] = useState(current.name);
  const [editCode, setEditCode] = useState(current.code);
  const [logs, setLogs] = useState<string[]>([]);
  const [lastRunOk, setLastRunOk] = useState<boolean | null>(null);
  const lastSelRef = useRef<{ from: number; to: number; text: string } | null>(null);

  useEffect(() => {
    if (!editor) return;
    const syncSel = () => {
      const { from, to } = editor.state.selection;
      if (from !== to) {
        lastSelRef.current = {
          from,
          to,
          text: editor.state.doc.textBetween(from, to, "\n"),
        };
      }
    };
    syncSel();
    editor.on("selectionUpdate", syncSel);
    return () => {
      editor.off("selectionUpdate", syncSel);
    };
  }, [editor]);

  // Online / AI states
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [onlineQuery, setOnlineQuery] = useState("vietnamese text formatter");
  const [onlineLoading, setOnlineLoading] = useState(false);
  const [onlineResults, setOnlineResults] = useState<OnlineScriptResult[]>([]);
  const [importUrl, setImportUrl] = useState("");
  const [urlLoading, setUrlLoading] = useState(false);
  const [onlineMsg, setOnlineMsg] = useState("");

  if (!open) return null;

  const filteredScripts = allScripts.filter((s) => {
    const matchCat = categoryFilter === "all" || s.category === categoryFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchQ =
      !q ||
      s.name.toLowerCase().includes(q) ||
      s.description.toLowerCase().includes(q) ||
      (s.tags && s.tags.some((t) => t.toLowerCase().includes(q)));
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
    setActiveTab("library");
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

  const runScriptCode = (codeToRun: string) => {
    if (!editor) {
      setLastRunOk(false);
      setLogs(["Trình soạn thảo chưa sẵn sàng. Hãy bấm vào trang giấy rồi thử lại."]);
      return;
    }
    const outLogs: string[] = [];
    const getActiveRange = () => {
      const { from, to } = editor.state.selection;
      if (from !== to) {
        return { from, to, text: editor.state.doc.textBetween(from, to, "\n") };
      }
      const saved = lastSelRef.current;
      if (saved && saved.to <= editor.state.doc.content.size && saved.from < saved.to) {
        return saved;
      }
      return null;
    };

    const docApi = {
      getText: () => editor.getText(),
      getHtml: () => editor.getHTML(),
      setHtml: (html: string) => editor.commands.setContent(html, true),
      insertText: (text: string) => editor.chain().focus().insertContent(text).run(),
      getSelectedText: () => getActiveRange()?.text ?? "",
      replaceSelection: (text: string) => {
        const range = getActiveRange();
        if (range) {
          editor
            .chain()
            .focus()
            .setTextSelection({ from: range.from, to: range.to })
            .deleteSelection()
            .insertContent(text)
            .run();
          lastSelRef.current = null;
        } else {
          editor.chain().focus().insertContent(text).run();
        }
      },
      replaceAll: (from: string, to: string) => {
        if (!from) return;
        const html = editor.getHTML();
        const parts = html.split(/(<[^>]+>)/g);
        const updated = parts
          .map((p) => (p.startsWith("<") ? p : p.split(from).join(to)))
          .join("");
        editor.commands.setContent(updated, true);
      },
      log: (msg: unknown) => outLogs.push(String(msg)),
    };

    if (isVbsMacro(codeToRun)) {
      const res = runVbsDocumentMacro(codeToRun, editor, docApi);
      setLastRunOk(res.ok);
      setLogs(res.logs);
      return;
    }

    try {
      const fn = new Function("doc", `"use strict";\n${codeToRun}`);
      fn(docApi);
      if (outLogs.length === 0) outLogs.push("Đã chạy script thành công.");
      setLastRunOk(true);
      setLogs(outLogs);
    } catch (err) {
      setLastRunOk(false);
      setLogs([`Lỗi khi chạy script: ${String(err)}`]);
    }
  };

  const handleRun = () => runScriptCode(editCode);

  const handleRunWindowsVbs = async () => {
    setVbsRunning(true);
    setLogs(["Đang thực thi VBScript qua Windows Script Host (cscript.exe)..."]);
    try {
      const output = await tauriApi.runWindowsVbs(editCode);
      setLastRunOk(true);
      setLogs(output.split(/\r?\n/).filter(Boolean));
    } catch (err) {
      setLastRunOk(false);
      setLogs([`Lỗi Windows VBS: ${String(err)}`]);
    } finally {
      setVbsRunning(false);
    }
  };

  const handleImportVbsFile = async () => {
    try {
      const selected = await openFileDialog({
        multiple: false,
        filters: [{ name: "VBS / VBA / JS Macro", extensions: ["vbs", "bas", "vba", "js", "txt"] }],
      });
      if (typeof selected !== "string") return;
      const content = await readTextFile(selected);
      const fname = selected.split(/[\\/]/).pop() || "Macro VBS";
      const item: UserScript = {
        id: `user-vbs-${Date.now()}`,
        name: `VBS: ${fname}`,
        category: "vbs",
        description: `Macro nhập từ tệp ${fname}`,
        code: content,
      };
      const next = [...customScripts, item];
      saveCustomList(next);
      selectScript(item);
      setLogs([`Đã nhập tệp Macro: ${fname}`]);
    } catch (err) {
      setLastRunOk(false);
      setLogs([`Không thể đọc tệp Macro: ${String(err)}`]);
    }
  };

  const handleGenerateWithAi = async () => {
    const req = aiPrompt.trim();
    if (!req) return;
    setAiLoading(true);
    setOnlineMsg("");
    try {
      const cfg = loadAiConfig();
      const active = getActiveAiCredentials(cfg);
      const systemPrompt = [
        "Bạn là chuyên gia viết Macro JavaScript cho trình soạn thảo Doc Studio.",
        "Chỉ trả về duy nhất mã JavaScript thuần (không giải thích thừa), dùng đối tượng `doc` có sẵn các hàm:",
        "- doc.getText(): lấy toàn bộ chữ thuần",
        "- doc.getHtml(): lấy HTML toàn tài liệu",
        "- doc.setHtml(html): ghi đè HTML toàn tài liệu",
        "- doc.insertText(htmlOrText): chèn tại vị trí con trỏ",
        "- doc.getSelectedText(): lấy đoạn đang bôi đen",
        "- doc.replaceSelection(htmlOrText): thay thế đoạn đang bôi đen",
        "- doc.replaceAll(from, to): tìm & thay thế toàn bài (an toàn không làm hỏng thẻ HTML)",
        "- doc.log(msg): in thông báo kết quả bằng tiếng Việt",
      ].join("\n");

      const reply = await tauriApi.aiChat({
        provider: active.provider,
        base_url: active.baseUrl,
        api_key: active.apiKey,
        model: active.model,
        system_prompt: systemPrompt,
        user_prompt: `Viết script cho yêu cầu sau: ${req}`,
      });

      const code = extractJsCode(reply);
      const item: UserScript = {
        id: `ai-${Date.now()}`,
        name: `AI: ${req.slice(0, 46)}`,
        category: "online",
        description: `Tạo tự động bởi AI (${active.model})`,
        code,
      };
      saveCustomList([...customScripts, item]);
      selectScript(item);
      setLogs(["AI đã tạo xong script và lưu vào mục Tải từ Online / AI. Nhấn Chạy để thử!"]);
      setAiPrompt("");
    } catch (err) {
      setOnlineMsg(`Lỗi AI: ${String(err)}`);
    } finally {
      setAiLoading(false);
    }
  };

  const handleSearchGithub = async () => {
    if (!onlineQuery.trim()) return;
    setOnlineLoading(true);
    setOnlineMsg("");
    try {
      const items = await tauriApi.scriptsSearchOnline(onlineQuery);
      setOnlineResults(items);
      if (items.length === 0) setOnlineMsg("Không tìm thấy kho script phù hợp trên GitHub.");
    } catch (err) {
      setOnlineMsg(String(err));
    } finally {
      setOnlineLoading(false);
    }
  };

  const handleImportFromUrl = async (urlToFetch?: string, suggestedName?: string) => {
    const target = (urlToFetch ?? importUrl).trim();
    if (!target) return;
    setUrlLoading(true);
    setOnlineMsg("");
    try {
      const code = await tauriApi.scriptsFetchUrl(target);
      const item: UserScript = {
        id: `online-${Date.now()}`,
        name: suggestedName ? `Online: ${suggestedName}` : `Online: ${target.split("/").pop() || "script.js"}`,
        category: "online",
        description: `Tải từ ${target}`,
        sourceUrl: target,
        code,
      };
      saveCustomList([...customScripts, item]);
      selectScript(item);
      setLogs([`Đã tải script từ ${target} và lưu dùng offline.`]);
      if (!urlToFetch) setImportUrl("");
    } catch (err) {
      setOnlineMsg(`Không tải được script: ${String(err)}`);
    } finally {
      setUrlLoading(false);
    }
  };

  const libraryView = (
    <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: expanded ? "row" : "column", gap: 10, padding: 12, overflowY: "auto" }}>
      {/* Template browser */}
      <div
        style={{
          width: expanded ? 340 : "100%",
          maxHeight: expanded ? "100%" : 230,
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
              placeholder={t(`Tìm trong ${allScripts.length} mẫu script...`, `Search ${allScripts.length} scripts...`)}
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
          <option value="all">{t(`Tất cả nhóm (${allScripts.length} mẫu)`, `All categories (${allScripts.length})`)}</option>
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
            <div
              key={s.id}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 4,
                borderRadius: 5,
                padding: "4px 6px",
                background: s.id === current.id ? "var(--bg-active)" : "transparent",
              }}
            >
              <button
                type="button"
                onClick={() => selectScript(s)}
                style={{
                  flex: 1,
                  textAlign: "left",
                  border: "none",
                  background: "transparent",
                  cursor: "pointer",
                  color: s.id === current.id ? "var(--accent)" : "var(--text-primary)",
                  fontSize: 12,
                  padding: 0,
                }}
              >
                <div style={{ fontWeight: s.id === current.id ? 700 : 500 }}>{s.name}</div>
                <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 1 }}>{s.description}</div>
              </button>
              <button
                type="button"
                className="btn btn-primary"
                style={{ padding: "3px 7px", fontSize: 11, flexShrink: 0 }}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  selectScript(s);
                  runScriptCode(s.code);
                }}
                title="Chạy ngay mẫu script này"
              >
                <Play size={11} />
              </button>
            </div>
          ))}
          {filteredScripts.length === 0 && (
            <div style={{ padding: 12, fontSize: 12, color: "var(--text-muted)", textAlign: "center" }}>
              Không có mẫu khớp "{searchQuery}". Thử chuyển sang tab <strong>Tìm Online & AI</strong> để tạo ngay!
            </div>
          )}
        </div>
      </div>

      {/* Code editor + Run controls (Controls & Logs pinned at top so always visible!) */}
      <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", gap: 8 }}>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
          <button
            type="button"
            className="btn btn-primary"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleRun}
            title="Chạy Macro JS hoặc VBS/VBA trực tiếp trên tài liệu (Ctrl+Enter)"
          >
            <Play size={13} /> {isVbsMacro(editCode) ? t("Chạy Macro VBS", "Run VBS Macro") : t("Chạy script", "Run Script")}
          </button>
          {isVbsMacro(editCode) && (
            <button
              type="button"
              className="btn"
              disabled={vbsRunning}
              onClick={handleRunWindowsVbs}
              title={t("Chạy kịch bản VBScript bằng Windows Script Host (cscript.exe)", "Run with Windows cscript.exe")}
            >
              {vbsRunning ? <Loader2 size={13} className="spin" /> : <Code2 size={13} />} Windows VBS
            </button>
          )}
          <button
            type="button"
            className="btn"
            onClick={handleImportVbsFile}
            title={t("Mở tệp Macro .vbs / .bas / .js từ máy", "Import .vbs / .bas / .js macro file")}
          >
            <Download size={13} /> {t("Mở .vbs", "Open .vbs")}
          </button>
          <button
            type="button"
            className="btn"
            onClick={handleSaveCurrent}
            title={current.builtin ? t("Lưu thành bản tùy chỉnh mới", "Save as custom copy") : t("Lưu thay đổi", "Save changes")}
          >
            <Save size={13} /> {current.builtin ? t("Lưu bản sao", "Save copy") : t("Lưu", "Save")}
          </button>
          {!current.builtin && (
            <button type="button" className="btn btn-icon" onClick={handleDeleteCurrent} title={t("Xóa script này", "Delete script")}>
              <Trash2 size={13} />
            </button>
          )}
          <span style={{ fontSize: 11, color: "var(--text-muted)", marginLeft: "auto" }}>
            {isVbsMacro(editCode) ? "Chế độ: VBS / VBA" : "Chế độ: JS"} • Ctrl+Enter
          </span>
        </div>

        {logs.length > 0 && (
          <div
            style={{
              background: lastRunOk === false ? "#450a0a" : "#0f172a",
              color: lastRunOk === false ? "#fecaca" : "#86efac",
              borderRadius: 6,
              padding: 8,
              fontFamily: "Consolas, monospace",
              fontSize: 11.5,
              maxHeight: 130,
              overflowY: "auto",
              whiteSpace: "pre-wrap",
              border: lastRunOk === false ? "1px solid #ef4444" : "1px solid #22c55e",
            }}
          >
            {logs.map((l, i) => (
              <div key={i}>&gt; {l}</div>
            ))}
          </div>
        )}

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
            minHeight: expanded ? 280 : 120,
            fontFamily: "Consolas, Courier New, monospace",
            fontSize: 12,
            lineHeight: 1.5,
            resize: "vertical",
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

        <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
          VBS/VBA: <code>Selection.Font</code>, <code>ParagraphFormat</code>, <code>Find.Execute</code>, <code>TypeText</code>, <code>MsgBox</code> • JS: <code>doc.getText()</code>, <code>doc.replaceAll()</code>, <code>doc.log()</code>
        </div>
      </div>
    </div>
  );

  const onlineView = (
    <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: 12, display: "flex", flexDirection: "column", gap: 14 }}>
      {/* 1. AI Script Generator */}
      <div style={{ border: "1px solid var(--border)", borderRadius: 8, padding: 10, background: "var(--bg-surface-2)", display: "flex", flexDirection: "column", gap: 8 }}>
        <div style={{ fontSize: 12, fontWeight: 700, display: "flex", alignItems: "center", gap: 6, color: "var(--accent)" }}>
          <Sparkles size={14} /> Tạo Script / Macro tự động bằng AI
        </div>
        <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
          Mô tả thao tác muốn tự động hóa (dùng API Key Gemini / Claude / OpenAI / Groq đã cài).
        </div>
        <textarea
          className="input-field"
          rows={2}
          style={{ fontSize: 12, resize: "vertical" }}
          placeholder="VD: Tự động bôi đậm tất cả chữ 'Điều 1', 'Điều 2' và đổi sang màu xanh..."
          value={aiPrompt}
          onChange={(e) => setAiPrompt(e.target.value)}
        />
        <button type="button" className="btn btn-primary" onClick={handleGenerateWithAi} disabled={aiLoading || !aiPrompt.trim()}>
          {aiLoading ? <Loader2 size={13} className="spin" /> : <Sparkles size={13} />}
          {aiLoading ? "Đang viết script..." : "AI Viết & Nạp vào trình sửa"}
        </button>
      </div>

      {/* 2. Import from URL */}
      <div style={{ border: "1px solid var(--border)", borderRadius: 8, padding: 10, background: "var(--bg-surface-2)", display: "flex", flexDirection: "column", gap: 8 }}>
        <div style={{ fontSize: 12, fontWeight: 700, display: "flex", alignItems: "center", gap: 6 }}>
          <Link2 size={14} /> Tải trực tiếp từ URL (GitHub / Gist / .js)
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          <input
            className="input-field"
            style={{ flex: 1, fontSize: 12 }}
            placeholder="https://github.com/.../script.js hoặc raw URL"
            value={importUrl}
            onChange={(e) => setImportUrl(e.target.value)}
          />
          <button type="button" className="btn" onClick={() => handleImportFromUrl()} disabled={urlLoading || !importUrl.trim()}>
            {urlLoading ? <Loader2 size={13} className="spin" /> : <Download size={13} />} Tải
          </button>
        </div>
      </div>

      {/* 3. Search GitHub Online */}
      <div style={{ border: "1px solid var(--border)", borderRadius: 8, padding: 10, background: "var(--bg-surface-2)", display: "flex", flexDirection: "column", gap: 8 }}>
        <div style={{ fontSize: 12, fontWeight: 700, display: "flex", alignItems: "center", gap: 6 }}>
          <Globe size={14} /> Tìm kho Script JavaScript Online (GitHub)
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          <input
            className="input-field"
            style={{ flex: 1, fontSize: 12 }}
            placeholder="Nhập từ khóa (vd: vietnamese slug, markdown table, text clean)..."
            value={onlineQuery}
            onChange={(e) => setOnlineQuery(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") handleSearchGithub(); }}
          />
          <button type="button" className="btn btn-primary" onClick={handleSearchGithub} disabled={onlineLoading}>
            {onlineLoading ? <Loader2 size={13} className="spin" /> : <Search size={13} />} Tìm
          </button>
        </div>

        {onlineMsg && (
          <div style={{ fontSize: 12, color: "#ef4444", padding: "6px 8px", background: "rgba(239,68,68,0.1)", borderRadius: 6 }}>
            {onlineMsg}
          </div>
        )}

        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {onlineResults.map((item) => (
            <div
              key={item.id}
              style={{
                border: "1px solid var(--border)",
                borderRadius: 6,
                padding: 8,
                background: "var(--bg-surface)",
                display: "flex",
                flexDirection: "column",
                gap: 4,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                <strong style={{ fontSize: 12 }}>{item.name}</strong>
                <span style={{ fontSize: 11, color: "var(--text-muted)", display: "flex", alignItems: "center", gap: 3 }}>
                  <Star size={11} /> {item.stars}
                </span>
              </div>
              <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{item.description}</div>
              <div style={{ display: "flex", gap: 6, marginTop: 2 }}>
                <button
                  type="button"
                  className="btn"
                  style={{ fontSize: 11, padding: "3px 8px" }}
                  onClick={() => handleImportFromUrl(item.raw_url, item.name)}
                  disabled={urlLoading}
                >
                  <Download size={11} /> Nạp index.js
                </button>
                <a
                  href={item.html_url}
                  target="_blank"
                  rel="noreferrer"
                  className="btn"
                  style={{ fontSize: 11, padding: "3px 8px", textDecoration: "none" }}
                >
                  Mở GitHub
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const headerBar = (
    <div style={{ borderBottom: "1px solid var(--border)" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 12px" }}>
        <strong style={{ fontSize: 13, display: "flex", alignItems: "center", gap: 6 }}>
          <Code2 size={15} /> {t(`Trình Edit Script (${allScripts.length} mẫu)`, `Script Editor (${allScripts.length} macros)`)}
        </strong>
        <div style={{ display: "flex", gap: 4 }}>
          <button
            type="button"
            className="btn btn-icon"
            onClick={() => setExpanded((v) => !v)}
            title={expanded ? "Thu nhỏ về thanh bên" : "Mở rộng toàn màn hình"}
          >
            <Maximize2 size={14} />
          </button>
          <button type="button" className="btn btn-icon" onClick={onClose}>
            <X size={15} />
          </button>
        </div>
      </div>
      <div style={{ display: "flex", gap: 4, padding: "0 12px 8px" }}>
        <button
          type="button"
          className={`btn ${activeTab === "library" ? "btn-primary" : ""}`}
          style={{ flex: 1, fontSize: 12, padding: "5px 8px" }}
          onClick={() => setActiveTab("library")}
        >
          {t(`Thư viện (${allScripts.length})`, `Library (${allScripts.length})`)}
        </button>
        <button
          type="button"
          className={`btn ${activeTab === "online" ? "btn-primary" : ""}`}
          style={{ flex: 1, fontSize: 12, padding: "5px 8px" }}
          onClick={() => setActiveTab("online")}
        >
          <Globe size={12} /> {t("Tìm Online & AI", "Online & AI")}
        </button>
      </div>
    </div>
  );

  if (expanded) {
    return (
      <div
        style={{
          position: "fixed",
          inset: 0,
          background: "rgba(15, 23, 42, 0.55)",
          zIndex: 60,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
        }}
      >
        <div
          style={{
            width: "min(1060px, 96vw)",
            height: "min(760px, 92vh)",
            background: "var(--bg-surface)",
            border: "1px solid var(--border)",
            borderRadius: 10,
            boxShadow: "0 20px 50px rgba(0,0,0,0.35)",
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
          }}
        >
          {headerBar}
          {activeTab === "library" ? libraryView : onlineView}
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        width: 390,
        borderLeft: "1px solid var(--border)",
        background: "var(--bg-surface)",
        display: "flex",
        flexDirection: "column",
        height: "100%",
      }}
    >
      {headerBar}
      {activeTab === "library" ? libraryView : onlineView}
    </div>
  );
}
