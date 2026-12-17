import { useEffect, useState } from "react";

export type AppLang = "vi" | "en";
export type AppTheme = "light" | "dark" | "sepia" | "ocean" | "forest" | "midnight";

export interface ThemeMeta {
  id: AppTheme;
  labelVi: string;
  labelEn: string;
  swatch: string;
  bg: string;
}

export const SHEET_THEMES: ThemeMeta[] = [
  { id: "light", labelVi: "Sáng (Mặc định)", labelEn: "Light (Default)", swatch: "#16a34a", bg: "#f3f6f4" },
  { id: "dark", labelVi: "Tối (Slate)", labelEn: "Dark (Slate)", swatch: "#22c55e", bg: "#0f172a" },
  { id: "sepia", labelVi: "Giấy ấm (Sepia)", labelEn: "Warm Paper (Sepia)", swatch: "#b45309", bg: "#f5efe6" },
  { id: "ocean", labelVi: "Đại dương (Ocean)", labelEn: "Ocean Blue", swatch: "#0284c7", bg: "#eef6fb" },
  { id: "forest", labelVi: "Rừng xanh (Forest)", labelEn: "Forest Green", swatch: "#059669", bg: "#edf7f1" },
  { id: "midnight", labelVi: "Đêm sâu (Midnight)", labelEn: "Midnight Indigo", swatch: "#818cf8", bg: "#0b0f1e" },
];

const LANG_KEY = "sheet_studio_lang_v1";
const THEME_KEY = "sheet_studio_theme";
const LANG_EVENT = "sheet-studio-lang-changed";

export function loadSheetLang(): AppLang {
  try {
    const raw = localStorage.getItem(LANG_KEY);
    return raw === "en" ? "en" : "vi";
  } catch {
    return "vi";
  }
}

export function saveSheetLang(lang: AppLang): void {
  try {
    localStorage.setItem(LANG_KEY, lang);
    document.documentElement.lang = lang;
    window.dispatchEvent(new CustomEvent(LANG_EVENT, { detail: lang }));
  } catch {}
}

export function loadSheetTheme(): AppTheme {
  try {
    const raw = localStorage.getItem(THEME_KEY) as AppTheme | null;
    if (raw && SHEET_THEMES.some((t) => t.id === raw)) return raw;
  } catch {}
  return "light";
}

export function saveSheetTheme(theme: AppTheme): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
    document.documentElement.setAttribute("data-theme", theme);
  } catch {}
}

export function useAppLang(): [AppLang, (next: AppLang) => void] {
  const [lang, setLangState] = useState<AppLang>(() => loadSheetLang());
  useEffect(() => {
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<AppLang>).detail;
      if (detail === "vi" || detail === "en") setLangState(detail);
    };
    window.addEventListener(LANG_EVENT, handler);
    return () => window.removeEventListener(LANG_EVENT, handler);
  }, []);
  const setLang = (next: AppLang) => {
    setLangState(next);
    saveSheetLang(next);
  };
  return [lang, setLang];
}

export function useT() {
  const [lang] = useAppLang();
  return (vi: string, en: string) => (lang === "en" ? en : vi);
}
