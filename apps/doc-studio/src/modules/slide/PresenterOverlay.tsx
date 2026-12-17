import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Crosshair, FileText, Layers, X } from "lucide-react";
import { SlideData } from "./slideApi";
import { useT } from "../../lib/i18n";

interface PresenterOverlayProps {
  slides: SlideData[];
  startIndex: number;
  onExit: () => void;
}

export function PresenterOverlay({ slides, startIndex, onExit }: PresenterOverlayProps) {
  const t = useT();
  const [idx, setIdx] = useState(startIndex);
  const [stepMode, setStepMode] = useState(false);
  const [revealCount, setRevealCount] = useState(999);
  const [laser, setLaser] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  const slide = slides[idx] ?? slides[0];

  useEffect(() => {
    setRevealCount(stepMode ? 1 : 999);
  }, [idx, stepMode]);

  useEffect(() => {
    const timer = window.setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const advance = () => {
    if (stepMode && revealCount < slide.elements.length) {
      setRevealCount((c) => c + 1);
    } else {
      setIdx((i) => Math.min(slides.length - 1, i + 1));
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onExit();
      else if (e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") {
        e.preventDefault();
        advance();
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        setIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const mins = String(Math.floor(elapsed / 60)).padStart(2, "0");
  const secs = String(elapsed % 60).padStart(2, "0");

  return (
    <div
      className="presenter-overlay"
      style={{ cursor: laser ? "crosshair" : "default" }}
      onClick={advance}
    >
      <div
        key={`${slide.id}-${idx}`}
        className="presenter-stage"
        style={{
          background: slide.background,
          animation:
            slide.transition !== "none"
              ? `tr-${slide.transition} ${slide.transition_duration || 0.45}s ease both`
              : undefined,
        }}
      >
        {slide.elements.slice(0, revealCount).map((el) => (
          <div
            key={el.id}
            className="slide-el"
            style={{
              left: `${el.x}%`,
              top: `${el.y}%`,
              width: `${el.w}%`,
              height: `${el.h}%`,
              color: el.color,
              fontSize: `clamp(12px, ${(el.font_size / 14).toFixed(2)}vw, ${el.font_size * 1.4}px)`,
              fontWeight: el.bold ? 700 : 400,
              fontStyle: el.italic ? "italic" : "normal",
              textDecoration: el.underline ? "underline" : "none",
              justifyContent: el.align === "center" ? "center" : el.align === "right" ? "flex-end" : "flex-start",
              textAlign: el.align,
              background: el.bg || undefined,
              border: el.border_color ? `2px solid ${el.border_color}` : undefined,
              borderRadius: el.shape === "circle" ? "50%" : el.shape === "pill" ? 999 : el.border_radius ?? 0,
              opacity: el.opacity ?? 1,
              cursor: "inherit",
              animation:
                el.animation !== "none"
                  ? `anim-${el.animation} ${el.anim_duration || 0.55}s ease ${stepMode ? 0 : el.anim_delay || 0}s both`
                  : undefined,
            }}
          >
            {el.type === "image" && el.src ? (
              <img src={el.src} alt="" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
            ) : (
              el.text
            )}
          </div>
        ))}
      </div>

      {showNotes && (
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            position: "fixed",
            bottom: 64,
            left: "50%",
            transform: "translateX(-50%)",
            width: "min(700px, 90vw)",
            background: "rgba(15,23,42,0.88)",
            color: "#f8fafc",
            padding: "10px 14px",
            borderRadius: 10,
            fontSize: 13,
            border: "1px solid rgba(255,255,255,0.16)",
          }}
        >
          <strong>{t("Ghi chú diễn giả:", "Speaker Notes:")}</strong>{" "}
          {slide.notes || t("(Không có ghi chú)", "(No notes)")}
        </div>
      )}

      <div className="presenter-hud" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="btn btn-icon" style={{ background: "rgba(255,255,255,0.12)", color: "#fff", borderColor: "transparent" }} onClick={() => setIdx((i) => Math.max(0, i - 1))}>
          <ChevronLeft size={15} />
        </button>
        <span style={{ fontWeight: 700 }}>{idx + 1} / {slides.length}</span>
        <button type="button" className="btn btn-icon" style={{ background: "rgba(255,255,255,0.12)", color: "#fff", borderColor: "transparent" }} onClick={advance}>
          <ChevronRight size={15} />
        </button>
        <span style={{ opacity: 0.7 }}>{mins}:{secs}</span>
        <button
          type="button"
          className={`btn btn-icon ${stepMode ? "btn-primary" : ""}`}
          style={{ borderColor: "transparent" }}
          onClick={() => setStepMode((v) => !v)}
          title={t("Bật chế độ bấm từng bước hiệu ứng (Click-to-Reveal)", "Toggle Click-to-Reveal step animations")}
        >
          <Layers size={14} />
        </button>
        <button type="button" className={`btn btn-icon ${laser ? "btn-primary" : ""}`} style={{ borderColor: "transparent" }} onClick={() => setLaser((v) => !v)} title={t("Con trỏ Laser", "Laser Pointer")}>
          <Crosshair size={14} />
        </button>
        <button type="button" className={`btn btn-icon ${showNotes ? "btn-primary" : ""}`} style={{ borderColor: "transparent" }} onClick={() => setShowNotes((v) => !v)} title={t("Hiện Ghi chú diễn giả", "Toggle Speaker Notes")}>
          <FileText size={14} />
        </button>
        <button type="button" className="btn btn-icon" style={{ background: "#dc2626", color: "#fff", borderColor: "transparent" }} onClick={onExit} title="Esc">
          <X size={14} />
        </button>
      </div>
    </div>
  );
}
