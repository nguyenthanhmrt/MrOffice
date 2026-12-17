import { useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import {
  ArrowRight,
  FilePlus2,
  FileSpreadsheet,
  FolderOpen,
  Globe,
  Home,
  LayoutTemplate,
  Palette,
  Search,
  Settings,
  Trash2,
} from "lucide-react";
import { AppTheme, SHEET_THEMES, useAppLang, useT } from "../lib/i18n";

export interface SheetRecentFile {
  path: string;
  name: string;
  openedAt: number;
}

export interface SheetSettings {
  showStartScreen: boolean;
  defaultFreezeHeader: boolean;
}

const RECENT_KEY = "sheet_studio_recent_v1";
const SETTINGS_KEY = "sheet_studio_settings_v1";

export function loadSheetRecent(): SheetRecentFile[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function recordSheetRecent(path: string): SheetRecentFile[] {
  const name = path.split(/[\\/]/).pop() || path;
  const next = [
    { path, name, openedAt: Date.now() },
    ...loadSheetRecent().filter((f) => f.path !== path),
  ].slice(0, 15);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export function clearSheetRecent(): SheetRecentFile[] {
  try {
    localStorage.removeItem(RECENT_KEY);
  } catch {}
  return [];
}

export function loadSheetSettings(): SheetSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        showStartScreen: p.showStartScreen ?? true,
        defaultFreezeHeader: p.defaultFreezeHeader ?? true,
      };
    }
  } catch {}
  return { showStartScreen: true, defaultFreezeHeader: true };
}

export function saveSheetSettings(s: SheetSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {}
}

interface SheetStartScreenProps {
  recentFiles: SheetRecentFile[];
  theme: AppTheme;
  settings: SheetSettings;
  hasActiveWork: boolean;
  onUpdateSettings: (next: SheetSettings) => void;
  onSelectTheme: (next: AppTheme) => void;
  onCreateBlank: () => void;
  onCreateBudgetTemplate: () => void;
  onCreateTasksTemplate: () => void;
  onOpenFilePath: (path: string) => void;
  onClearRecent: () => void;
  onResumeWorkspace: () => void;
}

export function SheetStartScreen({
  recentFiles,
  theme,
  settings,
  hasActiveWork,
  onUpdateSettings,
  onSelectTheme,
  onCreateBlank,
  onCreateBudgetTemplate,
  onCreateTasksTemplate,
  onOpenFilePath,
  onClearRecent,
  onResumeWorkspace,
}: SheetStartScreenProps) {
  const [lang, setLang] = useAppLang();
  const t = useT();
  const [nav, setNav] = useState<"home" | "new" | "settings">("home");
  const [query, setQuery] = useState("");

  const handleBrowse = async () => {
    const selected = await open({
      multiple: false,
      filters: [{ name: t("Bảng tính", "Spreadsheets"), extensions: ["xlsx", "xls", "ods", "csv", "rosheet"] }],
    });
    if (typeof selected === "string") onOpenFilePath(selected);
  };

  const filtered = recentFiles.filter(
    (f) =>
      !query.trim() ||
      f.name.toLowerCase().includes(query.toLowerCase()) ||
      f.path.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div style={{ display: "flex", flex: 1, minHeight: 0, background: "var(--bg-app)" }}>
      <aside
        style={{
          width: 230,
          background: "var(--bg-surface)",
          borderRight: "1px solid var(--border)",
          padding: "18px 12px",
          display: "flex",
          flexDirection: "column",
          gap: 6,
          flexShrink: 0,
        }}
      >
        <div style={{ padding: "0 8px 14px", borderBottom: "1px solid var(--border)", marginBottom: 6 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 800, fontSize: 16 }}>
            <span className="brand-badge">M</span>
            <span>MrOffice Sheet</span>
          </div>
          <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 4 }}>
            {t("Bảng tính Excel • Rust Engine", "Excel Spreadsheet • Rust Engine")}
          </div>
          <div style={{ fontSize: 11, color: "var(--accent)", fontWeight: 600, marginTop: 3 }}>
            {t("Phát triển bởi Nguyễn Thanh", "Developed by Nguyễn Thanh")}
          </div>
        </div>

        <button type="button" className={`btn ${nav === "home" ? "btn-primary" : ""}`} style={{ justifyContent: "flex-start", padding: "9px 12px" }} onClick={() => setNav("home")}>
          <Home size={15} /> {t("Trang chủ", "Home")}
        </button>
        <button type="button" className={`btn ${nav === "new" ? "btn-primary" : ""}`} style={{ justifyContent: "flex-start", padding: "9px 12px" }} onClick={() => setNav("new")}>
          <FilePlus2 size={15} /> {t("Tạo mới & Mẫu", "New & Templates")}
        </button>
        <button type="button" className="btn" style={{ justifyContent: "flex-start", padding: "9px 12px" }} onClick={handleBrowse}>
          <FolderOpen size={15} /> {t("Mở tệp từ máy...", "Open from Computer...")}
        </button>
        <button type="button" className={`btn ${nav === "settings" ? "btn-primary" : ""}`} style={{ justifyContent: "flex-start", padding: "9px 12px" }} onClick={() => setNav("settings")}>
          <Settings size={15} /> {t("Cài đặt", "Settings")}
        </button>

        {hasActiveWork && (
          <button type="button" className="btn" style={{ justifyContent: "space-between", padding: "9px 12px", marginTop: "auto" }} onClick={onResumeWorkspace}>
            <span>{t("Quay lại bảng tính", "Return to Spreadsheet")}</span>
            <ArrowRight size={14} />
          </button>
        )}
      </aside>

      <main style={{ flex: 1, overflowY: "auto", padding: "28px 34px" }}>
        {nav === "home" && (
          <div style={{ maxWidth: 940, margin: "0 auto", display: "flex", flexDirection: "column", gap: 26 }}>
            <div>
              <h2 style={{ margin: "0 0 14px", fontSize: 19 }}>{t("Bắt đầu nhanh", "Quick Start")}</h2>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(195px, 1fr))", gap: 12 }}>
                <button
                  type="button"
                  onClick={onCreateBlank}
                  style={{ textAlign: "left", padding: 16, borderRadius: 10, border: "1px solid var(--accent)", background: "var(--bg-surface)", color: "var(--text-primary)", cursor: "pointer", display: "flex", flexDirection: "column", gap: 8 }}
                >
                  <FilePlus2 size={24} color="var(--accent)" />
                  <div style={{ fontWeight: 700, fontSize: 14 }}>{t("Bảng tính trống", "Blank Workbook")}</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{t("Tạo sổ tính mới tinh", "Start with a clean sheet")}</div>
                </button>

                <button
                  type="button"
                  onClick={onCreateBudgetTemplate}
                  style={{ textAlign: "left", padding: 16, borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-surface)", color: "var(--text-primary)", cursor: "pointer", display: "flex", flexDirection: "column", gap: 8 }}
                >
                  <LayoutTemplate size={24} color="#0284c7" />
                  <div style={{ fontWeight: 700, fontSize: 14 }}>{t("Mẫu Chi tiêu cá nhân", "Personal Budget Template")}</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{t("Sẵn công thức SUM, AVERAGE, IF", "Prebuilt SUM, AVERAGE, IF formulas")}</div>
                </button>

                <button
                  type="button"
                  onClick={onCreateTasksTemplate}
                  style={{ textAlign: "left", padding: 16, borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-surface)", color: "var(--text-primary)", cursor: "pointer", display: "flex", flexDirection: "column", gap: 8 }}
                >
                  <LayoutTemplate size={24} color="#7c3aed" />
                  <div style={{ fontWeight: 700, fontSize: 14 }}>{t("Mẫu Theo dõi công việc", "Task Tracker Template")}</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{t("Theo dõi tiến độ & COUNTIF", "Progress tracking & COUNTIF")}</div>
                </button>

                <button
                  type="button"
                  onClick={handleBrowse}
                  style={{ textAlign: "left", padding: 16, borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-surface)", color: "var(--text-primary)", cursor: "pointer", display: "flex", flexDirection: "column", gap: 8 }}
                >
                  <FolderOpen size={24} color="#d97706" />
                  <div style={{ fontWeight: 700, fontSize: 14 }}>{t("Mở tệp có sẵn", "Open Existing File")}</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>.xlsx, .xls, .csv, .rosheet</div>
                </button>
              </div>
            </div>

            <div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12, gap: 10, flexWrap: "wrap" }}>
                <h2 style={{ margin: 0, fontSize: 18 }}>{t("Tệp gần đây", "Recent Files")}</h2>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ position: "relative", display: "inline-flex", alignItems: "center" }}>
                    <Search size={14} style={{ position: "absolute", left: 8, color: "var(--text-muted)" }} />
                    <input
                      className="input-field"
                      style={{ paddingLeft: 28, width: 220 }}
                      placeholder={t("Tìm trong tệp gần đây...", "Search recent files...")}
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </div>
                  {recentFiles.length > 0 && (
                    <button type="button" className="btn" onClick={onClearRecent}>
                      <Trash2 size={13} /> {t("Xóa danh sách", "Clear List")}
                    </button>
                  )}
                </div>
              </div>

              <div style={{ background: "var(--bg-surface)", border: "1px solid var(--border)", borderRadius: 10, overflow: "hidden" }}>
                {filtered.length === 0 ? (
                  <div style={{ padding: 32, textAlign: "center", color: "var(--text-muted)" }}>
                    {recentFiles.length === 0
                      ? t("Chưa có bảng tính nào được mở gần đây.", "No recently opened spreadsheets yet.")
                      : t("Không tìm thấy tệp phù hợp.", "No matching files found.")}
                  </div>
                ) : (
                  filtered.map((f, idx) => (
                    <div
                      key={f.path}
                      onClick={() => onOpenFilePath(f.path)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 12,
                        padding: "11px 14px",
                        cursor: "pointer",
                        borderBottom: idx < filtered.length - 1 ? "1px solid var(--border)" : "none",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                        <FileSpreadsheet size={17} color="var(--accent)" />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.name}</div>
                          <div style={{ fontSize: 11.5, color: "var(--text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.path}</div>
                        </div>
                      </div>
                      <span style={{ fontSize: 11.5, color: "var(--text-muted)", whiteSpace: "nowrap" }}>
                        {new Date(f.openedAt).toLocaleDateString(lang === "en" ? "en-US" : "vi-VN")}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {nav === "new" && (
          <div style={{ maxWidth: 940, margin: "0 auto", display: "flex", flexDirection: "column", gap: 16 }}>
            <h2 style={{ margin: 0, fontSize: 19 }}>{t("Chọn mẫu bảng tính", "Choose a Spreadsheet Template")}</h2>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 14 }}>
              <button type="button" onClick={onCreateBlank} style={{ textAlign: "left", padding: 16, borderRadius: 10, border: "1px solid var(--accent)", background: "var(--bg-surface)", color: "var(--text-primary)", cursor: "pointer", display: "flex", flexDirection: "column", gap: 6 }}>
                <strong style={{ fontSize: 14 }}>{t("Bảng tính trống", "Blank Workbook")}</strong>
                <span style={{ fontSize: 12.5, color: "var(--text-muted)" }}>{t("Khởi tạo lưới 50 dòng × 20 cột sạch.", "Create a clean 50 rows × 20 columns grid.")}</span>
              </button>
              <button type="button" onClick={onCreateBudgetTemplate} style={{ textAlign: "left", padding: 16, borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-surface)", color: "var(--text-primary)", cursor: "pointer", display: "flex", flexDirection: "column", gap: 6 }}>
                <strong style={{ fontSize: 14 }}>{t("Quản lý Chi tiêu cá nhân", "Personal Budget Tracker")}</strong>
                <span style={{ fontSize: 12.5, color: "var(--text-muted)" }}>{t("Có sẵn định dạng tiền VNĐ (₫), SUM, AVERAGE, IF.", "Includes currency formatting, SUM, AVERAGE, IF.")}</span>
              </button>
              <button type="button" onClick={onCreateTasksTemplate} style={{ textAlign: "left", padding: 16, borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-surface)", color: "var(--text-primary)", cursor: "pointer", display: "flex", flexDirection: "column", gap: 6 }}>
                <strong style={{ fontSize: 14 }}>{t("Theo dõi Công việc", "Task Tracker")}</strong>
                <span style={{ fontSize: 12.5, color: "var(--text-muted)" }}>{t("Bảng quản lý đầu việc, người phụ trách, trạng thái & COUNTIF.", "Manage tasks, assignees, status & COUNTIF.")}</span>
              </button>
            </div>
          </div>
        )}

        {nav === "settings" && (
          <div style={{ maxWidth: 680, margin: "0 auto", display: "flex", flexDirection: "column", gap: 16 }}>
            <h2 style={{ margin: 0, fontSize: 19 }}>{t("Cài đặt MrOffice Sheet", "MrOffice Sheet Settings")}</h2>
            <div style={{ background: "var(--bg-surface)", border: "1px solid var(--border)", borderRadius: 10, padding: 18, display: "flex", flexDirection: "column", gap: 18 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                <div>
                  <div style={{ fontWeight: 600, display: "flex", alignItems: "center", gap: 6 }}>
                    <Globe size={15} color="var(--accent)" /> {t("Ngôn ngữ giao diện (Language)", "Interface Language")}
                  </div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    {t("Chuyển đổi toàn bộ ứng dụng giữa Tiếng Việt và English.", "Switch the entire app between Vietnamese and English.")}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <button type="button" className={`btn ${lang === "vi" ? "btn-primary" : ""}`} onClick={() => setLang("vi")}>
                    Tiếng Việt
                  </button>
                  <button type="button" className={`btn ${lang === "en" ? "btn-primary" : ""}`} onClick={() => setLang("en")}>
                    English
                  </button>
                </div>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <div style={{ fontWeight: 600, display: "flex", alignItems: "center", gap: 6 }}>
                  <Palette size={15} color="var(--accent)" /> {t("Chủ đề màu sắc (Theme)", "Color Theme")}
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(175px, 1fr))", gap: 8 }}>
                  {SHEET_THEMES.map((th) => {
                    const active = theme === th.id;
                    return (
                      <button
                        key={th.id}
                        type="button"
                        onClick={() => onSelectTheme(th.id)}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                          padding: "8px 10px",
                          borderRadius: 8,
                          border: active ? "2px solid var(--accent)" : "1px solid var(--border)",
                          background: active ? "var(--bg-active)" : "var(--bg-surface-2)",
                          color: "var(--text-primary)",
                          cursor: "pointer",
                          fontSize: 12.5,
                          fontWeight: active ? 700 : 500,
                        }}
                      >
                        <span
                          style={{
                            width: 18,
                            height: 18,
                            borderRadius: "50%",
                            background: th.bg,
                            border: `3px solid ${th.swatch}`,
                            flexShrink: 0,
                          }}
                        />
                        <span>{lang === "en" ? th.labelEn : th.labelVi}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                <div>
                  <div style={{ fontWeight: 600 }}>{t("Hiện Màn hình Khởi động khi mở ứng dụng", "Show Start Screen on Startup")}</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{t("Tắt để vào thẳng lưới bảng tính ngay khi mở app.", "Disable to open the spreadsheet grid directly.")}</div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.showStartScreen}
                  onChange={(e) => onUpdateSettings({ ...settings, showStartScreen: e.target.checked })}
                />
              </label>

              <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                <div>
                  <div style={{ fontWeight: 600 }}>{t("Mặc định cố định dòng tiêu đề 1 (Freeze Header)", "Freeze Row 1 by Default")}</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{t("Giữ dòng 1 luôn hiển thị khi cuộn bảng mới.", "Keep row 1 pinned when scrolling new sheets.")}</div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.defaultFreezeHeader}
                  onChange={(e) => onUpdateSettings({ ...settings, defaultFreezeHeader: e.target.checked })}
                />
              </label>

              <div style={{ borderTop: "1px solid var(--border)", paddingTop: 12, fontSize: 12, color: "var(--text-muted)", display: "flex", justifyContent: "space-between" }}>
                <span>MrOffice Sheet v1.0.0</span>
                <span>{t("Phát triển bởi Nguyễn Thanh", "Developed by Nguyễn Thanh")}</span>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
