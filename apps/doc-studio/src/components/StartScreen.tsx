import { useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import {
  ArrowRight,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  FileType2,
  FolderOpen,
  Home,
  Image as ImageIcon,
  LayoutTemplate,
  Presentation,
  Search,
  Settings,
  Trash2,
} from "lucide-react";
import {
  loadUiTypography,
  RecentFile,
  saveUiTypography,
  THEME_OPTIONS,
  ThemeMode,
  UI_FONT_OPTIONS,
  UiTypography,
} from "../lib/storage";
import { AppMode, tauriApi, UpdateInfo } from "../lib/tauriApi";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { useAppLang, useT } from "../lib/i18n";
import { AiSettingsEditor } from "./AiSettingsEditor";
import { VIETNAMESE_TEMPLATES, DocTemplate } from "../modules/document/templates";

export interface AppSettings {
  showStartScreen: boolean;
  defaultIme: "off" | "telex" | "vni";
  autoSaveDraft: boolean;
}

const SETTINGS_KEY = "doc_studio_app_settings_v1";

export function loadAppSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        showStartScreen: parsed.showStartScreen ?? true,
        defaultIme: parsed.defaultIme ?? "off",
        autoSaveDraft: parsed.autoSaveDraft ?? true,
      };
    }
  } catch {}
  return { showStartScreen: true, defaultIme: "off", autoSaveDraft: true };
}

export function saveAppSettings(s: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {}
}

interface StartScreenProps {
  recentFiles: RecentFile[];
  theme: ThemeMode;
  settings: AppSettings;
  hasActiveWork: boolean;
  onUpdateSettings: (next: AppSettings) => void;
  onChangeTheme: (next: ThemeMode) => void;
  onCreateBlankDoc: () => void;
  onCreateFromTemplate: (tpl: DocTemplate) => void;
  onOpenFilePath: (path: string) => void;
  onOpenMode: (mode: AppMode) => void;
  onClearRecent: () => void;
  onResumeWorkspace: () => void;
}

export function StartScreen({
  recentFiles,
  theme,
  settings,
  hasActiveWork,
  onUpdateSettings,
  onChangeTheme,
  onCreateBlankDoc,
  onCreateFromTemplate,
  onOpenFilePath,
  onOpenMode,
  onClearRecent,
  onResumeWorkspace,
}: StartScreenProps) {
  const [nav, setNav] = useState<"home" | "new" | "settings">("home");
  const [query, setQuery] = useState("");
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null);
  const [updateMsg, setUpdateMsg] = useState("");
  const [applyingUpdate, setApplyingUpdate] = useState(false);
  const [lang, setLang] = useAppLang();
  const t = useT();

  const handleCheckUpdateNow = async () => {
    setCheckingUpdate(true);
    setUpdateMsg("");
    try {
      const info = await tauriApi.appCheckUpdate();
      setUpdateInfo(info);
      if (info.has_update) {
        setUpdateMsg(
          t(
            `Có bản mới v${info.latest_version} (hiện tại v${info.current_version}). Bấm "Tải & Cập nhật" để nâng cấp tự động!`,
            `New version v${info.latest_version} available (current v${info.current_version}). Click "Download & Update"!`
          )
        );
      } else {
        setUpdateMsg(
          t(
            `MrOffice đang ở phiên bản mới nhất (v${info.current_version}).`,
            `MrOffice is up to date (v${info.current_version}).`
          )
        );
      }
    } catch (err) {
      setUpdateMsg(String(err));
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleApplyUpdateNow = async () => {
    if (!updateInfo?.download_url) return;
    setApplyingUpdate(true);
    try {
      const msg = await tauriApi.appApplyUpdate(updateInfo.download_url);
      setUpdateMsg(msg);
      await getCurrentWindow().destroy();
    } catch (err) {
      setUpdateMsg(String(err));
      setApplyingUpdate(false);
    }
  };

  const handleBrowseOpen = async () => {
    const selected = await open({
      multiple: false,
      filters: [
        {
          name: "Tất cả tệp MrOffice",
          extensions: ["rodoc", "docx", "doc", "md", "txt", "html", "xlsx", "xls", "ods", "csv", "rosheet", "pptx", "roslide", "pdf", "png", "jpg", "jpeg", "webp", "bmp", "gif"],
        },
        { name: "Văn bản (.docx, .rodoc, .md)", extensions: ["rodoc", "docx", "doc", "md", "txt", "html"] },
        { name: "Bảng tính (.xlsx, .xls, .csv)", extensions: ["xlsx", "xls", "ods", "csv", "rosheet"] },
        { name: "Trình chiếu (.pptx, .roslide)", extensions: ["pptx", "roslide"] },
        { name: "PDF", extensions: ["pdf"] },
        { name: "Hình ảnh", extensions: ["png", "jpg", "jpeg", "webp", "bmp", "gif"] },
      ],
    });
    if (typeof selected === "string") {
      onOpenFilePath(selected);
    }
  };

  const [recentGroup, setRecentGroup] = useState<"all" | AppMode>("all");
  const [uiTypo, setUiTypo] = useState<UiTypography>(() => loadUiTypography());

  const updateUiTypo = (patch: Partial<UiTypography>) => {
    const next = { ...uiTypo, ...patch };
    setUiTypo(next);
    saveUiTypography(next);
  };

  const filteredRecent = recentFiles.filter(
    (f) =>
      (recentGroup === "all" || f.mode === recentGroup) &&
      (!query.trim() ||
        f.name.toLowerCase().includes(query.toLowerCase()) ||
        f.path.toLowerCase().includes(query.toLowerCase()))
  );

  return (
    <div style={{ display: "flex", flex: 1, minHeight: 0, background: "var(--bg-app)" }}>
      {/* Left Navigation Sidebar */}
      <aside
        style={{
          width: 220,
          background: "var(--bg-surface)",
          borderRight: "1px solid var(--border)",
          padding: "18px 12px",
          display: "flex",
          flexDirection: "column",
          gap: 6,
          flexShrink: 0,
        }}
      >
        <div style={{ padding: "2px 8px 10px", fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--text-muted)" }}>
          {t("Điều hướng", "Navigation")}
        </div>

        <button
          type="button"
          className={`btn ${nav === "home" ? "btn-primary" : ""}`}
          style={{ justifyContent: "flex-start", padding: "9px 12px" }}
          onClick={() => setNav("home")}
        >
          <Home size={15} /> {t("Trang chủ", "Home")}
        </button>

        <button
          type="button"
          className={`btn ${nav === "new" ? "btn-primary" : ""}`}
          style={{ justifyContent: "flex-start", padding: "9px 12px" }}
          onClick={() => setNav("new")}
        >
          <FilePlus2 size={15} /> {t("Tạo mới & Mẫu", "New & Templates")}
        </button>

        <button
          type="button"
          className="btn"
          style={{ justifyContent: "flex-start", padding: "9px 12px" }}
          onClick={handleBrowseOpen}
        >
          <FolderOpen size={15} /> {t("Mở tệp từ máy...", "Open from Computer...")}
        </button>

        <button
          type="button"
          className={`btn ${nav === "settings" ? "btn-primary" : ""}`}
          style={{ justifyContent: "flex-start", padding: "9px 12px" }}
          onClick={() => setNav("settings")}
        >
          <Settings size={15} /> {t("Cài đặt", "Settings")}
        </button>

        <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: 8 }}>
          {hasActiveWork && (
            <button
              type="button"
              className="btn"
              style={{ justifyContent: "space-between", padding: "9px 12px" }}
              onClick={onResumeWorkspace}
            >
              <span>{t("Quay lại làm việc", "Resume Workspace")}</span>
              <ArrowRight size={14} />
            </button>
          )}
          <div style={{ padding: "10px 8px 2px", borderTop: "1px solid var(--border)", fontSize: 11, color: "var(--text-muted)", lineHeight: 1.5 }}>
            <div style={{ color: "var(--accent)", fontWeight: 600 }}>
              {t("Phát triển bởi Nguyễn Thanh", "Developed by Nguyễn Thanh")}
            </div>
            <div>v4.0.0 Pro</div>
          </div>
        </div>
      </aside>

      {/* Main Right Panel */}
      <main style={{ flex: 1, overflowY: "auto", padding: "26px 34px" }}>
        {nav === "home" && (
          <div style={{ maxWidth: 1040, margin: "0 auto", display: "flex", flexDirection: "column", gap: 22 }}>
            {/* 5-Module Suite Picker (1 balanced row) */}
            <div>
              <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 12 }}>
                <h2 style={{ margin: 0, fontSize: 19 }}>{t("Chọn nhóm làm việc", "Choose Workspace")}</h2>
                <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  {t("5 công cụ chuyên sâu trong 1 nền tảng", "5 specialized tools in one workspace")}
                </span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: 12 }}>
                <button
                  type="button"
                  className="quick-card quick-card-primary"
                  style={{ borderTop: "3px solid #2563eb", padding: "16px 14px" }}
                  onClick={onCreateBlankDoc}
                >
                  <span className="quick-card-icon" style={{ background: "rgba(37,99,235,0.14)", color: "#2563eb" }}>
                    <FileText size={22} />
                  </span>
                  <div style={{ fontWeight: 700, fontSize: 14.5 }}>{t("Văn bản", "Documents")}</div>
                  <div style={{ fontSize: 11.5, color: "var(--text-muted)", lineHeight: 1.4 }}>
                    {t(".docx • 48 mẫu NĐ30 & 126 Script", ".docx • 48 templates & 126 Scripts")}
                  </div>
                </button>

                <button
                  type="button"
                  className="quick-card"
                  style={{ borderTop: "3px solid #16a34a", padding: "16px 14px" }}
                  onClick={() => onOpenMode("sheet")}
                >
                  <span className="quick-card-icon" style={{ background: "rgba(22,163,74,0.14)", color: "#16a34a" }}>
                    <FileSpreadsheet size={22} />
                  </span>
                  <div style={{ fontWeight: 700, fontSize: 14.5 }}>{t("Bảng tính", "Spreadsheets")}</div>
                  <div style={{ fontSize: 11.5, color: "var(--text-muted)", lineHeight: 1.4 }}>
                    {t(".xlsx • 115 hàm, 6 mẫu KT & AI", ".xlsx • 115 functions, 6 templates")}
                  </div>
                </button>

                <button
                  type="button"
                  className="quick-card"
                  style={{ borderTop: "3px solid #ea580c", padding: "16px 14px" }}
                  onClick={() => onOpenMode("slide")}
                >
                  <span className="quick-card-icon" style={{ background: "rgba(234,88,12,0.14)", color: "#ea580c" }}>
                    <Presentation size={22} />
                  </span>
                  <div style={{ fontWeight: 700, fontSize: 14.5 }}>{t("Trình chiếu", "Slides")}</div>
                  <div style={{ fontSize: 11.5, color: "var(--text-muted)", lineHeight: 1.4 }}>
                    {t(".pptx • 100 mẫu, 7 bố cục & FX", ".pptx • 100 templates & layouts")}
                  </div>
                </button>

                <button
                  type="button"
                  className="quick-card"
                  style={{ borderTop: "3px solid #dc2626", padding: "16px 14px" }}
                  onClick={() => onOpenMode("pdf")}
                >
                  <span className="quick-card-icon" style={{ background: "rgba(220,38,38,0.14)", color: "#dc2626" }}>
                    <FileType2 size={22} />
                  </span>
                  <div style={{ fontWeight: 700, fontSize: 14.5 }}>PDF Pro</div>
                  <div style={{ fontSize: 11.5, color: "var(--text-muted)", lineHeight: 1.4 }}>
                    {t("Đọc, sửa, mở khóa, ghép, tách", "View, edit, unlock, merge, split")}
                  </div>
                </button>

                <button
                  type="button"
                  className="quick-card"
                  style={{ borderTop: "3px solid #7c3aed", padding: "16px 14px" }}
                  onClick={() => onOpenMode("image")}
                >
                  <span className="quick-card-icon" style={{ background: "rgba(124,58,237,0.14)", color: "#7c3aed" }}>
                    <ImageIcon size={22} />
                  </span>
                  <div style={{ fontWeight: 700, fontSize: 14.5 }}>{t("Hình ảnh", "Images")}</div>
                  <div style={{ fontSize: 11.5, color: "var(--text-muted)", lineHeight: 1.4 }}>
                    {t("Cắt tỷ lệ, tách nền & chèn", "Crop, remove BG & insert")}
                  </div>
                </button>
              </div>
            </div>

            {/* Quick Action Bar: Open File + Popular NĐ30 Templates */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                flexWrap: "wrap",
                padding: "10px 14px",
                borderRadius: 10,
                background: "var(--bg-surface)",
                border: "1px solid var(--border)",
              }}
            >
              <button type="button" className="btn btn-primary" style={{ padding: "6px 12px" }} onClick={handleBrowseOpen}>
                <FolderOpen size={14} /> {t("Mở tệp bất kỳ...", "Open Any File...")}
              </button>
              <span style={{ fontSize: 12, color: "var(--text-muted)", marginLeft: 4 }}>
                {t("Mẫu nhanh:", "Quick templates:")}
              </span>
              {VIETNAMESE_TEMPLATES.filter((tpl) =>
                ["nd30-cong-van-hoa-toc", "quyet-dinh-bo-nhiem-nang-luong", "nd90-phieu-danh-gia-cong-chuc"].includes(tpl.id)
              ).map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  className="btn"
                  style={{ fontSize: 12, padding: "5px 10px" }}
                  onClick={() => onCreateFromTemplate(tpl)}
                >
                  <LayoutTemplate size={12} /> {tpl.name.replace(/^\d+\.\s*/, "")}
                </button>
              ))}
              <button
                type="button"
                className="btn"
                style={{ fontSize: 12, padding: "5px 10px", marginLeft: "auto" }}
                onClick={() => setNav("new")}
              >
                {t(`Tất cả ${VIETNAMESE_TEMPLATES.length} mẫu`, `All ${VIETNAMESE_TEMPLATES.length} templates`)} <ArrowRight size={12} />
              </button>
            </div>

            {/* Recent files section with group filter pills */}
            <div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10, gap: 10, flexWrap: "wrap" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <h2 style={{ margin: 0, fontSize: 17 }}>{t("Tệp gần đây", "Recent Files")}</h2>
                  <div style={{ display: "inline-flex", gap: 4, flexWrap: "wrap" }}>
                    {(
                      [
                        ["all", t("Tất cả", "All")],
                        ["document", t("Văn bản", "Docs")],
                        ["sheet", t("Bảng tính", "Sheets")],
                        ["slide", t("Trình chiếu", "Slides")],
                        ["pdf", "PDF"],
                        ["image", t("Ảnh", "Images")],
                      ] as const
                    ).map(([grp, lbl]) => (
                      <button
                        key={grp}
                        type="button"
                        className={`btn ${recentGroup === grp ? "btn-primary" : ""}`}
                        style={{ height: 24, padding: "0 8px", fontSize: 11.5 }}
                        onClick={() => setRecentGroup(grp)}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ position: "relative", display: "inline-flex", alignItems: "center" }}>
                    <Search size={14} style={{ position: "absolute", left: 8, color: "var(--text-muted)" }} />
                    <input
                      className="input-field"
                      style={{ paddingLeft: 28, width: 200 }}
                      placeholder={t("Tìm trong tệp gần đây...", "Search recent files...")}
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </div>
                  {recentFiles.length > 0 && (
                    <button type="button" className="btn" onClick={onClearRecent}>
                      <Trash2 size={13} /> {t("Xóa danh sách", "Clear list")}
                    </button>
                  )}
                </div>
              </div>

              <div
                style={{
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border)",
                  borderRadius: 10,
                  overflow: "hidden",
                }}
              >
                {filteredRecent.length === 0 ? (
                  <div style={{ padding: 32, textAlign: "center", color: "var(--text-muted)" }}>
                    {recentFiles.length === 0
                      ? t("Chưa có tệp nào được mở gần đây. Hãy tạo văn bản mới hoặc mở tệp từ máy.", "No recent files yet. Create a new document or open a file.")
                      : t("Không tìm thấy tệp phù hợp với từ khóa.", "No matching files found.")}
                  </div>
                ) : (
                  filteredRecent.map((f, idx) => (
                    <div
                      key={f.path}
                      className="recent-item"
                      style={{
                        padding: "11px 14px",
                        borderRadius: 0,
                        borderBottom: idx < filteredRecent.length - 1 ? "1px solid var(--border)" : "none",
                      }}
                      onClick={() => onOpenFilePath(f.path)}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                        {f.mode === "document" && <FileText size={17} color="var(--accent)" />}
                        {f.mode === "sheet" && <FileSpreadsheet size={17} color="#16a34a" />}
                        {f.mode === "slide" && <Presentation size={17} color="#ea580c" />}
                        {f.mode === "pdf" && <FileType2 size={17} color="#dc2626" />}
                        {f.mode === "image" && <ImageIcon size={17} color="#7c3aed" />}
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {f.name}
                          </div>
                          <div style={{ fontSize: 11.5, color: "var(--text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {f.path}
                          </div>
                        </div>
                      </div>
                      <span style={{ fontSize: 11.5, color: "var(--text-muted)", whiteSpace: "nowrap" }}>
                        {new Date(f.openedAt).toLocaleDateString("vi-VN")}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {nav === "new" && (
          <div style={{ maxWidth: 960, margin: "0 auto", display: "flex", flexDirection: "column", gap: 18 }}>
            <h2 style={{ margin: 0, fontSize: 19 }}>{t("Tạo tài liệu mới từ mẫu", "Create New Document from Templates")}</h2>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 14 }}>
              <button
                type="button"
                onClick={onCreateBlankDoc}
                style={{
                  textAlign: "left",
                  padding: 16,
                  borderRadius: 10,
                  border: "1px solid var(--accent)",
                  background: "var(--bg-surface)",
                  color: "var(--text-primary)",
                  cursor: "pointer",
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                }}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 700 }}>
                  <FilePlus2 size={17} color="var(--accent)" /> {t("Tài liệu trống", "Blank Document")}
                </span>
                <span style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
                  {t("Trang giấy A4 trắng tinh để bắt đầu viết ngay.", "Clean A4 page to start writing immediately.")}
                </span>
              </button>

              {VIETNAMESE_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => onCreateFromTemplate(tpl)}
                  style={{
                    textAlign: "left",
                    padding: 16,
                    borderRadius: 10,
                    border: "1px solid var(--border)",
                    background: "var(--bg-surface)",
                    color: "var(--text-primary)",
                    cursor: "pointer",
                    display: "flex",
                    flexDirection: "column",
                    gap: 6,
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 700 }}>
                      <LayoutTemplate size={16} color="var(--accent)" /> {tpl.name}
                    </span>
                    <span style={{ fontSize: 11, padding: "2px 7px", borderRadius: 99, background: "var(--bg-active)", color: "var(--accent)", fontWeight: 600 }}>
                      {tpl.category}
                    </span>
                  </div>
                  <span style={{ fontSize: 12.5, color: "var(--text-secondary)", lineHeight: 1.45 }}>
                    {tpl.description}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {nav === "settings" && (
          <div style={{ maxWidth: 640, margin: "0 auto", display: "flex", flexDirection: "column", gap: 16 }}>
            <h2 style={{ margin: 0, fontSize: 19 }}>{t("Cài đặt MrOffice", "MrOffice Settings")}</h2>

            <div
              style={{
                background: "var(--bg-surface)",
                border: "1px solid var(--border)",
                borderRadius: 10,
                padding: 18,
                display: "flex",
                flexDirection: "column",
                gap: 16,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                <div>
                  <div style={{ fontWeight: 600 }}>{t("Ngôn ngữ giao diện (Language)", "Interface Language")}</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    {t("Chuyển đổi toàn bộ ứng dụng giữa Tiếng Việt và Tiếng Anh.", "Switch the entire application between Vietnamese and English.")}
                  </div>
                </div>
                <select
                  className="input-field"
                  value={lang}
                  onChange={(e) => setLang(e.target.value as "vi" | "en")}
                >
                  <option value="vi">Tiếng Việt</option>
                  <option value="en">English</option>
                </select>
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                <div>
                  <div style={{ fontWeight: 600 }}>{t("Chủ đề màu sắc (Theme)", "Color Theme")}</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    {t("Chọn 1 trong 6 bộ giao diện sáng/tối/kem dịu mắt.", "Choose from 6 light, dark, and warm reading themes.")}
                  </div>
                </div>
                <select
                  className="input-field"
                  value={theme}
                  onChange={(e) => onChangeTheme(e.target.value as ThemeMode)}
                >
                  {THEME_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {lang === "en" ? opt.labelEn : opt.labelVi}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                <div>
                  <div style={{ fontWeight: 600 }}>{t("Kiểu chữ & Cỡ chữ Menu giao diện", "Menu Font & Size")}</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    {t("Chỉnh phông chữ và phóng to/thu nhỏ chữ trên thanh Menu & Ribbon.", "Customize font family and text size of Menus & Ribbon.")}
                  </div>
                </div>
                <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <select
                    className="input-field"
                    value={uiTypo.fontFamily}
                    onChange={(e) => updateUiTypo({ fontFamily: e.target.value })}
                    title={t("Kiểu chữ Menu", "Menu Font")}
                  >
                    {UI_FONT_OPTIONS.map((f) => (
                      <option key={f} value={f} style={{ fontFamily: f }}>{f}</option>
                    ))}
                  </select>
                  <select
                    className="input-field"
                    value={String(uiTypo.fontSizePx)}
                    onChange={(e) => updateUiTypo({ fontSizePx: Number(e.target.value) })}
                    title={t("Cỡ chữ Menu", "Menu Size")}
                  >
                    <option value="12">{t("Nhỏ (12px)", "Small (12px)")}</option>
                    <option value="13.5">{t("Chuẩn (13.5px)", "Normal (13.5px)")}</option>
                    <option value="15">{t("Lớn (15px)", "Large (15px)")}</option>
                    <option value="16.5">{t("Rất lớn (16.5px)", "Extra Large (16.5px)")}</option>
                  </select>
                  <button
                    type="button"
                    className="btn"
                    style={{ fontSize: 12, whiteSpace: "nowrap" }}
                    onClick={() => {
                      updateUiTypo({ fontFamily: "Segoe UI", fontSizePx: 13.5 });
                      try { localStorage.setItem("mroffice_pinned_ruler_v1", "1"); } catch {}
                      onUpdateSettings({ showStartScreen: true, defaultIme: "off", autoSaveDraft: true });
                    }}
                    title={t("Đặt lại kiểu chữ Menu, cỡ chữ và bố cục về mặc định", "Reset Menu font, size & layout defaults")}
                  >
                    ↺ {t("Đặt lại mặc định", "Reset Defaults")}
                  </button>
                </div>
              </div>

              <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                <div>
                  <div style={{ fontWeight: 600 }}>{t("Hiện Màn hình Khởi động khi mở ứng dụng", "Show Start Screen on launch")}</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    {t("Tắt nếu muốn vào thẳng trình soạn thảo văn bản ngay khi mở app.", "Turn off to go straight to the document editor on startup.")}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.showStartScreen}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, showStartScreen: e.target.checked })
                  }
                />
              </label>

              <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                <div>
                  <div style={{ fontWeight: 600 }}>{t("Bộ gõ Tiếng Việt tích hợp mặc định", "Default Built-in Vietnamese IME")}</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    {t("Chọn Tắt nếu bạn đã mở sẵn UniKey / EVKey trên Windows.", "Choose Off if you already use UniKey / EVKey on Windows.")}
                  </div>
                </div>
                <select
                  className="input-field"
                  value={settings.defaultIme}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      defaultIme: e.target.value as AppSettings["defaultIme"],
                    })
                  }
                >
                  <option value="off">{t("Tắt (dùng UniKey máy)", "Off (use system IME)")}</option>
                  <option value="telex">VN: Telex</option>
                  <option value="vni">VN: VNI</option>
                </select>
              </label>

              <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                <div>
                  <div style={{ fontWeight: 600 }}>{t("Tự động lưu nháp (Auto-save)", "Auto-save local draft")}</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    {t("Lưu bản nháp dự phòng cục bộ sau mỗi 3 giây gõ.", "Saves a local recovery draft every 3 seconds while typing.")}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.autoSaveDraft}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, autoSaveDraft: e.target.checked })
                  }
                />
              </label>
            </div>

            {/* Dedicated AI API Keys, Quota Check & Free Models Card */}
            <AiSettingsEditor />

            {/* Auto-Update via GitHub Releases */}
            <div
              style={{
                background: "var(--bg-surface)",
                border: "1px solid var(--border)",
                borderRadius: 10,
                padding: 16,
                display: "flex",
                flexDirection: "column",
                gap: 8,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 13.5 }}>
                    {t("Cập nhật tự động qua GitHub Releases", "Auto-Update via GitHub Releases")}
                  </div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    {t("Phiên bản hiện tại: v4.0.0 Pro • Kho: nguyenthanhmrt/MrOffice", "Current version: v4.0.0 Pro • Repo: nguyenthanhmrt/MrOffice")}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <button type="button" className="btn" disabled={checkingUpdate} onClick={handleCheckUpdateNow}>
                    {checkingUpdate ? t("Đang kiểm tra...", "Checking...") : t("Kiểm tra bản mới", "Check for Updates")}
                  </button>
                  {updateInfo?.has_update && updateInfo.download_url && (
                    <button type="button" className="btn btn-primary" disabled={applyingUpdate} onClick={handleApplyUpdateNow}>
                      {applyingUpdate ? t("Đang tải...", "Updating...") : t("Tải & Cập nhật", "Download & Update")}
                    </button>
                  )}
                </div>
              </div>
              {updateMsg && (
                <div style={{ fontSize: 12, color: "var(--accent)", paddingTop: 2 }}>
                  {updateMsg}
                </div>
              )}
              {updateInfo?.has_update && updateInfo.release_notes && (
                <div style={{ fontSize: 11.5, color: "var(--text-secondary)", background: "var(--bg-surface-2)", border: "1px solid var(--border)", borderRadius: 6, padding: 8, whiteSpace: "pre-wrap", maxHeight: 120, overflowY: "auto" }}>
                  <strong>Changelog v{updateInfo.latest_version}:</strong>{"\n"}{updateInfo.release_notes}
                </div>
              )}
            </div>

            <div style={{ textAlign: "center", fontSize: 11.5, color: "var(--text-muted)", paddingTop: 6, lineHeight: 1.6 }}>
              <div><strong>MrOffice Pro</strong> — Copyright © 2026 {t("Nguyễn Thanh. Mọi quyền được bảo lưu.", "Nguyễn Thanh. All rights reserved.")}</div>
              <div>
                {t(
                  "Sản phẩm độc lập, tương thích chuẩn mở ISO/IEC 29500 (.docx, .xlsx, .pptx). Sử dụng thư viện mã nguồn mở MIT / Apache-2.0 / ISC.",
                  "Independent software compatible with ISO/IEC 29500 (.docx, .xlsx, .pptx). Built with MIT / Apache-2.0 / ISC open-source libraries."
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
