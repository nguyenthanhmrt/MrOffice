import { useMemo, useState } from "react";
import { Table2, X } from "lucide-react";
import { cellKey, colToLetter, parseSheetNumber, SheetData } from "./sheetApi";
import { useAppLang, useT } from "../../lib/i18n";

interface PivotModalProps {
  open: boolean;
  sheet: SheetData;
  onInsertPivotSheet: (name: string, rows: Array<{ group: string; count: number; value: number }>, valueHeader: string) => void;
  onClose: () => void;
}

export function PivotModal({ open, sheet, onInsertPivotSheet, onClose }: PivotModalProps) {
  const [lang] = useAppLang();
  const t = useT();
  const locale = lang === "en" ? "en-US" : "vi-VN";
  const [groupCol, setGroupCol] = useState(1);
  const [valueCol, setValueCol] = useState(2);
  const [agg, setAgg] = useState<"sum" | "avg" | "count" | "min" | "max">("sum");

  const headers = useMemo(() => {
    const out: Array<{ idx: number; label: string }> = [];
    for (let c = 0; c < sheet.cols; c++) {
      const h = sheet.cells[cellKey(0, c)]?.display?.trim() || `${t("Cột", "Col")} ${colToLetter(c)}`;
      out.push({ idx: c, label: `${colToLetter(c)} — ${h}` });
    }
    return out;
  }, [sheet, t]);

  const rows = useMemo(() => {
    const map = new Map<string, number[]>();
    for (let r = 1; r < sheet.rows; r++) {
      const grp = sheet.cells[cellKey(r, groupCol)]?.display?.trim();
      if (!grp || grp.toLowerCase().startsWith("tổng") || grp.toLowerCase().startsWith("total")) continue;
      const num = parseSheetNumber(sheet.cells[cellKey(r, valueCol)]);
      if (!map.has(grp)) map.set(grp, []);
      if (Number.isFinite(num)) map.get(grp)!.push(num);
    }
    const result: Array<{ group: string; count: number; value: number }> = [];
    for (const [group, nums] of map.entries()) {
      const count = nums.length;
      let value = 0;
      if (agg === "count") value = count;
      else if (count > 0) {
        if (agg === "sum") value = nums.reduce((a, b) => a + b, 0);
        else if (agg === "avg") value = nums.reduce((a, b) => a + b, 0) / count;
        else if (agg === "min") value = Math.min(...nums);
        else if (agg === "max") value = Math.max(...nums);
      }
      result.push({ group, count, value });
    }
    result.sort((a, b) => b.value - a.value);
    return result;
  }, [sheet, groupCol, valueCol, agg]);

  if (!open) return null;

  const aggLabel =
    agg === "sum" ? t("Tổng", "Sum") : agg === "avg" ? t("Trung bình", "Average") : agg === "count" ? t("Đếm", "Count") : agg === "min" ? "Min" : "Max";

  return (
    <div className="modal-backdrop no-print" onClick={onClose}>
      <div className="modal-card" style={{ width: "min(640px, 94vw)" }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <Table2 size={16} color="var(--accent)" />
            {t(`Pivot Table nhanh (${sheet.name})`, `Quick Pivot Table (${sheet.name})`)}
          </span>
          <button type="button" className="btn btn-icon" onClick={onClose}><X size={16} /></button>
        </div>

        <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <label style={{ fontSize: 12 }}>
              {t("Nhóm theo:", "Group by:")}
              <select className="input-field" style={{ marginLeft: 5 }} value={groupCol} onChange={(e) => setGroupCol(Number(e.target.value))}>
                {headers.map((h) => <option key={h.idx} value={h.idx}>{h.label}</option>)}
              </select>
            </label>
            <label style={{ fontSize: 12 }}>
              {t("Cột giá trị:", "Value col:")}
              <select className="input-field" style={{ marginLeft: 5 }} value={valueCol} onChange={(e) => setValueCol(Number(e.target.value))}>
                {headers.map((h) => <option key={h.idx} value={h.idx}>{h.label}</option>)}
              </select>
            </label>
            <label style={{ fontSize: 12 }}>
              {t("Phép tính:", "Aggregate:")}
              <select className="input-field" style={{ marginLeft: 5 }} value={agg} onChange={(e) => setAgg(e.target.value as typeof agg)}>
                <option value="sum">SUM ({t("Tổng", "Sum")})</option>
                <option value="avg">AVERAGE ({t("TB", "Avg")})</option>
                <option value="count">COUNT ({t("Đếm", "Count")})</option>
                <option value="min">MIN</option>
                <option value="max">MAX</option>
              </select>
            </label>
          </div>

          <div style={{ border: "1px solid var(--border)", borderRadius: 8, overflow: "hidden", maxHeight: 300, overflowY: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
              <thead>
                <tr style={{ background: "var(--bg-surface-2)", borderBottom: "1px solid var(--border)" }}>
                  <th style={{ textAlign: "left", padding: "8px 10px" }}>{t("Nhóm", "Group")}</th>
                  <th style={{ textAlign: "right", padding: "8px 10px" }}>{t("Số dòng", "Rows")}</th>
                  <th style={{ textAlign: "right", padding: "8px 10px" }}>{aggLabel}</th>
                  <th style={{ textAlign: "right", padding: "8px 10px" }}>% {t("Tỷ trọng", "Share")}</th>
                </tr>
              </thead>
              <tbody>
                {(() => {
                  const grandVal = rows.reduce((acc, x) => acc + x.value, 0);
                  const grandCount = rows.reduce((acc, x) => acc + x.count, 0);
                  return (
                    <>
                      {rows.map((r) => {
                        const pct = grandVal !== 0 ? (r.value / grandVal) * 100 : 0;
                        return (
                          <tr key={r.group} style={{ borderBottom: "1px solid var(--border)" }}>
                            <td style={{ padding: "7px 10px", fontWeight: 600 }}>{r.group}</td>
                            <td style={{ padding: "7px 10px", textAlign: "right" }}>{r.count}</td>
                            <td style={{ padding: "7px 10px", textAlign: "right", fontWeight: 700, color: "var(--accent)" }}>
                              {r.value.toLocaleString(locale, { maximumFractionDigits: 2 })}
                            </td>
                            <td style={{ padding: "7px 10px", textAlign: "right", color: "var(--text-secondary)" }}>
                              {pct.toFixed(1)}%
                            </td>
                          </tr>
                        );
                      })}
                      {rows.length > 0 && (
                        <tr style={{ background: "var(--bg-surface-2)", fontWeight: 800, borderTop: "2px solid var(--border)" }}>
                          <td style={{ padding: "8px 10px" }}>{t("TỔNG CỘNG", "GRAND TOTAL")}</td>
                          <td style={{ padding: "8px 10px", textAlign: "right" }}>{grandCount}</td>
                          <td style={{ padding: "8px 10px", textAlign: "right", color: "var(--accent)" }}>
                            {grandVal.toLocaleString(locale, { maximumFractionDigits: 2 })}
                          </td>
                          <td style={{ padding: "8px 10px", textAlign: "right" }}>100.0%</td>
                        </tr>
                      )}
                    </>
                  );
                })()}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={4} style={{ padding: 24, textAlign: "center", color: "var(--text-muted)" }}>
                      {t("Không có dữ liệu phù hợp để tổng hợp Pivot.", "No matching data to pivot.")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <button type="button" className="btn" onClick={onClose}>{t("Đóng", "Close")}</button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={rows.length === 0}
              onClick={() => {
                onInsertPivotSheet(`Pivot_${sheet.name}`, rows, aggLabel);
                onClose();
              }}
            >
              {t("Chèn vào Sheet mới", "Insert as New Sheet")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
