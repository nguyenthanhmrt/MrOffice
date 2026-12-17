import { useState } from "react";
import { CheckCircle2, Code2, FileText, Loader2, Play, Presentation, Settings2, Sparkles, X } from "lucide-react";
import { DeckData, nextId, SlideData, slideApi } from "../lib/slideApi";
import { useAppLang, useT } from "../lib/i18n";

interface AiConfig {
  provider: string;
  baseUrl: string;
  model: string;
  apiKey: string;
}

const KEY = "slide_studio_ai_config_v1";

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
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (p.provider && PRESETS[p.provider]) return p;
    }
  } catch {}
  return { provider: "gemini", baseUrl: PRESETS.gemini.baseUrl, model: PRESETS.gemini.model, apiKey: "" };
}

type AiMode = "deck" | "rewrite" | "notes" | "script";

interface SlideAiPanelProps {
  open: boolean;
  deck: DeckData;
  activeSlide: SlideData;
  onReplaceDeck: (deck: DeckData) => void;
  onUpdateNotes: (notes: string) => void;
  onApplyRewrite: (title: string, body: string) => void;
  onRunScript: (code: string) => { logs: string[]; error?: string };
  onClose: () => void;
}

function extractBlock(text: string): string {
  const m = text.match(/```(?:json|js|javascript)?\s*([\s\S]*?)```/i);
  return (m ? m[1] : text).trim();
}

export function SlideAiPanel({
  open,
  deck,
  activeSlide,
  onReplaceDeck,
  onUpdateNotes,
  onApplyRewrite,
  onRunScript,
  onClose,
}: SlideAiPanelProps) {
  const [lang] = useAppLang();
  const t = useT();
  const [cfg, setCfg] = useState<AiConfig>(() => loadCfg());
  const [draft, setDraft] = useState<AiConfig>(() => loadCfg());
  const [showCfg, setShowCfg] = useState(false);
  const [cfgMsg, setCfgMsg] = useState("");
  const [mode, setMode] = useState<AiMode>("deck");
  const [slideCount, setSlideCount] = useState(6);
  const [prompt, setPrompt] = useState("");
  const [reply, setReply] = useState("");
  const [actionMsg, setActionMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const saveCfg = (next: AiConfig) => {
    setCfg(next);
    setDraft(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
    setCfgMsg(t("Đã lưu API AI!", "AI API saved!"));
  };

  const testConn = async () => {
    saveCfg(draft);
    setBusy(true);
    setErr("");
    setCfgMsg(t("Đang kiểm tra kết nối...", "Testing connection..."));
    try {
      const res = await slideApi.aiChat({
        provider: draft.provider,
        base_url: draft.baseUrl,
        api_key: draft.apiKey,
        model: draft.model,
        system_prompt: "Reply OK only.",
        user_prompt: "Ping",
      });
      setCfgMsg(t(`Kết nối thành công! (${res.slice(0, 24)})`, `Connected! (${res.slice(0, 24)})`));
    } catch (e) {
      setCfgMsg("");
      setErr(String(e));
    } finally {
      setBusy(false);
    }
  };

  const ask = async () => {
    setBusy(true);
    setErr("");
    setReply("");
    setActionMsg("");

    const curText = activeSlide.elements.map((e) => e.text).filter(Boolean).join("\n");
    let sys = "";
    let user = "";

    if (mode === "deck") {
      sys =
        'Return ONLY a valid JSON object: {"title":"...","slides":[{"title":"...","bullets":["...","...","..."],"notes":"..."}]}. No prose outside JSON.';
      user =
        lang === "en"
          ? `Create a professional ${slideCount}-slide presentation about: ${prompt}`
          : `Tạo bài thuyết trình chuyên nghiệp gồm ${slideCount} slide bằng tiếng Việt về chủ đề: ${prompt}`;
    } else if (mode === "rewrite") {
      sys = 'Return ONLY JSON: {"title":"...","body":"..."} with concise, impactful presentation copy.';
      user = `Slide hiện tại:\n${curText}\n\nYêu cầu nâng cấp: ${prompt || "Viết lại chuyên nghiệp, súc tích hơn"}`;
    } else if (mode === "notes") {
      sys =
        lang === "en"
          ? "Write concise, natural speaker notes (4-6 sentences) for presenting this slide."
          : "Viết lời thuyết trình (Speaker Notes) tự nhiên, truyền cảm (4-6 câu) bằng tiếng Việt cho slide sau.";
      user = `Nội dung slide:\n${curText}\n${prompt ? `Lưu ý thêm: ${prompt}` : ""}`;
    } else {
      sys =
        "Return ONLY JavaScript code using global `deck` API: deck.slides, deck.currentSlide(), deck.addSlide(...), deck.makeEl(...), deck.setAllTransitions(tr, dur), deck.setAllAnimations(anim, delay), deck.log(msg).";
      user = `Deck has ${deck.slides.length} slides. Write a script to: ${prompt}`;
    }

    try {
      const res = await slideApi.aiChat({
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

  const applyReply = () => {
    setErr("");
    setActionMsg("");
    try {
      if (mode === "deck") {
        const parsed = JSON.parse(extractBlock(reply));
        const rawSlides: Array<{ title?: string; bullets?: string[]; notes?: string }> = parsed.slides || [];
        if (!rawSlides.length) throw new Error("JSON thiếu danh sách slides.");
        const slides: SlideData[] = rawSlides.map((s, idx) => {
          const isCover = idx === 0;
          const isEnd = idx === rawSlides.length - 1;
          return {
            id: nextId("s"),
            background: isCover || isEnd ? "linear-gradient(135deg,#0f172a 0%,#ea580c 100%)" : "#f8fafc",
            transition: isCover ? "zoomIn" : "slideLeft",
            transition_duration: 0.45,
            notes: s.notes || "",
            elements: [
              {
                id: nextId("el"),
                type: "text",
                x: 7,
                y: isCover ? 28 : 8,
                w: 86,
                h: isCover ? 26 : 15,
                text: s.title || `Slide ${idx + 1}`,
                font_size: isCover ? 42 : 30,
                bold: true,
                italic: false,
                underline: false,
                align: isCover || isEnd ? "center" : "left",
                color: isCover || isEnd ? "#ffffff" : "#0f172a",
                bg: null,
                border_color: null,
                border_radius: 10,
                opacity: 1,
                animation: "flyUp",
                anim_delay: 0.08,
                anim_duration: 0.55,
              },
              {
                id: nextId("el"),
                type: "shape",
                shape: "rounded",
                x: 7,
                y: isCover ? 58 : 27,
                w: 86,
                h: isCover ? 22 : 58,
                text: (s.bullets || []).map((b) => `• ${b}`).join("\n\n"),
                font_size: isCover ? 19 : 20,
                bold: false,
                italic: false,
                underline: false,
                align: isCover || isEnd ? "center" : "left",
                color: isCover || isEnd ? "rgba(255,255,255,0.92)" : "#1e293b",
                bg: isCover || isEnd ? "rgba(255,255,255,0.12)" : "#ffffff",
                border_color: isCover || isEnd ? null : "#ea580c",
                border_radius: 14,
                opacity: 1,
                animation: "fadeIn",
                anim_delay: 0.22,
                anim_duration: 0.55,
              },
            ],
          };
        });
        onReplaceDeck({
          path: null,
          title: parsed.title || prompt.slice(0, 40) || "AI Presentation",
          format: "roslide",
          slides,
        });
        setActionMsg(t(`Đã tạo trọn bộ ${slides.length} slide có hiệu ứng!`, `Generated ${slides.length} animated slides!`));
      } else if (mode === "rewrite") {
        const parsed = JSON.parse(extractBlock(reply));
        onApplyRewrite(parsed.title || "", parsed.body || "");
        setActionMsg(t("Đã cập nhật nội dung slide hiện tại!", "Updated current slide content!"));
      } else if (mode === "notes") {
        onUpdateNotes(reply.trim());
        setActionMsg(t("Đã điền Ghi chú diễn giả!", "Speaker notes applied!"));
      } else {
        const res = onRunScript(extractBlock(reply));
        if (res.error) setErr(res.error);
        else setActionMsg(res.logs.join(" | "));
      }
    } catch (e) {
      setErr(String(e));
    }
  };

  const preset = PRESETS[draft.provider] ?? PRESETS.gemini;

  return (
    <aside
      className="no-print"
      style={{
        width: 350,
        borderLeft: "1px solid var(--border)",
        background: "var(--bg-surface)",
        display: "flex",
        flexDirection: "column",
        flexShrink: 0,
      }}
    >
      <div style={{ padding: "10px 12px", borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center", fontWeight: 700 }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <Sparkles size={15} color="var(--accent)" /> {t("Trợ lý AI PowerPoint", "AI Slide Assistant")}
        </span>
        <div style={{ display: "flex", gap: 4 }}>
          <button type="button" className={`btn btn-icon ${showCfg ? "active" : ""}`} onClick={() => setShowCfg((v) => !v)}>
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
            <select
              className="input-field"
              value={draft.provider}
              onChange={(e) => {
                const p = e.target.value;
                setDraft({ ...draft, provider: p, baseUrl: PRESETS[p].baseUrl, model: PRESETS[p].model });
              }}
            >
              {Object.entries(PRESETS).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </select>
            <select
              className="input-field"
              value={preset.models.includes(draft.model) ? draft.model : "__custom"}
              onChange={(e) => { if (e.target.value !== "__custom") setDraft({ ...draft, model: e.target.value }); }}
            >
              {preset.models.map((m) => <option key={m} value={m}>{m}</option>)}
              <option value="__custom">{t("Tự nhập model...", "Custom model...")}</option>
            </select>
            <input className="input-field" value={draft.model} onChange={(e) => setDraft({ ...draft, model: e.target.value })} placeholder="Model" />
            <input className="input-field" value={draft.baseUrl} onChange={(e) => setDraft({ ...draft, baseUrl: e.target.value })} placeholder="Base URL" />
            <input type="password" className="input-field" value={draft.apiKey} onChange={(e) => setDraft({ ...draft, apiKey: e.target.value })} placeholder={t("API Key (trống nếu Ollama)", "API Key (empty for Ollama)")} />
            <div style={{ display: "flex", gap: 6 }}>
              <button type="button" className="btn btn-primary" style={{ flex: 1 }} onClick={() => saveCfg(draft)}>{t("Lưu API", "Save API")}</button>
              <button type="button" className="btn" disabled={busy} onClick={testConn}>{t("Kiểm tra", "Test")}</button>
            </div>
            {cfgMsg && <div style={{ fontSize: 11.5, color: "var(--accent)", display: "flex", alignItems: "center", gap: 4 }}><CheckCircle2 size={13} /> {cfgMsg}</div>}
          </div>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 5 }}>
          <button type="button" className={`btn ${mode === "deck" ? "btn-primary" : ""}`} style={{ fontSize: 11.5 }} onClick={() => setMode("deck")}>
            <Presentation size={12} /> {t("Tạo cả bộ Slide", "Full AI Deck")}
          </button>
          <button type="button" className={`btn ${mode === "rewrite" ? "btn-primary" : ""}`} style={{ fontSize: 11.5 }} onClick={() => setMode("rewrite")}>
            <Sparkles size={12} /> {t("Viết lại Slide", "Rewrite Slide")}
          </button>
          <button type="button" className={`btn ${mode === "notes" ? "btn-primary" : ""}`} style={{ fontSize: 11.5 }} onClick={() => setMode("notes")}>
            <FileText size={12} /> {t("Lời thuyết trình", "Speaker Notes")}
          </button>
          <button type="button" className={`btn ${mode === "script" ? "btn-primary" : ""}`} style={{ fontSize: 11.5 }} onClick={() => setMode("script")}>
            <Code2 size={12} /> {t("Viết Script AI", "AI Script")}
          </button>
        </div>

        {mode === "deck" && (
          <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 12 }}>
            <span>{t("Số lượng Slide:", "Number of slides:")}</span>
            <input type="number" min={3} max={12} className="input-field" style={{ width: 70 }} value={slideCount} onChange={(e) => setSlideCount(Math.max(3, Math.min(12, Number(e.target.value) || 6)))} />
          </label>
        )}

        <textarea
          className="input-field"
          rows={3}
          placeholder={
            mode === "deck"
              ? t("Nhập chủ đề (vd: Kế hoạch ứng dụng AI trong doanh nghiệp SME 2026)...", "Enter topic (e.g. AI Transformation Strategy for SMEs 2026)...")
              : mode === "script"
              ? t("Vd: Đổi toàn bộ hiệu ứng sang Zoom và thêm footer Công ty ABC...", "E.g. Set Zoom transitions and add footer ACME Corp...")
              : t("Yêu cầu chi tiết (có thể để trống với lời thuyết trình)...", "Specific instructions...")
          }
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
        />

        <button type="button" className="btn btn-primary" disabled={busy || ((mode === "deck" || mode === "script") && !prompt.trim())} onClick={ask}>
          {busy ? <Loader2 size={13} /> : <Sparkles size={13} />}
          {mode === "deck"
            ? t(`Tạo ${slideCount} Slide bằng AI`, `Generate ${slideCount}-Slide Deck`)
            : mode === "rewrite"
            ? t("Nâng cấp Slide hiện tại", "Rewrite Current Slide")
            : mode === "notes"
            ? t("Soạn Lời thuyết trình", "Generate Speaker Notes")
            : t("Tạo Script tự động", "Generate AI Script")}
        </button>

        <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
          Model: <strong>{cfg.model}</strong> ({PRESETS[cfg.provider]?.label ?? cfg.provider})
        </div>

        {err && <div style={{ fontSize: 12, color: "var(--danger)", background: "rgba(220,38,38,0.08)", padding: 8, borderRadius: 6 }}>{err}</div>}
        {actionMsg && <div style={{ fontSize: 12, color: "var(--accent)", background: "var(--bg-active)", padding: 7, borderRadius: 6 }}>{actionMsg}</div>}

        {reply && (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{ padding: 10, borderRadius: 6, border: "1px solid var(--border)", background: "var(--bg-surface-2)", fontSize: 12, whiteSpace: "pre-wrap", maxHeight: 220, overflowY: "auto" }}>
              {reply}
            </div>
            <button type="button" className="btn btn-primary" onClick={applyReply}>
              <Play size={13} />
              {mode === "deck"
                ? t("Áp dụng bộ Slide AI này", "Apply Generated Deck")
                : mode === "rewrite"
                ? t("Cập nhật vào Slide", "Apply to Slide")
                : mode === "notes"
                ? t("Lưu vào Ghi chú diễn giả", "Save to Speaker Notes")
                : t("Chạy Script AI ngay", "Run AI Script Now")}
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
