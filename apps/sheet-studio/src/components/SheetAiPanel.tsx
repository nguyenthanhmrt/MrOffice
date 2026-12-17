import { useState } from "react";
import { CheckCircle2, Code2, Loader2, Play, Settings2, Sparkles, Table2, X } from "lucide-react";
import { cellKey, SheetData, sheetApi } from "../lib/sheetApi";
import { useAppLang, useT } from "../lib/i18n";

interface AiConfig {
  provider: string;
  baseUrl: string;
  model: string;
  apiKey: string;
}

const KEY = "sheet_studio_ai_config_v2";

const PRESETS: Record<string, { label: string; baseUrl: string; model: string; models: string[] }> = {
  gemini: {
    label: "Google Gemini (Miễn phí / API)",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta",
    model: "gemini-3.5-flash-lite",
    models: ["gemini-3.5-flash-lite", "gemini-2.5-pro", "gemini-2.0-flash"],
  },
  claude: {
    label: "Anthropic Claude",
    baseUrl: "https://api.anthropic.com/v1",
    model: "claude-sonnet-4-20250514",
    models: ["claude-sonnet-4-20250514", "claude-3-5-haiku-latest"],
  },
  openai: {
    label: "OpenAI (ChatGPT)",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4o-mini",
    models: ["gpt-4o-mini", "gpt-4o", "o4-mini"],
  },
  kira: {
    label: "Kira AI",
    baseUrl: "https://kiraai.vn/api/v1",
    model: "gpt-4o-mini",
    models: ["gpt-4o-mini", "claude-sonnet-4"],
  },
  ollama: {
    label: "Ollama (Offline)",
    baseUrl: "http://localhost:11434/v1",
    model: "qwen2.5:7b",
    models: ["qwen2.5:7b", "llama3.1:8b", "gemma3:4b"],
  },
};

function loadCfg(): AiConfig {
  try {
    const raw = localStorage.getItem(KEY) || localStorage.getItem("sheet_studio_ai_config_v1");
    if (raw) {
      const p = JSON.parse(raw);
      if (p.provider && PRESETS[p.provider]) return p;
    }
  } catch {}
  return {
    provider: "gemini",
    baseUrl: PRESETS.gemini.baseUrl,
    model: PRESETS.gemini.model,
    apiKey: "",
  };
}

type AiMode = "formula" | "analyze" | "macro" | "table";

interface SheetAiPanelProps {
  open: boolean;
  sheet: SheetData;
  activeCellKey: string;
  onInsertFormula: (formula: string) => void;
  onRunMacro: (code: string) => { logs: string[]; error?: string };
  onFillTable: (rows: string[][]) => void;
  onClose: () => void;
}

function extractCodeBlock(text: string): string {
  const m = text.match(/```(?:js|javascript|json)?\s*([\s\S]*?)```/i);
  return (m ? m[1] : text).trim();
}

export function SheetAiPanel({
  open,
  sheet,
  activeCellKey,
  onInsertFormula,
  onRunMacro,
  onFillTable,
  onClose,
}: SheetAiPanelProps) {
  const [lang] = useAppLang();
  const t = useT();
  const [cfg, setCfg] = useState<AiConfig>(() => loadCfg());
  const [draftCfg, setDraftCfg] = useState<AiConfig>(() => loadCfg());
  const [showCfg, setShowCfg] = useState(false);
  const [cfgStatus, setCfgStatus] = useState("");
  const [mode, setMode] = useState<AiMode>("formula");
  const [prompt, setPrompt] = useState("");
  const [reply, setReply] = useState("");
  const [actionMsg, setActionMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const saveCfg = (next: AiConfig) => {
    setCfg(next);
    setDraftCfg(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {}
    setCfgStatus(t("Đã lưu cấu hình AI!", "AI configuration saved!"));
  };

  const testConnection = async () => {
    saveCfg(draftCfg);
    setBusy(true);
    setCfgStatus(t("Đang kiểm tra kết nối...", "Testing connection..."));
    setErr("");
    try {
      const res = await sheetApi.aiChat({
        provider: draftCfg.provider,
        base_url: draftCfg.baseUrl,
        api_key: draftCfg.apiKey,
        model: draftCfg.model,
        system_prompt: "Reply with OK only.",
        user_prompt: "Ping",
      });
      setCfgStatus(t(`Kết nối thành công! (${res.slice(0, 30)})`, `Connected! (${res.slice(0, 30)})`));
    } catch (e) {
      setCfgStatus("");
      setErr(String(e));
    } finally {
      setBusy(false);
    }
  };

  const buildSheetPreview = () => {
    const lines: string[] = [];
    for (let r = 0; r < Math.min(sheet.rows, 25); r++) {
      const rowVals: string[] = [];
      let hasAny = false;
      for (let c = 0; c < Math.min(sheet.cols, 12); c++) {
        const k = cellKey(r, c);
        const v = sheet.cells[k]?.display || "";
        if (v) hasAny = true;
        rowVals.push(`${k}:${v}`);
      }
      if (hasAny) lines.push(rowVals.filter((x) => !x.endsWith(":")).join(" | "));
    }
    return lines.join("\n");
  };

  const askAi = async (targetMode: AiMode) => {
    setBusy(true);
    setErr("");
    setReply("");
    setActionMsg("");
    const preview = buildSheetPreview();

    let sys = "";
    let user = "";

    if (targetMode === "formula") {
      sys =
        lang === "en"
          ? "You are an Excel formula expert. Return ONLY one Excel formula starting with = (supported: SUM, SUMIF, SUMPRODUCT, AVERAGE, AVERAGEIF, MEDIAN, COUNT, COUNTA, COUNTIF, COUNTBLANK, MIN, MAX, LARGE, SMALL, RANK, IF, IFS, IFERROR, AND, OR, NOT, VLOOKUP, HLOOKUP, XLOOKUP, INDEX, MATCH, CONCAT, TEXTJOIN, LEFT, RIGHT, MID, TRIM, UPPER, LOWER, PROPER, SUBSTITUTE, TODAY, NOW, YEAR, MONTH, DAY, DATEDIF, ROUND, ROUNDUP, ROUNDDOWN, PMT, FV, PV). No extra explanation."
          : "Bạn là chuyên gia công thức Excel. Chỉ trả về đúng 1 công thức bắt đầu bằng dấu = (hỗ trợ 58 hàm: SUM, SUMIF, SUMPRODUCT, AVERAGE, AVERAGEIF, MEDIAN, COUNTIF, VLOOKUP, HLOOKUP, XLOOKUP, INDEX, MATCH, IF, IFS, IFERROR, AND, OR, PROPER, TRIM, TEXTJOIN, DATEDIF, PMT, FV, PV...), không giải thích dài.";
      user =
        lang === "en"
          ? `Active cell: ${activeCellKey}\nSheet data:\n${preview}\n\nFormula request: ${prompt}`
          : `Ô đang chọn: ${activeCellKey}\nDữ liệu bảng:\n${preview}\n\nYêu cầu công thức: ${prompt}`;
    } else if (targetMode === "analyze") {
      sys =
        lang === "en"
          ? "You are a senior spreadsheet data analyst. Summarize key insights, totals, trends, and anomalies clearly in English."
          : "Bạn là chuyên gia phân tích dữ liệu bảng tính. Tóm tắt ngắn gọn các điểm nổi bật, xu hướng, bất thường và đề xuất hành động bằng tiếng Việt.";
      user =
        lang === "en"
          ? `Analyze sheet '${sheet.name}':\n${preview}\n${prompt ? `Extra focus: ${prompt}` : ""}`
          : `Phân tích bảng tính '${sheet.name}':\n${preview}\n${prompt ? `Trọng tâm: ${prompt}` : ""}`;
    } else if (targetMode === "macro") {
      sys =
        "You are a JavaScript macro writer for MrOffice Sheet. Return ONLY clean JavaScript code (no prose) using the global `sheet` object with methods: sheet.get(r,c), sheet.getDisplay(r,c), sheet.getNum(r,c), sheet.set(r,c,val,style?), sheet.style(r,c,{bold?,italic?,align?,bg?,color?,num_format?}), sheet.clear(r,c), sheet.lastUsedRow(), sheet.lastUsedCol(), sheet.activeRow, sheet.activeCol, sheet.selection ({r1,r2,c1,c2}), sheet.colToLetter(c), sheet.log(msg). Row/col indices are 0-based.";
      user = `Sheet preview:\n${preview}\n\nWrite a macro to: ${prompt}`;
    } else {
      sys =
        'Return ONLY a valid JSON 2D array of strings/numbers representing a spreadsheet table (row 0 is headers, formulas allowed like "=SUM(C2:C5)"). No markdown explanation outside JSON.';
      user =
        lang === "en"
          ? `Create a realistic table for: ${prompt}`
          : `Tạo bảng dữ liệu mẫu thực tế (tiếng Việt, có thể kèm công thức Excel) cho yêu cầu: ${prompt}`;
    }

    try {
      const res = await sheetApi.aiChat({
        provider: cfg.provider,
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

  const handleApplyReply = () => {
    setActionMsg("");
    if (mode === "formula") {
      const f = extractCodeBlock(reply).split("\n")[0].trim();
      onInsertFormula(f);
      setActionMsg(t(`Đã điền công thức vào ${activeCellKey}`, `Inserted formula into ${activeCellKey}`));
    } else if (mode === "macro") {
      const js = extractCodeBlock(reply);
      const res = onRunMacro(js);
      if (res.error) setErr(res.error);
      else setActionMsg(res.logs.join(" | "));
    } else if (mode === "table") {
      try {
        const raw = extractCodeBlock(reply);
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed) || !Array.isArray(parsed[0])) {
          throw new Error(t("AI không trả về mảng 2 chiều hợp lệ.", "AI did not return a valid 2D array."));
        }
        onFillTable(parsed.map((row: unknown[]) => row.map((v) => String(v ?? ""))));
        setActionMsg(t(`Đã điền bảng ${parsed.length} dòng!`, `Filled ${parsed.length} rows!`));
      } catch (e) {
        setErr(String(e));
      }
    }
  };

  const preset = PRESETS[draftCfg.provider] ?? PRESETS.gemini;

  return (
    <aside
      className="no-print"
      style={{
        width: 345,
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
          <button
            type="button"
            className={`btn btn-icon ${showCfg ? "active" : ""}`}
            onClick={() => setShowCfg((v) => !v)}
            title={t("Cấu hình API Key & Model", "Configure API Key & Model")}
          >
            <Settings2 size={14} />
          </button>
          <button type="button" className="btn btn-icon" onClick={onClose}>
            <X size={14} />
          </button>
        </div>
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: 12, display: "flex", flexDirection: "column", gap: 10 }}>
        {showCfg && (
          <div style={{ padding: 10, borderRadius: 8, border: "1px solid var(--border)", background: "var(--bg-surface-2)", display: "flex", flexDirection: "column", gap: 7 }}>
            <div style={{ fontSize: 11.5, fontWeight: 700 }}>{t("Cấu hình nhà cung cấp AI", "AI Provider Settings")}</div>
            <select
              className="input-field"
              value={draftCfg.provider}
              onChange={(e) => {
                const p = e.target.value;
                setDraftCfg({
                  ...draftCfg,
                  provider: p,
                  baseUrl: PRESETS[p].baseUrl,
                  model: PRESETS[p].model,
                });
              }}
            >
              {Object.entries(PRESETS).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </select>
            <select
              className="input-field"
              value={preset.models.includes(draftCfg.model) ? draftCfg.model : "__custom"}
              onChange={(e) => {
                if (e.target.value !== "__custom") setDraftCfg({ ...draftCfg, model: e.target.value });
              }}
            >
              {preset.models.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
              <option value="__custom">{t("Tự nhập model...", "Custom model...")}</option>
            </select>
            <input className="input-field" value={draftCfg.model} onChange={(e) => setDraftCfg({ ...draftCfg, model: e.target.value })} placeholder="Model ID" />
            <input className="input-field" value={draftCfg.baseUrl} onChange={(e) => setDraftCfg({ ...draftCfg, baseUrl: e.target.value })} placeholder="Base URL" />
            <input
              type="password"
              className="input-field"
              value={draftCfg.apiKey}
              onChange={(e) => setDraftCfg({ ...draftCfg, apiKey: e.target.value })}
              placeholder={t("API Key (trống nếu Ollama)", "API Key (empty for Ollama)")}
            />
            <div style={{ display: "flex", gap: 6 }}>
              <button type="button" className="btn btn-primary" style={{ flex: 1 }} onClick={() => saveCfg(draftCfg)}>
                {t("Lưu API", "Save API")}
              </button>
              <button type="button" className="btn" disabled={busy} onClick={testConnection}>
                {t("Kiểm tra", "Test")}
              </button>
            </div>
            {cfgStatus && (
              <div style={{ fontSize: 11.5, color: "var(--accent)", display: "flex", alignItems: "center", gap: 4 }}>
                <CheckCircle2 size={13} /> {cfgStatus}
              </div>
            )}
          </div>
        )}

        {/* Mode selector */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 5 }}>
          <button type="button" className={`btn ${mode === "formula" ? "btn-primary" : ""}`} style={{ fontSize: 11.5 }} onClick={() => setMode("formula")}>
            fx {t("Tạo công thức", "Formula")}
          </button>
          <button type="button" className={`btn ${mode === "analyze" ? "btn-primary" : ""}`} style={{ fontSize: 11.5 }} onClick={() => setMode("analyze")}>
            <Sparkles size={12} /> {t("Phân tích", "Analyze")}
          </button>
          <button type="button" className={`btn ${mode === "macro" ? "btn-primary" : ""}`} style={{ fontSize: 11.5 }} onClick={() => setMode("macro")}>
            <Code2 size={12} /> {t("Viết Macro AI", "AI Macro")}
          </button>
          <button type="button" className={`btn ${mode === "table" ? "btn-primary" : ""}`} style={{ fontSize: 11.5 }} onClick={() => setMode("table")}>
            <Table2 size={12} /> {t("Tạo bảng mẫu", "Generate Table")}
          </button>
        </div>

        <textarea
          className="input-field"
          rows={3}
          placeholder={
            mode === "formula"
              ? t("Vd: Tính tổng cột C nếu cột B là Sinh hoạt...", "E.g. Sum col C where col B is Living...")
              : mode === "macro"
              ? t("Vd: Tô nền vàng tất cả dòng có số tiền > 2 triệu...", "E.g. Highlight yellow all rows where amount > 2M...")
              : mode === "table"
              ? t("Vd: Bảng kế hoạch chi tiêu du lịch Đà Nẵng 3 ngày...", "E.g. 3-day Da Nang travel budget table...")
              : t("Tùy chọn: câu hỏi cụ thể về bảng tính (có thể để trống)...", "Optional: specific question about the sheet...")
          }
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
        />

        <button
          type="button"
          className="btn btn-primary"
          disabled={busy || (mode !== "analyze" && !prompt.trim())}
          onClick={() => askAi(mode)}
        >
          {busy ? <Loader2 size={13} /> : <Sparkles size={13} />}
          {mode === "formula"
            ? t("Tạo công thức Excel", "Generate Formula")
            : mode === "macro"
            ? t("AI viết Macro tự động", "Generate AI Macro")
            : mode === "table"
            ? t("AI tạo bảng dữ liệu", "Generate Table")
            : t("Phân tích bảng tính", "Analyze Sheet")}
        </button>

        <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
          Model: <strong>{cfg.model}</strong> ({PRESETS[cfg.provider]?.label ?? cfg.provider})
        </div>

        {err && (
          <div style={{ fontSize: 12, color: "var(--danger)", background: "rgba(220,38,38,0.08)", padding: 8, borderRadius: 6 }}>
            {err}
          </div>
        )}

        {actionMsg && (
          <div style={{ fontSize: 12, color: "var(--accent)", background: "var(--bg-active)", padding: 7, borderRadius: 6 }}>
            {actionMsg}
          </div>
        )}

        {reply && (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{ padding: 10, borderRadius: 6, border: "1px solid var(--border)", background: "var(--bg-surface-2)", fontSize: 12, whiteSpace: "pre-wrap", fontFamily: mode === "analyze" ? "inherit" : "Consolas, monospace" }}>
              {reply}
            </div>
            {mode !== "analyze" && (
              <button type="button" className="btn btn-primary" onClick={handleApplyReply}>
                <Play size={13} />
                {mode === "formula"
                  ? t(`Điền vào ô ${activeCellKey}`, `Insert into ${activeCellKey}`)
                  : mode === "macro"
                  ? t("Chạy Macro AI này ngay", "Run This AI Macro")
                  : t("Điền bảng vào Sheet", "Fill Table into Sheet")}
              </button>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
