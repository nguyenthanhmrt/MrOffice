import { FileText, FileType2, Image as ImageIcon, History, Moon, Sun } from "lucide-react";
import { AppMode } from "../lib/tauriApi";
import { ThemeMode } from "../lib/storage";

interface TopBarProps {
  mode: AppMode;
  onModeChange: (mode: AppMode) => void;
  dirtyDoc: boolean;
  dirtyImage: boolean;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenRecent: () => void;
}

export function TopBar({
  mode,
  onModeChange,
  dirtyDoc,
  dirtyImage,
  theme,
  onToggleTheme,
  onOpenRecent,
}: TopBarProps) {
  return (
    <header className="topbar no-print">
      <div className="topbar-brand">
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
