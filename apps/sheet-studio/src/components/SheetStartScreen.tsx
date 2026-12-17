import { useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import {
  ArrowRight,
  FilePlus2,
  FileSpreadsheet,
  FolderOpen,
  Home,
  LayoutTemplate,
  Moon,
  Search,
  Settings,
  Sun,
  Trash2,
} from "lucide-react";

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
  theme: "light" | "dark";
  settings: SheetSettings;
  hasActiveWork: boolean;
  onUpdateSettings: (next: SheetSettings) => void;
  onToggleTheme: () => void;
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
  onToggleTheme,
  onCreateBlank,
  onCreateBudgetTemplate,
  onCreateTasksTemplate,
  onOpenFilePath,
  onClearRecent,
  onResumeWorkspace,
}: SheetStartScreenProps) {
  const [nav, setNav] = useState<"home" | "new" | "settings">("home");
  const [query, setQuery] = useState("");

  const handleBrowse = async () => {
    const selected = await open({
      multiple: false,
      filters: [{ name: "Bảng tính", extensions: ["xlsx", "xls", "ods", "csv", "rosheet"] }],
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
        <div style={{ padding: "0 8px 14px", borderBottom: "1px solid var(--border)", marginBottom: 6 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 800, fontSize: 16 }}>
            <span className="brand-badge">S</span>
            <span>Sheet Studio</span>
          </div>
          <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 4 }}>
            Rust Office • Bảng tính Excel
          </div>
        </div>

        <button type="button" className={`btn ${nav === "home" ? "btn-primary" : ""}`} style={{ justifyContent: "flex-start", padding: "9px 12px" }} onClick={() => setNav("home")}>
          <Home size={15} /> Trang chủ
        </button>
        <button type="button" className={`btn ${nav === "new" ? "btn-primary" : ""}`} style={{ justifyContent: "flex-start", padding: "9px 12px" }} onClick={() => setNav("new")}>
          <FilePlus2 size={15} /> Tạo mới &amp; Mẫu
        </button>
        <button type="button" className="btn" style={{ justifyContent: "flex-start", padding: "9px 12px" }} onClick={handleBrowse}>
          <FolderOpen size={15} /> Mở tệp từ máy...
        </button>
        <button type="button" className={`btn ${nav === "settings" ? "btn-primary" : ""}`} style={{ justifyContent: "flex-start", padding: "9px 12px" }} onClick={() => setNav("settings")}>
          <Settings size={15} /> Cài đặt
        </button>

        {hasActiveWork && (
          <button type="button" className="btn" style={{ justifyContent: "space-between", padding: "9px 12px", marginTop: "auto" }} onClick={onResumeWorkspace}>
            <span>Quay lại bảng tính</span>
            <ArrowRight size={14} />
          </button>
        )}
      </aside>

      <main style={{ flex: 1, overflowY: "auto", padding: "28px 34px" }}>
        {nav === "home" && (
          <div style={{ maxWidth: 940, margin: "0 auto", display: "flex", flexDirection: "column", gap: 26 }}>
            <div>
              <h2 style={{ margin: "0 0 14px", fontSize: 19 }}>Bắt đầu nhanh</h2>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(195px, 1fr))", gap: 12 }}>
                <button
                  type="button"
                  onClick={onCreateBlank}
                  style={{ textAlign: "left", padding: 16, borderRadius: 10, border: "1px solid var(--accent)", background: "var(--bg-surface)", color: "var(--text-primary)", cursor: "pointer", display: "flex", flexDirection: "column", gap: 8 }}
                >
                  <FilePlus2 size={24} color="var(--accent)" />
                  <div style={{ fontWeight: 700, fontSize: 14 }}>Bảng tính trống</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Tạo sổ tính mới tinh</div>
                </button>

                <button
                  type="button"
                  onClick={onCreateBudgetTemplate}
                  style={{ textAlign: "left", padding: 16, borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-surface)", color: "var(--text-primary)", cursor: "pointer", display: "flex", flexDirection: "column", gap: 8 }}
                >
                  <LayoutTemplate size={24} color="#0284c7" />
                  <div style={{ fontWeight: 700, fontSize: 14 }}>Mẫu Chi tiêu cá nhân</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Sẵn công thức SUM, AVERAGE, IF</div>
                </button>

                <button
                  type="button"
                  onClick={onCreateTasksTemplate}
                  style={{ textAlign: "left", padding: 16, borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-surface)", color: "var(--text-primary)", cursor: "pointer", display: "flex", flexDirection: "column", gap: 8 }}
                >
                  <LayoutTemplate size={24} color="#7c3aed" />
                  <div style={{ fontWeight: 700, fontSize: 14 }}>Mẫu Theo dõi công việc</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Theo dõi tiến độ &amp; COUNTIF</div>
                </button>

                <button
                  type="button"
                  onClick={handleBrowse}
                  style={{ textAlign: "left", padding: 16, borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-surface)", color: "var(--text-primary)", cursor: "pointer", display: "flex", flexDirection: "column", gap: 8 }}
                >
                  <FolderOpen size={24} color="#d97706" />
                  <div style={{ fontWeight: 700, fontSize: 14 }}>Mở tệp có sẵn</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>.xlsx, .xls, .csv, .rosheet</div>
                </button>
              </div>
            </div>

            <div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12, gap: 10, flexWrap: "wrap" }}>
                <h2 style={{ margin: 0, fontSize: 18 }}>Tệp gần đây</h2>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ position: "relative", display: "inline-flex", alignItems: "center" }}>
                    <Search size={14} style={{ position: "absolute", left: 8, color: "var(--text-muted)" }} />
                    <input
                      className="input-field"
                      style={{ paddingLeft: 28, width: 220 }}
                      placeholder="Tìm trong tệp gần đây..."
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </div>
                  {recentFiles.length > 0 && (
                    <button type="button" className="btn" onClick={onClearRecent}>
                      <Trash2 size={13} /> Xóa danh sách
                    </button>
                  )}
                </div>
              </div>

              <div style={{ background: "var(--bg-surface)", border: "1px solid var(--border)", borderRadius: 10, overflow: "hidden" }}>
                {filtered.length === 0 ? (
                  <div style={{ padding: 32, textAlign: "center", color: "var(--text-muted)" }}>
                    {recentFiles.length === 0
                      ? "Chưa có bảng tính nào được mở gần đây."
                      : "Không tìm thấy tệp phù hợp."}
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
          <div style={{ maxWidth: 940, margin: "0 auto", display: "flex", flexDirection: "column", gap: 16 }}>
            <h2 style={{ margin: 0, fontSize: 19 }}>Chọn mẫu bảng tính</h2>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 14 }}>
              <button type="button" onClick={onCreateBlank} style={{ textAlign: "left", padding: 16, borderRadius: 10, border: "1px solid var(--accent)", background: "var(--bg-surface)", color: "var(--text-primary)", cursor: "pointer", display: "flex", flexDirection: "column", gap: 6 }}>
                <strong style={{ fontSize: 14 }}>Bảng tính trống</strong>
                <span style={{ fontSize: 12.5, color: "var(--text-muted)" }}>Khởi tạo lưới 50 dòng × 20 cột sạch.</span>
              </button>
              <button type="button" onClick={onCreateBudgetTemplate} style={{ textAlign: "left", padding: 16, borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-surface)", color: "var(--text-primary)", cursor: "pointer", display: "flex", flexDirection: "column", gap: 6 }}>
                <strong style={{ fontSize: 14 }}>Quản lý Chi tiêu cá nhân</strong>
                <span style={{ fontSize: 12.5, color: "var(--text-muted)" }}>Có sẵn định dạng tiền VNĐ (₫), SUM, AVERAGE, IF.</span>
              </button>
              <button type="button" onClick={onCreateTasksTemplate} style={{ textAlign: "left", padding: 16, borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-surface)", color: "var(--text-primary)", cursor: "pointer", display: "flex", flexDirection: "column", gap: 6 }}>
                <strong style={{ fontSize: 14 }}>Theo dõi Công việc</strong>
                <span style={{ fontSize: 12.5, color: "var(--text-muted)" }}>Bảng quản lý đầu việc, người phụ trách, trạng thái &amp; COUNTIF.</span>
              </button>
            </div>
          </div>
        )}

        {nav === "settings" && (
          <div style={{ maxWidth: 620, margin: "0 auto", display: "flex", flexDirection: "column", gap: 16 }}>
            <h2 style={{ margin: 0, fontSize: 19 }}>Cài đặt Sheet Studio</h2>
            <div style={{ background: "var(--bg-surface)", border: "1px solid var(--border)", borderRadius: 10, padding: 18, display: "flex", flexDirection: "column", gap: 16 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontWeight: 600 }}>Giao diện Sáng / Tối</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Đổi màu nền giao diện bảng tính.</div>
                </div>
                <button type="button" className="btn" onClick={onToggleTheme}>
                  {theme === "light" ? <Moon size={14} /> : <Sun size={14} />}
                  {theme === "light" ? "Đang dùng: Sáng" : "Đang dùng: Tối"}
                </button>
              </div>

              <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                <div>
                  <div style={{ fontWeight: 600 }}>Hiện Màn hình Khởi động khi mở ứng dụng</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Tắt để vào thẳng lưới bảng tính ngay khi mở app.</div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.showStartScreen}
                  onChange={(e) => onUpdateSettings({ ...settings, showStartScreen: e.target.checked })}
                />
              </label>

              <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                <div>
                  <div style={{ fontWeight: 600 }}>Mặc định cố định dòng tiêu đề 1 (Freeze Header)</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Giữ dòng 1 luôn hiển thị khi cuộn bảng mới.</div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.defaultFreezeHeader}
                  onChange={(e) => onUpdateSettings({ ...settings, defaultFreezeHeader: e.target.checked })}
                />
              </label>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
