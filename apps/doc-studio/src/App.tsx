import { useCallback, useEffect, useRef, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { ask } from "@tauri-apps/plugin-dialog";
import "./styles/theme.css";
import { AppMode, detectModeFromPath, tauriApi } from "./lib/tauriApi";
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
  const [dirtyImage, setDirtyImage] = useState(false);
  const dirtyRef = useRef({ doc: false, image: false });

  const [pendingDocPath, setPendingDocPath] = useState<string | null>(null);
  const [pendingPdfPath, setPendingPdfPath] = useState<string | null>(null);
  const [pendingImagePath, setPendingImagePath] = useState<string | null>(null);
  const [pendingInsertImage, setPendingInsertImage] = useState<string | null>(null);
  const [pendingTemplate, setPendingTemplate] = useState<DocTemplate | null>(null);
  const [pendingNewBlank, setPendingNewBlank] = useState(0);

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
      else if (detected === "pdf") setPendingPdfPath(filePath);
      else setPendingImagePath(filePath);
    },
    [enterWorkspace]
  );

  useEffect(() => {
    dirtyRef.current = { doc: dirtyDoc, image: dirtyImage };
  }, [dirtyDoc, dirtyImage]);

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
          if (dirtyRef.current.doc || dirtyRef.current.image) {
            event.preventDefault();
            const confirmed = await ask(
              "Bạn có thay đổi chưa lưu. Bạn có chắc muốn đóng Doc Studio không?",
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
        dirtyImage={dirtyImage}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
        onOpenRecent={() => setRecentOpen(true)}
      />

      {showStartScreen ? (
        <StartScreen
          recentFiles={recentFiles}
          theme={theme}
          settings={settings}
          hasActiveWork={hasEnteredWorkspace || dirtyDoc || dirtyImage}
          onUpdateSettings={handleUpdateSettings}
          onToggleTheme={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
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
