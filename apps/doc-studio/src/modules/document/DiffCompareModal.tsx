import { useMemo, useState } from "react";
import { GitCompare, X } from "lucide-react";
import { DocVersion } from "../../lib/tauriApi";
import { useT } from "../../lib/i18n";

interface DiffCompareModalProps {
  open: boolean;
  currentText: string;
  versions: DocVersion[];
  onRestoreHtml?: (html: string) => void;
  onClose: () => void;
}

function stripHtml(html: string): string {
  const div = document.createElement("div");
  div.innerHTML = html;
  return (div.innerText || div.textContent || "").trim();
}

export function DiffCompareModal({
  open,
  currentText,
  versions,
  onRestoreHtml,
  onClose,
}: DiffCompareModalProps) {
  const t = useT();
  const [selectedVerId, setSelectedVerId] = useState<string>(versions[0]?.id ?? "__manual");
  const [manualText, setManualText] = useState("");

  const baseText = useMemo(() => {
    if (selectedVerId === "__manual") return manualText;
    const found = versions.find((v) => v.id === selectedVerId);
    return found ? stripHtml(found.html) : manualText;
  }, [selectedVerId, versions, manualText]);

  const diffLines = useMemo(() => {
    const a = baseText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const b = currentText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const setA = new Set(a);
    const setB = new Set(b);
    const out: Array<{ kind: "same" | "add" | "del"; text: string }> = [];
    for (const line of a) {
      if (!setB.has(line)) out.push({ kind: "del", text: line });
    }
    for (const line of b) {
      if (setA.has(line)) out.push({ kind: "same", text: line });
      else out.push({ kind: "add", text: line });
    }
    return out;
  }, [baseText, currentText]);

  if (!open) return null;

  const selectedVer = versions.find((v) => v.id === selectedVerId);

  return (
    <div className="modal-backdrop no-print" onClick={onClose}>
      <div className="modal-card" style={{ width: "min(780px, 95vw)" }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <GitCompare size={16} color="var(--accent)" />
            {t("So sánh & Theo dõi thay đổi (Diff View)", "Compare & Track Document Changes (Diff)")}
          </span>
          <button type="button" className="btn btn-icon" onClick={onClose}><X size={16} /></button>
        </div>

        <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <label style={{ fontSize: 12.5, fontWeight: 600 }}>{t("So với bản gốc:", "Compare against:")}</label>
            <select className="input-field" value={selectedVerId} onChange={(e) => setSelectedVerId(e.target.value)}>
              {versions.map((v) => (
                <option key={v.id} value={v.id}>{v.label} ({v.saved_at})</option>
              ))}
              <option value="__manual">{t("Dán văn bản gốc để so sánh...", "Paste baseline text manually...")}</option>
            </select>
            {selectedVer && onRestoreHtml && (
              <button type="button" className="btn" onClick={() => { onRestoreHtml(selectedVer.html); onClose(); }}>
                {t("Khôi phục bản này", "Restore This Version")}
              </button>
            )}
          </div>

          {selectedVerId === "__manual" && (
            <textarea
              className="input-field"
              rows={4}
              placeholder={t("Dán nội dung bản cũ vào đây để đối chiếu từng dòng...", "Paste older text here to compare line-by-line...")}
              value={manualText}
              onChange={(e) => setManualText(e.target.value)}
            />
          )}

          <div style={{ border: "1px solid var(--border)", borderRadius: 8, padding: 10, maxHeight: 360, overflowY: "auto", background: "var(--bg-surface-2)", display: "flex", flexDirection: "column", gap: 5, fontSize: 13 }}>
            {diffLines.length === 0 ? (
              <div style={{ textAlign: "center", color: "var(--text-muted)", padding: 24 }}>
                {t("Nhập bản gốc hoặc lưu 1 phiên bản trong mục Lịch sử để so sánh.", "Paste baseline text or save a version snapshot to compare.")}
              </div>
            ) : (
              diffLines.map((d, i) => (
                <div
                  key={i}
                  style={{
                    padding: "4px 8px",
                    borderRadius: 5,
                    background: d.kind === "add" ? "rgba(22,163,74,0.14)" : d.kind === "del" ? "rgba(220,38,38,0.14)" : "transparent",
                    color: d.kind === "add" ? "#15803d" : d.kind === "del" ? "#b91c1c" : "var(--text-primary)",
                    textDecoration: d.kind === "del" ? "line-through" : "none",
                  }}
                >
                  <strong style={{ marginRight: 6 }}>{d.kind === "add" ? "+" : d.kind === "del" ? "−" : " "}</strong>
                  {d.text}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
