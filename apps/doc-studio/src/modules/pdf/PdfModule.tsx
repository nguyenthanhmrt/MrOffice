import { useCallback, useEffect, useState } from "react";
import { message, open, save } from "@tauri-apps/plugin-dialog";
import * as pdfjsLib from "pdfjs-dist";
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  FilePenLine,
  FileText,
  FolderOpen,
  PanelLeft,
  PanelRight,
  Search,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { PdfInfo, tauriApi } from "../../lib/tauriApi";
import { formatBytes } from "../../lib/storage";
import { PdfViewer } from "./PdfViewer";
import { PdfToolsPanel } from "./PdfToolsPanel";
import { PdfDirectEditorModal } from "./PdfDirectEditorModal";
import { useT } from "../../lib/i18n";

interface PdfModuleProps {
  active?: boolean;
  externalFilePath: string | null;
  onExternalFileConsumed: () => void;
  onRecordRecent: (path: string) => void;
}

export function PdfModule({
  active = true,
  externalFilePath,
  onExternalFileConsumed,
  onRecordRecent,
}: PdfModuleProps) {
  const t = useT();
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [pdfInfo, setPdfInfo] = useState<PdfInfo | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [pageCount, setPageCount] = useState(0);
  const [scale, setScale] = useState(1.2);
  const [showThumbnails, setShowThumbnails] = useState(true);
  const [showTools, setShowTools] = useState(true);
  const [directEditorOpen, setDirectEditorOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchMatches, setSearchMatches] = useState<number[]>([]);

  const loadPdfFromPath = useCallback(
    async (path: string) => {
      try {
        const [info, rawBytes] = await Promise.all([
          tauriApi.pdfInfo(path),
          tauriApi.pdfReadBytes(path),
        ]);
        setPdfInfo(info);
        setPdfBytes(new Uint8Array(rawBytes));
        setPageNum(1);
        onRecordRecent(path);
      } catch (err) {
        await message(String(err), { title: "Lỗi mở PDF", kind: "error" });
      }
    },
    [onRecordRecent]
  );

  useEffect(() => {
    if (externalFilePath) {
      loadPdfFromPath(externalFilePath);
      onExternalFileConsumed();
    }
  }, [externalFilePath, loadPdfFromPath, onExternalFileConsumed]);

  // Keyboard page flipping ONLY when PDF module is active
  useEffect(() => {
    if (!active || !pdfBytes || directEditorOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === "INPUT" || document.activeElement?.tagName === "TEXTAREA") return;
      if (e.key === "ArrowRight" || e.key === "PageDown") {
        setPageNum((p) => Math.min(Math.max(1, pageCount), p + 1));
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        setPageNum((p) => Math.max(1, p - 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, pdfBytes, directEditorOpen, pageCount]);

  const handleOpenPdf = async () => {
    const selected = await open({
      multiple: false,
      filters: [{ name: "File PDF", extensions: ["pdf"] }],
    });
    if (typeof selected === "string") {
      await loadPdfFromPath(selected);
    }
  };

  const handleExportCurrentPagePng = async () => {
    if (!pdfBytes) return;
    const out = await save({
      defaultPath: `pdf-trang-${pageNum}.png`,
      filters: [{ name: "Ảnh PNG", extensions: ["png"] }],
    });
    if (!out) return;
    const loadingTask = pdfjsLib.getDocument({ data: pdfBytes.slice() });
    try {
      const pdf = await loadingTask.promise;
      const page = await pdf.getPage(pageNum);
      const vp = page.getViewport({ scale: 2.0 });
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(vp.width);
      canvas.height = Math.round(vp.height);
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      await page.render({ canvasContext: ctx, viewport: vp }).promise;
      const dataUrl = canvas.toDataURL("image/png");
      await tauriApi.imageSave(dataUrl, out, "png");
      await message(`Đã xuất trang ${pageNum} thành ảnh PNG sắc nét tại:\n${out}`, {
        title: "Xuất ảnh PNG thành công",
      });
    } catch (err) {
      await message(String(err), { title: "Lỗi xuất ảnh PNG", kind: "error" });
    } finally {
      loadingTask.destroy().catch(() => {});
    }
  };

  const handleExportPdfToDocx = async () => {
    if (!pdfBytes) return;
    const out = await save({
      defaultPath: "pdf-chuyen-sang-van-ban.docx",
      filters: [{ name: "Văn bản (.docx)", extensions: ["docx"] }],
    });
    if (!out) return;
    try {
      const loadingTask = pdfjsLib.getDocument({ data: pdfBytes.slice() });
      const pdf = await loadingTask.promise;
      const chunks: string[] = [];
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        const text = content.items
          .map((item) => ("str" in item ? item.str : ""))
          .join(" ")
          .replace(/\s{2,}/g, " ")
          .trim();
        if (text) {
          const escaped = text
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;");
          chunks.push(`<p>${escaped}</p>`);
        }
      }
      const html = chunks.length > 0 ? chunks.join("") : "<p>(File PDF này là ảnh scan chưa có lớp chữ)</p>";
      await tauriApi.docSave(out, "PDF sang Word", html, "docx");
      await message(`Đã chuyển ${pdf.numPages} trang PDF sang file Word:\n${out}`, {
        title: "PDF → Word thành công",
      });
    } catch (err) {
      await message(String(err), { title: "Lỗi chuyển PDF sang Word", kind: "error" });
    }
  };

  return (
    <div className="module-pane" style={{ height: "100%" }}>
      <div className="sub-toolbar">
        <button type="button" className="btn btn-primary" onClick={handleOpenPdf}>
          <FolderOpen size={14} /> {t("Mở PDF", "Open PDF")}
        </button>

        <span className="toolbar-sep" />

        <button
          type="button"
          className={`btn btn-icon ${showThumbnails ? "active" : ""}`}
          onClick={() => setShowThumbnails((v) => !v)}
          title="Ẩn/hiện danh sách trang"
        >
          <PanelLeft size={15} />
        </button>

        <button
          type="button"
          className="btn btn-icon"
          disabled={pageNum <= 1}
          onClick={() => setPageNum((p) => Math.max(1, p - 1))}
          title="Trang trước"
        >
          <ChevronLeft size={15} />
        </button>
        <span style={{ fontSize: 13, minWidth: 74, textAlign: "center" }}>
          {pageCount > 0 ? `${pageNum} / ${pageCount}` : "0 / 0"}
        </span>
        <button
          type="button"
          className="btn btn-icon"
          disabled={pageNum >= pageCount}
          onClick={() => setPageNum((p) => Math.min(pageCount, p + 1))}
          title="Trang sau"
        >
          <ChevronRight size={15} />
        </button>

        <span className="toolbar-sep" />

        <button
          type="button"
          className="btn btn-icon"
          onClick={() => setScale((s) => Math.max(0.5, +(s - 0.15).toFixed(2)))}
          title="Thu nhỏ"
        >
          <ZoomOut size={15} />
        </button>
        <span style={{ fontSize: 12.5, minWidth: 46, textAlign: "center" }}>
          {Math.round(scale * 100)}%
        </span>
        <button
          type="button"
          className="btn btn-icon"
          onClick={() => setScale((s) => Math.min(2.5, +(s + 0.15).toFixed(2)))}
          title="Phóng to"
        >
          <ZoomIn size={15} />
        </button>

        <span className="toolbar-sep" />

        <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <Search size={14} />
          <input
            className="input-field"
            style={{ width: 170 }}
            placeholder={t("Tìm trong PDF...", "Search in PDF...")}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchMatches.length > 0 && (
            <button
              type="button"
              className="btn"
              onClick={() => {
                const next = searchMatches.find((p) => p > pageNum) ?? searchMatches[0];
                setPageNum(next);
              }}
              style={{ fontSize: 12 }}
            >
              {searchMatches.length} trang khớp
            </button>
          )}
        </div>

        <span className="toolbar-sep" />

        <button
          type="button"
          className="btn btn-primary"
          disabled={!pdfBytes || !pdfInfo}
          onClick={() => setDirectEditorOpen(true)}
          title={t("Sửa chữ trực tiếp trên trang PDF, tẩy trắng, che đen bảo mật và ký tên/đóng dấu", "Edit text directly on PDF, whiteout, redact, and sign/stamp")}
        >
          <FilePenLine size={13} /> {t("Chỉnh sửa PDF", "Edit PDF")}
        </button>
        <button
          type="button"
          className="btn"
          disabled={!pdfBytes}
          onClick={handleExportCurrentPagePng}
          title={t("Xuất trang PDF hiện tại thành ảnh PNG độ nét cao 2x", "Export current page as 2x PNG image")}
        >
          <Camera size={13} /> {t("Xuất PNG", "Export PNG")}
        </button>
        <button
          type="button"
          className="btn"
          disabled={!pdfBytes}
          onClick={handleExportPdfToDocx}
          title={t("Chuyển toàn bộ văn bản trong PDF sang tệp .docx để chỉnh sửa", "Convert PDF text to editable .docx")}
        >
          <FileText size={13} /> PDF → .docx
        </button>

        <button
          type="button"
          className={`btn btn-icon ${showTools ? "active" : ""}`}
          onClick={() => setShowTools((v) => !v)}
          title="Ẩn/hiện bảng Công cụ PDF"
          style={{ marginLeft: "auto" }}
        >
          <PanelRight size={15} />
        </button>
      </div>

      <div
        style={{ flex: 1, minHeight: 0, display: "flex", overflow: "hidden" }}
        onWheel={(e) => {
          if (e.ctrlKey && pdfBytes) {
            e.preventDefault();
            setScale((s) => Math.max(0.5, Math.min(2.5, +(s + (e.deltaY < 0 ? 0.12 : -0.12)).toFixed(2))));
          }
        }}
      >
        <PdfViewer
          bytes={pdfBytes}
          pageNum={pageNum}
          scale={scale}
          showThumbnails={showThumbnails}
          searchQuery={searchQuery}
          onPageCount={setPageCount}
          onPageChange={setPageNum}
          onSearchMatches={setSearchMatches}
        />

        {showTools && (
          <PdfToolsPanel
            currentPdfPath={pdfInfo?.path ?? null}
            pageCount={pageCount}
            onPdfCreated={loadPdfFromPath}
          />
        )}
      </div>

      <PdfDirectEditorModal
        open={directEditorOpen}
        pdfPath={pdfInfo?.path ?? null}
        pdfBytes={pdfBytes}
        initialPage={pageNum}
        onClose={() => setDirectEditorOpen(false)}
        onSaved={loadPdfFromPath}
      />

      <footer className="status-bar">
        <span>{pdfInfo ? pdfInfo.path : t("Chưa mở file PDF", "No PDF file opened")}</span>
        <span>
          {pdfInfo ? `${pdfInfo.page_count} ${t("trang", "pages")} • ${formatBytes(pdfInfo.file_size_bytes)}` : ""}
        </span>
      </footer>
    </div>
  );
}
