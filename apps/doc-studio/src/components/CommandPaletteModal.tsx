import { useEffect, useMemo, useState } from "react";
import {
  Command,
  FileSpreadsheet,
  FileText,
  FileType2,
  Globe,
  History,
  Image as ImageIcon,
  LayoutTemplate,
  Presentation,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { AppMode } from "../lib/tauriApi";
import { RecentFile } from "../lib/storage";
import { useAppLang, useT } from "../lib/i18n";
import { SLIDE_TEMPLATES, SlideTemplateMeta } from "../modules/slide/slideTemplates";
import { VIETNAMESE_TEMPLATES, DocTemplate } from "../modules/document/templates";

interface CommandPaletteModalProps {
  open: boolean;
  recentFiles: RecentFile[];
  onClose: () => void;
  onSwitchMode: (mode: AppMode) => void;
  onToggleStart: () => void;
  onOpenRecentPath: (path: string) => void;
  onSelectDocTemplate: (tpl: DocTemplate) => void;
  onSelectSlideTemplate: (tpl: SlideTemplateMeta) => void;
  onToggleLang: () => void;
}

interface PaletteItem {
  id: string;
  group: string;
  label: string;
  sub?: string;
  icon: "doc" | "sheet" | "slide" | "pdf" | "img" | "tpl" | "recent" | "action";
  run: () => void;
}

export function CommandPaletteModal({
  open,
  recentFiles,
  onClose,
  onSwitchMode,
  onToggleStart,
  onOpenRecentPath,
  onSelectDocTemplate,
  onSelectSlideTemplate,
  onToggleLang,
}: CommandPaletteModalProps) {
  const [lang] = useAppLang();
  const t = useT();
  const [q, setQ] = useState("");

  useEffect(() => {
    if (open) setQ("");
  }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const list: PaletteItem[] = [
      { id: "m-doc", group: t("Chuyển chế độ", "Switch Mode"), label: t("Văn bản (Docs — .docx)", "MrOffice Docs (.docx)"), sub: "40 templates • 126 Scripts & VBS", icon: "doc", run: () => onSwitchMode("document") },
      { id: "m-sheet", group: t("Chuyển chế độ", "Switch Mode"), label: t("Bảng tính (Sheets — .xlsx)", "MrOffice Sheets (.xlsx)"), sub: "58 functions • 30 Macros • Pivot", icon: "sheet", run: () => onSwitchMode("sheet") },
      { id: "m-slide", group: t("Chuyển chế độ", "Switch Mode"), label: t("Trình chiếu (Slides — .pptx)", "MrOffice Slides (.pptx)"), sub: "100 animated templates • PPTX", icon: "slide", run: () => onSwitchMode("slide") },
      { id: "m-pdf", group: t("Chuyển chế độ", "Switch Mode"), label: t("PDF Pro", "PDF Pro"), sub: t("Sửa trực tiếp, Mở khóa, PDF→Văn bản", "Direct Edit, Unlock, PDF→Docs"), icon: "pdf", run: () => onSwitchMode("pdf") },
      { id: "m-img", group: t("Chuyển chế độ", "Switch Mode"), label: t("Hình ảnh (Image Studio)", "Image Studio"), sub: t("Cắt, Ảnh thẻ, Tách nền, Chữ ký", "Crop, ID Photo, BG Remove"), icon: "img", run: () => onSwitchMode("image") },
      { id: "a-home", group: t("Lệnh nhanh", "Quick Actions"), label: t("Màn hình Khởi động & Cài đặt", "Start Screen & Settings"), icon: "action", run: onToggleStart },
      { id: "a-lang", group: t("Lệnh nhanh", "Quick Actions"), label: t("Chuyển ngôn ngữ Việt ↔ Anh", "Toggle Vietnamese ↔ English"), icon: "action", run: onToggleLang },
    ];

    for (const f of recentFiles.slice(0, 8)) {
      list.push({
        id: `rec-${f.path}`,
        group: t("Tệp gần đây", "Recent Files"),
        label: f.name,
        sub: f.path,
        icon: "recent",
        run: () => onOpenRecentPath(f.path),
      });
    }

    for (const tpl of VIETNAMESE_TEMPLATES) {
      list.push({
        id: `dtpl-${tpl.id}`,
        group: t("Mẫu Văn bản (40)", "Document Templates (40)"),
        label: tpl.name,
        sub: tpl.category,
        icon: "tpl",
        run: () => onSelectDocTemplate(tpl),
      });
    }

    for (const tpl of SLIDE_TEMPLATES) {
      list.push({
        id: `stpl-${tpl.id}`,
        group: t("Mẫu Trình chiếu (100)", "Slide Templates (100)"),
        label: lang === "en" ? tpl.nameEn : tpl.nameVi,
        sub: tpl.tag,
        icon: "slide",
        run: () => onSelectSlideTemplate(tpl),
      });
    }

    return list;
  }, [lang, recentFiles, t, onSwitchMode, onToggleStart, onToggleLang, onOpenRecentPath, onSelectDocTemplate, onSelectSlideTemplate]);

  const filtered = useMemo(() => {
    const lower = q.trim().toLowerCase();
    if (!lower) return items.slice(0, 24);
    return items
      .filter((it) => it.label.toLowerCase().includes(lower) || (it.sub && it.sub.toLowerCase().includes(lower)) || it.group.toLowerCase().includes(lower))
      .slice(0, 32);
  }, [items, q]);

  if (!open) return null;

  const renderIcon = (k: PaletteItem["icon"]) => {
    switch (k) {
      case "doc": return <FileText size={15} color="var(--accent)" />;
      case "sheet": return <FileSpreadsheet size={15} color="#16a34a" />;
      case "slide": return <Presentation size={15} color="#ea580c" />;
      case "pdf": return <FileType2 size={15} color="#dc2626" />;
      case "img": return <ImageIcon size={15} color="#7c3aed" />;
      case "tpl": return <LayoutTemplate size={15} color="var(--accent)" />;
      case "recent": return <History size={15} color="var(--text-muted)" />;
      default: return <Sparkles size={15} color="var(--accent)" />;
    }
  };

  return (
    <div className="modal-backdrop no-print" onClick={onClose}>
      <div className="modal-card" style={{ width: "min(640px, 94vw)" }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header" style={{ padding: "10px 14px" }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <Command size={15} color="var(--accent)" />
            {t("Thanh Lệnh Nhanh MrOffice (Ctrl+K)", "MrOffice Command Palette (Ctrl+K)")}
          </span>
          <button type="button" className="btn btn-icon" onClick={onClose}><X size={15} /></button>
        </div>
        <div style={{ padding: "10px 14px", borderBottom: "1px solid var(--border)", position: "relative" }}>
          <Search size={15} style={{ position: "absolute", left: 24, top: 19, color: "var(--text-muted)" }} />
          <input
            autoFocus
            className="input-field"
            style={{ width: "100%", paddingLeft: 32, height: 34 }}
            placeholder={t("Gõ để tìm chế độ, tệp gần đây, 40 mẫu Văn bản, 100 mẫu Trình chiếu...", "Type to search modes, recent files, 40 Doc & 100 Slide templates...")}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              else if (e.key === "Enter" && filtered[0]) {
                filtered[0].run();
                onClose();
              }
            }}
          />
        </div>
        <div style={{ maxHeight: 400, overflowY: "auto", padding: 8, display: "flex", flexDirection: "column", gap: 4 }}>
          {filtered.map((it) => (
            <div
              key={it.id}
              onClick={() => {
                it.run();
                onClose();
              }}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
                padding: "8px 10px",
                borderRadius: 7,
                cursor: "pointer",
                background: "var(--bg-surface-2)",
                border: "1px solid var(--border)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 9, minWidth: 0 }}>
                {renderIcon(it.icon)}
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{it.label}</div>
                  {it.sub && <div style={{ fontSize: 11, color: "var(--text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{it.sub}</div>}
                </div>
              </div>
              <span style={{ fontSize: 10.5, padding: "2px 6px", borderRadius: 99, background: "var(--bg-surface)", color: "var(--text-muted)", whiteSpace: "nowrap" }}>
                {it.group}
              </span>
            </div>
          ))}
          {filtered.length === 0 && (
            <div style={{ padding: 28, textAlign: "center", color: "var(--text-muted)" }}>
              <Globe size={16} style={{ verticalAlign: "middle", marginRight: 6 }} />
              {t("Không tìm thấy lệnh hoặc mẫu phù hợp.", "No matching command or template.")}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
