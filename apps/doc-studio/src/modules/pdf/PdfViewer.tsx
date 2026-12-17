import { useEffect, useRef, useState } from "react";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { useT } from "../../lib/i18n";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

interface PdfViewerProps {
  bytes: Uint8Array | null;
  pageNum: number;
  scale: number;
  showThumbnails: boolean;
  searchQuery: string;
  onPageCount: (count: number) => void;
  onPageChange: (page: number) => void;
  onSearchMatches: (pages: number[]) => void;
}

export function PdfViewer({
  bytes,
  pageNum,
  scale,
  showThumbnails,
  searchQuery,
  onPageCount,
  onPageChange,
  onSearchMatches,
}: PdfViewerProps) {
  const t = useT();
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [pageText, setPageText] = useState("");
  const [showTextCopy, setShowTextCopy] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!bytes) {
      setPdfDoc(null);
      setNumPages(0);
      onPageCount(0);
      return;
    }
    const copy = new Uint8Array(bytes);
    const loadingTask = pdfjsLib.getDocument({ data: copy });
    loadingTask.promise
      .then((doc) => {
        if (cancelled) {
          doc.destroy();
          return;
        }
        setPdfDoc(doc);
        setNumPages(doc.numPages);
        onPageCount(doc.numPages);
      })
      .catch(() => {
        if (!cancelled) {
          setPdfDoc(null);
          setNumPages(0);
          onPageCount(0);
        }
      });

    return () => {
      cancelled = true;
      loadingTask.destroy();
    };
  }, [bytes, onPageCount]);

  // Render active page
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current || pageNum < 1 || pageNum > pdfDoc.numPages) return;
    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;

    pdfDoc
      .getPage(pageNum)
      .then(async (page) => {
        if (cancelled || !canvasRef.current) return;
        const viewport = page.getViewport({ scale });
        const canvas = canvasRef.current;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        const dpr = window.devicePixelRatio || 1;
        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        renderTask = page.render({ canvasContext: ctx, viewport });
        try {
          await renderTask.promise;
        } catch {
          // Cancelled render task
        }

        if (!cancelled) {
          try {
            const tc = await page.getTextContent();
            const extracted = tc.items
              .map((item) => ("str" in item ? item.str : ""))
              .join(" ");
            if (!cancelled) setPageText(extracted);
          } catch {
            // Ignored if document was destroyed mid-read
          }
        }
      })
      .catch(() => {
        // Ignored if previous PDFDocumentProxy was destroyed while switching files
      });

    return () => {
      cancelled = true;
      if (renderTask) renderTask.cancel();
    };
  }, [pdfDoc, pageNum, scale]);

  // Search across all pages
  useEffect(() => {
    if (!pdfDoc || !searchQuery.trim()) {
      onSearchMatches([]);
      return;
    }
    let cancelled = false;
    const q = searchQuery.trim().toLowerCase();
    (async () => {
      try {
        const matched: number[] = [];
        for (let i = 1; i <= pdfDoc.numPages; i++) {
          if (cancelled) return;
          const page = await pdfDoc.getPage(i);
          const tc = await page.getTextContent();
          const txt = tc.items
            .map((item) => ("str" in item ? item.str : ""))
            .join(" ")
            .toLowerCase();
          if (txt.includes(q)) matched.push(i);
        }
        if (!cancelled) onSearchMatches(matched);
      } catch {
        // Ignored if document was destroyed mid-search
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pdfDoc, searchQuery, onSearchMatches]);

  if (!bytes) {
    return (
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          color: "var(--text-muted)",
          gap: 8,
        }}
      >
        <p style={{ fontSize: 15, fontWeight: 600, margin: 0 }}>{t("Chưa mở file PDF nào", "No PDF file opened")}</p>
        <p style={{ fontSize: 13, margin: 0 }}>
          {t("Nhấn Mở PDF ở thanh công cụ hoặc dùng Công cụ PDF bên phải để tạo/ghép/tách PDF.", "Click Open PDF in the toolbar or use PDF Pro Tools on the right to create, merge, or split PDFs.")}
        </p>
      </div>
    );
  }

  return (
    <div style={{ flex: 1, minHeight: 0, display: "flex", overflow: "hidden" }}>
      {showThumbnails && numPages > 0 && (
        <aside
          style={{
            width: 140,
            borderRight: "1px solid var(--border)",
            background: "var(--bg-surface-2)",
            overflowY: "auto",
            padding: 8,
            display: "flex",
            flexDirection: "column",
            gap: 6,
            flexShrink: 0,
          }}
        >
          {Array.from({ length: numPages }, (_, idx) => idx + 1).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => onPageChange(n)}
              className="btn"
              style={{
                justifyContent: "center",
                background: n === pageNum ? "var(--bg-active)" : "var(--bg-surface)",
                borderColor: n === pageNum ? "var(--accent)" : "var(--border)",
                color: n === pageNum ? "var(--accent)" : "var(--text-primary)",
              }}
            >
              {t("Trang", "Page")} {n}
            </button>
          ))}
        </aside>
      )}

      <div
        style={{
          flex: 1,
          minHeight: 0,
          overflow: "auto",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          padding: 24,
          gap: 12,
        }}
      >
        <canvas
          ref={canvasRef}
          style={{
            background: "#fff",
            boxShadow: "var(--paper-shadow)",
            borderRadius: 4,
          }}
        />

        {pageText && (
          <div style={{ width: "min(760px, 100%)" }}>
            <button
              type="button"
              className="btn"
              onClick={() => setShowTextCopy((v) => !v)}
              style={{ fontSize: 12 }}
            >
              {showTextCopy ? "Ẩn văn bản trích xuất trang này" : "Xem / Sao chép chữ trang này"}
            </button>
            {showTextCopy && (
              <textarea
                readOnly
                value={pageText}
                className="input-field"
                style={{ width: "100%", height: 120, marginTop: 6, resize: "vertical" }}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
