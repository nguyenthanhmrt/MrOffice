import { useState } from "react";
import { Loader2, Settings2, Sparkles, X } from "lucide-react";
import { cellKey, SheetData, sheetApi } from "../lib/sheetApi";
import { useAppLang, useT } from "../lib/i18n";

interface AiConfig {
  provider: string;
  baseUrl: string;
  model: string;
  apiKey: string;
}

const KEY = "sheet_studio_ai_config_v1";

const PRESETS: Record<string, { label: string; baseUrl: string; model: string }> = {
  ollama: { label: "Ollama (Offline)", baseUrl: "http://localhost:11434/v1", model: "qwen2.5:7b" },
  gemini: { label: "Google Gemini", baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai", model: "gemini-3.5-flash-lite" },
  openai: { label: "OpenAI", baseUrl: "https://api.openai.com/v1", model: "gpt-4o-mini" },
  kira: { label: "Kira AI", baseUrl: "https://kiraai.vn/api/v1", model: "gpt-4o-mini" },
};

function loadCfg(): AiConfig {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return { provider: "ollama", baseUrl: PRESETS.ollama.baseUrl, model: PRESETS.ollama.model, apiKey: "" };
}

interface SheetAiPanelProps {
  open: boolean;
  sheet: SheetData;
  activeCellKey: string;
  onInsertFormula: (formula: string) => void;
  onClose: () => void;
}

export function SheetAiPanel({
  open,
  sheet,
  activeCellKey,
  onInsertFormula,
  onClose,
}: SheetAiPanelProps) {
  const [lang] = useAppLang();
  const t = useT();
  const [cfg, setCfg] = useState<AiConfig>(() => loadCfg());
  const [showCfg, setShowCfg] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [reply, setReply] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const saveCfg = (next: AiConfig) => {
    setCfg(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {}
  };

  const buildSheetPreview = () => {
    const lines: string[] = [];
    for (let r = 0; r < Math.min(sheet.rows, 20); r++) {
      const rowVals: string[] = [];
      let hasAny = false;
      for (let c = 0; c < Math.min(sheet.cols, 10); c++) {
        const k = cellKey(r, c);
        const v = sheet.cells[k]?.display || "";
        if (v) hasAny = true;
        rowVals.push(`${k}:${v}`);
      }
      if (hasAny) lines.push(rowVals.filter((x) => !x.endsWith(":")).join(" | "));
    }
    return lines.join("\n");
  };

  const askAi = async (mode: "formula" | "analyze") => {
    setBusy(true);
    setErr("");
    setReply("");
    const preview = buildSheetPreview();
    const sys =
      mode === "formula"
        ? lang === "en"
          ? "You are an Excel expert. Return ONLY one Excel formula starting with = (supporting SUM, AVERAGE, COUNT, MIN, MAX, IF, SUMIF, COUNTIF, VLOOKUP, ROUND, CONCAT), with no extra explanation."
          : "Bạn là chuyên gia Excel. Chỉ trả về đúng 1 công thức Excel bắt đầu bằng dấu = (hỗ trợ SUM, AVERAGE, COUNT, MIN, MAX, IF, SUMIF, COUNTIF, VLOOKUP, ROUND, CONCAT), không giải thích dài."
        : lang === "en"
        ? "You are a spreadsheet data analyst. Briefly summarize key insights and anomalies from the following data in English."
        : "Bạn là chuyên gia phân tích dữ liệu bảng tính tiếng Việt. Tóm tắt ngắn gọn các điểm nổi bật và bất thường từ dữ liệu sau.";
    const user =
      mode === "formula"
        ? lang === "en"
          ? `Active cell: ${activeCellKey}\nSheet data:\n${preview}\n\nFormula request: ${prompt}`
          : `Ô đang chọn: ${activeCellKey}\nDữ liệu bảng:\n${preview}\n\nYêu cầu công thức: ${prompt}`
        : lang === "en"
        ? `Analyze sheet '${sheet.name}':\n${preview}`
        : `Phân tích bảng tính '${sheet.name}':\n${preview}`;

    try {
      const res = await sheetApi.aiChat({
        base_url: cfg.baseUrl,
        api_key: cfg.apiKey,
        model: cfg.model,
        system_prompt: sys,
        user_prompt: user,
      });
      setReply(res);
    } catch (e) {
      setErr(String(e));
    } finally {
      setBusy(false);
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
      }}
    >
      <div
        style={{
          padding: "10px 12px",
          borderBottom: "1px solid var(--border)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          fontWeight: 700,
        }}
      >
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <Sparkles size={15} color="var(--accent)" /> {t("Trợ lý AI Bảng tính", "Spreadsheet AI Assistant")}
        </span>
        <div style={{ display: "flex", gap: 4 }}>
          <button type="button" className="btn btn-icon" onClick={() => setShowCfg((v) => !v)}>
            <Settings2 size={14} />
          </button>
          <button type="button" className="btn btn-icon" onClick={onClose}>
            <X size={14} />
          </button>
        </div>
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: 12, display: "flex", flexDirection: "column", gap: 10 }}>
        {showCfg && (
          <div style={{ padding: 10, borderRadius: 8, border: "1px solid var(--border)", background: "var(--bg-surface-2)", display: "flex", flexDirection: "column", gap: 8 }}>
            <select
              className="input-field"
              value={cfg.provider}
              onChange={(e) => {
                const p = e.target.value;
                saveCfg({ ...cfg, provider: p, baseUrl: PRESETS[p].baseUrl, model: PRESETS[p].model });
              }}
            >
              {Object.entries(PRESETS).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </select>
            <input className="input-field" value={cfg.baseUrl} onChange={(e) => saveCfg({ ...cfg, baseUrl: e.target.value })} placeholder="Base URL" />
            <input className="input-field" value={cfg.model} onChange={(e) => saveCfg({ ...cfg, model: e.target.value })} placeholder="Model" />
            <input type="password" className="input-field" value={cfg.apiKey} onChange={(e) => saveCfg({ ...cfg, apiKey: e.target.value })} placeholder={t("API Key (trống nếu Ollama)", "API Key (empty for Ollama)")} />
          </div>
        )}

        <textarea
          className="input-field"
          rows={3}
          placeholder={t("Mô tả công thức bạn cần (vd: Tính tổng cột C nếu cột B là Sinh hoạt)...", "Describe the formula you need (e.g. Sum column C where column B is Living)...")}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
        />
        <div style={{ display: "flex", gap: 6 }}>
          <button type="button" className="btn btn-primary" style={{ flex: 1 }} disabled={busy || !prompt.trim()} onClick={() => askAi("formula")}>
            {busy ? <Loader2 size={13} /> : <Sparkles size={13} />} {t("Tạo công thức", "Generate Formula")}
          </button>
          <button type="button" className="btn" disabled={busy} onClick={() => askAi("analyze")}>
            {t("Phân tích bảng", "Analyze Sheet")}
          </button>
        </div>

        {err && <div style={{ fontSize: 12, color: "var(--danger)" }}>{err}</div>}
        {reply && (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{ padding: 10, borderRadius: 6, border: "1px solid var(--border)", background: "var(--bg-surface-2)", fontSize: 12.5, whiteSpace: "pre-wrap" }}>
              {reply}
            </div>
            {reply.trim().startsWith("=") && (
              <button type="button" className="btn btn-primary" onClick={() => onInsertFormula(reply.trim())}>
                {t(`Điền vào ô ${activeCellKey}`, `Insert into ${activeCellKey}`)}
              </button>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
