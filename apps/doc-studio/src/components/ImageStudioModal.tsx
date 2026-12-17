import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  Crop,
  Eraser,
  FlipHorizontal2,
  FlipVertical2,
  Hash,
  RotateCw,
  ShieldAlert,
  Square,
  Undo2,
  Wand2,
  X,
} from "lucide-react";
import { useT } from "../lib/i18n";

type AspectPreset = "free" | "1:1" | "4:3" | "16:9" | "3:4" | "3x4" | "4x6" | "circle";
type StudioTool = "crop" | "mosaic" | "rect" | "step";

interface RectBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface ImageStudioModalProps {
  open: boolean;
  imageSrc: string;
  title?: string;
  onClose: () => void;
  onApply: (nextDataUrl: string) => void;
}

const ASPECT_RATIO_MAP: Record<AspectPreset, number | null> = {
  free: null,
  "1:1": 1,
  "4:3": 4 / 3,
  "16:9": 16 / 9,
  "3:4": 3 / 4,
  "3x4": 3 / 4,
  "4x6": 4 / 6,
  circle: 1,
};

/** Remove near-white background pixels on an ImageData buffer in-place. */
export function removeWhiteBackground(imgData: ImageData, threshold: number): ImageData {
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const minC = Math.min(r, g, b);
    const maxC = Math.max(r, g, b);
    const sat = maxC - minC;
    if (minC >= threshold && sat < 35) {
      d[i + 3] = 0;
    } else if (minC >= threshold - 22 && sat < 30) {
      // Soft anti-aliased edge
      const ratio = (threshold - minC) / 22;
      d[i + 3] = Math.round(d[i + 3] * Math.max(0, Math.min(1, ratio)));
    }
  }
  return imgData;
}

/** Auto-trim transparent borders around a canvas and return PNG data URL. */
export function trimTransparentCanvas(canvas: HTMLCanvasElement, padding = 6): string {
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas.toDataURL("image/png");
  const { width, height } = canvas;
  const data = ctx.getImageData(0, 0, width, height).data;
  let top = height;
  let bottom = 0;
  let left = width;
  let right = 0;
  let found = false;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 12) {
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
        found = true;
      }
    }
  }
  if (!found) return canvas.toDataURL("image/png");

  const x0 = Math.max(0, left - padding);
  const y0 = Math.max(0, top - padding);
  const w = Math.min(width - x0, right - left + 1 + padding * 2);
  const h = Math.min(height - y0, bottom - top + 1 + padding * 2);

  const out = document.createElement("canvas");
  out.width = Math.max(1, w);
  out.height = Math.max(1, h);
  out.getContext("2d")?.drawImage(canvas, x0, y0, w, h, 0, 0, w, h);
  return out.toDataURL("image/png");
}

export function ImageStudioModal({
  open,
  imageSrc,
  title = "Cắt & Chỉnh sửa ảnh nâng cao",
  onClose,
  onApply,
}: ImageStudioModalProps) {
  const t = useT();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const [tool, setTool] = useState<StudioTool>("crop");
  const [aspect, setAspect] = useState<AspectPreset>("free");
  const [whiteThreshold, setWhiteThreshold] = useState(225);
  const [stepCounter, setStepCounter] = useState(1);

  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [selection, setSelection] = useState<RectBox | null>(null);
  const [imgSize, setImgSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [status, setStatus] = useState("Kéo chuột trên ảnh để chọn vùng cắt, làm mờ hoặc đánh dấu.");

  const currentSrc = history.length > 0 ? history[history.length - 1] : imageSrc;

  useEffect(() => {
    if (!open || !imageSrc) return;
    setHistory([imageSrc]);
    setSelection(null);
    setStepCounter(1);
    setTool("crop");
    setAspect("free");
    setStatus("Sẵn sàng chỉnh sửa.");
  }, [open, imageSrc]);

  useEffect(() => {
    if (!open || !currentSrc || !canvasRef.current) return;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.width = img.naturalWidth || img.width;
      canvas.height = img.naturalHeight || img.height;
      setImgSize({ w: canvas.width, h: canvas.height });
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
    };
    img.src = currentSrc;
  }, [open, currentSrc]);

  if (!open) return null;

  const pushState = (nextUrl: string, msg: string) => {
    setHistory((prev) => [...prev, nextUrl]);
    setSelection(null);
    setStatus(msg);
  };

  const handleUndo = () => {
    if (history.length <= 1) return;
    setHistory((prev) => prev.slice(0, -1));
    setSelection(null);
    setStatus("Đã hoàn tác bước vừa rồi.");
  };

  const getCanvasPoint = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(canvas.width, ((e.clientX - rect.left) / rect.width) * canvas.width)),
      y: Math.max(0, Math.min(canvas.height, ((e.clientY - rect.top) / rect.height) * canvas.height)),
    };
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const pt = getCanvasPoint(e);

    if (tool === "step") {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const radius = Math.max(14, Math.round(Math.min(canvas.width, canvas.height) * 0.028));
      ctx.save();
      ctx.fillStyle = "#dc2626";
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = Math.max(2, radius * 0.14);
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.font = `bold ${Math.round(radius * 1.15)}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(stepCounter), pt.x, pt.y + 1);
      ctx.restore();
      setStepCounter((n) => n + 1);
      pushState(canvas.toDataURL("image/png"), `Đã đánh số bước ${stepCounter}.`);
      return;
    }

    setDragStart(pt);
    setSelection({ x: pt.x, y: pt.y, w: 0, h: 0 });
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!dragStart || !canvasRef.current) return;
    const pt = getCanvasPoint(e);
    let dx = pt.x - dragStart.x;
    let dy = pt.y - dragStart.y;

    const ratio = tool === "crop" ? ASPECT_RATIO_MAP[aspect] : null;
    if (ratio) {
      const absW = Math.abs(dx);
      const absH = absW / ratio;
      dy = dy >= 0 ? absH : -absH;
    }

    const x = dx >= 0 ? dragStart.x : dragStart.x + dx;
    const y = dy >= 0 ? dragStart.y : dragStart.y + dy;
    const w = Math.abs(dx);
    const h = Math.abs(dy);
    setSelection({
      x: Math.max(0, x),
      y: Math.max(0, y),
      w: Math.min(canvasRef.current.width - Math.max(0, x), w),
      h: Math.min(canvasRef.current.height - Math.max(0, y), h),
    });
  };

  const handleMouseUp = () => {
    if (!dragStart) return;
    setDragStart(null);
    if (!selection || selection.w < 6 || selection.h < 6 || !canvasRef.current) return;

    if (tool === "mosaic") {
      applyMosaic(selection);
    } else if (tool === "rect") {
      applyRedBox(selection);
    }
  };

  const applyMosaic = (box: RectBox) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const block = Math.max(8, Math.round(Math.min(box.w, box.h) / 10));
    const sx = Math.round(box.x);
    const sy = Math.round(box.y);
    const sw = Math.max(1, Math.round(box.w));
    const sh = Math.max(1, Math.round(box.h));
    const data = ctx.getImageData(sx, sy, sw, sh);
    for (let y = 0; y < sh; y += block) {
      for (let x = 0; x < sw; x += block) {
        const idx = (y * sw + x) * 4;
        const r = data.data[idx];
        const g = data.data[idx + 1];
        const b = data.data[idx + 2];
        const a = data.data[idx + 3];
        for (let by = 0; by < block && y + by < sh; by++) {
          for (let bx = 0; bx < block && x + bx < sw; bx++) {
            const p = ((y + by) * sw + (x + bx)) * 4;
            data.data[p] = r;
            data.data[p + 1] = g;
            data.data[p + 2] = b;
            data.data[p + 3] = a;
          }
        }
      }
    }
    ctx.putImageData(data, sx, sy);
    pushState(canvas.toDataURL("image/png"), "Đã làm mờ vùng nhạy cảm (Mosaic).");
  };

  const applyRedBox = (box: RectBox) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.save();
    ctx.strokeStyle = "#dc2626";
    ctx.lineWidth = Math.max(3, Math.round(Math.min(canvas.width, canvas.height) * 0.006));
    ctx.strokeRect(box.x, box.y, box.w, box.h);
    ctx.restore();
    pushState(canvas.toDataURL("image/png"), "Đã vẽ khung đánh dấu đỏ.");
  };

  const handleApplyCrop = () => {
    const canvas = canvasRef.current;
    if (!canvas || !selection || selection.w < 8 || selection.h < 8) {
      setStatus("Hãy kéo chọn vùng cần cắt trên ảnh trước.");
      return;
    }
    const out = document.createElement("canvas");
    out.width = Math.round(selection.w);
    out.height = Math.round(selection.h);
    const ctx = out.getContext("2d");
    if (!ctx) return;

    if (aspect === "circle") {
      ctx.beginPath();
      ctx.ellipse(out.width / 2, out.height / 2, out.width / 2, out.height / 2, 0, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
    }

    ctx.drawImage(
      canvas,
      selection.x,
      selection.y,
      selection.w,
      selection.h,
      0,
      0,
      out.width,
      out.height
    );
    pushState(
      out.toDataURL("image/png"),
      aspect === "circle" ? "Đã cắt ảnh hình tròn nền trong suốt." : `Đã cắt ảnh (${out.width}×${out.height}px).`
    );
  };

  const handleRotate90 = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const out = document.createElement("canvas");
    out.width = canvas.height;
    out.height = canvas.width;
    const ctx = out.getContext("2d");
    if (!ctx) return;
    ctx.translate(out.width / 2, out.height / 2);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(canvas, -canvas.width / 2, -canvas.height / 2);
    pushState(out.toDataURL("image/png"), "Đã xoay ảnh 90°.");
  };

  const handleFlip = (dir: "h" | "v") => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const out = document.createElement("canvas");
    out.width = canvas.width;
    out.height = canvas.height;
    const ctx = out.getContext("2d");
    if (!ctx) return;
    ctx.translate(dir === "h" ? out.width : 0, dir === "v" ? out.height : 0);
    ctx.scale(dir === "h" ? -1 : 1, dir === "v" ? -1 : 1);
    ctx.drawImage(canvas, 0, 0);
    pushState(out.toDataURL("image/png"), dir === "h" ? "Đã lật ngang ảnh." : "Đã lật dọc ảnh.");
  };

  const handleRemoveWhiteBg = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    removeWhiteBackground(imgData, whiteThreshold);
    ctx.putImageData(imgData, 0, 0);
    pushState(canvas.toDataURL("image/png"), `Đã tách nền trắng (ngưỡng ${whiteThreshold}).`);
  };

  const handleAutoTrim = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const trimmed = trimTransparentCanvas(canvas, 4);
    pushState(trimmed, "Đã tự động cắt sát viền trong suốt.");
  };

  return (
    <div className="modal-backdrop no-print" onClick={onClose}>
      <div
        className="modal-card"
        style={{ width: "min(960px, 96vw)", height: "min(720px, 92vh)", display: "flex", flexDirection: "column" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <Crop size={15} color="var(--accent)" /> {title}
            {imgSize.w > 0 && (
              <span style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 400 }}>
                ({imgSize.w} × {imgSize.h} px)
              </span>
            )}
          </span>
          <button type="button" className="btn btn-icon" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {/* Top tool controls */}
        <div
          style={{
            padding: "8px 14px",
            borderBottom: "1px solid var(--border)",
            display: "flex",
            flexWrap: "wrap",
            gap: 6,
            alignItems: "center",
            background: "var(--bg-surface-2)",
          }}
        >
          <button
            type="button"
            className={`btn ${tool === "crop" ? "btn-primary" : ""}`}
            style={{ fontSize: 12, padding: "4px 8px" }}
            onClick={() => setTool("crop")}
          >
            <Crop size={13} /> {t("Cắt ảnh", "Crop")}
          </button>
          <button
            type="button"
            className={`btn ${tool === "mosaic" ? "btn-primary" : ""}`}
            style={{ fontSize: 12, padding: "4px 8px" }}
            onClick={() => {
              setTool("mosaic");
              setSelection(null);
            }}
          >
            <ShieldAlert size={13} /> {t("Che mờ (Mosaic)", "Mosaic Blur")}
          </button>
          <button
            type="button"
            className={`btn ${tool === "rect" ? "btn-primary" : ""}`}
            style={{ fontSize: 12, padding: "4px 8px" }}
            onClick={() => {
              setTool("rect");
              setSelection(null);
            }}
          >
            <Square size={13} /> {t("Khoanh đỏ", "Red Box")}
          </button>
          <button
            type="button"
            className={`btn ${tool === "step" ? "btn-primary" : ""}`}
            style={{ fontSize: 12, padding: "4px 8px" }}
            onClick={() => {
              setTool("step");
              setSelection(null);
            }}
          >
            <Hash size={13} /> {t("Đánh số", "Step #")} ({stepCounter})
          </button>

          <span style={{ width: 1, height: 18, background: "var(--border)", margin: "0 2px" }} />

          <button type="button" className="btn" style={{ fontSize: 12, padding: "4px 8px" }} onClick={handleRotate90}>
            <RotateCw size={13} /> {t("Xoay 90°", "Rotate 90°")}
          </button>
          <button type="button" className="btn" style={{ fontSize: 12, padding: "4px 8px" }} onClick={() => handleFlip("h")}>
            <FlipHorizontal2 size={13} /> {t("Lật ngang", "Flip H")}
          </button>
          <button type="button" className="btn" style={{ fontSize: 12, padding: "4px 8px" }} onClick={() => handleFlip("v")}>
            <FlipVertical2 size={13} /> {t("Lật dọc", "Flip V")}
          </button>
          <button
            type="button"
            className="btn"
            style={{ fontSize: 12, padding: "4px 8px" }}
            onClick={handleUndo}
            disabled={history.length <= 1}
          >
            <Undo2 size={13} /> {t("Hoàn tác", "Undo")} ({history.length - 1})
          </button>
        </div>

        {/* Sub-bar: aspect presets & white background removal */}
        <div
          style={{
            padding: "6px 14px",
            borderBottom: "1px solid var(--border)",
            display: "flex",
            flexWrap: "wrap",
            gap: 6,
            alignItems: "center",
            fontSize: 12,
          }}
        >
          {tool === "crop" && (
            <>
              <span style={{ color: "var(--text-muted)" }}>Tỷ lệ:</span>
              {(
                [
                  ["free", "Tự do"],
                  ["1:1", "1:1"],
                  ["4:3", "4:3"],
                  ["16:9", "16:9"],
                  ["3x4", "Thẻ 3×4"],
                  ["4x6", "Thẻ 4×6"],
                  ["circle", "Hình tròn"],
                ] as [AspectPreset, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={`btn ${aspect === key ? "btn-primary" : ""}`}
                  style={{ fontSize: 11.5, padding: "2px 7px" }}
                  onClick={() => setAspect(key)}
                >
                  {label}
                </button>
              ))}
              {selection && selection.w > 8 && selection.h > 8 && (
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ fontSize: 11.5, padding: "3px 10px" }}
                  onClick={handleApplyCrop}
                >
                  <Check size={12} /> Cắt vùng chọn
                </button>
              )}
              <span style={{ width: 1, height: 16, background: "var(--border)", margin: "0 4px" }} />
            </>
          )}

          <button
            type="button"
            className="btn"
            style={{ fontSize: 11.5, padding: "3px 8px" }}
            onClick={handleRemoveWhiteBg}
            title="Biến nền giấy trắng thành PNG trong suốt (rất hợp cho chữ ký, logo, con dấu)"
          >
            <Wand2 size={12} /> {t("Tách nền trắng", "Remove White BG")}
          </button>
          <input
            type="range"
            min={170}
            max={250}
            value={whiteThreshold}
            onChange={(e) => setWhiteThreshold(Number(e.target.value))}
            style={{ width: 70 }}
          />
          <button
            type="button"
            className="btn"
            style={{ fontSize: 11.5, padding: "3px 8px" }}
            onClick={handleAutoTrim}
          >
            <Eraser size={12} /> {t("Cắt sát viền", "Auto-Trim")}
          </button>
        </div>

        {/* Canvas workspace */}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            overflow: "auto",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
            background:
              "repeating-conic-gradient(#cbd5e1 0% 25%, #f8fafc 0% 50%) 50% / 16px 16px",
          }}
        >
          <div style={{ position: "relative", display: "inline-block", maxWidth: "100%", maxHeight: "100%" }}>
            <canvas
              ref={canvasRef}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              style={{
                display: "block",
                maxWidth: "100%",
                maxHeight: "460px",
                cursor: tool === "step" ? "pointer" : "crosshair",
                boxShadow: "0 6px 24px rgba(0,0,0,0.25)",
              }}
            />
            {selection && selection.w > 2 && selection.h > 2 && imgSize.w > 0 && (
              <div
                style={{
                  position: "absolute",
                  pointerEvents: "none",
                  left: `${(selection.x / imgSize.w) * 100}%`,
                  top: `${(selection.y / imgSize.h) * 100}%`,
                  width: `${(selection.w / imgSize.w) * 100}%`,
                  height: `${(selection.h / imgSize.h) * 100}%`,
                  border: "2px dashed #2563eb",
                  borderRadius: tool === "crop" && aspect === "circle" ? "50%" : 0,
                  background: "rgba(37, 99, 235, 0.14)",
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
            gap: 10,
          }}
        >
          <span style={{ fontSize: 12, color: "var(--text-muted)" }}>{status}</span>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="btn" onClick={onClose}>
              {t("Hủy", "Cancel")}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                onApply(currentSrc);
                onClose();
              }}
            >
              <Check size={14} /> {t("Áp dụng vào tài liệu", "Apply Changes")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
