import React, { useEffect, useRef, useState } from "react";
import * as pdfjsLib from "pdfjs-dist";
import { message, save } from "@tauri-apps/plugin-dialog";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  ChevronLeft,
  ChevronRight,
  Eraser,
  Highlighter,
  Italic,
  PenTool,
  Save,
  ShieldAlert,
  Trash2,
  Type,
  Underline,
  Undo2,
  X,
} from "lucide-react";
import { PdfPageEdit, tauriApi } from "../../lib/tauriApi";
import { SignatureModal } from "../document/SignatureModal";
import { useT } from "../../lib/i18n";

type EditTool = "edit-text" | "add-text" | "whiteout" | "redact" | "highlight" | "signature";

interface DetectedTextBox {
  id: string;
  text: string;
  x: number; // normalized 0..1
  y: number;
  w: number;
  h: number;
  fontSizePx: number;
}

interface StagedEdit {
  id: string;
  pageNum: number;
  tool: EditTool;
  x: number;
  y: number;
  w: number;
  h: number;
  text?: string;
  fontFamily?: string;
  fontSize?: number;
  color?: string;
  bgColor?: string | null; // null = transparent
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  align?: "left" | "center" | "right";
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

const PDF_FONTS = [
  "Times New Roman",
  "Arial",
  "Segoe UI",
  "Calibri",
  "Georgia",
  "Tahoma",
  "Cambria",
  "Courier New",
];

function renderStyledTextToPng(
  text: string,
  widthPx: number,
  heightPx: number,
  fontFamily: string,
  fontSizePx: number,
  color: string,
  bgColor: string | null,
  bold: boolean,
  italic: boolean,
  underline: boolean,
  align: "left" | "center" | "right"
): string {
  const scale = 3; // 3x HiDPI crisp Vietnamese text
  const w = Math.max(24, Math.round(widthPx));
  const h = Math.max(16, Math.round(heightPx));
  const c = document.createElement("canvas");
  c.width = w * scale;
  c.height = h * scale;
  const ctx = c.getContext("2d");
  if (!ctx) return "";
  ctx.scale(scale, scale);

  if (bgColor) {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, w, h);
  }

  ctx.fillStyle = color;
  ctx.font = `${italic ? "italic " : ""}${bold ? "bold " : ""}${fontSizePx}px '${fontFamily}', 'Segoe UI', Arial, sans-serif`;
  ctx.textBaseline = "top";
  ctx.textAlign = align;

  const lines = text.split("\n");
  const lineH = fontSizePx * 1.24;
  const anchorX = align === "center" ? w / 2 : align === "right" ? w - 4 : 4;

  lines.forEach((line, idx) => {
    const y = 2 + idx * lineH;
    ctx.fillText(line, anchorX, y, Math.max(10, w - 8));
    if (underline && line.trim()) {
      const m = ctx.measureText(line);
      const textW = Math.min(m.width, Math.max(10, w - 8));
      const startX =
        align === "center" ? anchorX - textW / 2 : align === "right" ? anchorX - textW : anchorX;
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1, fontSizePx * 0.07);
      ctx.beginPath();
      ctx.moveTo(startX, y + fontSizePx * 1.04);
      ctx.lineTo(startX + textW, y + fontSizePx * 1.04);
      ctx.stroke();
    }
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
  const [detectedLines, setDetectedLines] = useState<DetectedTextBox[]>([]);

  const [tool, setTool] = useState<EditTool>("edit-text");
  const [textInput, setTextInput] = useState("Nội dung mới");
  const [fontFamily, setFontFamily] = useState("Times New Roman");
  const [fontSize, setFontSize] = useState(14);
  const [textColor, setTextColor] = useState("#111827");
  const [bgColor, setBgColor] = useState<string | null>("#ffffff");
  const [bold, setBold] = useState(false);
  const [italic, setItalic] = useState(false);
  const [underline, setUnderline] = useState(false);
  const [align, setAlign] = useState<"left" | "center" | "right">("left");

  const [pendingSigUrl, setPendingSigUrl] = useState<string | null>(null);
  const [sigModalOpen, setSigModalOpen] = useState(false);

  const [edits, setEdits] = useState<StagedEdit[]>([]);
  const [selectedEditId, setSelectedEditId] = useState<string | null>(null);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [dragRect, setDragRect] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [movingEdit, setMovingEdit] = useState<{ id: string; dx: number; dy: number } | null>(null);
  const [saving, setSaving] = useState(false);

  const selectedEdit = edits.find((e) => e.id === selectedEditId) ?? null;

  useEffect(() => {
    if (!open) return;
    setPageNum(initialPage || 1);
    setEdits([]);
    setSelectedEditId(null);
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

  // Render active PDF page + extract clickable native PDF text boxes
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

        if (cancelled) return;
        try {
          const tc = await page.getTextContent();
          const boxes: DetectedTextBox[] = [];
          tc.items.forEach((rawItem, idx) => {
            if (!("str" in rawItem) || !rawItem.str.trim()) return;
            const tx = pdfjsLib.Util.transform(vp.transform, rawItem.transform);
            const hPx = Math.max(10, Math.hypot(tx[2], tx[3]));
            const wPx = Math.max(16, (rawItem.width || 20) * vp.scale);
            const xPx = tx[4];
            const yPx = tx[5] - hPx;
            boxes.push({
              id: `txt-${pageNum}-${idx}`,
              text: rawItem.str,
              x: Math.max(0, Math.min(0.98, xPx / vp.width)),
              y: Math.max(0, Math.min(0.98, yPx / vp.height)),
              w: Math.max(0.03, Math.min(1 - xPx / vp.width, (wPx + 8) / vp.width)),
              h: Math.max(0.018, Math.min(0.2, (hPx + 5) / vp.height)),
              fontSizePx: Math.max(9, Math.min(42, Math.round(hPx * 0.92))),
            });
          });
          if (!cancelled) setDetectedLines(boxes);
        } catch {
          if (!cancelled) setDetectedLines([]);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      if (renderTask) renderTask.cancel();
    };
  }, [open, pdfDoc, pageNum]);

  if (!open || !pdfPath) return null;

  const updateSelectedTextEdit = (patch: Partial<StagedEdit>) => {
    if (!selectedEditId) return;
    setEdits((prev) =>
      prev.map((ed) => {
        if (ed.id !== selectedEditId) return ed;
        const next: StagedEdit = { ...ed, ...patch };
        if (next.tool === "edit-text" || next.tool === "add-text") {
          next.imageUrl = renderStyledTextToPng(
            next.text ?? "",
            Math.max(40, next.w * pageSize.w),
            Math.max(20, next.h * pageSize.h),
            next.fontFamily || "Times New Roman",
            next.fontSize || 14,
            next.color || "#111827",
            next.bgColor === undefined ? "#ffffff" : next.bgColor,
            Boolean(next.bold),
            Boolean(next.italic),
            Boolean(next.underline),
            next.align || "left"
          );
        }
        return next;
      })
    );
  };

  const selectExistingEdit = (ed: StagedEdit) => {
    setSelectedEditId(ed.id);
    if (ed.tool === "edit-text" || ed.tool === "add-text") {
      setTextInput(ed.text ?? "");
      setFontFamily(ed.fontFamily || "Times New Roman");
      setFontSize(ed.fontSize || 14);
      setTextColor(ed.color || "#111827");
      setBgColor(ed.bgColor === undefined ? "#ffffff" : ed.bgColor);
      setBold(Boolean(ed.bold));
      setItalic(Boolean(ed.italic));
      setUnderline(Boolean(ed.underline));
      setAlign(ed.align || "left");
    }
  };

  const handleClickDetectedText = (box: DetectedTextBox, e: React.MouseEvent) => {
    if (tool !== "edit-text") return;
    e.stopPropagation();
    const effectiveBg = bgColor ?? "#ffffff";
    const imgUrl = renderStyledTextToPng(
      box.text,
      Math.max(40, box.w * pageSize.w),
      Math.max(20, box.h * pageSize.h),
      fontFamily,
      box.fontSizePx,
      textColor,
      effectiveBg,
      bold,
      italic,
      underline,
      align
    );
    const created: StagedEdit = {
      id: `ed-${Date.now()}`,
      pageNum,
      tool: "edit-text",
      x: box.x,
      y: box.y,
      w: box.w,
      h: box.h,
      text: box.text,
      fontFamily,
      fontSize: box.fontSizePx,
      color: textColor,
      bgColor: effectiveBg,
      bold,
      italic,
      underline,
      align,
      imageUrl: imgUrl,
    };
    setEdits((prev) => [...prev, created]);
    selectExistingEdit(created);
  };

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
    setSelectedEditId(null);
    const pt = getNormPoint(e);
    setDragStart(pt);
    setDragRect({ x: pt.x, y: pt.y, w: 0, h: 0 });
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (movingEdit) {
      const pt = getNormPoint(e);
      setEdits((prev) =>
        prev.map((ed) =>
          ed.id === movingEdit.id
            ? {
                ...ed,
                x: Math.max(0, Math.min(1 - ed.w, pt.x - movingEdit.dx)),
                y: Math.max(0, Math.min(1 - ed.h, pt.y - movingEdit.dy)),
              }
            : ed
        )
      );
      return;
    }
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
    if (movingEdit) {
      setMovingEdit(null);
      return;
    }
    if (!dragStart) return;
    const start = dragStart;
    const box = dragRect;
    setDragStart(null);
    setDragRect(null);

    const w = box && box.w > 0.015 ? box.w : tool === "signature" ? 0.22 : 0.3;
    const h = box && box.h > 0.012 ? box.h : tool === "signature" ? 0.09 : 0.04;
    const x = box && box.w > 0.015 ? box.x : start.x;
    const y = box && box.h > 0.012 ? box.y : start.y;

    if (tool === "edit-text" || tool === "add-text") {
      if (!textInput.trim()) return;
      const effectiveBg = tool === "edit-text" ? bgColor ?? "#ffffff" : bgColor;
      const imgUrl = renderStyledTextToPng(
        textInput,
        Math.max(60, w * pageSize.w),
        Math.max(24, h * pageSize.h),
        fontFamily,
        fontSize,
        textColor,
        effectiveBg,
        bold,
        italic,
        underline,
        align
      );
      const created: StagedEdit = {
        id: `ed-${Date.now()}`,
        pageNum,
        tool,
        x,
        y,
        w,
        h,
        text: textInput,
        fontFamily,
        fontSize,
        color: textColor,
        bgColor: effectiveBg,
        bold,
        italic,
        underline,
        align,
        imageUrl: imgUrl,
      };
      setEdits((prev) => [...prev, created]);
      setSelectedEditId(created.id);
      return;
    }

    if (tool === "signature") {
      if (!pendingSigUrl) return;
      const created: StagedEdit = {
        id: `ed-${Date.now()}`,
        pageNum,
        tool,
        x,
        y,
        w,
        h,
        imageUrl: pendingSigUrl,
      };
      setEdits((prev) => [...prev, created]);
      setSelectedEditId(created.id);
      return;
    }

    const created: StagedEdit = {
      id: `ed-${Date.now()}`,
      pageNum,
      tool,
      x,
      y,
      w,
      h,
    };
    setEdits((prev) => [...prev, created]);
    setSelectedEditId(created.id);
  };

  const handleSaveEditedPdf = async () => {
    if (edits.length === 0) {
      await message(
        t(
          "Chưa có chỉnh sửa nào trên trang PDF. Hãy click vào chữ trên trang hoặc kéo chuột để thêm/sửa.",
          "No edits staged yet. Click any text on the PDF or drag to add/edit."
        ),
        { title: t("Chưa có thay đổi", "No changes") }
      );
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
      await message(
        t(`Đã lưu ${edits.length} chỉnh sửa vào file PDF mới:\n${info.path}`, `Saved ${edits.length} edits to new PDF:\n${info.path}`),
        { title: t("Chỉnh sửa PDF thành công", "PDF Saved") }
      );
      onSaved(info.path);
      onClose();
    } catch (err) {
      await message(String(err), { title: t("Lỗi lưu PDF chỉnh sửa", "Error saving PDF"), kind: "error" });
    } finally {
      setSaving(false);
    }
  };

  const pageEdits = edits.filter((e) => e.pageNum === pageNum);

  return (
    <div className="modal-backdrop no-print" onClick={onClose}>
      <div
        className="modal-card"
        style={{ width: "min(1120px, 96vw)", height: "min(800px, 94vh)", display: "flex", flexDirection: "column" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <Type size={15} color="var(--accent)" /> {t("Chỉnh sửa trực tiếp trên PDF (Font / Chữ / Màu / Ký tên)", "Direct PDF Editor (Font / Text / Color / Sign)")}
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
              {t("Trang", "Page")} {pageNum} / {numPages}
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

        {/* Row 1: Tool bar */}
        <div
          style={{
            padding: "7px 14px",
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
            onClick={() => {
              setTool("edit-text");
              if (!bgColor) setBgColor("#ffffff");
            }}
          >
            <Type size={13} /> {t("Click sửa chữ trực tiếp", "Click-to-Edit Text")}
          </button>
          <button
            type="button"
            className={`btn ${tool === "add-text" ? "btn-primary" : ""}`}
            style={{ fontSize: 12, padding: "4px 8px" }}
            onClick={() => {
              setTool("add-text");
              setBgColor(null);
            }}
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
            <ShieldAlert size={13} /> {t("Che đen", "Redact")}
          </button>
          <button
            type="button"
            className={`btn ${tool === "highlight" ? "btn-primary" : ""}`}
            style={{ fontSize: 12, padding: "4px 8px" }}
            onClick={() => setTool("highlight")}
          >
            <Highlighter size={13} /> {t("Khung vàng", "Highlight")}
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

          {selectedEdit && (
            <button
              type="button"
              className="btn"
              style={{ fontSize: 12, padding: "4px 8px", color: "var(--danger)" }}
              onClick={() => {
                setEdits((prev) => prev.filter((x) => x.id !== selectedEdit.id));
                setSelectedEditId(null);
              }}
            >
              <Trash2 size={13} /> {t("Xóa ô đang chọn", "Delete Selected")}
            </button>
          )}

          <button
            type="button"
            className="btn"
            style={{ fontSize: 12, padding: "4px 8px", marginLeft: "auto" }}
            disabled={edits.length === 0}
            onClick={() => {
              setEdits((prev) => prev.slice(0, -1));
              setSelectedEditId(null);
            }}
          >
            <Undo2 size={13} /> {t("Hoàn tác", "Undo")} ({edits.length})
          </button>
        </div>

        {/* Row 2: Full Font / Text / Color / Background Styling Bar */}
        {(tool === "edit-text" || tool === "add-text" || (selectedEdit && (selectedEdit.tool === "edit-text" || selectedEdit.tool === "add-text"))) && (
          <div
            style={{
              padding: "7px 14px",
              borderBottom: "1px solid var(--border)",
              display: "flex",
              flexWrap: "wrap",
              gap: 6,
              alignItems: "center",
              fontSize: 12,
              background: "var(--bg-surface)",
            }}
          >
            <input
              className="input-field"
              style={{ flex: 1, minWidth: 200, fontSize: 12.5, height: 29 }}
              value={textInput}
              onChange={(e) => {
                setTextInput(e.target.value);
                updateSelectedTextEdit({ text: e.target.value });
              }}
              placeholder={t("Nhập chữ sửa / chèn (hỗ trợ Tiếng Việt có dấu)...", "Type text to edit or insert...")}
            />

            <select
              className="input-field"
              style={{ height: 29, padding: "2px 6px", fontSize: 12, width: 132 }}
              value={fontFamily}
              onChange={(e) => {
                setFontFamily(e.target.value);
                updateSelectedTextEdit({ fontFamily: e.target.value });
              }}
              title="Font"
            >
              {PDF_FONTS.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>

            <input
              type="number"
              className="input-field"
              style={{ width: 54, height: 29, fontSize: 12, padding: "2px 5px" }}
              min={8}
              max={72}
              value={fontSize}
              onChange={(e) => {
                const sz = Math.max(8, Math.min(72, Number(e.target.value) || 14));
                setFontSize(sz);
                updateSelectedTextEdit({ fontSize: sz });
              }}
              title={t("Cỡ chữ", "Font size")}
            />

            <button
              type="button"
              className={`btn btn-icon ${bold ? "active" : ""}`}
              style={{ width: 28, height: 28, padding: 3 }}
              onClick={() => {
                const next = !bold;
                setBold(next);
                updateSelectedTextEdit({ bold: next });
              }}
              title="Bold"
            >
              <Bold size={13} />
            </button>
            <button
              type="button"
              className={`btn btn-icon ${italic ? "active" : ""}`}
              style={{ width: 28, height: 28, padding: 3 }}
              onClick={() => {
                const next = !italic;
                setItalic(next);
                updateSelectedTextEdit({ italic: next });
              }}
              title="Italic"
            >
              <Italic size={13} />
            </button>
            <button
              type="button"
              className={`btn btn-icon ${underline ? "active" : ""}`}
              style={{ width: 28, height: 28, padding: 3 }}
              onClick={() => {
                const next = !underline;
                setUnderline(next);
                updateSelectedTextEdit({ underline: next });
              }}
              title="Underline"
            >
              <Underline size={13} />
            </button>

            <button
              type="button"
              className={`btn btn-icon ${align === "left" ? "active" : ""}`}
              style={{ width: 28, height: 28, padding: 3 }}
              onClick={() => {
                setAlign("left");
                updateSelectedTextEdit({ align: "left" });
              }}
            >
              <AlignLeft size={13} />
            </button>
            <button
              type="button"
              className={`btn btn-icon ${align === "center" ? "active" : ""}`}
              style={{ width: 28, height: 28, padding: 3 }}
              onClick={() => {
                setAlign("center");
                updateSelectedTextEdit({ align: "center" });
              }}
            >
              <AlignCenter size={13} />
            </button>
            <button
              type="button"
              className={`btn btn-icon ${align === "right" ? "active" : ""}`}
              style={{ width: 28, height: 28, padding: 3 }}
              onClick={() => {
                setAlign("right");
                updateSelectedTextEdit({ align: "right" });
              }}
            >
              <AlignRight size={13} />
            </button>

            {/* Text color quick picks + color picker */}
            <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>{t("Chữ:", "Text:")}</span>
            {["#111827", "#1e3a8a", "#dc2626", "#15803d"].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setTextColor(c);
                  updateSelectedTextEdit({ color: c });
                }}
                style={{
                  width: 18,
                  height: 18,
                  borderRadius: "50%",
                  background: c,
                  border: textColor === c ? "2px solid var(--accent)" : "1px solid #cbd5e1",
                  cursor: "pointer",
                }}
              />
            ))}
            <input
              type="color"
              value={textColor}
              onChange={(e) => {
                setTextColor(e.target.value);
                updateSelectedTextEdit({ color: e.target.value });
              }}
              style={{ width: 24, height: 24, padding: 0, border: "1px solid var(--border)", borderRadius: 4, cursor: "pointer" }}
              title={t("Chọn màu chữ tự do", "Pick custom text color")}
            />

            {/* Background fill toggle + color picker */}
            <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>{t("Nền:", "BG:")}</span>
            <button
              type="button"
              className={`btn ${bgColor === null ? "btn-primary" : ""}`}
              style={{ fontSize: 11, padding: "2px 6px", height: 26 }}
              onClick={() => {
                setBgColor(null);
                updateSelectedTextEdit({ bgColor: null });
              }}
            >
              {t("Trong suốt", "Transparent")}
            </button>
            <input
              type="color"
              value={bgColor || "#ffffff"}
              onChange={(e) => {
                setBgColor(e.target.value);
                updateSelectedTextEdit({ bgColor: e.target.value });
              }}
              style={{ width: 24, height: 24, padding: 0, border: "1px solid var(--border)", borderRadius: 4, cursor: "pointer" }}
              title={t("Chọn màu nền che chữ cũ (mặc định trắng)", "Pick cover background color")}
            />
          </div>
        )}

        {/* PDF Canvas with clickable native text layer + live draggable edits */}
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

            {/* Clickable native PDF text boxes when in edit-text mode */}
            {tool === "edit-text" &&
              detectedLines.map((box) => (
                <div
                  key={box.id}
                  onMouseDown={(e) => handleClickDetectedText(box, e)}
                  title={`${t("Click để sửa:", "Click to edit:")} ${box.text}`}
                  style={{
                    position: "absolute",
                    left: `${box.x * 100}%`,
                    top: `${box.y * 100}%`,
                    width: `${box.w * 100}%`,
                    height: `${box.h * 100}%`,
                    border: "1px dashed rgba(37, 99, 235, 0.25)",
                    background: "rgba(37, 99, 235, 0.04)",
                    cursor: "text",
                  }}
                />
              ))}

            {/* Live staged edits (clickable & draggable!) */}
            {pageEdits.map((ed) => {
              const isSel = ed.id === selectedEditId;
              return (
                <div
                  key={ed.id}
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    selectExistingEdit(ed);
                    const rect = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect();
                    const px = (e.clientX - rect.left) / rect.width;
                    const py = (e.clientY - rect.top) / rect.height;
                    setMovingEdit({ id: ed.id, dx: px - ed.x, dy: py - ed.y });
                  }}
                  style={{
                    position: "absolute",
                    left: `${ed.x * 100}%`,
                    top: `${ed.y * 100}%`,
                    width: `${ed.w * 100}%`,
                    height: `${ed.h * 100}%`,
                    cursor: "move",
                    background:
                      ed.tool === "whiteout"
                        ? "#ffffff"
                        : ed.tool === "redact"
                        ? "#0f172a"
                        : ed.tool === "highlight"
                        ? "rgba(250, 204, 21, 0.35)"
                        : "transparent",
                    border: isSel
                      ? "2px solid #2563eb"
                      : ed.tool === "highlight"
                      ? "2px solid #eab308"
                      : "1px dashed rgba(37,99,235,0.55)",
                    boxShadow: isSel ? "0 0 0 2px rgba(37,99,235,0.22)" : "none",
                  }}
                >
                  {ed.imageUrl && (
                    <img
                      src={ed.imageUrl}
                      alt=""
                      draggable={false}
                      style={{ width: "100%", height: "100%", objectFit: "fill", display: "block", pointerEvents: "none" }}
                    />
                  )}
                </div>
              );
            })}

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
            {t(
              "Mẹo: Bấm thẳng vào bất kỳ dòng chữ nào trên trang PDF để sửa ngay nội dung, font, cỡ chữ, màu sắc — kéo ô để di chuyển vị trí!",
              "Tip: Click any text line on the PDF to edit text, font, size, and color directly — drag boxes to reposition!"
            )}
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
