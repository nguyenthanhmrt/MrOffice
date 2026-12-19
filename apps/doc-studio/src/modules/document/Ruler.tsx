import React, { useRef } from "react";
import { PageSetup } from "../../lib/tauriApi";

interface RulerProps {
  paperWidthPx: number;
  pageSetup: PageSetup;
  onChangeMargins: (leftMm: number, rightMm: number) => void;
}

export function Ruler({ paperWidthPx, pageSetup, onChangeMargins }: RulerProps) {
  const barRef = useRef<HTMLDivElement | null>(null);
  const pxPerMm = 2.4;
  const totalCm = Math.floor(paperWidthPx / (pxPerMm * 10));

  const startDrag = (side: "left" | "right") => (e: React.MouseEvent) => {
    e.preventDefault();
    const rect = barRef.current?.getBoundingClientRect();
    if (!rect) return;

    const onMove = (mv: MouseEvent) => {
      const relX = Math.max(0, Math.min(rect.width, mv.clientX - rect.left));
      if (side === "left") {
        const mm = Math.max(8, Math.min(60, Math.round(relX / pxPerMm)));
        onChangeMargins(mm, pageSetup.margin_right_mm);
      } else {
        const mm = Math.max(8, Math.min(60, Math.round((rect.width - relX) / pxPerMm)));
        onChangeMargins(pageSetup.margin_left_mm, mm);
      }
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const leftPx = Math.round(pageSetup.margin_left_mm * pxPerMm);
  const rightPx = Math.round(pageSetup.margin_right_mm * pxPerMm);

  return (
    <div
      ref={barRef}
      className="no-print"
      style={{
        width: paperWidthPx,
        maxWidth: "100%",
        height: 24,
        background: "var(--bg-surface)",
        border: "1px solid var(--border)",
        borderRadius: 4,
        position: "relative",
        marginBottom: 10,
        userSelect: "none",
        flexShrink: 0,
        overflow: "hidden",
      }}
      title="Kéo 2 chốt xanh để chỉnh nhanh lề trái / lề phải (mm)"
    >
      {/* Left & right margin shaded areas */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          width: leftPx,
          background: "var(--bg-hover)",
        }}
      />
      <div
        style={{
          position: "absolute",
          right: 0,
          top: 0,
          bottom: 0,
          width: rightPx,
          background: "var(--bg-hover)",
        }}
      />

      {/* CM tick marks */}
      {Array.from({ length: totalCm + 1 }, (_, cm) => (
        <div
          key={cm}
          style={{
            position: "absolute",
            left: Math.round(cm * 10 * pxPerMm),
            top: 0,
            bottom: 0,
            borderLeft: "1px solid var(--border)",
            fontSize: 9.5,
            color: "var(--text-muted)",
            paddingLeft: 2,
            lineHeight: "22px",
          }}
        >
          {cm > 0 ? cm : ""}
        </div>
      ))}

      {/* Draggable left margin handle */}
      <div
        onMouseDown={startDrag("left")}
        title={`Lề trái: ${pageSetup.margin_left_mm} mm (kéo để chỉnh)`}
        style={{
          position: "absolute",
          left: leftPx - 5,
          top: 2,
          width: 10,
          height: 18,
          background: "var(--accent)",
          borderRadius: 3,
          cursor: "ew-resize",
          zIndex: 5,
        }}
      />

      {/* Draggable right margin handle */}
      <div
        onMouseDown={startDrag("right")}
        title={`Lề phải: ${pageSetup.margin_right_mm} mm (kéo để chỉnh)`}
        style={{
          position: "absolute",
          right: rightPx - 5,
          top: 2,
          width: 10,
          height: 18,
          background: "var(--accent)",
          borderRadius: 3,
          cursor: "ew-resize",
          zIndex: 5,
        }}
      />
    </div>
  );
}

interface VerticalRulerProps {
  paperHeightPx: number;
  pageSetup: PageSetup;
  onChangeVerticalMargins: (topMm: number, bottomMm: number) => void;
}

export function VerticalRuler({ paperHeightPx, pageSetup, onChangeVerticalMargins }: VerticalRulerProps) {
  const barRef = useRef<HTMLDivElement | null>(null);
  const pxPerMm = 2.4;
  const totalCm = Math.floor(paperHeightPx / (pxPerMm * 10));

  const startDrag = (side: "top" | "bottom") => (e: React.MouseEvent) => {
    e.preventDefault();
    const rect = barRef.current?.getBoundingClientRect();
    if (!rect) return;

    const onMove = (mv: MouseEvent) => {
      const relY = Math.max(0, Math.min(rect.height, mv.clientY - rect.top));
      if (side === "top") {
        const mm = Math.max(8, Math.min(60, Math.round(relY / pxPerMm)));
        onChangeVerticalMargins(mm, pageSetup.margin_bottom_mm);
      } else {
        const mm = Math.max(8, Math.min(60, Math.round((rect.height - relY) / pxPerMm)));
        onChangeVerticalMargins(pageSetup.margin_top_mm, mm);
      }
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const topPx = Math.round(pageSetup.margin_top_mm * pxPerMm);
  const bottomPx = Math.round(pageSetup.margin_bottom_mm * pxPerMm);

  return (
    <div
      ref={barRef}
      className="no-print"
      style={{
        width: 24,
        minHeight: paperHeightPx,
        alignSelf: "stretch",
        background: "var(--bg-surface)",
        border: "1px solid var(--border)",
        borderRadius: 4,
        position: "relative",
        userSelect: "none",
        flexShrink: 0,
        overflow: "hidden",
      }}
      title="Thước dọc — Kéo 2 chốt để chỉnh nhanh lề trên / lề dưới (mm)"
    >
      {/* Top & bottom shaded margin areas */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: topPx,
          background: "var(--bg-hover)",
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          height: bottomPx,
          background: "var(--bg-hover)",
        }}
      />

      {/* CM tick marks */}
      {Array.from({ length: totalCm + 1 }, (_, cm) => (
        <div
          key={cm}
          style={{
            position: "absolute",
            top: Math.round(cm * 10 * pxPerMm),
            left: 0,
            right: 0,
            borderTop: "1px solid var(--border)",
            fontSize: 9,
            color: "var(--text-muted)",
            textAlign: "center",
            lineHeight: "12px",
            paddingTop: 1,
          }}
        >
          {cm > 0 ? cm : ""}
        </div>
      ))}

      {/* Draggable top margin handle */}
      <div
        onMouseDown={startDrag("top")}
        title={`Lề trên: ${pageSetup.margin_top_mm} mm (kéo để chỉnh)`}
        style={{
          position: "absolute",
          top: topPx - 5,
          left: 2,
          width: 18,
          height: 10,
          background: "var(--accent)",
          borderRadius: 3,
          cursor: "ns-resize",
          zIndex: 5,
        }}
      />

      {/* Draggable bottom margin handle */}
      <div
        onMouseDown={startDrag("bottom")}
        title={`Lề dưới: ${pageSetup.margin_bottom_mm} mm (kéo để chỉnh)`}
        style={{
          position: "absolute",
          bottom: bottomPx - 5,
          left: 2,
          width: 18,
          height: 10,
          background: "var(--accent)",
          borderRadius: 3,
          cursor: "ns-resize",
          zIndex: 5,
        }}
      />
    </div>
  );
}
