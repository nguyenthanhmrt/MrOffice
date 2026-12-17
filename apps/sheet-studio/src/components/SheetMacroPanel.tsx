import { useMemo, useState } from "react";
import { Code2, Play, RotateCcw, Search, X } from "lucide-react";
import { MACRO_CATEGORIES, MacroCategory, SHEET_MACROS, SheetMacroTemplate } from "../lib/sheetMacros";
import { useAppLang, useT } from "../lib/i18n";

interface SheetMacroPanelProps {
  open: boolean;
  canUndo: boolean;
  onRunCode: (code: string) => { logs: string[]; error?: string };
  onUndo: () => void;
  onClose: () => void;
}

export function SheetMacroPanel({
  open,
  canUndo,
  onRunCode,
  onUndo,
  onClose,
}: SheetMacroPanelProps) {
  const [lang] = useAppLang();
  const t = useT();
  const [cat, setCat] = useState<MacroCategory | "all">("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string>(SHEET_MACROS[0].id);
  const [code, setCode] = useState<string>(SHEET_MACROS[0].code);
  const [logs, setLogs] = useState<string[]>([]);
  const [err, setErr] = useState<string>("");

  const filtered = useMemo(() => {
    const lower = query.trim().toLowerCase();
    return SHEET_MACROS.filter((m) => {
      if (cat !== "all" && m.category !== cat) return false;
      if (!lower) return true;
      return (
        m.nameVi.toLowerCase().includes(lower) ||
        m.nameEn.toLowerCase().includes(lower) ||
        m.descVi.toLowerCase().includes(lower) ||
        m.descEn.toLowerCase().includes(lower)
      );
    });
  }, [cat, query]);

  if (!open) return null;

  const execute = (src: string) => {
    const res = onRunCode(src);
    setLogs(res.logs);
    setErr(res.error || "");
  };

  const selectMacro = (m: SheetMacroTemplate, runImmediately = false) => {
    setSelectedId(m.id);
    setCode(m.code);
    if (runImmediately) execute(m.code);
  };

  return (
    <aside
      className="no-print"
      style={{
        width: 355,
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
          <Code2 size={15} color="var(--accent)" /> {t("Macro & Script Tự Động", "Macros & Automation")}
        </span>
        <div style={{ display: "flex", gap: 4 }}>
          {canUndo && (
            <button
              type="button"
              className="btn"
              style={{ padding: "3px 7px", fontSize: 11.5 }}
              onClick={onUndo}
              title={t("Hoàn tác Macro vừa chạy", "Undo Last Macro")}
            >
              <RotateCcw size={12} /> {t("Hoàn tác", "Undo")}
            </button>
          )}
          <button type="button" className="btn btn-icon" onClick={onClose}>
            <X size={14} />
          </button>
        </div>
      </div>

      {/* Pinned Run + Log bar */}
      <div style={{ padding: "8px 10px", borderBottom: "1px solid var(--border)", background: "var(--bg-surface-2)", display: "flex", flexDirection: "column", gap: 6 }}>
        <div style={{ display: "flex", gap: 6 }}>
          <button type="button" className="btn btn-primary" style={{ flex: 1 }} onClick={() => execute(code)}>
            <Play size={13} /> {t("Chạy Macro đang chọn", "Run Current Macro")}
          </button>
        </div>
        {err && (
          <div style={{ fontSize: 11.5, color: "var(--danger)", background: "rgba(220,38,38,0.08)", padding: "5px 7px", borderRadius: 5 }}>
            {err}
          </div>
        )}
        {!err && logs.length > 0 && (
          <div style={{ fontSize: 11.5, color: "var(--accent)", background: "var(--bg-active)", padding: "5px 7px", borderRadius: 5, whiteSpace: "pre-wrap" }}>
            {logs.join("\n")}
          </div>
        )}
      </div>

      {/* Search + Categories */}
      <div style={{ padding: "8px 10px", borderBottom: "1px solid var(--border)", display: "flex", flexDirection: "column", gap: 6 }}>
        <div style={{ position: "relative" }}>
          <Search size={13} style={{ position: "absolute", left: 8, top: 8, color: "var(--text-muted)" }} />
          <input
            className="input-field"
            style={{ width: "100%", paddingLeft: 26 }}
            placeholder={t("Tìm macro (VAT, trùng lặp, lương, tổng...)", "Search macros (VAT, duplicate, payroll, sum...)")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          {MACRO_CATEGORIES.map((c) => (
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

      {/* Macro Templates List */}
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
                title={t("Chạy ngay", "Run now")}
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

      {/* Editable JS Macro Code */}
      <div style={{ borderTop: "1px solid var(--border)", padding: "8px 10px", display: "flex", flexDirection: "column", gap: 4 }}>
        <div style={{ fontSize: 11, fontWeight: 600, color: "var(--text-muted)", display: "flex", justifyContent: "space-between" }}>
          <span>{t("Mã Script (JavaScript)", "Script Code (JavaScript)")}</span>
          <span>API: sheet.get / set / style / log</span>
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
