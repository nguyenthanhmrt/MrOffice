import { AppMode } from "./tauriApi";

export type ThemeMode = "light" | "colorful" | "dark" | "black" | "sepia" | "ocean";

export const THEME_OPTIONS: { id: ThemeMode; labelVi: string; labelEn: string; swatch: string }[] = [
  { id: "light", labelVi: "Sáng Chuẩn", labelEn: "Classic Light", swatch: "#f3f3f3" },
  { id: "colorful", labelVi: "Xanh Hiện Đại", labelEn: "Modern Blue", swatch: "#185abd" },
  { id: "dark", labelVi: "Xám Đậm", labelEn: "Dark Gray", swatch: "#323232" },
  { id: "black", labelVi: "Đen Tuyền", labelEn: "Pure Black", swatch: "#111111" },
  { id: "sepia", labelVi: "Giấy Đọc Sách", labelEn: "Warm Paper", swatch: "#d97706" },
  { id: "ocean", labelVi: "Xanh Dịu", labelEn: "Calm Blue", swatch: "#0284c7" },
];

export interface RecentFile {
  path: string;
  name: string;
  mode: AppMode;
  openedAt: number;
}

const RECENT_KEY = "doc_studio_recent_files_v1";
const THEME_KEY = "doc_studio_theme_v1";
const UI_TYPO_KEY = "mroffice_ui_typo_v1";
const MAX_RECENT = 15;

export interface UiTypography {
  fontFamily: string;
  fontSizePx: number; // 12 | 13.5 | 15 | 16.5
}

export const UI_FONT_OPTIONS = [
  "Segoe UI",
  "Arial",
  "Tahoma",
  "Times New Roman",
  "Verdana",
];

export function loadUiTypography(): UiTypography {
  try {
    const raw = localStorage.getItem(UI_TYPO_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        fontFamily: typeof parsed.fontFamily === "string" ? parsed.fontFamily : "Segoe UI",
        fontSizePx: typeof parsed.fontSizePx === "number" ? Math.max(11, Math.min(18, parsed.fontSizePx)) : 13.5,
      };
    }
  } catch {}
  return { fontFamily: "Segoe UI", fontSizePx: 13.5 };
}

export function applyUiTypography(typo: UiTypography): void {
  const root = document.documentElement;
  root.style.setProperty("--ui-font-family", `"${typo.fontFamily}", system-ui, -apple-system, sans-serif`);
  root.style.setProperty("--ui-font-size", `${typo.fontSizePx}px`);
  root.style.setProperty("--ui-menu-size", `${Math.max(11, +(typo.fontSizePx - 1).toFixed(1))}px`);
  root.style.setProperty("--ui-btn-size", `${Math.max(10.5, +(typo.fontSizePx - 1.5).toFixed(1))}px`);
}

export function saveUiTypography(typo: UiTypography): void {
  try {
    localStorage.setItem(UI_TYPO_KEY, JSON.stringify(typo));
  } catch {}
  applyUiTypography(typo);
}

export function loadTheme(): ThemeMode {
  try {
    const val = localStorage.getItem(THEME_KEY);
    if (
      val === "light" ||
      val === "colorful" ||
      val === "dark" ||
      val === "black" ||
      val === "sepia" ||
      val === "ocean"
    ) {
      return val;
    }
    if (val === "forest") return "dark";
    if (val === "midnight") return "black";
  } catch {
    // ignore storage errors
  }
  return "light";
}

export function saveTheme(theme: ThemeMode): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }
}

export function loadRecentFiles(): RecentFile[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function recordRecentFile(path: string, mode: AppMode): RecentFile[] {
  const name = path.split(/[\\/]/).pop() || path;
  const prev = loadRecentFiles().filter((f) => f.path !== path);
  const next: RecentFile[] = [
    { path, name, mode, openedAt: Date.now() },
    ...prev,
  ].slice(0, MAX_RECENT);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function clearRecentFiles(): RecentFile[] {
  try {
    localStorage.removeItem(RECENT_KEY);
  } catch {
    // ignore
  }
  return [];
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
