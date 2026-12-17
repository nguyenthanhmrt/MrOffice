import { AppMode } from "./tauriApi";

export type ThemeMode = "light" | "dark" | "sepia" | "ocean" | "forest" | "midnight";

export const THEME_OPTIONS: { id: ThemeMode; labelVi: string; labelEn: string; swatch: string }[] = [
  { id: "light", labelVi: "Sáng Office", labelEn: "Office Light", swatch: "#2563eb" },
  { id: "dark", labelVi: "Tối Slate", labelEn: "Dark Slate", swatch: "#1e293b" },
  { id: "sepia", labelVi: "Giấy Kem", labelEn: "Warm Sepia", swatch: "#d97706" },
  { id: "ocean", labelVi: "Xanh Đại dương", labelEn: "Ocean Blue", swatch: "#0284c7" },
  { id: "forest", labelVi: "Rừng Xanh", labelEn: "Forest Dark", swatch: "#10b981" },
  { id: "midnight", labelVi: "Tím Đêm", labelEn: "Midnight Purple", swatch: "#8b5cf6" },
];

export interface RecentFile {
  path: string;
  name: string;
  mode: AppMode;
  openedAt: number;
}

const RECENT_KEY = "doc_studio_recent_files_v1";
const THEME_KEY = "doc_studio_theme_v1";
const MAX_RECENT = 15;

export function loadTheme(): ThemeMode {
  try {
    const val = localStorage.getItem(THEME_KEY);
    if (
      val === "light" ||
      val === "dark" ||
      val === "sepia" ||
      val === "ocean" ||
      val === "forest" ||
      val === "midnight"
    ) {
      return val;
    }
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
