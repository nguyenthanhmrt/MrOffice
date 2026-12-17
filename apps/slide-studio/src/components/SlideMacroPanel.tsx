import { useMemo, useState } from "react";
import { Code2, Play, RotateCcw, Search, X } from "lucide-react";
import { SLIDE_MACRO_CATEGORIES, SLIDE_MACROS, SlideMacroCategory, SlideMacroTemplate } from "../lib/slideMacros";
import { useAppLang, useT } from "../lib/i18n";

interface SlideMacroPanelProps {
  open: boolean;
  canUndo: boolean;
  onRunCode: (code: string) => { logs: string[]; error?: string };
  onUndo: () => void;
  onClose: () => void;
}

export function SlideMacroPanel({ open, canUndo, onRunCode, onUndo, onClose }: SlideMacroPanelProps) {
  const [lang] = useAppLang();
  const t = useT();
  const [cat, setCat] = useState<SlideMacroCategory | "all">("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState(SLIDE_MACROS[0].id);
  const [code, setCode] = useState(SLIDE_MACROS[0].code);
  const [logs, setLogs] = useState<string[]>([]);
  const [err, setErr] = useState("");

  const filtered = useMemo(() => {
    const lower = query.trim().toLowerCase();
    return SLIDE_MACROS.filter((m) => {
      if (cat !== "all" && m.category !== cat) return false;
      if (!lower) return true;
      return (
        m.nameVi.toLowerCase().includes(lower) ||
        m.nameEn.toLowerCase().includes(lower) ||
        m.descVi.toLowerCase().includes(lower)
      );
    });
  }, [cat, query]);

  if (!open) return null;

  const exec = (src: string) => {
    const res = onRunCode(src);
    setLogs(res.logs);
    setErr(res.error || "");
  };

  const selectMacro = (m: SlideMacroTemplate, runNow = false) => {
    setSelectedId(m.id);
    setCode(m.code);
    if (runNow) exec(m.code);
  };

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
          <Code2 size={15} color="var(--accent)" /> {t("Script & Macro Slide (30)", "Slide Scripts & Macros (30)")}
        </span>
        <div style={{ display: "flex", gap: 4 }}>
          {canUndo && (
            <button type="button" className="btn" style={{ padding: "3px 7px", fontSize: 11.5 }} onClick={onUndo}>
              <RotateCcw size={12} /> {t("Hoàn tác", "Undo")}
            </button>
          )}
          <button type="button" className="btn btn-icon" onClick={onClose}>
            <X size={14} />
          </button>
        </div>
      </div>

      <div style={{ padding: "8px 10px", borderBottom: "1px solid var(--border)", background: "var(--bg-surface-2)", display: "flex", flexDirection: "column", gap: 6 }}>
        <button type="button" className="btn btn-primary" onClick={() => exec(code)}>
          <Play size={13} /> {t("Chạy Script đang chọn", "Run Current Script")}
        </button>
        {err && <div style={{ fontSize: 11.5, color: "var(--danger)", padding: "5px 7px", borderRadius: 5, background: "rgba(220,38,38,0.08)" }}>{err}</div>}
        {!err && logs.length > 0 && (
          <div style={{ fontSize: 11.5, color: "var(--accent)", padding: "5px 7px", borderRadius: 5, background: "var(--bg-active)", whiteSpace: "pre-wrap" }}>
            {logs.join("\n")}
          </div>
        )}
      </div>

      <div style={{ padding: "8px 10px", borderBottom: "1px solid var(--border)", display: "flex", flexDirection: "column", gap: 6 }}>
        <div style={{ position: "relative" }}>
          <Search size={13} style={{ position: "absolute", left: 8, top: 8, color: "var(--text-muted)" }} />
          <input
            className="input-field"
            style={{ width: "100%", paddingLeft: 26 }}
            placeholder={t("Tìm script (hiệu ứng, mục lục, KPI, footer...)", "Search scripts (effects, agenda, KPI, footer...)")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          {SLIDE_MACRO_CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`btn ${cat === c.id ? "btn-primary" : ""}`}
              style={{ padding: "2px 7px", fontSize: 11 }}
              onClick={() => setCat(c.id)}
            >
              {lang === "en" ? c.en : c.vi}
            </button>
          ))}
        </div>
      </div>

      <div style={{ flex: 1, minHeight: 140, overflowY: "auto", padding: "6px 10px", display: "flex", flexDirection: "column", gap: 5 }}>
        {filtered.map((m) => {
          const active = m.id === selectedId;
          return (
            <div
              key={m.id}
              onClick={() => selectMacro(m, false)}
              style={{
                padding: "7px 9px",
                borderRadius: 7,
                border: active ? "1px solid var(--accent)" : "1px solid var(--border)",
                background: active ? "var(--bg-active)" : "var(--bg-surface-2)",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 6,
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: 12.2 }}>{lang === "en" ? m.nameEn : m.nameVi}</div>
                <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2 }}>{lang === "en" ? m.descEn : m.descVi}</div>
              </div>
              <button
                type="button"
                className="btn btn-icon btn-primary"
                style={{ flexShrink: 0, width: 26, height: 26 }}
                onClick={(e) => {
                  e.stopPropagation();
                  selectMacro(m, true);
                }}
              >
                <Play size={12} />
              </button>
            </div>
          );
        })}
      </div>

      <div style={{ borderTop: "1px solid var(--border)", padding: "8px 10px", display: "flex", flexDirection: "column", gap: 4 }}>
        <div style={{ fontSize: 11, fontWeight: 600, color: "var(--text-muted)" }}>
          {t("Mã Script JavaScript (API: deck.slides, addSlide, setAllTransitions)", "JS Script Code (API: deck.slides, addSlide, setAllTransitions)")}
        </div>
        <textarea
          className="input-field"
          rows={5}
          style={{ fontFamily: "Consolas, monospace", fontSize: 11.5, resize: "vertical" }}
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
      </div>
    </aside>
  );
}
