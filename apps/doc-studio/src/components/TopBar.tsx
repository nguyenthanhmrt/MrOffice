import { FileText, FileType2, History, Home, Image as ImageIcon, Moon, Sun } from "lucide-react";
import { AppMode } from "../lib/tauriApi";
import { ThemeMode } from "../lib/storage";

interface TopBarProps {
  mode: AppMode;
  onModeChange: (mode: AppMode) => void;
  showStartScreen: boolean;
  onToggleStartScreen: () => void;
  dirtyDoc: boolean;
  dirtyImage: boolean;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenRecent: () => void;
}

export function TopBar({
  mode,
  onModeChange,
  showStartScreen,
  onToggleStartScreen,
  dirtyDoc,
  dirtyImage,
  theme,
  onToggleTheme,
  onOpenRecent,
}: TopBarProps) {
  return (
    <header className="topbar no-print">
      <div className="topbar-brand">
        <button
          type="button"
          className={`btn btn-icon ${showStartScreen ? "active" : ""}`}
          onClick={onToggleStartScreen}
          title="Màn hình Khởi động (Trang chủ / Tạo mới / Tệp gần đây / Cài đặt)"
        >
          <Home size={15} />
        </button>
        <span className="brand-badge">D</span>
        <span>Doc Studio</span>
      </div>

      <nav className="mode-switcher" aria-label="Chuyển phân hệ">
        <button
          type="button"
          className={`mode-btn ${mode === "document" ? "active" : ""}`}
          onClick={() => onModeChange("document")}
        >
          <FileText size={15} />
          <span>Văn bản</span>
          {dirtyDoc && <span className="dirty-dot" title="Có thay đổi chưa lưu" />}
        </button>

        <button
          type="button"
          className={`mode-btn ${mode === "pdf" ? "active" : ""}`}
          onClick={() => onModeChange("pdf")}
        >
          <FileType2 size={15} />
          <span>PDF</span>
        </button>

        <button
          type="button"
          className={`mode-btn ${mode === "image" ? "active" : ""}`}
          onClick={() => onModeChange("image")}
        >
          <ImageIcon size={15} />
          <span>Hình ảnh</span>
          {dirtyImage && <span className="dirty-dot" title="Có thay đổi chưa lưu" />}
        </button>
      </nav>

      <div className="topbar-actions">
        <button type="button" className="btn" onClick={onOpenRecent} title="File mở gần đây">
          <History size={15} />
          <span>Gần đây</span>
        </button>
        <button
          type="button"
          className="btn btn-icon"
          onClick={onToggleTheme}
          title={theme === "light" ? "Chuyển chế độ tối" : "Chuyển chế độ sáng"}
        >
          {theme === "light" ? <Moon size={16} /> : <Sun size={16} />}
        </button>
      </div>
    </header>
  );
}
