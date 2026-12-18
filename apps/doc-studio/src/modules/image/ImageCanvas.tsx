import { useEffect, useRef, useState } from "react";
import { CropRect } from "../../lib/tauriApi";
import { useT } from "../../lib/i18n";

export type ImageTool = "view" | "crop" | "pen" | "rect" | "arrow" | "text";

interface ImageCanvasProps {
  dataUrl: string | null;
  width: number;
  height: number;
  zoom: number;
  tool: ImageTool;
  strokeColor: string;
  cropRect: CropRect | null;
  onCropChange: (rect: CropRect | null) => void;
  onCommitAnnotatedDataUrl: (newDataUrl: string) => void;
}

export function ImageCanvas({
  dataUrl,
  width,
  height,
  zoom,
  tool,
  strokeColor,
  cropRect,
  onCropChange,
  onCommitAnnotatedDataUrl,
}: ImageCanvasProps) {
  const t = useT();
  const baseCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const startPt = useRef<{ x: number; y: number } | null>(null);
  const penPoints = useRef<Array<{ x: number; y: number }>>([]);

  useEffect(() => {
    if (!dataUrl || !baseCanvasRef.current) return;
    const img = new Image();
    img.onload = () => {
      imgRef.current = img;
      const canvas = baseCanvasRef.current;
      const overlay = overlayCanvasRef.current;
      if (!canvas || !overlay) return;
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      overlay.width = img.naturalWidth;
      overlay.height = img.naturalHeight;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
      }
      const octx = overlay.getContext("2d");
      if (octx) octx.clearRect(0, 0, overlay.width, overlay.height);
    };
    img.src = dataUrl;
  }, [dataUrl]);

  // Draw crop rectangle on overlay whenever cropRect changes, and clear when leaving crop tool
  useEffect(() => {
    const overlay = overlayCanvasRef.current;
    if (!overlay) return;
    const ctx = overlay.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, overlay.width, overlay.height);
    if (tool !== "crop" || !cropRect) return;
    ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
    ctx.fillRect(0, 0, overlay.width, overlay.height);
    ctx.clearRect(cropRect.x, cropRect.y, cropRect.width, cropRect.height);
    ctx.strokeStyle = "#3b82f6";
    ctx.lineWidth = Math.max(2, Math.round(Math.max(width, height) / 300));
    ctx.strokeRect(cropRect.x, cropRect.y, cropRect.width, cropRect.height);
  }, [cropRect, tool, width, height]);

  const toImageCoords = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = overlayCanvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * canvas.width);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * canvas.height);
    return {
      x: Math.max(0, Math.min(canvas.width, x)),
      y: Math.max(0, Math.min(canvas.height, y)),
    };
  };

  const drawArrow = (
    ctx: CanvasRenderingContext2D,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    lw: number
  ) => {
    const headLen = lw * 4.5;
    const angle = Math.atan2(y2 - y1, x2 - x1);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - headLen * Math.cos(angle - Math.PI / 6), y2 - headLen * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(x2 - headLen * Math.cos(angle + Math.PI / 6), y2 - headLen * Math.sin(angle + Math.PI / 6));
    ctx.closePath();
    ctx.fill();
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!dataUrl || tool === "view") return;
    const pt = toImageCoords(e);

    if (tool === "text") {
      const label = window.prompt("Nhập chữ chú thích:");
      if (label && baseCanvasRef.current) {
        const ctx = baseCanvasRef.current.getContext("2d");
        if (ctx) {
          const fontSize = Math.max(18, Math.round(Math.max(width, height) / 28));
          ctx.font = `bold ${fontSize}px "Segoe UI", sans-serif`;
          ctx.fillStyle = strokeColor;
          ctx.fillText(label, pt.x, pt.y);
          onCommitAnnotatedDataUrl(baseCanvasRef.current.toDataURL("image/png"));
        }
      }
      return;
    }

    setDragging(true);
    startPt.current = pt;
    penPoints.current = [pt];
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!dragging || !startPt.current || !overlayCanvasRef.current) return;
    const pt = toImageCoords(e);
    const s = startPt.current;

    if (tool === "crop") {
      const x = Math.min(s.x, pt.x);
      const y = Math.min(s.y, pt.y);
      const w = Math.abs(pt.x - s.x);
      const h = Math.abs(pt.y - s.y);
      if (w > 2 && h > 2) onCropChange({ x, y, width: w, height: h });
      return;
    }

    const overlay = overlayCanvasRef.current;
    const ctx = overlay.getContext("2d");
    if (!ctx) return;
    const lw = Math.max(3, Math.round(Math.max(width, height) / 220));
    ctx.strokeStyle = strokeColor;
    ctx.fillStyle = strokeColor;
    ctx.lineWidth = lw;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (tool === "pen") {
      penPoints.current.push(pt);
      ctx.clearRect(0, 0, overlay.width, overlay.height);
      ctx.beginPath();
      penPoints.current.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.stroke();
    } else if (tool === "rect") {
      if (Math.hypot(pt.x - s.x, pt.y - s.y) > 2) penPoints.current = [s, pt];
      ctx.clearRect(0, 0, overlay.width, overlay.height);
      ctx.strokeRect(
        Math.min(s.x, pt.x),
        Math.min(s.y, pt.y),
        Math.abs(pt.x - s.x),
        Math.abs(pt.y - s.y)
      );
    } else if (tool === "arrow") {
      if (Math.hypot(pt.x - s.x, pt.y - s.y) > 2) penPoints.current = [s, pt];
      ctx.clearRect(0, 0, overlay.width, overlay.height);
      drawArrow(ctx, s.x, s.y, pt.x, pt.y, lw);
    }
  };

  const handleMouseUp = () => {
    if (!dragging) return;
    setDragging(false);

    if (tool === "pen" || tool === "rect" || tool === "arrow") {
      const hasDrawn =
        (tool === "pen" && penPoints.current.length > 1) ||
        (tool !== "pen" && startPt.current !== null && penPoints.current.length > 0);
      const base = baseCanvasRef.current;
      const overlay = overlayCanvasRef.current;
      if (base && overlay && hasDrawn) {
        const bctx = base.getContext("2d");
        const octx = overlay.getContext("2d");
        if (bctx && octx) {
          bctx.drawImage(overlay, 0, 0);
          octx.clearRect(0, 0, overlay.width, overlay.height);
          onCommitAnnotatedDataUrl(base.toDataURL("image/png"));
        }
      } else if (overlay) {
        overlay.getContext("2d")?.clearRect(0, 0, overlay.width, overlay.height);
      }
    }
    startPt.current = null;
    penPoints.current = [];
  };

  if (!dataUrl) {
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
        <p style={{ fontSize: 15, fontWeight: 600, margin: 0 }}>{t("Chưa mở hình ảnh nào", "No image opened")}</p>
        <p style={{ fontSize: 13, margin: 0 }}>
          {t(
            "Nhấn Mở ảnh để xem, cắt, xoay, đổi kích thước, vẽ chú thích và chèn thẳng vào văn bản.",
            "Click Open Image to view, crop, rotate, resize, annotate, and insert directly into your document."
          )}
        </p>
      </div>
    );
  }

  const displayW = Math.max(1, Math.round(width * zoom));
  const displayH = Math.max(1, Math.round(height * zoom));

  return (
    <div
      style={{
        flex: 1,
        minHeight: 0,
        overflow: "auto",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
        background: "var(--bg-app)",
      }}
    >
      <div
        style={{
          position: "relative",
          width: displayW,
          height: displayH,
          boxShadow: "var(--paper-shadow)",
          background: "#fff",
        }}
      >
        <canvas
          ref={baseCanvasRef}
          style={{ width: displayW, height: displayH, display: "block" }}
        />
        <canvas
          ref={overlayCanvasRef}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          style={{
            position: "absolute",
            inset: 0,
            width: displayW,
            height: displayH,
            cursor: tool === "view" ? "default" : "crosshair",
          }}
        />
      </div>
    </div>
  );
}
