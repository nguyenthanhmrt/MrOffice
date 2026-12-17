import React, { useEffect, useRef, useState } from "react";
import * as pdfjsLib from "pdfjs-dist";
import { message, save } from "@tauri-apps/plugin-dialog";
import {
  ChevronLeft,
  ChevronRight,
  Eraser,
  Highlighter,
  PenTool,
  Save,
  ShieldAlert,
  Type,
  Undo2,
  X,
} from "lucide-react";
import { PdfPageEdit, tauriApi } from "../../lib/tauriApi";
import { SignatureModal } from "../document/SignatureModal";
import { useT } from "../../lib/i18n";

type EditTool = "edit-text" | "add-text" | "whiteout" | "redact" | "highlight" | "signature";

interface StagedEdit {
  id: string;
  pageNum: number;
  tool: EditTool;
  x: number; // normalized 0..1
  y: number;
  w: number;
  h: number;
  text?: string;
  fontSize?: number;
  color?: string;
  bold?: boolean;
  whiteBg?: boolean;
  imageUrl?: string;
}

interface PdfDirectEditorModalProps {
  open: boolean;
  pdfPath: string | null;
  pdfBytes: Uint8Array | null;
  initialPage: number;
  onClose: () => void;
  onSaved: (newPath: string) => void;
}

function renderTextToPng(
  text: string,
  widthPx: number,
  heightPx: number,
  fontSizePx: number,
  color: string,
  bold: boolean,
  whiteBg: boolean
): string {
  const scale = 3; // 3x crisp HiDPI rasterization for Vietnamese diacritics
  const c = document.createElement("canvas");
  c.width = Math.max(24, Math.round(widthPx * scale));
  c.height = Math.max(16, Math.round(heightPx * scale));
  const ctx = c.getContext("2d");
  if (!ctx) return "";
  ctx.scale(scale, scale);

  if (whiteBg) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, widthPx, heightPx);
  }

  ctx.fillStyle = color;
  ctx.font = `${bold ? "bold " : ""}${fontSizePx}px 'Times New Roman', 'Segoe UI', Arial, sans-serif`;
  ctx.textBaseline = "top";

  const lines = text.split("\n");
  const lineH = fontSizePx * 1.25;
  lines.forEach((line, idx) => {
    ctx.fillText(line, 3, 2 + idx * lineH, Math.max(10, widthPx - 6));
  });
  return c.toDataURL("image/png");
}

export function PdfDirectEditorModal({
  open,
  pdfPath,
  pdfBytes,
  initialPage,
  onClose,
  onSaved,
}: PdfDirectEditorModalProps) {
  const t = useT();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pageNum, setPageNum] = useState(initialPage || 1);
  const [numPages, setNumPages] = useState(0);
  const [pageSize, setPageSize] = useState<{ w: number; h: number }>({ w: 595, h: 842 });

  const [tool, setTool] = useState<EditTool>("edit-text");
  const [textInput, setTextInput] = useState("Nội dung mới");
  const [fontSize, setFontSize] = useState(14);
  const [textColor, setTextColor] = useState("#111827");
  const [bold, setBold] = useState(false);

  const [pendingSigUrl, setPendingSigUrl] = useState<string | null>(null);
  const [sigModalOpen, setSigModalOpen] = useState(false);

  const [edits, setEdits] = useState<StagedEdit[]>([]);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [dragRect, setDragRect] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPageNum(initialPage || 1);
    setEdits([]);
    setDragRect(null);
  }, [open, initialPage]);

  useEffect(() => {
    if (!open || !pdfBytes) return;
    let cancelled = false;
    const task = pdfjsLib.getDocument({ data: pdfBytes.slice() });
    task.promise
      .then((doc) => {
        if (cancelled) {
          doc.destroy();
          return;
        }
        setPdfDoc(doc);
        setNumPages(doc.numPages);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      task.destroy();
    };
  }, [open, pdfBytes]);

  useEffect(() => {
    if (!open || !pdfDoc || !canvasRef.current) return;
    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;

    pdfDoc
      .getPage(pageNum)
      .then(async (page) => {
        if (cancelled || !canvasRef.current) return;
        const vp = page.getViewport({ scale: 1.35 });
        const canvas = canvasRef.current;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        canvas.width = Math.round(vp.width);
        canvas.height = Math.round(vp.height);
        setPageSize({ w: canvas.width, h: canvas.height });
        renderTask = page.render({ canvasContext: ctx, viewport: vp });
        try {
          await renderTask.promise;
        } catch {}
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      if (renderTask) renderTask.cancel();
    };
  }, [open, pdfDoc, pageNum]);

  if (!open || !pdfPath) return null;

  const getNormPoint = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (tool === "signature" && !pendingSigUrl) {
      setSigModalOpen(true);
      return;
    }
    const pt = getNormPoint(e);
    setDragStart(pt);
    setDragRect({ x: pt.x, y: pt.y, w: 0, h: 0 });
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!dragStart) return;
    const pt = getNormPoint(e);
    setDragRect({
      x: Math.min(dragStart.x, pt.x),
      y: Math.min(dragStart.y, pt.y),
      w: Math.abs(pt.x - dragStart.x),
      h: Math.abs(pt.y - dragStart.y),
    });
  };

  const handleMouseUp = () => {
    if (!dragStart) return;
    const start = dragStart;
    const box = dragRect;
    setDragStart(null);
    setDragRect(null);

    const w = box && box.w > 0.015 ? box.w : tool === "signature" ? 0.22 : 0.28;
    const h = box && box.h > 0.012 ? box.h : tool === "signature" ? 0.09 : 0.04;
    const x = box && box.w > 0.015 ? box.x : start.x;
    const y = box && box.h > 0.012 ? box.y : start.y;

    if (tool === "edit-text" || tool === "add-text") {
      if (!textInput.trim()) return;
      const whiteBg = tool === "edit-text";
      const imgUrl = renderTextToPng(
        textInput,
        Math.max(60, w * pageSize.w),
        Math.max(24, h * pageSize.h),
        fontSize,
        textColor,
        bold,
        whiteBg
      );
      setEdits((prev) => [
        ...prev,
        {
          id: `ed-${Date.now()}`,
          pageNum,
          tool,
          x,
          y,
          w,
          h,
          text: textInput,
          fontSize,
          color: textColor,
          bold,
          whiteBg,
          imageUrl: imgUrl,
        },
      ]);
      return;
    }

    if (tool === "signature") {
      if (!pendingSigUrl) return;
      setEdits((prev) => [
        ...prev,
        {
          id: `ed-${Date.now()}`,
          pageNum,
          tool,
          x,
          y,
          w,
          h,
          imageUrl: pendingSigUrl,
        },
      ]);
      return;
    }

    setEdits((prev) => [
      ...prev,
      {
        id: `ed-${Date.now()}`,
        pageNum,
        tool,
        x,
        y,
        w,
        h,
      },
    ]);
  };

  const handleSaveEditedPdf = async () => {
    if (edits.length === 0) {
      await message("Chưa có chỉnh sửa nào trên trang PDF. Hãy kéo chuột trên trang để sửa chữ, che mờ hoặc ký tên.", {
        title: "Chưa có thay đổi",
      });
      return;
    }
    const out = await save({
      defaultPath: "pdf-da-chinh-sua.pdf",
      filters: [{ name: "PDF", extensions: ["pdf"] }],
    });
    if (!out) return;

    const payload: PdfPageEdit[] = edits.map((e) => ({
      page_num: e.pageNum,
      kind:
        e.tool === "whiteout"
          ? "whiteout"
          : e.tool === "redact"
          ? "redact"
          : e.tool === "highlight"
          ? "highlight"
          : "image",
      x_norm: e.x,
      y_norm: e.y,
      w_norm: e.w,
      h_norm: e.h,
      image_data_url: e.imageUrl ?? null,
    }));

    setSaving(true);
    try {
      const info = await tauriApi.pdfApplyEdits(pdfPath, payload, out);
      await message(`Đã lưu ${edits.length} chỉnh sửa vào file PDF mới:\n${info.path}`, {
        title: "Chỉnh sửa PDF thành công",
      });
      onSaved(info.path);
      onClose();
    } catch (err) {
      await message(String(err), { title: "Lỗi lưu PDF chỉnh sửa", kind: "error" });
    } finally {
      setSaving(false);
    }
  };

  const pageEdits = edits.filter((e) => e.pageNum === pageNum);

  return (
    <div className="modal-backdrop no-print" onClick={onClose}>
      <div
        className="modal-card"
        style={{ width: "min(1080px, 96vw)", height: "min(780px, 94vh)", display: "flex", flexDirection: "column" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <Type size={15} color="var(--accent)" /> {t("Chỉnh sửa trực tiếp trên PDF (Edit Text / Redact / Ký tên)", "Direct PDF Editor (Edit Text / Redact / Sign)")}
          </span>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <button
              type="button"
              className="btn btn-icon"
              disabled={pageNum <= 1}
              onClick={() => setPageNum((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft size={14} />
            </button>
            <span style={{ fontSize: 12 }}>
              Trang {pageNum} / {numPages}
            </span>
            <button
              type="button"
              className="btn btn-icon"
              disabled={pageNum >= numPages}
              onClick={() => setPageNum((p) => Math.min(numPages, p + 1))}
            >
              <ChevronRight size={14} />
            </button>
            <button type="button" className="btn btn-icon" onClick={onClose}>
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Tool bar */}
        <div
          style={{
            padding: "8px 14px",
            borderBottom: "1px solid var(--border)",
            background: "var(--bg-surface-2)",
            display: "flex",
            flexWrap: "wrap",
            gap: 6,
            alignItems: "center",
          }}
        >
          <button
            type="button"
            className={`btn ${tool === "edit-text" ? "btn-primary" : ""}`}
            style={{ fontSize: 12, padding: "4px 8px" }}
            onClick={() => setTool("edit-text")}
            title="Kéo che chữ cũ bằng nền trắng và ghi đè chữ Tiếng Việt mới"
          >
            <Type size={13} /> {t("Sửa chữ (Đè trắng)", "Edit Text (Whiteout)")}
          </button>
          <button
            type="button"
            className={`btn ${tool === "add-text" ? "btn-primary" : ""}`}
            style={{ fontSize: 12, padding: "4px 8px" }}
            onClick={() => setTool("add-text")}
          >
            {t("+ Chèn chữ mới", "+ Add Text")}
          </button>
          <button
            type="button"
            className={`btn ${tool === "whiteout" ? "btn-primary" : ""}`}
            style={{ fontSize: 12, padding: "4px 8px" }}
            onClick={() => setTool("whiteout")}
          >
            <Eraser size={13} /> {t("Tẩy trắng", "Whiteout")}
          </button>
          <button
            type="button"
            className={`btn ${tool === "redact" ? "btn-primary" : ""}`}
            style={{ fontSize: 12, padding: "4px 8px" }}
            onClick={() => setTool("redact")}
          >
            <ShieldAlert size={13} /> {t("Che đen (Redact)", "Redact")}
          </button>
          <button
            type="button"
            className={`btn ${tool === "highlight" ? "btn-primary" : ""}`}
            style={{ fontSize: 12, padding: "4px 8px" }}
            onClick={() => setTool("highlight")}
          >
            <Highlighter size={13} /> {t("Đóng khung vàng", "Highlight Box")}
          </button>
          <button
            type="button"
            className={`btn ${tool === "signature" ? "btn-primary" : ""}`}
            style={{ fontSize: 12, padding: "4px 8px" }}
            onClick={() => {
              setTool("signature");
              setSigModalOpen(true);
            }}
          >
            <PenTool size={13} /> {t("Ký tên / Đóng dấu", "Sign / Stamp")}
          </button>

          <button
            type="button"
            className="btn"
            style={{ fontSize: 12, padding: "4px 8px", marginLeft: "auto" }}
            disabled={edits.length === 0}
            onClick={() => setEdits((prev) => prev.slice(0, -1))}
          >
            <Undo2 size={13} /> {t("Hoàn tác", "Undo")} ({edits.length})
          </button>
        </div>

        {/* Text input sub-bar */}
        {(tool === "edit-text" || tool === "add-text") && (
          <div
            style={{
              padding: "6px 14px",
              borderBottom: "1px solid var(--border)",
              display: "flex",
              flexWrap: "wrap",
              gap: 8,
              alignItems: "center",
              fontSize: 12,
            }}
          >
            <input
              className="input-field"
              style={{ flex: 1, minWidth: 220, fontSize: 12.5 }}
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder="Nhập nội dung Tiếng Việt muốn ghi lên trang PDF, sau đó kéo/click trên trang..."
            />
            <label style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
              Cỡ:
              <input
                type="number"
                className="input-field"
                style={{ width: 56, fontSize: 12 }}
                min={8}
                max={48}
                value={fontSize}
                onChange={(e) => setFontSize(Number(e.target.value) || 14)}
              />
            </label>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
              <input type="checkbox" checked={bold} onChange={(e) => setBold(e.target.checked)} /> Đậm
            </label>
            {["#111827", "#1e3a8a", "#dc2626"].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setTextColor(c)}
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: "50%",
                  background: c,
                  border: textColor === c ? "2px solid var(--accent)" : "1px solid #cbd5e1",
                  cursor: "pointer",
                }}
              />
            ))}
          </div>
        )}

        {/* PDF Canvas with live overlay */}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            overflow: "auto",
            background: "#334155",
            display: "flex",
            justifyContent: "center",
            padding: 18,
          }}
        >
          <div
            style={{ position: "relative", display: "inline-block", height: "fit-content", cursor: "crosshair", userSelect: "none" }}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
          >
            <canvas ref={canvasRef} style={{ display: "block", boxShadow: "0 10px 30px rgba(0,0,0,0.45)" }} />

            {/* Live staged edits */}
            {pageEdits.map((ed) => (
              <div
                key={ed.id}
                style={{
                  position: "absolute",
                  left: `${ed.x * 100}%`,
                  top: `${ed.y * 100}%`,
                  width: `${ed.w * 100}%`,
                  height: `${ed.h * 100}%`,
                  pointerEvents: "none",
                  background:
                    ed.tool === "whiteout"
                      ? "#ffffff"
                      : ed.tool === "redact"
                      ? "#0f172a"
                      : "transparent",
                  border:
                    ed.tool === "highlight"
                      ? "2px solid #eab308"
                      : "1px dashed rgba(37,99,235,0.65)",
                }}
              >
                {ed.imageUrl && (
                  <img src={ed.imageUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "fill", display: "block" }} />
                )}
              </div>
            ))}

            {/* Active drag box */}
            {dragRect && dragRect.w > 0.004 && (
              <div
                style={{
                  position: "absolute",
                  left: `${dragRect.x * 100}%`,
                  top: `${dragRect.y * 100}%`,
                  width: `${dragRect.w * 100}%`,
                  height: `${dragRect.h * 100}%`,
                  border: "2px dashed #2563eb",
                  background: "rgba(37,99,235,0.16)",
                  pointerEvents: "none",
                }}
              />
            )}
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            padding: "10px 14px",
            borderTop: "1px solid var(--border)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
            Mẹo: Kéo chuột trên trang PDF để đặt vùng sửa chữ, che đen hoặc ký tên. Có thể chuyển trang và sửa nhiều trang cùng lúc!
          </span>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="btn" onClick={onClose}>
              {t("Đóng", "Close")}
            </button>
            <button type="button" className="btn btn-primary" disabled={saving || edits.length === 0} onClick={handleSaveEditedPdf}>
              <Save size={14} /> {saving ? t("Đang ghi PDF...", "Saving PDF...") : `${t("Lưu PDF", "Save PDF")} (${edits.length})`}
            </button>
          </div>
        </div>
      </div>

      <SignatureModal
        open={sigModalOpen}
        onClose={() => setSigModalOpen(false)}
        onInsert={(dataUrl) => {
          setPendingSigUrl(dataUrl);
          setTool("signature");
        }}
      />
    </div>
  );
}
