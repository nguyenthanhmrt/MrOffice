import { Check, Palette, X } from "lucide-react";
import { PageSetup } from "../../lib/tauriApi";
import { useT } from "../../lib/i18n";

export interface DocStylePreset {
  id: string;
  name: string;
  badge: string;
  description: string;
  fontFamily: string;
  fontSize: string;
  lineHeight: string;
  textAlign: "left" | "justify";
  firstLineIndent: boolean;
  paraAfter: string;
  pagePatch: Partial<PageSetup>;
}

export const DOC_STYLE_PRESETS: DocStylePreset[] = [
  {
    id: "nd30-vn",
    name: "Chuẩn Hành chính Việt Nam (Nghị định 30/2020)",
    badge: "Chuẩn NĐ30",
    description:
      "Times New Roman 13pt, giãn dòng 1.3, căn đều 2 bên, thụt đầu dòng 1.27cm, lề chuẩn trái 30mm / phải 15mm / trên-dưới 20mm.",
    fontFamily: "Times New Roman",
    fontSize: "13pt",
    lineHeight: "1.3",
    textAlign: "justify",
    firstLineIndent: true,
    paraAfter: "6pt",
    pagePatch: {
      paper_size: "A4",
      orientation: "portrait",
      margin_top_mm: 20,
      margin_bottom_mm: 20,
      margin_left_mm: 30,
      margin_right_mm: 15,
      show_page_numbers: true,
      page_number_position: "top-center",
      hide_first_page_number: true,
      columns: 1,
      page_bg: "#ffffff",
      page_border: "none",
    },
  },
  {
    id: "ms-word-office",
    name: "Chuẩn Văn phòng Quốc tế (.docx Standard)",
    badge: "Chuẩn .docx",
    description:
      "Calibri 11pt, giãn dòng 1.15, khoảng cách đoạn 8pt, lề chuẩn 1 inch (25mm) cả 4 cạnh — tương thích bố cục OpenXML (.docx).",
    fontFamily: "Calibri",
    fontSize: "11pt",
    lineHeight: "1.15",
    textAlign: "left",
    firstLineIndent: false,
    paraAfter: "8pt",
    pagePatch: {
      paper_size: "A4",
      orientation: "portrait",
      margin_top_mm: 25,
      margin_bottom_mm: 25,
      margin_left_mm: 25,
      margin_right_mm: 25,
      columns: 1,
      page_bg: "#ffffff",
      page_border: "none",
    },
  },
  {
    id: "corporate-modern",
    name: "Báo cáo Doanh nghiệp Hiện đại",
    badge: "Kinh doanh",
    description:
      "Segoe UI 11pt, giãn dòng 1.5, khoảng cách đoạn thoáng 8pt, bố cục sạch đẹp cho đề xuất & báo cáo.",
    fontFamily: "Segoe UI",
    fontSize: "11pt",
    lineHeight: "1.5",
    textAlign: "left",
    firstLineIndent: false,
    paraAfter: "8pt",
    pagePatch: {
      paper_size: "A4",
      orientation: "portrait",
      margin_top_mm: 20,
      margin_bottom_mm: 20,
      margin_left_mm: 22,
      margin_right_mm: 22,
      columns: 1,
      page_bg: "#ffffff",
      page_border: "none",
    },
  },
  {
    id: "academic-thesis",
    name: "Luận văn / Báo cáo Khoa học",
    badge: "Học thuật",
    description:
      "Times New Roman 13pt, giãn dòng 1.5, căn đều 2 bên, lề trái đóng gáy 35mm, bật đánh số trang.",
    fontFamily: "Times New Roman",
    fontSize: "13pt",
    lineHeight: "1.5",
    textAlign: "justify",
    firstLineIndent: true,
    paraAfter: "6pt",
    pagePatch: {
      paper_size: "A4",
      orientation: "portrait",
      margin_top_mm: 25,
      margin_bottom_mm: 25,
      margin_left_mm: 35,
      margin_right_mm: 20,
      show_page_numbers: true,
      columns: 1,
      page_bg: "#ffffff",
      page_border: "none",
    },
  },
  {
    id: "book-editorial",
    name: "Sách & Tạp chí Xuất bản",
    badge: "Xuất bản",
    description:
      "Georgia 12pt, giãn dòng 1.65, nền giấy kem dịu mắt (#fdfbf7), căn đều sang trọng.",
    fontFamily: "Georgia",
    fontSize: "12pt",
    lineHeight: "1.65",
    textAlign: "justify",
    firstLineIndent: true,
    paraAfter: "6pt",
    pagePatch: {
      paper_size: "A4",
      orientation: "portrait",
      margin_top_mm: 24,
      margin_bottom_mm: 24,
      margin_left_mm: 26,
      margin_right_mm: 26,
      columns: 1,
      page_bg: "#fdfbf7",
      page_border: "none",
    },
  },
  {
    id: "certificate-formal",
    name: "Thông báo / Giấy khen Trang trọng",
    badge: "Viền đôi",
    description:
      "Times New Roman 13pt, khung viền đôi nghệ thuật quanh trang giấy, nền kem nhạt nổi bật.",
    fontFamily: "Times New Roman",
    fontSize: "13pt",
    lineHeight: "1.45",
    textAlign: "justify",
    firstLineIndent: false,
    paraAfter: "8pt",
    pagePatch: {
      paper_size: "A4",
      orientation: "portrait",
      margin_top_mm: 22,
      margin_bottom_mm: 22,
      margin_left_mm: 24,
      margin_right_mm: 24,
      columns: 1,
      page_bg: "#fffdf8",
      page_border: "double",
    },
  },
];

interface StylePresetsModalProps {
  open: boolean;
  onClose: () => void;
  onApplyPreset: (preset: DocStylePreset) => void;
}

export function StylePresetsModal({ open, onClose, onApplyPreset }: StylePresetsModalProps) {
  const t = useT();
  if (!open) return null;

  return (
    <div className="modal-backdrop no-print" onClick={onClose}>
      <div className="modal-card" style={{ width: "min(620px, 94vw)" }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <Palette size={15} color="var(--accent)" /> {t("Bộ Phong cách Tài liệu 1-Click (Style Presets)", "1-Click Document Style Presets")}
          </span>
          <button type="button" className="btn btn-icon" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: 10, maxHeight: "75vh", overflowY: "auto" }}>
          <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
            {t(
              "Chọn 1 bộ phong cách để tự động chuẩn hóa toàn bộ font chữ, cỡ chữ, giãn dòng, thụt đầu dòng và căn lề trang cho văn bản hiện tại:",
              "Pick a preset to standardize font, size, line spacing, indentation, and page margins across the current document:"
            )}
          </div>
          {DOC_STYLE_PRESETS.map((preset) => (
            <div
              key={preset.id}
              style={{
                border: "1px solid var(--border)",
                borderRadius: 8,
                padding: 12,
                background: "var(--bg-surface-2)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
              }}
            >
              <div style={{ flex: 1 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <strong style={{ fontSize: 13.5, fontFamily: preset.fontFamily }}>{preset.name}</strong>
                  <span
                    style={{
                      fontSize: 10.5,
                      padding: "1px 6px",
                      borderRadius: 999,
                      background: "var(--bg-active)",
                      color: "var(--accent)",
                      fontWeight: 600,
                    }}
                  >
                    {preset.badge}
                  </span>
                </div>
                <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4, lineHeight: 1.45 }}>
                  {preset.description}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                style={{ flexShrink: 0 }}
                onClick={() => {
                  onApplyPreset(preset);
                  onClose();
                }}
              >
                <Check size={13} /> {t("Áp dụng", "Apply")}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
