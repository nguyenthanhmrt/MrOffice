import { useState } from "react";
import { FileText, Search, X } from "lucide-react";
import { DocTemplate, VIETNAMESE_TEMPLATES } from "./templates";
import { useT } from "../../lib/i18n";

interface TemplateModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (tpl: DocTemplate) => void;
}

const CATEGORIES = [
  "Tất cả",
  "Công chức & Nhà nước",
  "Hành chính",
  "Hợp đồng & Biên bản",
  "Kinh doanh & Tài chính",
  "Đơn từ",
  "Nhân sự & Tổ chức",
  "Công việc & Cá nhân",
] as const;

export function TemplateModal({ open, onClose, onSelect }: TemplateModalProps) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("Tất cả");
  const t = useT();

  if (!open) return null;

  const filtered = VIETNAMESE_TEMPLATES.filter((tpl) => {
    const matchCat = category === "Tất cả" || tpl.category === category;
    const q = query.trim().toLowerCase();
    const matchQ =
      !q ||
      tpl.name.toLowerCase().includes(q) ||
      tpl.description.toLowerCase().includes(q) ||
      tpl.category.toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  return (
    <div className="modal-backdrop no-print" onClick={onClose}>
      <div
        className="modal-card"
        style={{ width: "min(900px, 95vw)", maxHeight: "88vh", display: "flex", flexDirection: "column" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <span>
            {t(
              `Thư viện Mẫu Văn bản Việt Nam (${VIETNAMESE_TEMPLATES.length} mẫu chuẩn — mở ở tab mới)`,
              `Document Templates Library (${VIETNAMESE_TEMPLATES.length} templates — opens in new tab)`
            )}
          </span>
          <button type="button" className="btn btn-icon" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {/* Search & category tabs */}
        <div
          style={{
            padding: "10px 16px",
            borderBottom: "1px solid var(--border)",
            background: "var(--bg-surface-2)",
            display: "flex",
            flexDirection: "column",
            gap: 8,
          }}
        >
          <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
            <Search size={14} style={{ position: "absolute", left: 10, color: "var(--text-muted)" }} />
            <input
              className="input-field"
              style={{ width: "100%", paddingLeft: 32, fontSize: 13 }}
              placeholder={t(
                "Tìm nhanh mẫu văn bản (vd: hợp đồng, báo giá, công văn, nghỉ phép, biên bản)...",
                "Search templates (e.g. contract, invoice, letter, report, NDA)..."
              )}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`btn ${category === cat ? "btn-primary" : ""}`}
                style={{ fontSize: 12, padding: "4px 10px" }}
                onClick={() => setCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div
          className="modal-body"
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: "auto",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
            gap: 10,
            alignContent: "start",
          }}
        >
          {filtered.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => {
                onSelect(tpl);
                onClose();
              }}
              style={{
                textAlign: "left",
                padding: 12,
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
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 6 }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 700, fontSize: 13 }}>
                  <FileText size={15} color="var(--accent)" style={{ flexShrink: 0 }} /> {tpl.name}
                </span>
              </div>
              <span
                style={{
                  alignSelf: "flex-start",
                  fontSize: 10.5,
                  padding: "1px 7px",
                  borderRadius: 99,
                  background: "var(--bg-active)",
                  color: "var(--accent)",
                  fontWeight: 600,
                }}
              >
                {tpl.category}
              </span>
              <div style={{ fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.45 }}>
                {tpl.description}
              </div>
            </button>
          ))}
          {filtered.length === 0 && (
            <div style={{ gridColumn: "1 / -1", textAlign: "center", padding: 24, color: "var(--text-muted)", fontSize: 13 }}>
              Không tìm thấy mẫu khớp với "{query}".
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
