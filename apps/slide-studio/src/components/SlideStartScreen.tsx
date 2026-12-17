import { useMemo, useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import {
  ArrowRight,
  FilePlus2,
  FolderOpen,
  Globe,
  Home,
  LayoutTemplate,
  Palette,
  Presentation,
  Search,
  Settings,
  Trash2,
} from "lucide-react";
import { AppTheme, SLIDE_THEMES, useAppLang, useT } from "../lib/i18n";
import { SLIDE_TEMPLATES, SlideTemplateMeta, TEMPLATE_CATEGORIES, TemplateCategory } from "../lib/slideTemplates";

export interface SlideRecentFile {
  path: string;
  name: string;
  openedAt: number;
}

const RECENT_KEY = "slide_studio_recent_v1";

export function loadSlideRecent(): SlideRecentFile[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function recordSlideRecent(path: string): SlideRecentFile[] {
  const name = path.split(/[\\/]/).pop() || path;
  const next = [
    { path, name, openedAt: Date.now() },
    ...loadSlideRecent().filter((f) => f.path !== path),
  ].slice(0, 15);
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch {}
  return next;
}

export function clearSlideRecent(): SlideRecentFile[] {
  try { localStorage.removeItem(RECENT_KEY); } catch {}
  return [];
}

interface SlideStartScreenProps {
  recentFiles: SlideRecentFile[];
  theme: AppTheme;
  hasActiveWork: boolean;
  onSelectTheme: (next: AppTheme) => void;
  onCreateBlank: () => void;
  onSelectTemplate: (tpl: SlideTemplateMeta) => void;
  onOpenFilePath: (path: string) => void;
  onClearRecent: () => void;
  onResumeWorkspace: () => void;
}

export function SlideStartScreen({
  recentFiles,
  theme,
  hasActiveWork,
  onSelectTheme,
  onCreateBlank,
  onSelectTemplate,
  onOpenFilePath,
  onClearRecent,
  onResumeWorkspace,
}: SlideStartScreenProps) {
  const [lang, setLang] = useAppLang();
  const t = useT();
  const [nav, setNav] = useState<"home" | "templates" | "settings">("home");
  const [tplCat, setTplCat] = useState<TemplateCategory | "all">("all");
  const [tplQuery, setTplQuery] = useState("");

  const filteredTemplates = useMemo(() => {
    const lower = tplQuery.trim().toLowerCase();
    return SLIDE_TEMPLATES.filter((tpl) => {
      if (tplCat !== "all" && tpl.category !== tplCat) return false;
      if (!lower) return true;
      return (
        tpl.nameVi.toLowerCase().includes(lower) ||
        tpl.nameEn.toLowerCase().includes(lower) ||
        tpl.tag.toLowerCase().includes(lower)
      );
    });
  }, [tplCat, tplQuery]);

  const handleBrowse = async () => {
    const selected = await open({
      multiple: false,
      filters: [{ name: "MrOffice Slide (.roslide)", extensions: ["roslide"] }],
    });
    if (typeof selected === "string") onOpenFilePath(selected);
  };

  return (
    <div style={{ display: "flex", flex: 1, minHeight: 0, background: "var(--bg-app)" }}>
      <aside style={{ width: 235, background: "var(--bg-surface)", borderRight: "1px solid var(--border)", padding: "18px 12px", display: "flex", flexDirection: "column", gap: 6, flexShrink: 0 }}>
        <div style={{ padding: "0 8px 14px", borderBottom: "1px solid var(--border)", marginBottom: 6 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 800, fontSize: 16 }}>
            <span className="brand-badge">P</span>
            <span>MrOffice Slide</span>
          </div>
          <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 4 }}>
            {t("Trình chiếu PowerPoint • 100 Mẫu", "PowerPoint Studio • 100 Templates")}
          </div>
          <div style={{ fontSize: 11, color: "var(--accent)", fontWeight: 600, marginTop: 3 }}>
            {t("Phát triển bởi Nguyễn Thanh", "Developed by Nguyễn Thanh")}
          </div>
        </div>

        <button type="button" className={`btn ${nav === "home" ? "btn-primary" : ""}`} style={{ justifyContent: "flex-start", padding: "9px 12px" }} onClick={() => setNav("home")}>
          <Home size={15} /> {t("Trang chủ", "Home")}
        </button>
        <button type="button" className={`btn ${nav === "templates" ? "btn-primary" : ""}`} style={{ justifyContent: "flex-start", padding: "9px 12px" }} onClick={() => setNav("templates")}>
          <LayoutTemplate size={15} /> {t("100 Mẫu Có Sẵn", "100 Templates")}
        </button>
        <button type="button" className="btn" style={{ justifyContent: "flex-start", padding: "9px 12px" }} onClick={handleBrowse}>
          <FolderOpen size={15} /> {t("Mở tệp từ máy...", "Open from Computer...")}
        </button>
        <button type="button" className={`btn ${nav === "settings" ? "btn-primary" : ""}`} style={{ justifyContent: "flex-start", padding: "9px 12px" }} onClick={() => setNav("settings")}>
          <Settings size={15} /> {t("Cài đặt", "Settings")}
        </button>

        {hasActiveWork && (
          <button type="button" className="btn" style={{ justifyContent: "space-between", padding: "9px 12px", marginTop: "auto" }} onClick={onResumeWorkspace}>
            <span>{t("Quay lại bài trình chiếu", "Return to Deck")}</span>
            <ArrowRight size={14} />
          </button>
        )}
      </aside>

      <main style={{ flex: 1, overflowY: "auto", padding: "26px 32px" }}>
        {nav === "home" && (
          <div style={{ maxWidth: 980, margin: "0 auto", display: "flex", flexDirection: "column", gap: 24 }}>
            <div>
              <h2 style={{ margin: "0 0 12px", fontSize: 19 }}>{t("Bắt đầu nhanh", "Quick Start")}</h2>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(205px, 1fr))", gap: 12 }}>
                <button type="button" onClick={onCreateBlank} style={{ textAlign: "left", padding: 15, borderRadius: 10, border: "1px solid var(--accent)", background: "var(--bg-surface)", color: "var(--text-primary)", cursor: "pointer", display: "flex", flexDirection: "column", gap: 7 }}>
                  <FilePlus2 size={24} color="var(--accent)" />
                  <div style={{ fontWeight: 700, fontSize: 14 }}>{t("Bài trình chiếu mới", "New Presentation")}</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{t("Khởi tạo nhanh 5 slide chuẩn 16:9", "Start with a crisp 16:9 deck")}</div>
                </button>
                <button type="button" onClick={() => setNav("templates")} style={{ textAlign: "left", padding: 15, borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-surface)", color: "var(--text-primary)", cursor: "pointer", display: "flex", flexDirection: "column", gap: 7 }}>
                  <LayoutTemplate size={24} color="#7c3aed" />
                  <div style={{ fontWeight: 700, fontSize: 14 }}>{t("Khám phá 100 Mẫu", "Explore 100 Templates")}</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{t("10 lĩnh vực • Có sẵn hiệu ứng đẹp", "10 categories • Pre-animated")}</div>
                </button>
                <button type="button" onClick={handleBrowse} style={{ textAlign: "left", padding: 15, borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-surface)", color: "var(--text-primary)", cursor: "pointer", display: "flex", flexDirection: "column", gap: 7 }}>
                  <FolderOpen size={24} color="#0284c7" />
                  <div style={{ fontWeight: 700, fontSize: 14 }}>{t("Mở tệp .roslide", "Open .roslide File")}</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{t("Xuất PowerPoint .pptx & HTML", "Export PowerPoint .pptx & HTML")}</div>
                </button>
              </div>
            </div>

            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <h2 style={{ margin: 0, fontSize: 17 }}>{t("Mẫu nổi bật", "Featured Templates")}</h2>
                <button type="button" className="btn" onClick={() => setNav("templates")}>{t("Xem tất cả 100 mẫu →", "View all 100 templates →")}</button>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(215px, 1fr))", gap: 10 }}>
                {SLIDE_TEMPLATES.slice(0, 8).map((tpl) => (
                  <div key={tpl.id} onClick={() => onSelectTemplate(tpl)} style={{ borderRadius: 9, border: "1px solid var(--border)", background: "var(--bg-surface)", overflow: "hidden", cursor: "pointer" }}>
                    <div style={{ aspectRatio: "16/9", background: tpl.palette.coverBg, padding: 10, display: "flex", flexDirection: "column", justifyContent: "space-between", color: "#fff" }}>
                      <span style={{ fontSize: 9.5, fontWeight: 700, background: "rgba(255,255,255,0.22)", padding: "2px 6px", borderRadius: 99, alignSelf: "flex-start" }}>{tpl.tag}</span>
                      <div style={{ fontWeight: 800, fontSize: 12.5 }}>{lang === "en" ? tpl.nameEn : tpl.nameVi}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <h2 style={{ margin: 0, fontSize: 17 }}>{t("Tệp gần đây", "Recent Files")}</h2>
                {recentFiles.length > 0 && (
                  <button type="button" className="btn" onClick={onClearRecent}><Trash2 size={13} /> {t("Xóa danh sách", "Clear")}</button>
                )}
              </div>
              <div style={{ background: "var(--bg-surface)", border: "1px solid var(--border)", borderRadius: 10, overflow: "hidden" }}>
                {recentFiles.length === 0 ? (
                  <div style={{ padding: 24, textAlign: "center", color: "var(--text-muted)" }}>
                    {t("Chưa có bài trình chiếu nào được mở gần đây.", "No recently opened presentations yet.")}
                  </div>
                ) : (
                  recentFiles.map((f, idx) => (
                    <div key={f.path} onClick={() => onOpenFilePath(f.path)} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 14px", cursor: "pointer", borderBottom: idx < recentFiles.length - 1 ? "1px solid var(--border)" : "none" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <Presentation size={16} color="var(--accent)" />
                        <div>
                          <div style={{ fontWeight: 600 }}>{f.name}</div>
                          <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>{f.path}</div>
                        </div>
                      </div>
                      <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>{new Date(f.openedAt).toLocaleDateString(lang === "en" ? "en-US" : "vi-VN")}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {nav === "templates" && (
          <div style={{ maxWidth: 1060, margin: "0 auto", display: "flex", flexDirection: "column", gap: 12 }}>
            <h2 style={{ margin: 0, fontSize: 19 }}>{t("Thư viện 100 Mẫu PowerPoint (Có sẵn Hiệu ứng)", "100 Animated PowerPoint Templates")}</h2>
            <div style={{ position: "relative" }}>
              <Search size={14} style={{ position: "absolute", left: 9, top: 8, color: "var(--text-muted)" }} />
              <input className="input-field" style={{ width: "100%", paddingLeft: 30 }} placeholder={t("Tìm mẫu theo tên hoặc lĩnh vực...", "Search templates by name or category...")} value={tplQuery} onChange={(e) => setTplQuery(e.target.value)} />
            </div>
            <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
              {TEMPLATE_CATEGORIES.map((c) => (
                <button key={c.id} type="button" className={`btn ${tplCat === c.id ? "btn-primary" : ""}`} style={{ padding: "3px 8px", fontSize: 11.5 }} onClick={() => setTplCat(c.id)}>
                  {lang === "en" ? c.en : c.vi}
                </button>
              ))}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(215px, 1fr))", gap: 10 }}>
              {filteredTemplates.map((tpl) => (
                <div key={tpl.id} onClick={() => onSelectTemplate(tpl)} style={{ borderRadius: 9, border: "1px solid var(--border)", background: "var(--bg-surface)", overflow: "hidden", cursor: "pointer", display: "flex", flexDirection: "column" }}>
                  <div style={{ aspectRatio: "16/9", background: tpl.palette.coverBg, padding: 10, display: "flex", flexDirection: "column", justifyContent: "space-between", color: "#fff" }}>
                    <span style={{ fontSize: 9.5, fontWeight: 700, background: "rgba(255,255,255,0.22)", padding: "2px 6px", borderRadius: 99, alignSelf: "flex-start" }}>{tpl.tag}</span>
                    <div style={{ fontWeight: 800, fontSize: 12.5 }}>{lang === "en" ? tpl.nameEn : tpl.nameVi}</div>
                    <div style={{ fontSize: 9.5, opacity: 0.8 }}>5 slides • {tpl.transition}</div>
                  </div>
                  <div style={{ padding: "7px 9px", fontSize: 11.5, color: "var(--text-secondary)" }}>
                    {lang === "en" ? tpl.descEn : tpl.descVi}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {nav === "settings" && (
          <div style={{ maxWidth: 680, margin: "0 auto", display: "flex", flexDirection: "column", gap: 16 }}>
            <h2 style={{ margin: 0, fontSize: 19 }}>{t("Cài đặt MrOffice Slide", "MrOffice Slide Settings")}</h2>
            <div style={{ background: "var(--bg-surface)", border: "1px solid var(--border)", borderRadius: 10, padding: 18, display: "flex", flexDirection: "column", gap: 18 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontWeight: 600, display: "flex", alignItems: "center", gap: 6 }}><Globe size={15} color="var(--accent)" /> {t("Ngôn ngữ (Language)", "Interface Language")}</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{t("Chuyển đổi Tiếng Việt / English.", "Switch between Vietnamese & English.")}</div>
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <button type="button" className={`btn ${lang === "vi" ? "btn-primary" : ""}`} onClick={() => setLang("vi")}>Tiếng Việt</button>
                  <button type="button" className={`btn ${lang === "en" ? "btn-primary" : ""}`} onClick={() => setLang("en")}>English</button>
                </div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <div style={{ fontWeight: 600, display: "flex", alignItems: "center", gap: 6 }}><Palette size={15} color="var(--accent)" /> {t("Chủ đề màu sắc (6 Theme)", "Color Theme (6 Themes)")}</div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(185px, 1fr))", gap: 8 }}>
                  {SLIDE_THEMES.map((th) => {
                    const active = theme === th.id;
                    return (
                      <button key={th.id} type="button" onClick={() => onSelectTheme(th.id)} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 10px", borderRadius: 8, border: active ? "2px solid var(--accent)" : "1px solid var(--border)", background: active ? "var(--bg-active)" : "var(--bg-surface-2)", color: "var(--text-primary)", cursor: "pointer", fontSize: 12.5, fontWeight: active ? 700 : 500 }}>
                        <span style={{ width: 18, height: 18, borderRadius: "50%", background: th.bg, border: `3px solid ${th.swatch}`, flexShrink: 0 }} />
                        <span>{lang === "en" ? th.labelEn : th.labelVi}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div style={{ borderTop: "1px solid var(--border)", paddingTop: 12, fontSize: 12, color: "var(--text-muted)", display: "flex", justifyContent: "space-between" }}>
                <span>MrOffice Slide v1.0.0</span>
                <span>{t("Phát triển bởi Nguyễn Thanh", "Developed by Nguyễn Thanh")}</span>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
