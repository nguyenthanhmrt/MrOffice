import { useMemo, useState } from "react";
import { LayoutTemplate, Search, X } from "lucide-react";
import { SLIDE_TEMPLATES, SlideTemplateMeta, TEMPLATE_CATEGORIES, TemplateCategory } from "./slideTemplates";
import { useAppLang, useT } from "../../lib/i18n";

interface TemplateGalleryModalProps {
  open: boolean;
  onSelect: (tpl: SlideTemplateMeta) => void;
  onClose: () => void;
}

export function TemplateGalleryModal({ open, onSelect, onClose }: TemplateGalleryModalProps) {
  const [lang] = useAppLang();
  const t = useT();
  const [cat, setCat] = useState<TemplateCategory | "all">("all");
  const [q, setQ] = useState("");

  const filtered = useMemo(() => {
    const lower = q.trim().toLowerCase();
    return SLIDE_TEMPLATES.filter((tpl) => {
      if (cat !== "all" && tpl.category !== cat) return false;
      if (!lower) return true;
      return (
        tpl.nameVi.toLowerCase().includes(lower) ||
        tpl.nameEn.toLowerCase().includes(lower) ||
        tpl.descVi.toLowerCase().includes(lower) ||
        tpl.descEn.toLowerCase().includes(lower) ||
        tpl.tag.toLowerCase().includes(lower)
      );
    });
  }, [cat, q]);

  if (!open) return null;

  return (
    <div className="modal-backdrop no-print" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <LayoutTemplate size={16} color="var(--accent)" />
            {t("Thư viện 100 Mẫu Trình chiếu Chuyên Nghiệp (Có sẵn Hiệu ứng)", "100 Professional Animated Presentation Templates")}
          </span>
          <button type="button" className="btn btn-icon" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ position: "relative" }}>
            <Search size={14} style={{ position: "absolute", left: 9, top: 8, color: "var(--text-muted)" }} />
            <input
              autoFocus
              className="input-field"
              style={{ width: "100%", paddingLeft: 30 }}
              placeholder={t("Tìm trong 100 mẫu (vd: Pitch Deck, Báo cáo, Khóa luận, Du lịch, AI, BĐS...)", "Search 100 templates (e.g. Pitch Deck, Report, Thesis, Travel, AI...)")}
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>

          <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
            {TEMPLATE_CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`btn ${cat === c.id ? "btn-primary" : ""}`}
                style={{ padding: "3px 8px", fontSize: 11.5 }}
                onClick={() => setCat(c.id)}
              >
                {lang === "en" ? c.en : c.vi}
              </button>
            ))}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(215px, 1fr))", gap: 10, maxHeight: 480, overflowY: "auto", paddingRight: 4 }}>
            {filtered.map((tpl) => (
              <div
                key={tpl.id}
                onClick={() => {
                  onSelect(tpl);
                  onClose();
                }}
                style={{
                  borderRadius: 9,
                  border: "1px solid var(--border)",
                  background: "var(--bg-surface-2)",
                  overflow: "hidden",
                  cursor: "pointer",
                  display: "flex",
                  flexDirection: "column",
                }}
              >
                <div
                  style={{
                    aspectRatio: "16 / 9",
                    background: tpl.palette.coverBg,
                    padding: 10,
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    color: "#fff",
                  }}
                >
                  <span style={{ fontSize: 9.5, fontWeight: 700, background: "rgba(255,255,255,0.22)", padding: "2px 6px", borderRadius: 99, alignSelf: "flex-start" }}>
                    {tpl.tag}
                  </span>
                  <div style={{ fontWeight: 800, fontSize: 12.5, lineHeight: 1.25 }}>
                    {lang === "en" ? tpl.nameEn : tpl.nameVi}
                  </div>
                  <div style={{ fontSize: 9.5, opacity: 0.8 }}>
                    5 slides • {tpl.transition} / {tpl.animation}
                  </div>
                </div>
                <div style={{ padding: "7px 9px", fontSize: 11.5, color: "var(--text-secondary)", lineHeight: 1.35 }}>
                  {lang === "en" ? tpl.descEn : tpl.descVi}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
