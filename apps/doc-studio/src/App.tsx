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
import { DocumentModule } from "./modules/document/DocumentModule";
import { PdfModule } from "./modules/pdf/PdfModule";
import { ImageModule } from "./modules/image/ImageModule";

export default function App() {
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

  const openPathInModule = useCallback((filePath: string) => {
    const detected = detectModeFromPath(filePath);
    setMode(detected);
    if (detected === "document") setPendingDocPath(filePath);
    else if (detected === "pdf") setPendingPdfPath(filePath);
    else setPendingImagePath(filePath);
  }, []);

  useEffect(() => {
    dirtyRef.current = { doc: dirtyDoc, image: dirtyImage };
  }, [dirtyDoc, dirtyImage]);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    saveTheme(theme);
  }, [theme]);

  const handleRecordRecent = useCallback((path: string, m: AppMode) => {
    setRecentFiles(recordRecentFile(path, m));
  }, []);

  // Handle startup CLI file argument (Windows "Open With" / drag onto .exe)
  useEffect(() => {
    tauriApi
      .getInitialFile()
      .then((filePath) => {
        if (filePath) {
          openPathInModule(filePath);
        }
      })
      .catch(() => {
        // Running outside Tauri (e.g. Vite browser preview)
      });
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
    } catch {
      // Ignore outside Tauri runtime
    }
    return () => {
      if (unlisten) unlisten();
    };
  }, []);

  return (
    <div className="app-root">
      <TopBar
        mode={mode}
        onModeChange={setMode}
        dirtyDoc={dirtyDoc}
        dirtyImage={dirtyImage}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
        onOpenRecent={() => setRecentOpen(true)}
      />

      <main className="workspace-area">
        <section className={`module-pane ${mode === "document" ? "" : "hidden"}`}>
          <DocumentModule
            active={mode === "document"}
            externalFilePath={pendingDocPath}
            onExternalFileConsumed={() => setPendingDocPath(null)}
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
              setMode("document");
            }}
            onOpenPdfPath={(pdfPath) => {
              setPendingPdfPath(pdfPath);
              setMode("pdf");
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
