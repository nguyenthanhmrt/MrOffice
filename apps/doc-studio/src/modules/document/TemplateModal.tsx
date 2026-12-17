import { FileText, X } from "lucide-react";
import { DocTemplate, VIETNAMESE_TEMPLATES } from "./templates";

interface TemplateModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (tpl: DocTemplate) => void;
}

export function TemplateModal({ open, onClose, onSelect }: TemplateModalProps) {
  if (!open) return null;

  return (
    <div className="modal-backdrop no-print" onClick={onClose}>
      <div className="modal-card" style={{ width: "min(640px, 94vw)" }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>Chọn mẫu văn bản có sẵn (Mở ở tab mới)</span>
          <button type="button" className="btn btn-icon" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div
          className="modal-body"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
            gap: 12,
          }}
        >
          {VIETNAMESE_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => {
                onSelect(tpl);
                onClose();
              }}
              style={{
                textAlign: "left",
                padding: 14,
                borderRadius: 8,
                border: "1px solid var(--border)",
                background: "var(--bg-surface-2)",
                color: "var(--text-primary)",
                cursor: "pointer",
                display: "flex",
                flexDirection: "column",
                gap: 6,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 700, fontSize: 14 }}>
                  <FileText size={16} color="var(--accent)" /> {tpl.name}
                </span>
                <span
                  style={{
                    fontSize: 11,
                    padding: "2px 7px",
                    borderRadius: 99,
                    background: "var(--bg-active)",
                    color: "var(--accent)",
                    fontWeight: 600,
                  }}
                >
                  {tpl.category}
                </span>
              </div>
              <div style={{ fontSize: 12.5, color: "var(--text-secondary)", lineHeight: 1.45 }}>
                {tpl.description}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
