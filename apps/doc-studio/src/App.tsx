import { useCallback, useEffect, useRef, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { ask } from "@tauri-apps/plugin-dialog";
import "./styles/theme.css";
import "./styles/office-modules.css";
import { AppMode, detectModeFromPath, tauriApi, UpdateInfo } from "./lib/tauriApi";
import { useT } from "./lib/i18n";
import {
  clearRecentFiles,
  loadRecentFiles,
  loadTheme,
  RecentFile,
  recordRecentFile,
  saveTheme,
  ThemeMode,
} from "./lib/storage";
import { TopBar } from "./components/TopBar";
import { RecentFilesModal } from "./components/RecentFilesModal";
import {
  AppSettings,
  loadAppSettings,
  saveAppSettings,
  StartScreen,
} from "./components/StartScreen";
import { DocumentModule } from "./modules/document/DocumentModule";
import { DocTemplate } from "./modules/document/templates";
import { SheetModule } from "./modules/sheet/SheetModule";
import { SlideModule } from "./modules/slide/SlideModule";
import { PdfModule } from "./modules/pdf/PdfModule";
import { ImageModule } from "./modules/image/ImageModule";

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadAppSettings());
  const [showStartScreen, setShowStartScreen] = useState<boolean>(() => loadAppSettings().showStartScreen);
  const [hasEnteredWorkspace, setHasEnteredWorkspace] = useState(false);

  const [mode, setMode] = useState<AppMode>("document");
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [recentFiles, setRecentFiles] = useState<RecentFile[]>(() => loadRecentFiles());
  const [recentOpen, setRecentOpen] = useState(false);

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
  const [pendingTemplate, setPendingTemplate] = useState<DocTemplate | null>(null);
  const [pendingNewBlank, setPendingNewBlank] = useState(0);
  const [updateBanner, setUpdateBanner] = useState<UpdateInfo | null>(null);
  const [updatingNow, setUpdatingNow] = useState(false);
  const t = useT();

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
    <div className="app-root">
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
            onDirtyChange={setDirtyDoc}
            onRecordRecent={(p) => handleRecordRecent(p, "document")}
          />
        </section>

        <section className={`module-pane ${mode === "sheet" ? "" : "hidden"}`}>
          <SheetModule
            active={!showStartScreen && mode === "sheet"}
            externalFilePath={pendingSheetPath}
            onExternalFileConsumed={() => setPendingSheetPath(null)}
            onDirtyChange={setDirtySheet}
            onRecordRecent={(p) => handleRecordRecent(p, "sheet")}
          />
        </section>

        <section className={`module-pane ${mode === "slide" ? "" : "hidden"}`}>
          <SlideModule
            active={!showStartScreen && mode === "slide"}
            externalFilePath={pendingSlidePath}
            onExternalFileConsumed={() => setPendingSlidePath(null)}
            onDirtyChange={setDirtySlide}
            onRecordRecent={(p) => handleRecordRecent(p, "slide")}
          />
        </section>

        <section className={`module-pane ${mode === "pdf" ? "" : "hidden"}`}>
          <PdfModule
            externalFilePath={pendingPdfPath}
            onExternalFileConsumed={() => setPendingPdfPath(null)}
            onRecordRecent={(p) => handleRecordRecent(p, "pdf")}
          />
        </section>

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
      </main>

      <RecentFilesModal
        open={recentOpen}
        files={recentFiles}
        onClose={() => setRecentOpen(false)}
        onSelect={(file) => openPathInModule(file.path)}
        onClear={() => setRecentFiles(clearRecentFiles())}
      />
    </div>
  );
}
