import { useState } from "react";
import katex from "katex";
import { useT } from "../../lib/i18n";
import "katex/dist/katex.min.css";
import { GitBranch, Sigma, X } from "lucide-react";

interface MathDiagramModalProps {
  open: boolean;
  onClose: () => void;
  onInsertHtml: (html: string) => void;
  onInsertImage: (dataUrl: string) => void;
}

function renderFlowchartSvg(source: string): string {
  const lines = source
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const steps: string[] = [];
  for (const line of lines) {
    const parts = line.split(/->|→/).map((s) => s.trim()).filter(Boolean);
    for (const p of parts) {
      if (!steps.includes(p)) steps.push(p);
    }
  }
  if (steps.length === 0) steps.push("Bắt đầu", "Xử lý", "Hoàn thành");

  const boxW = 150;
  const boxH = 48;
  const gap = 46;
  const pad = 20;
  const totalW = pad * 2 + steps.length * boxW + (steps.length - 1) * gap;
  const totalH = pad * 2 + boxH;

  const esc = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${totalH}" viewBox="0 0 ${totalW} ${totalH}">`;
  svg += `<defs><marker id="arr" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto"><polygon points="0 0, 10 3.5, 0 7" fill="#2563eb"/></marker></defs>`;
  svg += `<rect width="100%" height="100%" fill="#ffffff" rx="8"/>`;

  steps.forEach((label, idx) => {
    const x = pad + idx * (boxW + gap);
    const y = pad;
    svg += `<rect x="${x}" y="${y}" width="${boxW}" height="${boxH}" rx="8" fill="#eff6ff" stroke="#2563eb" stroke-width="2"/>`;
    svg += `<text x="${x + boxW / 2}" y="${y + boxH / 2 + 5}" text-anchor="middle" font-family="Segoe UI, sans-serif" font-size="13" font-weight="600" fill="#1e3a8a">${esc(label.slice(0, 22))}</text>`;
    if (idx < steps.length - 1) {
      const x1 = x + boxW;
      const x2 = x + boxW + gap - 4;
      const ym = y + boxH / 2;
      svg += `<line x1="${x1}" y1="${ym}" x2="${x2}" y2="${ym}" stroke="#2563eb" stroke-width="2" marker-end="url(#arr)"/>`;
    }
  });
  svg += `</svg>`;
  return svg;
}

export function MathDiagramModal({
  open,
  onClose,
  onInsertHtml,
  onInsertImage,
}: MathDiagramModalProps) {
  const t = useT();
  const [tab, setTab] = useState<"math" | "diagram">("math");
  const [latex, setLatex] = useState(String.raw`x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}`);
  const [flowText, setFlowText] = useState("Tiếp nhận yêu cầu -> Phân tích -> Thực hiện -> Kiểm thử -> Bàn giao");

  if (!open) return null;

  let renderedMath = "";
  let mathErr = "";
  try {
    renderedMath = katex.renderToString(latex, { displayMode: true, throwOnError: false });
  } catch (e) {
    mathErr = String(e);
  }

  const flowSvg = renderFlowchartSvg(flowText);
  const flowDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(flowSvg)}`;

  return (
    <div className="modal-backdrop no-print" onClick={onClose}>
      <div className="modal-card" style={{ width: 580 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: "flex", gap: 6 }}>
            <button
              type="button"
              className={`btn ${tab === "math" ? "btn-primary" : ""}`}
              onClick={() => setTab("math")}
            >
              <Sigma size={14} /> {t("Công thức Toán (LaTeX)", "Math Formula (LaTeX)")}
            </button>
            <button
              type="button"
              className={`btn ${tab === "diagram" ? "btn-primary" : ""}`}
              onClick={() => setTab("diagram")}
            >
              <GitBranch size={14} /> {t("Sơ đồ quy trình", "Flowchart Diagram")}
            </button>
          </div>
          <button type="button" className="btn btn-icon" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {tab === "math" ? (
          <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
              Nhập công thức LaTeX (chạy offline bằng KaTeX):
            </div>
            <textarea
              className="input-field"
              rows={3}
              value={latex}
              onChange={(e) => setLatex(e.target.value)}
              style={{ fontFamily: "Consolas, monospace" }}
            />
            <div
              style={{
                padding: 16,
                borderRadius: 8,
                border: "1px solid var(--border)",
                background: "var(--bg-surface-2)",
                minHeight: 70,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
              dangerouslySetInnerHTML={{ __html: renderedMath }}
            />
            {mathErr && <div style={{ color: "var(--danger)", fontSize: 12 }}>{mathErr}</div>}
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button type="button" className="btn" onClick={onClose}>
                Hủy
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  onInsertHtml(`<p>${renderedMath}</p>`);
                  onClose();
                }}
              >
                Chèn công thức
              </button>
            </div>
          </div>
        ) : (
          <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
              Nhập các bước nối nhau bằng dấu <code>-&gt;</code> (tự động vẽ sơ đồ SVG sắc nét offline):
            </div>
            <textarea
              className="input-field"
              rows={3}
              value={flowText}
              onChange={(e) => setFlowText(e.target.value)}
            />
            <div
              style={{
                padding: 12,
                borderRadius: 8,
                border: "1px solid var(--border)",
                background: "#ffffff",
                overflowX: "auto",
              }}
            >
              <img src={flowDataUrl} alt="Sơ đồ xem trước" style={{ maxWidth: "100%", display: "block" }} />
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button type="button" className="btn" onClick={onClose}>
                Hủy
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  onInsertImage(flowDataUrl);
                  onClose();
                }}
              >
                Chèn sơ đồ vào văn bản
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
