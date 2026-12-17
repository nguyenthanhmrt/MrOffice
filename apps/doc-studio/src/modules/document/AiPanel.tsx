import { useState } from "react";
import { Editor } from "@tiptap/react";
import { Check, Copy, Loader2, Sparkles, Settings2, X } from "lucide-react";
import { tauriApi } from "../../lib/tauriApi";

interface AiConfig {
  provider: string;
  baseUrl: string;
  model: string;
  apiKey: string;
}

const AI_CONFIG_KEY = "doc_studio_ai_config_v1";

const PRESETS: Record<string, { label: string; baseUrl: string; model: string }> = {
  ollama: {
    label: "Ollama (Offline trên máy)",
    baseUrl: "http://localhost:11434/v1",
    model: "qwen2.5:7b",
  },
  gemini: {
    label: "Google Gemini (OpenAI API)",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    model: "gemini-2.5-flash",
  },
  openai: {
    label: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4o-mini",
  },
  kira: {
    label: "Kira AI",
    baseUrl: "https://kiraai.vn/api/v1",
    model: "gpt-4o-mini",
  },
  groq: {
    label: "Groq (Siêu nhanh)",
    baseUrl: "https://api.groq.com/openai/v1",
    model: "llama-3.3-70b-versatile",
  },
  custom: {
    label: "Tùy chỉnh (OpenAI-compatible)",
    baseUrl: "",
    model: "",
  },
};

function loadConfig(): AiConfig {
  try {
    const raw = localStorage.getItem(AI_CONFIG_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return {
    provider: "ollama",
    baseUrl: PRESETS.ollama.baseUrl,
    model: PRESETS.ollama.model,
    apiKey: "",
  };
}

interface AiPanelProps {
  open: boolean;
  editor: Editor | null;
  onClose: () => void;
}

export function AiPanel({ open, editor, onClose }: AiPanelProps) {
  const [config, setConfig] = useState<AiConfig>(() => loadConfig());
  const [showSettings, setShowSettings] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const updateConfig = (next: AiConfig) => {
    setConfig(next);
    try {
      localStorage.setItem(AI_CONFIG_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const getSelectedOrAllText = () => {
    if (!editor) return "";
    const { from, to } = editor.state.selection;
    if (from !== to) {
      return editor.state.doc.textBetween(from, to, "\n");
    }
    return editor.getText();
  };

  const runAi = async (systemPrompt: string, userPrompt: string) => {
    setLoading(true);
    setError("");
    setResult("");
    try {
      const reply = await tauriApi.aiChat({
        base_url: config.baseUrl,
        api_key: config.apiKey,
        model: config.model,
        system_prompt: systemPrompt,
        user_prompt: userPrompt,
      });
      setResult(reply);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  };

  const runQuickAction = (instruction: string) => {
    const source = getSelectedOrAllText().trim();
    if (!source) {
      setError("Tài liệu đang trống. Hãy gõ nội dung hoặc nhập yêu cầu bên dưới.");
      return;
    }
    runAi(
      "Bạn là trợ lý soạn thảo văn bản tiếng Việt chuyên nghiệp trong Doc Studio. Chỉ trả về nội dung văn bản kết quả sạch, không thêm lời chào dài dòng.",
      `${instruction}\n\n---\n${source}`
    );
  };

  const insertResult = (replaceSelection: boolean) => {
    if (!editor || !result) return;
    const paragraphs = result
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => `<p>${line.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</p>`)
      .join("");
    if (replaceSelection && !editor.state.selection.empty) {
      editor.chain().focus().deleteSelection().insertContent(paragraphs).run();
    } else {
      editor.chain().focus().insertContent(paragraphs).run();
    }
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
          <Sparkles size={15} color="var(--accent)" /> Trợ lý AI (Help me write)
        </span>
        <div style={{ display: "flex", gap: 4 }}>
          <button
            type="button"
            className={`btn btn-icon ${showSettings ? "active" : ""}`}
            onClick={() => setShowSettings((v) => !v)}
            title="Cài đặt API AI"
            style={{ width: 26, height: 26, minWidth: 26 }}
          >
            <Settings2 size={14} />
          </button>
          <button
            type="button"
            className="btn btn-icon"
            onClick={onClose}
            style={{ width: 26, height: 26, minWidth: 26 }}
          >
            <X size={14} />
          </button>
        </div>
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: 12, display: "flex", flexDirection: "column", gap: 10 }}>
        {showSettings && (
          <div
            style={{
              padding: 10,
              borderRadius: 8,
              border: "1px solid var(--border)",
              background: "var(--bg-surface-2)",
              display: "flex",
              flexDirection: "column",
              gap: 8,
            }}
          >
            <label style={{ fontSize: 12, fontWeight: 600 }}>
              Nhà cung cấp AI:
              <select
                className="input-field"
                style={{ width: "100%", marginTop: 4 }}
                value={config.provider}
                onChange={(e) => {
                  const p = e.target.value;
                  const preset = PRESETS[p];
                  updateConfig({
                    ...config,
                    provider: p,
                    baseUrl: preset.baseUrl || config.baseUrl,
                    model: preset.model || config.model,
                  });
                }}
              >
                {Object.entries(PRESETS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </label>
            <label style={{ fontSize: 12, fontWeight: 600 }}>
              Base URL:
              <input
                className="input-field"
                style={{ width: "100%", marginTop: 4 }}
                value={config.baseUrl}
                onChange={(e) => updateConfig({ ...config, baseUrl: e.target.value })}
                placeholder="http://localhost:11434/v1"
              />
            </label>
            <label style={{ fontSize: 12, fontWeight: 600 }}>
              Model:
              <input
                className="input-field"
                style={{ width: "100%", marginTop: 4 }}
                value={config.model}
                onChange={(e) => updateConfig({ ...config, model: e.target.value })}
                placeholder="gemini-2.5-flash"
              />
            </label>
            <label style={{ fontSize: 12, fontWeight: 600 }}>
              API Key (để trống nếu dùng Ollama):
              <input
                type="password"
                className="input-field"
                style={{ width: "100%", marginTop: 4 }}
                value={config.apiKey}
                onChange={(e) => updateConfig({ ...config, apiKey: e.target.value })}
                placeholder="sk-... hoặc AIza..."
              />
            </label>
          </div>
        )}

        <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
          Đang dùng: <strong>{config.model || "(chưa chọn model)"}</strong> • Áp dụng cho đoạn đang bôi đen hoặc cả bài.
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
          <button type="button" className="btn" disabled={loading} onClick={() => runQuickAction("Sửa lỗi chính tả, dấu tiếng Việt và ngữ pháp cho đoạn văn sau, giữ nguyên ý gốc:")}>
            Sửa chính tả
          </button>
          <button type="button" className="btn" disabled={loading} onClick={() => runQuickAction("Viết lại đoạn văn sau theo văn phong chuyên nghiệp, mạch lạc:")}>
            Viết chuyên nghiệp
          </button>
          <button type="button" className="btn" disabled={loading} onClick={() => runQuickAction("Viết tiếp tự nhiên 1–2 đoạn tiếp theo cho nội dung sau:")}>
            Viết tiếp
          </button>
          <button type="button" className="btn" disabled={loading} onClick={() => runQuickAction("Tóm tắt ngắn gọn các ý chính của văn bản sau bằng gạch đầu dòng:")}>
            Tóm tắt ý chính
          </button>
          <button type="button" className="btn" disabled={loading} onClick={() => runQuickAction("Rút gọn đoạn văn sau ngắn gọn, súc tích hơn:")}>
            Rút gọn
          </button>
          <button type="button" className="btn" disabled={loading} onClick={() => runQuickAction("Dịch đoạn văn sau giữa Tiếng Việt và Tiếng Anh (nếu là Việt thì dịch sang Anh, nếu là Anh thì dịch sang Việt):")}>
            Dịch Việt ↔ Anh
          </button>
        </div>

        <textarea
          className="input-field"
          rows={3}
          placeholder="Hoặc nhập yêu cầu riêng (ví dụ: Viết email xin báo giá phần mềm...)"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
        />
        <button
          type="button"
          className="btn btn-primary"
          disabled={loading || !prompt.trim()}
          onClick={() =>
            runAi(
              "Bạn là trợ lý soạn thảo văn bản tiếng Việt chuyên nghiệp trong Doc Studio.",
              prompt.trim()
            )
          }
        >
          {loading ? <Loader2 size={14} className="spin" /> : <Sparkles size={14} />}
          {loading ? "Đang xử lý AI..." : "Gửi yêu cầu AI"}
        </button>

        {error && (
          <div style={{ padding: 8, borderRadius: 6, background: "var(--warn-bg)", color: "var(--warn-text)", fontSize: 12 }}>
            {error}
          </div>
        )}

        {result && (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{ fontWeight: 600, fontSize: 12.5 }}>Kết quả từ AI:</div>
            <div
              style={{
                padding: 10,
                borderRadius: 6,
                border: "1px solid var(--border)",
                background: "var(--bg-surface-2)",
                fontSize: 13,
                lineHeight: 1.5,
                whiteSpace: "pre-wrap",
                maxHeight: 240,
                overflowY: "auto",
              }}
            >
              {result}
            </div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <button type="button" className="btn btn-primary" onClick={() => insertResult(false)}>
                Chèn vào bài
              </button>
              <button type="button" className="btn" onClick={() => insertResult(true)}>
                Thay đoạn chọn
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  navigator.clipboard?.writeText(result);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
              >
                {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? "Đã copy" : "Copy"}
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
