import { Command, FileSpreadsheet, FileText, FileType2, Globe, History, Home, Image as ImageIcon, Palette, Presentation } from "lucide-react";
import { AppMode } from "../lib/tauriApi";
import { THEME_OPTIONS, ThemeMode } from "../lib/storage";
import { UI_TEXT, useAppLang } from "../lib/i18n";
import { BrandLogo } from "./BrandLogo";

interface TopBarProps {
  mode: AppMode;
  onModeChange: (mode: AppMode) => void;
  showStartScreen: boolean;
  onToggleStartScreen: () => void;
  dirtyDoc: boolean;
  dirtySheet: boolean;
  dirtySlide: boolean;
  dirtyImage: boolean;
  theme: ThemeMode;
  onChangeTheme: (next: ThemeMode) => void;
  onOpenRecent: () => void;
  onOpenCommandPalette?: () => void;
}

export function TopBar({
  mode,
  onModeChange,
  showStartScreen,
  onToggleStartScreen,
  dirtyDoc,
  dirtySheet,
  dirtySlide,
  dirtyImage,
  theme,
  onChangeTheme,
  onOpenRecent,
  onOpenCommandPalette,
}: TopBarProps) {
  const [lang, setLang] = useAppLang();
  const t = UI_TEXT[lang];

  return (
    <header className="topbar no-print">
      <div className="topbar-brand">
        <button
          type="button"
          className={`btn btn-icon ${showStartScreen ? "active" : ""}`}
          onClick={onToggleStartScreen}
          title={t.homeTooltip}
        >
          <Home size={15} />
        </button>
        <BrandLogo size={24} />
        <span style={{ letterSpacing: "-0.02em" }}>MrOffice</span>
        <span className="brand-pro-pill">PRO</span>
      </div>

      <nav className="mode-switcher" aria-label="Module switcher">
        <button
          type="button"
          className={`mode-btn ${mode === "document" ? "active" : ""}`}
          onClick={() => onModeChange("document")}
        >
          <FileText size={15} />
          <span>{t.docTab}</span>
          {dirtyDoc && <span className="dirty-dot" title="Unsaved changes" />}
        </button>

        <button
          type="button"
          className={`mode-btn ${mode === "sheet" ? "active" : ""}`}
          onClick={() => onModeChange("sheet")}
        >
          <FileSpreadsheet size={15} />
          <span>{t.sheetTab}</span>
          {dirtySheet && <span className="dirty-dot" title="Unsaved changes" />}
        </button>

        <button
          type="button"
          className={`mode-btn ${mode === "slide" ? "active" : ""}`}
          onClick={() => onModeChange("slide")}
        >
          <Presentation size={15} />
          <span>{t.slideTab}</span>
          {dirtySlide && <span className="dirty-dot" title="Unsaved changes" />}
        </button>

        <button
          type="button"
          className={`mode-btn ${mode === "pdf" ? "active" : ""}`}
          onClick={() => onModeChange("pdf")}
        >
          <FileType2 size={15} />
          <span>{t.pdfTab}</span>
        </button>

        <button
          type="button"
          className={`mode-btn ${mode === "image" ? "active" : ""}`}
          onClick={() => onModeChange("image")}
        >
          <ImageIcon size={15} />
          <span>{t.imageTab}</span>
          {dirtyImage && <span className="dirty-dot" title="Unsaved changes" />}
        </button>
      </nav>

      <div className="topbar-actions">
        {onOpenCommandPalette && (
          <button type="button" className="btn" onClick={onOpenCommandPalette} title="Ctrl+K" style={{ fontSize: 12 }}>
            <Command size={13} /> Ctrl+K
          </button>
        )}
        <button type="button" className="btn" onClick={onOpenRecent} title={t.recent}>
          <History size={15} />
          <span>{t.recent}</span>
        </button>

        <div style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
          <Palette size={14} color="var(--text-muted)" />
          <select
            className="input-field"
            style={{ padding: "4px 6px", fontSize: 12, height: 32 }}
            value={theme}
            onChange={(e) => onChangeTheme(e.target.value as ThemeMode)}
            title={t.themeLabel}
          >
            {THEME_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {lang === "vi" ? opt.labelVi : opt.labelEn}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          className="btn"
          style={{ padding: "4px 9px", fontSize: 12, fontWeight: 700 }}
          onClick={() => setLang(lang === "vi" ? "en" : "vi")}
          title={t.langSwitchTooltip}
        >
          <Globe size={13} />
          {lang === "vi" ? "VN" : "EN"}
        </button>
      </div>
    </header>
  );
}
