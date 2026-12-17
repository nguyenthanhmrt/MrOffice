import { useCallback, useEffect, useRef, useState } from "react";
import { message, open, save } from "@tauri-apps/plugin-dialog";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Bold,
  Circle,
  Code2,
  Copy,
  FileDown,
  FilePlus2,
  FolderOpen,
  ImagePlus,
  Italic,
  LayoutTemplate,
  Play,
  Plus,
  Save,
  Sparkles,
  Square,
  Trash2,
  Type,
  Underline,
} from "lucide-react";
import { useAppLang, useT } from "../../lib/i18n";
import {
  ANIMATIONS,
  AnimationKind,
  BG_PRESETS,
  DeckData,
  nextId,
  ShapeKind,
  slideApi,
  SlideData,
  SlideElement,
  TransitionKind,
  TRANSITIONS,
} from "./slideApi";
import { buildDeckFromTemplate, createBlankDeck, SlideTemplateMeta } from "./slideTemplates";
import { runSlideMacro } from "./slideMacros";
import { TemplateGalleryModal } from "./TemplateGalleryModal";
import { SlideMacroPanel } from "./SlideMacroPanel";
import { SlideAiPanel } from "./SlideAiPanel";
import { PresenterOverlay } from "./PresenterOverlay";

interface SlideModuleProps {
  active: boolean;
  externalFilePath: string | null;
  onExternalFileConsumed: () => void;
  onDirtyChange: (dirty: boolean) => void;
  onRecordRecent: (path: string) => void;
}

export function SlideModule({
  active,
  externalFilePath,
  onExternalFileConsumed,
  onDirtyChange,
  onRecordRecent,
}: SlideModuleProps) {
  const [lang] = useAppLang();
  const t = useT();

  const [deck, setDeck] = useState<DeckData>(() => createBlankDeck("vi"));
  const [slideIdx, setSlideIdx] = useState(0);
  const [selectedElId, setSelectedElId] = useState<string | null>(null);
  const [editingElId, setEditingElId] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  const [tplOpen, setTplOpen] = useState(false);
  const [macroOpen, setMacroOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [presenting, setPresenting] = useState(false);
  const [animNonce, setAnimNonce] = useState(0);
  const [undoDeck, setUndoDeck] = useState<DeckData | null>(null);
  const [statusMsg, setStatusMsg] = useState(() =>
    lang === "en" ? "Ready â€” 100 Templates & Full Animations" : "Sáºµn sÃ ng â€” 100 Máº«u & Hiá»‡u á»©ng Ä‘áº§y Ä‘á»§"
  );

  const canvasRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

  const slide: SlideData = deck.slides[slideIdx] ?? deck.slides[0];
  const selectedEl = slide?.elements.find((e) => e.id === selectedElId) ?? null;

  const openDeckFromPath = useCallback(
    async (filePath: string) => {
      try {
        const loaded = await slideApi.open(filePath);
        setDeck(loaded);
        setSlideIdx(0);
        setSelectedElId(null);
        setDirty(false);
        onRecordRecent(filePath);
        setStatusMsg(t(`ÄÃ£ má»Ÿ: ${loaded.title}`, `Opened: ${loaded.title}`));
      } catch (err) {
        await message(String(err), { title: t("Lá»—i má»Ÿ bÃ i trÃ¬nh chiáº¿u", "Open Error"), kind: "error" });
      }
    },
    [onRecordRecent, t]
  );

  useEffect(() => {
    if (externalFilePath) {
      openDeckFromPath(externalFilePath).finally(() => onExternalFileConsumed());
    }
  }, [externalFilePath, openDeckFromPath, onExternalFileConsumed]);

  const updateCurrentSlide = useCallback(
    (mutator: (s: SlideData) => SlideData) => {
      setDeck((prev) => ({ ...prev, slides: prev.slides.map((s, i) => (i === slideIdx ? mutator(s) : s)) }));
      setDirty(true);
    },
    [slideIdx]
  );

  const updateElement = useCallback(
    (elId: string, patch: Partial<SlideElement>) => {
      updateCurrentSlide((s) => ({ ...s, elements: s.elements.map((e) => (e.id === elId ? { ...e, ...patch } : e)) }));
    },
    [updateCurrentSlide]
  );

  const handleSaveAs = async (preferred = "roslide") => {
    const target = await save({
      defaultPath: `${deck.title}.${preferred}`,
      filters: [
        { name: "MrOffice Slide (.roslide)", extensions: ["roslide"] },
        { name: "PowerPoint (.pptx)", extensions: ["pptx"] },
        { name: "HTML Presentation (.html)", extensions: ["html"] },
      ],
    });
    if (!target) return;
    const ext = target.split(".").pop()?.toLowerCase() || preferred;
    try {
      await slideApi.save(target, deck, ext);
      if (ext === "roslide") {
        const newTitle = target.split(/[\\/]/).pop()?.replace(/\.[^.]+$/, "") || deck.title;
        setDeck((prev) => ({ ...prev, path: target, title: newTitle, format: "roslide" }));
        onRecordRecent(target);
        setDirty(false);
      }
      setStatusMsg(t(`ÄÃ£ lÆ°u/xuáº¥t: ${target}`, `Saved/Exported: ${target}`));
    } catch (err) {
      await message(String(err), { title: t("Lá»—i lÆ°u tá»‡p", "Save Error"), kind: "error" });
    }
  };

  const handleSave = useCallback(async () => {
    if (!deck.path) {
      await handleSaveAs("roslide");
      return;
    }
    try {
      await slideApi.save(deck.path, deck, "roslide");
      setDirty(false);
      setStatusMsg(t("ÄÃ£ lÆ°u bÃ i trÃ¬nh chiáº¿u", "Presentation saved"));
    } catch (err) {
      await message(String(err), { title: t("Lá»—i lÆ°u tá»‡p", "Save Error"), kind: "error" });
    }
  }, [deck, t]);

  const handleOpen = async () => {
    const selected = await open({
      multiple: false,
      filters: [{ name: "MrOffice Slide (.roslide)", extensions: ["roslide"] }],
    });
    if (typeof selected === "string") await openDeckFromPath(selected);
  };

  const applyTemplate = (tpl: SlideTemplateMeta) => {
    setDeck(buildDeckFromTemplate(tpl, lang));
    setSlideIdx(0);
    setSelectedElId(null);
    setDirty(false);
    setAnimNonce((n) => n + 1);
    setStatusMsg(t(`ÄÃ£ Ã¡p dá»¥ng máº«u: ${tpl.nameVi}`, `Applied template: ${tpl.nameEn}`));
  };

  const addElement = (kind: "text" | "shape" | "stat", shape: ShapeKind = "rounded") => {
    const id = nextId("el");
    const el: SlideElement = {
      id,
      type: kind,
      x: 15,
      y: 25,
      w: kind === "stat" ? 28 : 44,
      h: kind === "stat" ? 36 : 18,
      text: kind === "stat" ? "99%\nChá»‰ sá»‘ má»›i" : kind === "shape" ? t("Khung ná»™i dung", "Shape Box") : t("Nháº¥p Ä‘Ãºp Ä‘á»ƒ nháº­p chá»¯", "Double-click to edit"),
      src: null,
      shape,
      font_size: kind === "stat" ? 26 : 22,
      bold: kind === "stat",
      italic: false,
      underline: false,
      align: kind === "text" ? "left" : "center",
      color: kind === "text" ? "#111827" : "#ffffff",
      bg: kind === "text" ? null : kind === "stat" ? "#ea580c" : "#2563eb",
      border_color: null,
      border_radius: shape === "circle" ? 999 : shape === "pill" ? 999 : 12,
      opacity: 1,
      animation: "flyUp",
      anim_delay: 0.1,
      anim_duration: 0.55,
    };
    updateCurrentSlide((s) => ({ ...s, elements: [...s.elements, el] }));
    setSelectedElId(id);
  };

  const addImage = async () => {
    const selected = await open({
      multiple: false,
      filters: [{ name: "Images", extensions: ["png", "jpg", "jpeg", "webp", "gif", "svg"] }],
    });
    if (typeof selected !== "string") return;
    try {
      const dataUrl = await slideApi.readImage(selected);
      const id = nextId("img");
      updateCurrentSlide((s) => ({
        ...s,
        elements: [
          ...s.elements,
          {
            id,
            type: "image",
            x: 20,
            y: 18,
            w: 50,
            h: 55,
            text: "",
            src: dataUrl,
            shape: "rect",
            font_size: 16,
            bold: false,
            italic: false,
            underline: false,
            align: "center",
            color: "#111827",
            bg: null,
            border_color: null,
            border_radius: 8,
            opacity: 1,
            animation: "zoomPop",
            anim_delay: 0.1,
            anim_duration: 0.55,
          },
        ],
      }));
      setSelectedElId(id);
    } catch (err) {
      await message(String(err), { title: t("Lá»—i chÃ¨n áº£nh", "Image Error"), kind: "error" });
    }
  };

  const startDrag = (el: SlideElement, mode: "move" | "resize") => (e: React.MouseEvent) => {
    if (editingElId === el.id) return;
    e.stopPropagation();
    e.preventDefault();
    setSelectedElId(el.id);
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const startX = e.clientX;
    const startY = e.clientY;
    const orig = { x: el.x, y: el.y, w: el.w, h: el.h };
    const onMove = (mv: MouseEvent) => {
      const dxPct = ((mv.clientX - startX) / rect.width) * 100;
      const dyPct = ((mv.clientY - startY) / rect.height) * 100;
      if (mode === "move") {
        updateElement(el.id, {
          x: Math.max(-10, Math.min(95, Number((orig.x + dxPct).toFixed(1)))),
          y: Math.max(-10, Math.min(95, Number((orig.y + dyPct).toFixed(1)))),
        });
      } else {
        updateElement(el.id, {
          w: Math.max(8, Math.min(100, Number((orig.w + dxPct).toFixed(1)))),
          h: Math.max(6, Math.min(100, Number((orig.h + dyPct).toFixed(1)))),
        });
      }
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const handleRunMacro = useCallback(
    (code: string) => {
      const snap: DeckData = JSON.parse(JSON.stringify(deck));
      const res = runSlideMacro(deck, slideIdx, code);
      if (!res.error) {
        setUndoDeck(snap);
        setDeck(res.deck);
        setSlideIdx((i) => Math.min(i, Math.max(0, res.deck.slides.length - 1)));
        setDirty(true);
        setAnimNonce((n) => n + 1);
        setStatusMsg(res.logs[res.logs.length - 1] || "OK");
      }
      return { logs: res.logs, error: res.error };
    },
    [deck, slideIdx]
  );

  useEffect(() => {
    if (!active || presenting) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key.toLowerCase() === "s") {
        e.preventDefault();
        handleSave();
      } else if (e.key === "F5") {
        e.preventDefault();
        setPresenting(true);
      } else if (
        (e.key === "Delete" || e.key === "Backspace") &&
        selectedElId &&
        !editingElId &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        updateCurrentSlide((s) => ({ ...s, elements: s.elements.filter((x) => x.id !== selectedElId) }));
        setSelectedElId(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, presenting, selectedElId, editingElId, handleSave, updateCurrentSlide]);

  const addBlankSlide = () => {
    const s: SlideData = {
      id: nextId("s"),
      background: "#ffffff",
      transition: "slideLeft",
      transition_duration: 0.45,
      notes: "",
      elements: [
        { id: nextId("el"), type: "text", x: 7, y: 10, w: 86, h: 15, text: t("TiÃªu Ä‘á» Slide má»›i", "New Slide Title"), src: null, shape: "rect", font_size: 32, bold: true, italic: false, underline: false, align: "left", color: "#0f172a", bg: null, border_color: null, border_radius: 8, opacity: 1, animation: "flyLeft", anim_delay: 0.05, anim_duration: 0.5 },
        { id: nextId("el"), type: "text", x: 7, y: 30, w: 86, h: 50, text: t("â€¢ Nháº¥p Ä‘Ãºp Ä‘á»ƒ chá»‰nh sá»­a\nâ€¢ KÃ©o tháº£ Ä‘á»ƒ sáº¯p xáº¿p bá»‘ cá»¥c\nâ€¢ Chá»n hiá»‡u á»©ng á»Ÿ báº£ng bÃªn pháº£i", "â€¢ Double-click to edit\nâ€¢ Drag to reposition\nâ€¢ Pick animations on the right"), src: null, shape: "rect", font_size: 20, bold: false, italic: false, underline: false, align: "left", color: "#334155", bg: null, border_color: null, border_radius: 8, opacity: 1, animation: "flyUp", anim_delay: 0.18, anim_duration: 0.55 },
      ],
    };
    setDeck((prev) => ({ ...prev, slides: [...prev.slides.slice(0, slideIdx + 1), s, ...prev.slides.slice(slideIdx + 1)] }));
    setSlideIdx(slideIdx + 1);
    setSelectedElId(null);
    setDirty(true);
  };

  return (
    <div className="office-module-root">
      <div className="office-toolbar no-print">
        <button type="button" className="btn" onClick={addBlankSlide}><FilePlus2 size={14} /> + Slide</button>
        <button type="button" className="btn" onClick={handleOpen}><FolderOpen size={14} /> {t("Má»Ÿ", "Open")}</button>
        <button type="button" className="btn btn-primary" onClick={handleSave}><Save size={14} /> {t("LÆ°u", "Save")}</button>
        <button type="button" className="btn" onClick={() => handleSaveAs("pptx")}><FileDown size={14} /> .pptx</button>
        <button type="button" className="btn" onClick={() => handleSaveAs("html")}>HTML</button>

        <span className="office-sep" />

        <button type="button" className="btn" onClick={() => addElement("text")}><Type size={14} /> {t("Chá»¯", "Text")}</button>
        <button type="button" className="btn" onClick={() => addElement("shape", "rounded")}><Square size={14} /> {t("Khung", "Box")}</button>
        <button type="button" className="btn" onClick={() => addElement("shape", "circle")}><Circle size={14} /> {t("TrÃ²n", "Circle")}</button>
        <button type="button" className="btn" onClick={() => addElement("stat", "rounded")}>KPI</button>
        <button type="button" className="btn" onClick={addImage}><ImagePlus size={14} /> {t("áº¢nh", "Image")}</button>

        <span className="office-sep" />

        <button type="button" className="btn" onClick={() => setAnimNonce((n) => n + 1)}><Play size={13} /> {t("Xem FX", "Preview FX")}</button>
        <button type="button" className="btn" onClick={() => setTplOpen(true)}><LayoutTemplate size={14} /> {t("100 Máº«u", "100 Templates")}</button>
        <button type="button" className={`btn ${macroOpen ? "btn-primary" : ""}`} onClick={() => { setMacroOpen((v) => !v); setAiOpen(false); }}><Code2 size={14} /> {t("Script (30)", "Scripts (30)")}</button>
        <button type="button" className={`btn ${aiOpen ? "btn-primary" : ""}`} onClick={() => { setAiOpen((v) => !v); setMacroOpen(false); }}><Sparkles size={14} /> {t("AI Slide", "AI Slide")}</button>
        <button type="button" className="btn btn-primary" onClick={() => setPresenting(true)} title="F5"><Play size={14} /> {t("TrÃ¬nh chiáº¿u (F5)", "Present (F5)")}</button>
        {selectedEl && (
          <button type="button" className="btn" style={{ color: "var(--danger)" }} onClick={() => { updateCurrentSlide((s) => ({ ...s, elements: s.elements.filter((x) => x.id !== selectedEl.id) })); setSelectedElId(null); }}>
            <Trash2 size={13} />
          </button>
        )}
      </div>

      <div className="slide-workspace">
        <aside className="filmstrip no-print">
          <div style={{ padding: "8px 10px", borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center", fontWeight: 700, fontSize: 12 }}>
            <span>Slides ({deck.slides.length})</span>
            <button type="button" className="btn btn-icon" style={{ width: 24, height: 24 }} onClick={addBlankSlide}><Plus size={13} /></button>
          </div>
          <div className="filmstrip-list">
            {deck.slides.map((s, idx) => (
              <div key={s.id} className={`thumb-card ${idx === slideIdx ? "active" : ""}`} onClick={() => { setSlideIdx(idx); setSelectedElId(null); setEditingElId(null); }}>
                <div className="thumb-preview" style={{ background: s.background }}>
                  {s.elements.map((el) => (
                    <div key={el.id} style={{ position: "absolute", left: `${el.x}%`, top: `${el.y}%`, width: `${el.w}%`, height: `${el.h}%`, background: el.bg || undefined, borderRadius: el.shape === "circle" ? "50%" : 3, color: el.color, fontSize: 5, overflow: "hidden", padding: 1, fontWeight: el.bold ? 700 : 400 }}>
                      {el.type === "image" && el.src ? <img src={el.src} alt="" style={{ width: "100%", height: "100%", objectFit: "contain" }} /> : el.text}
                    </div>
                  ))}
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 11 }}>
                  <strong>#{idx + 1}</strong>
                  <div style={{ display: "flex", gap: 2 }}>
                    <button type="button" className="btn btn-icon" style={{ width: 20, height: 20, padding: 0 }} onClick={(e) => { e.stopPropagation(); if (idx > 0) { setDeck((p) => { const a = [...p.slides]; [a[idx - 1], a[idx]] = [a[idx], a[idx - 1]]; return { ...p, slides: a }; }); setSlideIdx(idx - 1); setDirty(true); } }}><ArrowUp size={11} /></button>
                    <button type="button" className="btn btn-icon" style={{ width: 20, height: 20, padding: 0 }} onClick={(e) => { e.stopPropagation(); if (idx < deck.slides.length - 1) { setDeck((p) => { const a = [...p.slides]; [a[idx + 1], a[idx]] = [a[idx], a[idx + 1]]; return { ...p, slides: a }; }); setSlideIdx(idx + 1); setDirty(true); } }}><ArrowDown size={11} /></button>
                    <button type="button" className="btn btn-icon" style={{ width: 20, height: 20, padding: 0 }} onClick={(e) => { e.stopPropagation(); const c: SlideData = JSON.parse(JSON.stringify(s)); c.id = nextId("s"); c.elements.forEach((x) => (x.id = nextId("el"))); setDeck((p) => ({ ...p, slides: [...p.slides.slice(0, idx + 1), c, ...p.slides.slice(idx + 1)] })); setSlideIdx(idx + 1); setDirty(true); }}><Copy size={11} /></button>
                    {deck.slides.length > 1 && (
                      <button type="button" className="btn btn-icon" style={{ width: 20, height: 20, padding: 0, color: "var(--danger)" }} onClick={(e) => { e.stopPropagation(); setDeck((p) => ({ ...p, slides: p.slides.filter((_, i) => i !== idx) })); setSlideIdx(Math.max(0, idx - 1)); setDirty(true); }}><Trash2 size={11} /></button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </aside>

        <div className="canvas-area">
          <div className="stage-wrap" onClick={() => { setSelectedElId(null); setEditingElId(null); }}>
            <div
              key={`${slide.id}-${animNonce}`}
              ref={canvasRef}
              className="slide-canvas"
              style={{
                background: slide.background,
                animation: animNonce > 0 && slide.transition !== "none" ? `tr-${slide.transition} ${slide.transition_duration || 0.45}s ease both` : undefined,
              }}
            >
              {slide.elements.map((el) => {
                const isSel = el.id === selectedElId;
                const isEdit = el.id === editingElId;
                return (
                  <div
                    key={el.id}
                    className={`slide-el ${isSel ? "selected" : ""}`}
                    onMouseDown={startDrag(el, "move")}
                    onClick={(e) => { e.stopPropagation(); setSelectedElId(el.id); }}
                    onDoubleClick={(e) => { e.stopPropagation(); if (el.type !== "image") { setSelectedElId(el.id); setEditingElId(el.id); } }}
                    style={{
                      left: `${el.x}%`, top: `${el.y}%`, width: `${el.w}%`, height: `${el.h}%`,
                      color: el.color, fontSize: el.font_size, fontWeight: el.bold ? 700 : 400,
                      fontStyle: el.italic ? "italic" : "normal", textDecoration: el.underline ? "underline" : "none",
                      justifyContent: el.align === "center" ? "center" : el.align === "right" ? "flex-end" : "flex-start",
                      textAlign: el.align, background: el.bg || undefined,
                      border: el.border_color ? `2px solid ${el.border_color}` : undefined,
                      borderRadius: el.shape === "circle" ? "50%" : el.shape === "pill" ? 999 : el.border_radius ?? 0,
                      opacity: el.opacity ?? 1,
                      animation: animNonce > 0 && el.animation !== "none" ? `anim-${el.animation} ${el.anim_duration || 0.55}s ease ${el.anim_delay || 0}s both` : undefined,
                    }}
                  >
                    {el.type === "image" && el.src ? (
                      <img src={el.src} alt="" draggable={false} style={{ width: "100%", height: "100%", objectFit: "contain", pointerEvents: "none" }} />
                    ) : isEdit ? (
                      <textarea autoFocus value={el.text} onChange={(e) => updateElement(el.id, { text: e.target.value })} onBlur={() => setEditingElId(null)} onMouseDown={(e) => e.stopPropagation()} style={{ width: "100%", height: "100%", border: "none", outline: "none", background: "transparent", color: "inherit", font: "inherit", textAlign: el.align, resize: "none" }} />
                    ) : (
                      <div style={{ width: "100%" }}>{el.text}</div>
                    )}
                    {isSel && !isEdit && <div className="resize-handle" onMouseDown={startDrag(el, "resize")} />}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="notes-bar no-print">
            <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)" }}>{t("Ghi chÃº diá»…n giáº£ (Speaker Notes)", "Speaker Notes")}</div>
            <textarea className="input-field" style={{ flex: 1, resize: "none", fontSize: 12 }} placeholder={t("Nháº­p lá»i thuyáº¿t trÃ¬nh cho slide nÃ y...", "Enter speaker notes...")} value={slide.notes} onChange={(e) => updateCurrentSlide((s) => ({ ...s, notes: e.target.value }))} />
          </div>
        </div>

        {macroOpen ? (
          <SlideMacroPanel open={macroOpen} canUndo={Boolean(undoDeck)} onRunCode={handleRunMacro} onUndo={() => { if (!undoDeck) return; setDeck(undoDeck); setUndoDeck(null); }} onClose={() => setMacroOpen(false)} />
        ) : aiOpen ? (
          <SlideAiPanel
            open={aiOpen}
            deck={deck}
            activeSlide={slide}
            onReplaceDeck={(nextDeck) => { setUndoDeck(deck); setDeck(nextDeck); setSlideIdx(0); setSelectedElId(null); setDirty(true); setAnimNonce((n) => n + 1); }}
            onUpdateNotes={(notes) => updateCurrentSlide((s) => ({ ...s, notes }))}
            onApplyRewrite={(title, body) => updateCurrentSlide((s) => { const els = [...s.elements]; if (els[0] && title) els[0] = { ...els[0], text: title }; if (els[1] && body) els[1] = { ...els[1], text: body }; return { ...s, elements: els }; })}
            onRunScript={handleRunMacro}
            onClose={() => setAiOpen(false)}
          />
        ) : (
          <aside className="slide-inspector no-print">
            <div style={{ fontWeight: 700, fontSize: 13, borderBottom: "1px solid var(--border)", paddingBottom: 6 }}>{t("Hiá»‡u á»©ng & Ná»n Slide", "Slide Background & Transition")}</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 5 }}>
              {BG_PRESETS.map((b) => (
                <button key={b.label} type="button" title={b.label} onClick={() => updateCurrentSlide((s) => ({ ...s, background: b.value }))} style={{ height: 24, borderRadius: 5, background: b.value, border: "1px solid var(--border)", cursor: "pointer" }} />
              ))}
            </div>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>{t("Chuyá»ƒn cáº£nh:", "Transition:")}</span>
              <select className="input-field" value={slide.transition} onChange={(e) => { updateCurrentSlide((s) => ({ ...s, transition: e.target.value as TransitionKind })); setAnimNonce((n) => n + 1); }}>
                {TRANSITIONS.map((tr) => <option key={tr.id} value={tr.id}>{lang === "en" ? tr.en : tr.vi}</option>)}
              </select>
            </label>

            {selectedEl ? (
              <>
                <div style={{ fontWeight: 700, fontSize: 13, borderTop: "1px solid var(--border)", paddingTop: 10 }}>{t("Thuá»™c tÃ­nh & Hiá»‡u á»©ng Khá»‘i", "Element Style & Animation")}</div>
                <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                  <button type="button" className={`btn btn-icon ${selectedEl.bold ? "active" : ""}`} onClick={() => updateElement(selectedEl.id, { bold: !selectedEl.bold })}><Bold size={13} /></button>
                  <button type="button" className={`btn btn-icon ${selectedEl.italic ? "active" : ""}`} onClick={() => updateElement(selectedEl.id, { italic: !selectedEl.italic })}><Italic size={13} /></button>
                  <button type="button" className={`btn btn-icon ${selectedEl.underline ? "active" : ""}`} onClick={() => updateElement(selectedEl.id, { underline: !selectedEl.underline })}><Underline size={13} /></button>
                  <button type="button" className={`btn btn-icon ${selectedEl.align === "left" ? "active" : ""}`} onClick={() => updateElement(selectedEl.id, { align: "left" })}><AlignLeft size={13} /></button>
                  <button type="button" className={`btn btn-icon ${selectedEl.align === "center" ? "active" : ""}`} onClick={() => updateElement(selectedEl.id, { align: "center" })}><AlignCenter size={13} /></button>
                  <button type="button" className={`btn btn-icon ${selectedEl.align === "right" ? "active" : ""}`} onClick={() => updateElement(selectedEl.id, { align: "right" })}><AlignRight size={13} /></button>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, fontSize: 12 }}>
                  <label style={{ display: "flex", flexDirection: "column", gap: 3 }}><span>{t("Cá»¡ chá»¯", "Size")}</span><input type="number" min={10} max={84} className="input-field" value={selectedEl.font_size} onChange={(e) => updateElement(selectedEl.id, { font_size: Number(e.target.value) || 18 })} /></label>
                  <label style={{ display: "flex", flexDirection: "column", gap: 3 }}><span>{t("Bo gÃ³c", "Radius")}</span><input type="number" min={0} max={999} className="input-field" value={selectedEl.border_radius ?? 0} onChange={(e) => updateElement(selectedEl.id, { border_radius: Number(e.target.value) || 0 })} /></label>
                  <label style={{ display: "flex", flexDirection: "column", gap: 3 }}><span>{t("MÃ u chá»¯", "Color")}</span><input type="color" value={selectedEl.color.startsWith("#") ? selectedEl.color : "#111827"} onChange={(e) => updateElement(selectedEl.id, { color: e.target.value })} style={{ width: "100%", height: 28 }} /></label>
                  <label style={{ display: "flex", flexDirection: "column", gap: 3 }}><span>{t("MÃ u ná»n", "Fill")}</span><input type="color" value={selectedEl.bg?.startsWith("#") ? selectedEl.bg : "#ffffff"} onChange={(e) => updateElement(selectedEl.id, { bg: e.target.value })} style={{ width: "100%", height: 28 }} /></label>
                </div>
                <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                  <span>{t("Hiá»‡u á»©ng xuáº¥t hiá»‡n:", "Animation:")}</span>
                  <select className="input-field" value={selectedEl.animation} onChange={(e) => { updateElement(selectedEl.id, { animation: e.target.value as AnimationKind }); setAnimNonce((n) => n + 1); }}>
                    {ANIMATIONS.map((a) => <option key={a.id} value={a.id}>{lang === "en" ? a.en : a.vi}</option>)}
                  </select>
                </label>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, fontSize: 12 }}>
                  <label style={{ display: "flex", flexDirection: "column", gap: 3 }}><span>{t("Trá»… (s)", "Delay")}</span><input type="number" step={0.1} min={0} max={5} className="input-field" value={selectedEl.anim_delay} onChange={(e) => updateElement(selectedEl.id, { anim_delay: Number(e.target.value) || 0 })} /></label>
                  <label style={{ display: "flex", flexDirection: "column", gap: 3 }}><span>{t("Tá»‘c Ä‘á»™ (s)", "Duration")}</span><input type="number" step={0.1} min={0.1} max={3} className="input-field" value={selectedEl.anim_duration} onChange={(e) => updateElement(selectedEl.id, { anim_duration: Number(e.target.value) || 0.5 })} /></label>
                </div>
              </>
            ) : (
              <div style={{ fontSize: 12, color: "var(--text-muted)", borderTop: "1px solid var(--border)", paddingTop: 10 }}>
                {t("Báº¥m chá»n má»™t khá»‘i trÃªn slide Ä‘á»ƒ chá»‰nh phÃ´ng chá»¯, mÃ u sáº¯c vÃ  hiá»‡u á»©ng xuáº¥t hiá»‡n.", "Click an element on the slide to edit typography, colors, and animations.")}
              </div>
            )}
          </aside>
        )}
      </div>

      <footer className="slide-statusbar no-print">
        <span>{deck.title} â€¢ {statusMsg}</span>
        <span>Slide {slideIdx + 1} / {deck.slides.length}</span>
      </footer>

      <TemplateGalleryModal open={tplOpen} onSelect={applyTemplate} onClose={() => setTplOpen(false)} />
      {presenting && <PresenterOverlay slides={deck.slides} startIndex={slideIdx} onExit={() => setPresenting(false)} />}
    </div>
  );
}

