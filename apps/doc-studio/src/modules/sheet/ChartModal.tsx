import { useState } from "react";
import { BarChart3, X } from "lucide-react";
import { cellKey, colToLetter, parseSheetNumber, SheetData } from "./sheetApi";
import { useAppLang, useT } from "../../lib/i18n";

interface ChartModalProps {
  open: boolean;
  sheet: SheetData;
  onClose: () => void;
}

const PALETTE = ["#16a34a", "#2563eb", "#f59e0b", "#dc2626", "#7c3aed", "#0891b2", "#db2777", "#65a30d"];

export function ChartModal({ open, sheet, onClose }: ChartModalProps) {
  const [lang] = useAppLang();
  const t = useT();
  const locale = lang === "en" ? "en-US" : "vi-VN";
  const [chartType, setChartType] = useState<"bar" | "line" | "pie">("bar");
  const [labelCol, setLabelCol] = useState(0);
  const [valueCol, setValueCol] = useState(2);

  if (!open) return null;

  // Extract data rows (skip row 0 header)
  const points: Array<{ label: string; value: number }> = [];
  for (let r = 1; r < sheet.rows; r++) {
    const lbl = sheet.cells[cellKey(r, labelCol)]?.display?.trim() || "";
    const num = parseSheetNumber(sheet.cells[cellKey(r, valueCol)]);
    if (lbl && Number.isFinite(num) && !lbl.toLowerCase().startsWith("tổng") && !lbl.toLowerCase().startsWith("total")) {
      points.push({ label: lbl, value: num });
    }
  }

  const maxVal = Math.max(1, ...points.map((p) => Math.abs(p.value)));
  const totalVal = Math.max(1, points.reduce((acc, p) => acc + Math.max(0, p.value), 0));

  const W = 580;
  const H = 310;
  const padL = 60;
  const padB = 46;
  const padT = 22;
  const padR = 20;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  return (
    <div className="modal-backdrop no-print" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <BarChart3 size={16} color="var(--accent)" /> {t("Biểu đồ trực quan", "Visual Chart")} ({sheet.name})
          </span>
          <button type="button" className="btn btn-icon" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <label style={{ fontSize: 12.5 }}>
              {t("Loại:", "Type:")}
              <select
                className="input-field"
                style={{ marginLeft: 6 }}
                value={chartType}
                onChange={(e) => setChartType(e.target.value as "bar" | "line" | "pie")}
              >
                <option value="bar">{t("Biểu đồ Cột (Bar)", "Bar Chart")}</option>
                <option value="line">{t("Biểu đồ Đường (Line)", "Line Chart")}</option>
                <option value="pie">{t("Biểu đồ Tròn (Pie)", "Pie Chart")}</option>
              </select>
            </label>
            <label style={{ fontSize: 12.5 }}>
              {t("Cột nhãn:", "Label col:")}
              <select
                className="input-field"
                style={{ marginLeft: 6 }}
                value={labelCol}
                onChange={(e) => setLabelCol(Number(e.target.value))}
              >
                {Array.from({ length: Math.min(sheet.cols, 26) }, (_, c) => (
                  <option key={c} value={c}>
                    {t("Cột", "Col")} {colToLetter(c)}
                  </option>
                ))}
              </select>
            </label>
            <label style={{ fontSize: 12.5 }}>
              {t("Cột giá trị:", "Value col:")}
              <select
                className="input-field"
                style={{ marginLeft: 6 }}
                value={valueCol}
                onChange={(e) => setValueCol(Number(e.target.value))}
              >
                {Array.from({ length: Math.min(sheet.cols, 26) }, (_, c) => (
                  <option key={c} value={c}>
                    {t("Cột", "Col")} {colToLetter(c)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {points.length === 0 ? (
            <div style={{ textAlign: "center", padding: 36, color: "var(--text-muted)" }}>
              {t(
                `Không tìm thấy dữ liệu số hợp lệ ở cột ${colToLetter(valueCol)} (bỏ qua dòng 1 làm tiêu đề).`,
                `No valid numeric data found in column ${colToLetter(valueCol)} (row 1 is treated as header).`
              )}
            </div>
          ) : (
            <div style={{ background: "#fff", borderRadius: 8, padding: 10, border: "1px solid var(--border)" }}>
              {chartType === "bar" && (
                <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H}>
                  <line x1={padL} y1={padT} x2={padL} y2={H - padB} stroke="#94a3b8" />
                  <line x1={padL} y1={H - padB} x2={W - padR} y2={H - padB} stroke="#94a3b8" />
                  {points.map((p, idx) => {
                    const step = plotW / points.length;
                    const barW = Math.min(48, step * 0.65);
                    const barH = (Math.max(0, p.value) / maxVal) * plotH;
                    const x = padL + idx * step + (step - barW) / 2;
                    const y = H - padB - barH;
                    return (
                      <g key={idx}>
                        <rect x={x} y={y} width={barW} height={barH} rx={4} fill={PALETTE[idx % PALETTE.length]} />
                        <text x={x + barW / 2} y={y - 5} textAnchor="middle" fontSize="10" fill="#334155">
                          {p.value.toLocaleString(locale)}
                        </text>
                        <text x={x + barW / 2} y={H - padB + 16} textAnchor="middle" fontSize="11" fill="#334155">
                          {p.label.slice(0, 12)}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              )}

              {chartType === "line" && (
                <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H}>
                  <line x1={padL} y1={padT} x2={padL} y2={H - padB} stroke="#94a3b8" />
                  <line x1={padL} y1={H - padB} x2={W - padR} y2={H - padB} stroke="#94a3b8" />
                  <polyline
                    fill="none"
                    stroke="#16a34a"
                    strokeWidth="2.5"
                    points={points
                      .map((p, idx) => {
                        const x =
                          padL +
                          (points.length === 1 ? plotW / 2 : (idx / (points.length - 1)) * plotW);
                        const y = H - padB - (Math.max(0, p.value) / maxVal) * plotH;
                        return `${x},${y}`;
                      })
                      .join(" ")}
                  />
                  {points.map((p, idx) => {
                    const x =
                      padL +
                      (points.length === 1 ? plotW / 2 : (idx / (points.length - 1)) * plotW);
                    const y = H - padB - (Math.max(0, p.value) / maxVal) * plotH;
                    return (
                      <g key={idx}>
                        <circle cx={x} cy={y} r={4.5} fill="#16a34a" />
                        <text x={x} y={y - 8} textAnchor="middle" fontSize="10" fill="#334155">
                          {p.value.toLocaleString(locale)}
                        </text>
                        <text x={x} y={H - padB + 16} textAnchor="middle" fontSize="11" fill="#334155">
                          {p.label.slice(0, 12)}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              )}

              {chartType === "pie" && (
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-around", gap: 16 }}>
                  <svg viewBox="0 0 240 240" width={240} height={240}>
                    {(() => {
                      let startAngle = -Math.PI / 2;
                      return points.map((p, idx) => {
                        const frac = Math.max(0, p.value) / totalVal;
                        if (frac >= 0.9999) {
                          return <circle key={idx} cx="120" cy="120" r="100" fill={PALETTE[idx % PALETTE.length]} stroke="#fff" strokeWidth="1.5" />;
                        }
                        const angle = frac * Math.PI * 2;
                        const x1 = 120 + 100 * Math.cos(startAngle);
                        const y1 = 120 + 100 * Math.sin(startAngle);
                        const endAngle = startAngle + angle;
                        const x2 = 120 + 100 * Math.cos(endAngle);
                        const y2 = 120 + 100 * Math.sin(endAngle);
                        const largeArc = angle > Math.PI ? 1 : 0;
                        const d = `M 120 120 L ${x1} ${y1} A 100 100 0 ${largeArc} 1 ${x2} ${y2} Z`;
                        startAngle = endAngle;
                        return <path key={idx} d={d} fill={PALETTE[idx % PALETTE.length]} stroke="#fff" strokeWidth="1.5" />;
                      });
                    })()}
                  </svg>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 12.5, color: "#111827" }}>
                    {points.map((p, idx) => (
                      <div key={idx} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={{ width: 12, height: 12, borderRadius: 3, background: PALETTE[idx % PALETTE.length], display: "inline-block" }} />
                        <span>
                          <strong>{p.label}</strong>: {p.value.toLocaleString(locale)} (
                          {((Math.max(0, p.value) / totalVal) * 100).toFixed(1)}%)
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
