import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { ask } from "@tauri-apps/plugin-dialog";
import "./styles/theme.css";
import "./styles/office-modules.css";
import { AppMode, detectModeFromPath, tauriApi, UpdateInfo } from "./lib/tauriApi";
import { useAppLang, useT } from "./lib/i18n";
import {
  applyUiTypography,
  clearRecentFiles,
  loadRecentFiles,
  loadTheme,
  loadUiTypography,
  RecentFile,
  recordRecentFile,
  saveTheme,
  ThemeMode,
} from "./lib/storage";
import { TopBar } from "./components/TopBar";
import { RecentFilesModal } from "./components/RecentFilesModal";
import { CommandPaletteModal } from "./components/CommandPaletteModal";
import {
  AppSettings,
  loadAppSettings,
  saveAppSettings,
  StartScreen,
} from "./components/StartScreen";
import { DocTemplate } from "./modules/document/templates";
import { DeckData, nextId, SlideData } from "./modules/slide/slideApi";
import { SlideTemplateMeta } from "./modules/slide/slideTemplates";

const DocumentModule = lazy(() =>
  import("./modules/document/DocumentModule").then((m) => ({ default: m.DocumentModule }))
);
const SheetModule = lazy(() =>
  import("./modules/sheet/SheetModule").then((m) => ({ default: m.SheetModule }))
);
const SlideModule = lazy(() =>
  import("./modules/slide/SlideModule").then((m) => ({ default: m.SlideModule }))
);
const PdfModule = lazy(() =>
  import("./modules/pdf/PdfModule").then((m) => ({ default: m.PdfModule }))
);
const ImageModule = lazy(() =>
  import("./modules/image/ImageModule").then((m) => ({ default: m.ImageModule }))
);

applyUiTypography(loadUiTypography());

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadAppSettings());
  const [showStartScreen, setShowStartScreen] = useState<boolean>(() => loadAppSettings().showStartScreen);
  const [hasEnteredWorkspace, setHasEnteredWorkspace] = useState(false);

  const [mode, setMode] = useState<AppMode>("document");
  const [visitedModes, setVisitedModes] = useState<Record<AppMode, boolean>>(() => ({
    document: !loadAppSettings().showStartScreen,
    sheet: false,
    slide: false,
    pdf: false,
    image: false,
  }));
  useEffect(() => {
    if (!showStartScreen) {
      setVisitedModes((prev) => (prev[mode] ? prev : { ...prev, [mode]: true }));
    }
  }, [mode, showStartScreen]);
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [recentFiles, setRecentFiles] = useState<RecentFile[]>(() => loadRecentFiles());
  const [recentOpen, setRecentOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const [dirtyDoc, setDirtyDoc] = useState(false);
  const [dirtySheet, setDirtySheet] = useState(false);
  const [dirtySlide, setDirtySlide] = useState(false);
  const [dirtyImage, setDirtyImage] = useState(false);
  const dirtyRef = useRef({ doc: false, sheet: false, slide: false, image: false });

  const [pendingDocPath, setPendingDocPath] = useState<string | null>(null);
  const [pendingSheetPath, setPendingSheetPath] = useState<string | null>(null);
  const [pendingSlidePath, setPendingSlidePath] = useState<string | null>(null);
  const [pendingPdfPath, setPendingPdfPath] = useState<string | null>(null);
  const [pendingImagePath, setPendingImagePath] = useState<string | null>(null);
  const [pendingInsertImage, setPendingInsertImage] = useState<string | null>(null);
  const [pendingInsertHtml, setPendingInsertHtml] = useState<string | null>(null);
  const [pendingTemplate, setPendingTemplate] = useState<DocTemplate | null>(null);
  const [pendingSlideTemplate, setPendingSlideTemplate] = useState<SlideTemplateMeta | null>(null);
  const [pendingIncomingDeck, setPendingIncomingDeck] = useState<DeckData | null>(null);
  const [pendingExcelSlide, setPendingExcelSlide] = useState<{ title: string; rows: string[][] } | null>(null);
  const [pendingNewBlank, setPendingNewBlank] = useState(0);
  const [updateBanner, setUpdateBanner] = useState<UpdateInfo | null>(null);
  const [updatingNow, setUpdatingNow] = useState(false);
  const [lang, setLang] = useAppLang();
  const t = useT();

  // Global Ctrl+K Command Palette shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const convertWordHtmlToDeck = useCallback((docTitle: string, html: string) => {
    const container = document.createElement("div");
    container.innerHTML = html;
    const sections: Array<{ title: string; body: string[] }> = [];
    let cur: { title: string; body: string[] } | null = null;
    for (const node of Array.from(container.children)) {
      const tag = node.tagName.toUpperCase();
      const txt = (node.textContent || "").trim();
      if (!txt) continue;
      if (tag === "H1" || tag === "H2" || tag === "H3") {
        cur = { title: txt, body: [] };
        sections.push(cur);
      } else {
        if (!cur) {
          cur = { title: docTitle || "Slide", body: [] };
          sections.push(cur);
        }
        cur.body.push(txt);
      }
    }
    if (sections.length === 0) {
      sections.push({ title: docTitle || "MrOffice Slide", body: ["Nội dung được chuyển từ tài liệu Word."] });
    }
    const slides: SlideData[] = sections.slice(0, 14).map((sec, idx) => {
      const isCover = idx === 0;
      return {
        id: nextId("s"),
        background: isCover ? "linear-gradient(135deg,#0f172a 0%,#1e3a8a 100%)" : "#f8fafc",
        transition: isCover ? "zoomIn" : "slideLeft",
        transition_duration: 0.45,
        notes: sec.body.join(" "),
        elements: [
          {
            id: nextId("el"),
            type: "text",
            x: 7,
            y: isCover ? 26 : 8,
            w: 86,
            h: isCover ? 24 : 14,
            text: sec.title,
            src: null,
            shape: "rect",
            font_size: isCover ? 40 : 30,
            bold: true,
            italic: false,
            underline: false,
            align: isCover ? "center" : "left",
            color: isCover ? "#ffffff" : "#0f172a",
            bg: null,
            border_color: null,
            border_radius: 10,
            opacity: 1,
            animation: "flyUp",
            anim_delay: 0.08,
            anim_duration: 0.55,
          },
          {
            id: nextId("el"),
            type: "shape",
            x: 7,
            y: isCover ? 54 : 26,
            w: 86,
            h: isCover ? 28 : 60,
            text: sec.body.slice(0, 6).map((b) => `• ${b}`).join("\n\n"),
            src: null,
            shape: "rounded",
            font_size: 19,
            bold: false,
            italic: false,
            underline: false,
            align: isCover ? "center" : "left",
            color: isCover ? "rgba(255,255,255,0.9)" : "#1e293b",
            bg: isCover ? "rgba(255,255,255,0.12)" : "#ffffff",
            border_color: isCover ? null : "#2563eb",
            border_radius: 14,
            opacity: 1,
            animation: "fadeIn",
            anim_delay: 0.22,
            anim_duration: 0.55,
          },
        ],
      };
    });
    setPendingIncomingDeck({ path: null, title: docTitle || "From Word", format: "roslide", slides });
    setMode("slide");
    setShowStartScreen(false);
    setHasEnteredWorkspace(true);
  }, []);

  // Silent auto-check GitHub Releases on launch
  useEffect(() => {
    const timer = window.setTimeout(() => {
      tauriApi
        .appCheckUpdate()
        .then((info) => {
          if (info.has_update && info.download_url) {
            setUpdateBanner(info);
          }
        })
        .catch(() => {});
    }, 2500);
    return () => window.clearTimeout(timer);
  }, []);

  const handleInstallBannerUpdate = async () => {
    if (!updateBanner?.download_url || updatingNow) return;
    setUpdatingNow(true);
    try {
      await tauriApi.appApplyUpdate(updateBanner.download_url);
      await getCurrentWindow().destroy();
    } catch {
      setUpdatingNow(false);
    }
  };

  const enterWorkspace = useCallback((targetMode: AppMode) => {
    setMode(targetMode);
    setShowStartScreen(false);
    setHasEnteredWorkspace(true);
  }, []);

  const openPathInModule = useCallback(
    (filePath: string) => {
      const detected = detectModeFromPath(filePath);
      enterWorkspace(detected);
      if (detected === "document") setPendingDocPath(filePath);
      else if (detected === "sheet") setPendingSheetPath(filePath);
      else if (detected === "slide") setPendingSlidePath(filePath);
      else if (detected === "pdf") setPendingPdfPath(filePath);
      else setPendingImagePath(filePath);
    },
    [enterWorkspace]
  );

  useEffect(() => {
    dirtyRef.current = { doc: dirtyDoc, sheet: dirtySheet, slide: dirtySlide, image: dirtyImage };
  }, [dirtyDoc, dirtySheet, dirtySlide, dirtyImage]);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    saveTheme(theme);
  }, [theme]);

  const handleUpdateSettings = useCallback((next: AppSettings) => {
    setSettings(next);
    saveAppSettings(next);
  }, []);

  const handleRecordRecent = useCallback((path: string, m: AppMode) => {
    setRecentFiles(recordRecentFile(path, m));
  }, []);

  // Handle startup CLI file argument (skip Start Screen if launched with a file)
  useEffect(() => {
    tauriApi
      .getInitialFile()
      .then((filePath) => {
        if (filePath) {
          openPathInModule(filePath);
        }
      })
      .catch(() => {});
  }, [openPathInModule]);

  // Warn before closing window if unsaved document or image changes exist
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    try {
      const win = getCurrentWindow();
      win
        .onCloseRequested(async (event) => {
          if (dirtyRef.current.doc || dirtyRef.current.sheet || dirtyRef.current.slide || dirtyRef.current.image) {
            event.preventDefault();
            const confirmed = await ask(
              "Bạn có thay đổi chưa lưu. Bạn có chắc muốn đóng MrOffice không?",
              { title: "Xác nhận đóng", kind: "warning" }
            );
            if (confirmed) {
              await win.destroy();
            }
          }
        })
        .then((fn) => {
          unlisten = fn;
        })
        .catch(() => {});
    } catch {}
    return () => {
      if (unlisten) unlisten();
    };
  }, []);

  return (
    <div className="app-root" data-mode={showStartScreen ? "home" : mode}>
      <TopBar
        mode={mode}
        onModeChange={(m) => enterWorkspace(m)}
        showStartScreen={showStartScreen}
        onToggleStartScreen={() => setShowStartScreen((v) => !v)}
        dirtyDoc={dirtyDoc}
        dirtySheet={dirtySheet}
        dirtySlide={dirtySlide}
        dirtyImage={dirtyImage}
        theme={theme}
        onChangeTheme={setTheme}
        onOpenRecent={() => setRecentOpen(true)}
        onOpenCommandPalette={() => setPaletteOpen(true)}
      />

      {updateBanner && (
        <div
          className="no-print"
          style={{
            padding: "6px 14px",
            background: "var(--accent)",
            color: "#ffffff",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: 12.5,
            gap: 10,
          }}
        >
          <span>
            🚀{" "}
            {t(
              `Có phiên bản mới MrOffice v${updateBanner.latest_version} (hiện tại v${updateBanner.current_version})!`,
              `New version MrOffice v${updateBanner.latest_version} available (current v${updateBanner.current_version})!`
            )}
          </span>
          <div style={{ display: "flex", gap: 6 }}>
            <button
              type="button"
              className="btn"
              style={{ fontSize: 12, padding: "2px 10px", background: "#ffffff", color: "#1e3a8a", border: "none", fontWeight: 700 }}
              disabled={updatingNow}
              onClick={handleInstallBannerUpdate}
            >
              {updatingNow ? t("Đang tải bản mới...", "Updating...") : t("Tự động cập nhật ngay", "Update Now")}
            </button>
            <button
              type="button"
              className="btn"
              style={{ fontSize: 12, padding: "2px 8px", background: "transparent", color: "#fff", borderColor: "rgba(255,255,255,0.4)" }}
              onClick={() => setUpdateBanner(null)}
            >
              {t("Để sau", "Later")}
            </button>
          </div>
        </div>
      )}

      {showStartScreen ? (
        <StartScreen
          recentFiles={recentFiles}
          theme={theme}
          settings={settings}
          hasActiveWork={hasEnteredWorkspace || dirtyDoc || dirtySheet || dirtySlide || dirtyImage}
          onUpdateSettings={handleUpdateSettings}
          onChangeTheme={setTheme}
          onCreateBlankDoc={() => {
            setPendingNewBlank((n) => n + 1);
            enterWorkspace("document");
          }}
          onCreateFromTemplate={(tpl) => {
            setPendingTemplate(tpl);
            enterWorkspace("document");
          }}
          onOpenFilePath={openPathInModule}
          onOpenMode={(m) => enterWorkspace(m)}
          onClearRecent={() => setRecentFiles(clearRecentFiles())}
          onResumeWorkspace={() => setShowStartScreen(false)}
        />
      ) : null}

      <main className="workspace-area" style={showStartScreen ? { display: "none" } : undefined}>
        <Suspense
          fallback={
            <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-muted)", fontSize: 13 }}>
              {t("Đang tải mô-đun...", "Loading module...")}
            </div>
          }
        >
          {(visitedModes.document || mode === "document") && (
            <section className={`module-pane ${mode === "document" ? "" : "hidden"}`}>
              <DocumentModule
                active={!showStartScreen && mode === "document"}
                externalFilePath={pendingDocPath}
                onExternalFileConsumed={() => setPendingDocPath(null)}
                pendingTemplate={pendingTemplate}
                onPendingTemplateConsumed={() => setPendingTemplate(null)}
                pendingNewBlank={pendingNewBlank}
                defaultIme={settings.defaultIme}
                autoSaveEnabled={settings.autoSaveDraft}
                pendingInsertImage={pendingInsertImage}
                onPendingImageConsumed={() => setPendingInsertImage(null)}
                pendingInsertHtml={pendingInsertHtml}
                onPendingHtmlConsumed={() => setPendingInsertHtml(null)}
                onConvertToSlides={convertWordHtmlToDeck}
                onDirtyChange={setDirtyDoc}
                onRecordRecent={(p) => handleRecordRecent(p, "document")}
              />
            </section>
          )}

          {(visitedModes.sheet || mode === "sheet") && (
            <section className={`module-pane ${mode === "sheet" ? "" : "hidden"}`}>
              <SheetModule
                active={!showStartScreen && mode === "sheet"}
                externalFilePath={pendingSheetPath}
                onExternalFileConsumed={() => setPendingSheetPath(null)}
                onDirtyChange={setDirtySheet}
                onRecordRecent={(p) => handleRecordRecent(p, "sheet")}
                onSendTableToWord={(htmlTable) => {
                  setPendingInsertHtml(htmlTable);
                  enterWorkspace("document");
                }}
                onSendTableToSlide={(title, rows) => {
                  setPendingExcelSlide({ title, rows });
                  enterWorkspace("slide");
                }}
              />
            </section>
          )}

          {(visitedModes.slide || mode === "slide") && (
            <section className={`module-pane ${mode === "slide" ? "" : "hidden"}`}>
              <SlideModule
                active={!showStartScreen && mode === "slide"}
                externalFilePath={pendingSlidePath}
                onExternalFileConsumed={() => setPendingSlidePath(null)}
                pendingTemplate={pendingSlideTemplate}
                onPendingTemplateConsumed={() => setPendingSlideTemplate(null)}
                pendingIncomingDeck={pendingIncomingDeck}
                onPendingIncomingDeckConsumed={() => setPendingIncomingDeck(null)}
                pendingExcelSlide={pendingExcelSlide}
                onPendingExcelSlideConsumed={() => setPendingExcelSlide(null)}
                onDirtyChange={setDirtySlide}
                onRecordRecent={(p) => handleRecordRecent(p, "slide")}
              />
            </section>
          )}

          {(visitedModes.pdf || mode === "pdf") && (
            <section className={`module-pane ${mode === "pdf" ? "" : "hidden"}`}>
              <PdfModule
                active={mode === "pdf"}
                externalFilePath={pendingPdfPath}
                onExternalFileConsumed={() => setPendingPdfPath(null)}
                onRecordRecent={(p) => handleRecordRecent(p, "pdf")}
              />
            </section>
          )}

          {(visitedModes.image || mode === "image") && (
            <section className={`module-pane ${mode === "image" ? "" : "hidden"}`}>
              <ImageModule
                externalFilePath={pendingImagePath}
                onExternalFileConsumed={() => setPendingImagePath(null)}
                onDirtyChange={setDirtyImage}
                onRecordRecent={(p) => handleRecordRecent(p, "image")}
                onInsertImageToDoc={(dataUrl) => {
                  setPendingInsertImage(dataUrl);
                  enterWorkspace("document");
                }}
                onOpenPdfPath={(pdfPath) => {
                  setPendingPdfPath(pdfPath);
                  enterWorkspace("pdf");
                }}
              />
            </section>
          )}
        </Suspense>
      </main>

      <RecentFilesModal
        open={recentOpen}
        files={recentFiles}
        onClose={() => setRecentOpen(false)}
        onSelect={(file) => openPathInModule(file.path)}
        onClear={() => setRecentFiles(clearRecentFiles())}
      />
      <CommandPaletteModal
        open={paletteOpen}
        recentFiles={recentFiles}
        onClose={() => setPaletteOpen(false)}
        onSwitchMode={(m) => enterWorkspace(m)}
        onToggleStart={() => setShowStartScreen((v) => !v)}
        onOpenRecentPath={openPathInModule}
        onSelectDocTemplate={(tpl) => { setPendingTemplate(tpl); enterWorkspace("document"); }}
        onSelectSlideTemplate={(tpl) => { setPendingSlideTemplate(tpl); enterWorkspace("slide"); }}
        onToggleLang={() => setLang(lang === "vi" ? "en" : "vi")}
      />
    </div>
  );
}
