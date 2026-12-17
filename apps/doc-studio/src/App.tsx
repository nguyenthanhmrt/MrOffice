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

export default function App() {
  const [mode, setMode] = useState<AppMode>("document");
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [recentFiles, setRecentFiles] = useState<RecentFile[]>(() => loadRecentFiles());
  const [recentOpen, setRecentOpen] = useState(false);

  const [dirtyDoc, setDirtyDoc] = useState(false);
  const [dirtyImage, setDirtyImage] = useState(false);
  const dirtyRef = useRef({ doc: false, image: false });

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
          const detected = detectModeFromPath(filePath);
          setMode(detected);
          handleRecordRecent(filePath, detected);
        }
      })
      .catch(() => {
        // Running outside Tauri (e.g. Vite browser preview)
      });
  }, [handleRecordRecent]);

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
          <div style={{ padding: 24, color: "var(--text-muted)" }}>
            Phân hệ Văn bản (đang gắn kết...)
          </div>
        </section>

        <section className={`module-pane ${mode === "pdf" ? "" : "hidden"}`}>
          <div style={{ padding: 24, color: "var(--text-muted)" }}>
            Phân hệ PDF (đang gắn kết...)
          </div>
        </section>

        <section className={`module-pane ${mode === "image" ? "" : "hidden"}`}>
          <div style={{ padding: 24, color: "var(--text-muted)" }}>
            Phân hệ Hình ảnh (đang gắn kết...)
          </div>
        </section>
      </main>

      <RecentFilesModal
        open={recentOpen}
        files={recentFiles}
        onClose={() => setRecentOpen(false)}
        onSelect={(file) => {
          setMode(file.mode);
          setDirtyDoc(false);
          setDirtyImage(false);
        }}
        onClear={() => setRecentFiles(clearRecentFiles())}
      />
    </div>
  );
}
