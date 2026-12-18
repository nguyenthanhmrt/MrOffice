import { useMemo, useState } from "react";
import { FunctionSquare, Search, X } from "lucide-react";
import { FORMULA_CATALOG, FORMULA_CATEGORIES, FormulaDoc } from "./formulaCatalog";
import { useAppLang, useT } from "../../lib/i18n";

interface FormulaPickerModalProps {
  open: boolean;
  activeCellKey: string;
  onInsert: (formula: string) => void;
  onClose: () => void;
}

export function FormulaPickerModal({
  open,
  activeCellKey,
  onInsert,
  onClose,
}: FormulaPickerModalProps) {
  const [lang] = useAppLang();
  const t = useT();
  const [cat, setCat] = useState<FormulaDoc["category"] | "all">("all");
  const [q, setQ] = useState("");

  const filtered = useMemo(() => {
    const lower = q.trim().toLowerCase();
    return FORMULA_CATALOG.filter((f) => {
      if (cat !== "all" && f.category !== cat) return false;
      if (!lower) return true;
      return (
        f.name.toLowerCase().includes(lower) ||
        f.descVi.toLowerCase().includes(lower) ||
        f.descEn.toLowerCase().includes(lower) ||
        f.syntax.toLowerCase().includes(lower)
      );
    });
  }, [cat, q]);

  if (!open) return null;

  return (
    <div className="modal-backdrop no-print" onClick={onClose}>
      <div className="modal-card" style={{ width: "min(760px, 95vw)" }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <FunctionSquare size={16} color="var(--accent)" />
            {t(`Thư viện Hàm Bảng tính (${FORMULA_CATALOG.length} hàm) — Ô ${activeCellKey}`, `Spreadsheet Formula Library (${FORMULA_CATALOG.length} functions) — Cell ${activeCellKey}`)}
          </span>
          <button type="button" className="btn btn-icon" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <div style={{ position: "relative", flex: 1, minWidth: 200 }}>
              <Search size={14} style={{ position: "absolute", left: 8, top: 8, color: "var(--text-muted)" }} />
              <input
                autoFocus
                className="input-field"
                style={{ width: "100%", paddingLeft: 28 }}
                placeholder={t("Tìm tên hàm (vd: VLOOKUP, PMT, SUMIF, PROPER...)", "Search function (e.g. VLOOKUP, PMT, SUMIF, PROPER...)")}
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
            {FORMULA_CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`btn ${cat === c.id ? "btn-primary" : ""}`}
                style={{ padding: "3px 9px", fontSize: 12 }}
                onClick={() => setCat(c.id)}
              >
                {lang === "en" ? c.en : c.vi}
              </button>
            ))}
          </div>

          <div style={{ maxHeight: 390, overflowY: "auto", display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(310px, 1fr))", gap: 8 }}>
            {filtered.map((f) => (
              <div
                key={f.name}
                onClick={() => {
                  onInsert(f.syntax);
                  onClose();
                }}
                style={{
                  padding: "9px 11px",
                  borderRadius: 8,
                  border: "1px solid var(--border)",
                  background: "var(--bg-surface-2)",
                  cursor: "pointer",
                  display: "flex",
                  flexDirection: "column",
                  gap: 4,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                  <strong style={{ color: "var(--accent)", fontSize: 13 }}>{f.name}</strong>
                  <span style={{ fontSize: 11, color: "var(--text-muted)" }}>{t("Chèn", "Insert")} →</span>
                </div>
                <code style={{ fontSize: 11.5, fontFamily: "Consolas, monospace", color: "var(--text-primary)", wordBreak: "break-all" }}>
                  {f.syntax}
                </code>
                <div style={{ fontSize: 11.5, color: "var(--text-secondary)" }}>
                  {lang === "en" ? f.descEn : f.descVi}
                </div>
              </div>
            ))}
            {filtered.length === 0 && (
              <div style={{ gridColumn: "1 / -1", textAlign: "center", padding: 28, color: "var(--text-muted)" }}>
                {t("Không tìm thấy hàm phù hợp.", "No matching functions found.")}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
