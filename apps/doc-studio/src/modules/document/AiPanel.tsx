import { useEffect, useState } from "react";
import { Editor } from "@tiptap/react";
import { Check, Copy, Loader2, Settings2, Sparkles, X } from "lucide-react";
import { tauriApi } from "../../lib/tauriApi";
import {
  AI_PROVIDERS,
  getActiveAiCredentials,
  loadAiConfig,
  UnifiedAiConfig,
} from "../../lib/aiConfig";
import { AiSettingsEditor } from "../../components/AiSettingsEditor";
import { useT } from "../../lib/i18n";

interface AiPanelProps {
  open: boolean;
  editor: Editor | null;
  onClose: () => void;
}

export function AiPanel({ open, editor, onClose }: AiPanelProps) {
  const t = useT();
  const [config, setConfig] = useState<UnifiedAiConfig>(() => loadAiConfig());
  const creds = getActiveAiCredentials(config);
  const needsKeyNow = AI_PROVIDERS[creds.provider].needsKey && !creds.apiKey;
  const [showSettings, setShowSettings] = useState<boolean>(needsKeyNow);
  const [prompt, setPrompt] = useState("");
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onSync = () => setConfig(loadAiConfig());
    window.addEventListener("doc-studio-ai-config-changed", onSync);
    return () => window.removeEventListener("doc-studio-ai-config-changed", onSync);
  }, []);

  if (!open) return null;

  const getSelectedOrAllText = () => {
    if (!editor) return "";
    const { from, to } = editor.state.selection;
    if (from !== to) {
      return editor.state.doc.textBetween(from, to, "\n");
    }
    return editor.getText();
  };

  const runAi = async (systemPrompt: string, userPrompt: string) => {
    const active = getActiveAiCredentials(config);
    setLoading(true);
    setError("");
    setResult("");
    try {
      const reply = await tauriApi.aiChat({
        provider: active.provider,
        base_url: active.baseUrl,
        api_key: active.apiKey,
        model: active.model,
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

  const preset = AI_PROVIDERS[config.provider] ?? AI_PROVIDERS.gemini;

  return (
    <aside
      className="no-print"
      style={{
        width: 320,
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
          <Sparkles size={15} color="var(--accent)" /> {t("Trợ lý AI", "AI Assistant")}
        </span>
        <div style={{ display: "flex", gap: 4 }}>
          <button
            type="button"
            className={`btn ${showSettings ? "btn-primary" : ""}`}
            onClick={() => setShowSettings((v) => !v)}
            title="Cài đặt API Key (Gemini, Claude, OpenAI, Groq, Ollama)"
            style={{ fontSize: 11.5, padding: "3px 8px" }}
          >
            <Settings2 size={13} /> API Key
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
        {(showSettings || needsKeyNow) && (
          <AiSettingsEditor
            compact
            onSaved={() => {
              setConfig(loadAiConfig());
              setShowSettings(false);
            }}
          />
        )}

        <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
          {t("Đang dùng:", "Active:")} <strong>{preset.label}</strong> ({creds.model})
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
          <button type="button" className="btn" disabled={loading} onClick={() => runQuickAction("Sửa lỗi chính tả, dấu tiếng Việt và ngữ pháp cho đoạn văn sau, giữ nguyên ý gốc:")}>
            {t("Sửa chính tả", "Fix Grammar")}
          </button>
          <button type="button" className="btn" disabled={loading} onClick={() => runQuickAction("Viết lại đoạn văn sau theo văn phong chuyên nghiệp, mạch lạc:")}>
            {t("Viết chuyên nghiệp", "Professional Tone")}
          </button>
          <button type="button" className="btn" disabled={loading} onClick={() => runQuickAction("Viết tiếp tự nhiên 1–2 đoạn tiếp theo cho nội dung sau:")}>
            {t("Viết tiếp", "Continue Writing")}
          </button>
          <button type="button" className="btn" disabled={loading} onClick={() => runQuickAction("Tóm tắt ngắn gọn các ý chính của văn bản sau bằng gạch đầu dòng:")}>
            {t("Tóm tắt ý chính", "Summarize")}
          </button>
          <button type="button" className="btn" disabled={loading} onClick={() => runQuickAction("Rút gọn đoạn văn sau ngắn gọn, súc tích hơn:")}>
            {t("Rút gọn", "Shorten")}
          </button>
          <button type="button" className="btn" disabled={loading} onClick={() => runQuickAction("Dịch đoạn văn sau giữa Tiếng Việt và Tiếng Anh (nếu là Việt thì dịch sang Anh, nếu là Anh thì dịch sang Việt):")}>
            {t("Dịch Việt ↔ Anh", "Translate VI ↔ EN")}
          </button>
        </div>

        <textarea
          className="input-field"
          rows={3}
          placeholder={t("Hoặc nhập yêu cầu riêng (ví dụ: Viết email xin báo giá phần mềm...)", "Or enter a custom prompt (e.g. Write a project proposal email...)")}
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
          {loading ? <Loader2 size={14} /> : <Sparkles size={14} />}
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
