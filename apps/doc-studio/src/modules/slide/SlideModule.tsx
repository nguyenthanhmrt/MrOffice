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
  Layers,
  LayoutTemplate,
  Play,
  Plus,
  Printer,
  Redo2,
  Save,
  Smile,
  Sparkles,
  Square,
  Trash2,
  Type,
  Underline,
  Undo2,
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

const QUICK_ICONS = ["🚀", "🎯", "📊", "💡", "✅", "⭐", "🔥", "📈", "🛡️", "⚡", "🏆", "📌", "💼", "🤖", "🌐", "❤️", "➡️", "⬇️", "✔️", "⚠️"];

interface SlideModuleProps {
  active: boolean;
  externalFilePath: string | null;
  onExternalFileConsumed: () => void;
  pendingTemplate?: SlideTemplateMeta | null;
  onPendingTemplateConsumed?: () => void;
  pendingIncomingDeck?: DeckData | null;
  onPendingIncomingDeckConsumed?: () => void;
  pendingExcelSlide?: { title: string; rows: string[][] } | null;
  onPendingExcelSlideConsumed?: () => void;
  onDirtyChange: (dirty: boolean) => void;
  onRecordRecent: (path: string) => void;
}

export function SlideModule({
  active,
  externalFilePath,
  onExternalFileConsumed,
  pendingTemplate,
  onPendingTemplateConsumed,
  pendingIncomingDeck,
  onPendingIncomingDeckConsumed,
  pendingExcelSlide,
  onPendingExcelSlideConsumed,
  onDirtyChange,
  onRecordRecent,
}: SlideModuleProps) {
  const [lang] = useAppLang();
  const t = useT();

  const [deck, setDeck] = useState<DeckData>(() => {
    try {
      const saved = localStorage.getItem("mroffice_slide_autosave_v3");
      if (saved) return JSON.parse(saved);
    } catch {}
    return createBlankDeck("vi");
  });
  const [slideIdx, setSlideIdx] = useState(0);
  const [selectedElId, setSelectedElId] = useState<string | null>(null);
  const [editingElId, setEditingElId] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  const [tplOpen, setTplOpen] = useState(false);
  const [iconMenuOpen, setIconMenuOpen] = useState(false);
  const [macroOpen, setMacroOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [presenting, setPresenting] = useState(false);
  const [animNonce, setAnimNonce] = useState(0);
  const [undoStack, setUndoStack] = useState<DeckData[]>([]);
  const [redoStack, setRedoStack] = useState<DeckData[]>([]);
  const [snapGuide, setSnapGuide] = useState<{ x?: boolean; y?: boolean }>({});
  const [statusMsg, setStatusMsg] = useState(() =>
    lang === "en" ? "Ready — 100 Templates, PPTX Import/Export & Animations" : "Sẵn sàng — 100 Mẫu, Đọc/Xuất PPTX & Hiệu ứng đầy đủ"
  );

  const canvasRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

  // Crash recovery auto-save
  useEffect(() => {
    if (!dirty) return;
    const id = window.setTimeout(() => {
      try { localStorage.setItem("mroffice_slide_autosave_v3", JSON.stringify(deck)); } catch {}
    }, 3500);
    return () => window.clearTimeout(id);
  }, [deck, dirty]);

  const commitDeck = useCallback((next: DeckData, msg?: string) => {
    setUndoStack((st) => [...st.slice(-24), JSON.parse(JSON.stringify(deck))]);
    setRedoStack([]);
    setDeck(next);
    setDirty(true);
    if (msg) setStatusMsg(msg);
  }, [deck]);

  const handleUndo = useCallback(() => {
    setUndoStack((st) => {
      if (st.length === 0) return st;
      const prev = st[st.length - 1];
      setRedoStack((r) => [...r.slice(-24), deck]);
      setDeck(prev);
      setStatusMsg(t("Đã hoàn tác (Ctrl+Z)", "Undid (Ctrl+Z)"));
      return st.slice(0, -1);
    });
  }, [deck, t]);

  const handleRedo = useCallback(() => {
    setRedoStack((st) => {
      if (st.length === 0) return st;
      const next = st[st.length - 1];
      setUndoStack((u) => [...u.slice(-24), deck]);
      setDeck(next);
      setStatusMsg(t("Đã làm lại (Ctrl+Y)", "Redid (Ctrl+Y)"));
      return st.slice(0, -1);
    });
  }, [deck, t]);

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
        setUndoStack([]);
        setRedoStack([]);
        onRecordRecent(filePath);
        setStatusMsg(t(`Đã mở: ${loaded.title}`, `Opened: ${loaded.title}`));
      } catch (err) {
        await message(String(err), { title: t("Lỗi mở bài trình chiếu", "Open Error"), kind: "error" });
      }
    },
    [onRecordRecent, t]
  );

  useEffect(() => {
    if (externalFilePath) {
      openDeckFromPath(externalFilePath).finally(() => onExternalFileConsumed());
    }
  }, [externalFilePath, openDeckFromPath, onExternalFileConsumed]);

  useEffect(() => {
    if (pendingTemplate) {
      setDeck(buildDeckFromTemplate(pendingTemplate, lang));
      setSlideIdx(0);
      setSelectedElId(null);
      setDirty(false);
      setAnimNonce((n) => n + 1);
      onPendingTemplateConsumed?.();
    }
  }, [pendingTemplate, lang, onPendingTemplateConsumed]);

  useEffect(() => {
    if (pendingIncomingDeck) {
      commitDeck(pendingIncomingDeck, t(`Đã chuyển từ Word sang ${pendingIncomingDeck.slides.length} Slide!`, `Converted from Word to ${pendingIncomingDeck.slides.length} slides!`));
      setSlideIdx(0);
      setAnimNonce((n) => n + 1);
      onPendingIncomingDeckConsumed?.();
    }
  }, [pendingIncomingDeck, commitDeck, t, onPendingIncomingDeckConsumed]);

  useEffect(() => {
    if (pendingExcelSlide) {
      const tableText = pendingExcelSlide.rows.map((r) => r.join("  |  ")).join("\n");
      const newSlide: SlideData = {
        id: nextId("s"),
        background: "#f8fafc",
        transition: "slideLeft",
        transition_duration: 0.45,
        notes: `Dữ liệu chèn từ Excel: ${pendingExcelSlide.title}`,
        elements: [
          { id: nextId("el"), type: "text", x: 6, y: 7, w: 88, h: 13, text: pendingExcelSlide.title, src: null, shape: "rect", font_size: 28, bold: true, italic: false, underline: false, align: "left", color: "#0f172a", bg: null, border_color: null, border_radius: 8, opacity: 1, animation: "flyLeft", anim_delay: 0.05, anim_duration: 0.5 },
          { id: nextId("el"), type: "shape", x: 6, y: 24, w: 88, h: 64, text: tableText, src: null, shape: "rounded", font_size: 16, bold: false, italic: false, underline: false, align: "left", color: "#1e293b", bg: "#ffffff", border_color: "#16a34a", border_radius: 12, opacity: 1, animation: "flyUp", anim_delay: 0.15, anim_duration: 0.5 },
        ],
      };
      commitDeck({ ...deck, slides: [...deck.slides, newSlide] }, t("Đã chèn bảng dữ liệu từ Excel sang Slide mới!", "Inserted Excel table as a new Slide!"));
      setSlideIdx(deck.slides.length);
      setAnimNonce((n) => n + 1);
      onPendingExcelSlideConsumed?.();
    }
  }, [pendingExcelSlide, deck, commitDeck, t, onPendingExcelSlideConsumed]);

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
      setStatusMsg(t(`Đã lưu/xuất: ${target}`, `Saved/Exported: ${target}`));
    } catch (err) {
      await message(String(err), { title: t("Lỗi lưu tệp", "Save Error"), kind: "error" });
    }
  };

  const handleSave = useCallback(async () => {
    if (!deck.path || deck.format !== "roslide") {
      await handleSaveAs("roslide");
      return;
    }
    try {
      await slideApi.save(deck.path, deck, "roslide");
      setDirty(false);
      setStatusMsg(t("Đã lưu bài trình chiếu", "Presentation saved"));
    } catch (err) {
      await message(String(err), { title: t("Lỗi lưu tệp", "Save Error"), kind: "error" });
    }
  }, [deck, t]);

  const handleOpen = async () => {
    const selected = await open({
      multiple: false,
      filters: [{ name: "PowerPoint & MrOffice Slide", extensions: ["pptx", "roslide"] }],
    });
    if (typeof selected === "string") await openDeckFromPath(selected);
  };

  const applyTemplate = (tpl: SlideTemplateMeta) => {
    commitDeck(buildDeckFromTemplate(tpl, lang), t(`Đã áp dụng mẫu: ${tpl.nameVi}`, `Applied template: ${tpl.nameEn}`));
    setSlideIdx(0);
    setSelectedElId(null);
    setAnimNonce((n) => n + 1);
  };

  const addElement = (kind: "text" | "shape" | "stat", shape: ShapeKind = "rounded", customText?: string, customSize?: number) => {
    const id = nextId("el");
    const el: SlideElement = {
      id,
      type: kind,
      x: 18,
      y: 25,
      w: customText ? 14 : kind === "stat" ? 28 : 44,
      h: customText ? 18 : kind === "stat" ? 36 : 18,
      text: customText ?? (kind === "stat" ? "99%\nChỉ số mới" : kind === "shape" ? t("Khung nội dung", "Shape Box") : t("Nhấp đúp để nhập chữ", "Double-click to edit")),
      src: null,
      shape,
      font_size: customSize ?? (kind === "stat" ? 26 : 22),
      bold: kind === "stat",
      italic: false,
      underline: false,
      align: kind === "text" && !customText ? "left" : "center",
      color: kind === "text" ? "#111827" : "#ffffff",
      bg: kind === "text" ? null : kind === "stat" ? "#ea580c" : "#2563eb",
      border_color: null,
      border_radius: shape === "circle" ? 999 : shape === "pill" ? 999 : 12,
      opacity: 1,
      animation: "flyUp",
      anim_delay: 0.1,
      anim_duration: 0.55,
    };
    setUndoStack((st) => [...st.slice(-24), JSON.parse(JSON.stringify(deck))]);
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
        elements: [...s.elements, { id, type: "image", x: 20, y: 18, w: 50, h: 55, text: "", src: dataUrl, shape: "rect", font_size: 16, bold: false, italic: false, underline: false, align: "center", color: "#111827", bg: null, border_color: null, border_radius: 8, opacity: 1, animation: "zoomPop", anim_delay: 0.1, anim_duration: 0.55 }],
      }));
      setSelectedElId(id);
    } catch (err) {
      await message(String(err), { title: t("Lỗi chèn ảnh", "Image Error"), kind: "error" });
    }
  };

  const bringLayer = (dir: 1 | -1) => {
    if (!selectedElId) return;
    updateCurrentSlide((s) => {
      const idx = s.elements.findIndex((e) => e.id === selectedElId);
      const target = idx + dir;
      if (idx < 0 || target < 0 || target >= s.elements.length) return s;
      const els = [...s.elements];
      [els[idx], els[target]] = [els[target], els[idx]];
      return { ...s, elements: els };
    });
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
        let nx = Math.max(-10, Math.min(95, Number((orig.x + dxPct).toFixed(1))));
        let ny = Math.max(-10, Math.min(95, Number((orig.y + dyPct).toFixed(1))));
        // Smart magnetic center snap guides
        let snapX = false;
        let snapY = false;
        const centerX = nx + orig.w / 2;
        const centerY = ny + orig.h / 2;
        if (Math.abs(centerX - 50) < 1.8) { nx = Number((50 - orig.w / 2).toFixed(1)); snapX = true; }
        if (Math.abs(centerY - 50) < 1.8) { ny = Number((50 - orig.h / 2).toFixed(1)); snapY = true; }
        setSnapGuide({ x: snapX, y: snapY });
        updateElement(el.id, { x: nx, y: ny });
      } else {
        updateElement(el.id, {
          w: Math.max(8, Math.min(100, Number((orig.w + dxPct).toFixed(1)))),
          h: Math.max(6, Math.min(100, Number((orig.h + dyPct).toFixed(1)))),
        });
      }
    };
    const onUp = () => {
      setSnapGuide({});
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const handleRunMacro = useCallback(
    (code: string) => {
      const res = runSlideMacro(deck, slideIdx, code);
      if (!res.error) {
        commitDeck(res.deck, res.logs[res.logs.length - 1] || "OK");
        setSlideIdx((i) => Math.min(i, Math.max(0, res.deck.slides.length - 1)));
        setAnimNonce((n) => n + 1);
      }
      return { logs: res.logs, error: res.error };
    },
    [deck, slideIdx, commitDeck]
  );

  useEffect(() => {
    if (!active || presenting) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key.toLowerCase() === "s") { e.preventDefault(); handleSave(); }
      else if (e.ctrlKey && e.key.toLowerCase() === "z" && !editingElId) { e.preventDefault(); handleUndo(); }
      else if (e.ctrlKey && e.key.toLowerCase() === "y" && !editingElId) { e.preventDefault(); handleRedo(); }
      else if (e.key === "F5") { e.preventDefault(); setPresenting(true); }
      else if (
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
  }, [active, presenting, selectedElId, editingElId, handleSave, handleUndo, handleRedo, updateCurrentSlide]);

  const addBlankSlide = () => {
    const s: SlideData = {
      id: nextId("s"),
      background: "#ffffff",
      transition: "slideLeft",
      transition_duration: 0.45,
      notes: "",
      elements: [
        { id: nextId("el"), type: "text", x: 7, y: 10, w: 86, h: 15, text: t("Tiêu đề Slide mới", "New Slide Title"), src: null, shape: "rect", font_size: 32, bold: true, italic: false, underline: false, align: "left", color: "#0f172a", bg: null, border_color: null, border_radius: 8, opacity: 1, animation: "flyLeft", anim_delay: 0.05, anim_duration: 0.5 },
        { id: nextId("el"), type: "text", x: 7, y: 30, w: 86, h: 50, text: t("• Nhấp đúp để chỉnh sửa\n• Kéo thả với đường gióng căn giữa thông minh\n• Chọn hiệu ứng ở bảng bên phải", "• Double-click to edit\n• Drag with Smart Snap Guides\n• Pick animations on the right"), src: null, shape: "rect", font_size: 20, bold: false, italic: false, underline: false, align: "left", color: "#334155", bg: null, border_color: null, border_radius: 8, opacity: 1, animation: "flyUp", anim_delay: 0.18, anim_duration: 0.55 },
      ],
    };
    commitDeck({ ...deck, slides: [...deck.slides.slice(0, slideIdx + 1), s, ...deck.slides.slice(slideIdx + 1)] });
    setSlideIdx(slideIdx + 1);
    setSelectedElId(null);
  };

  return (
    <div className="office-module-root">
      <div className="office-toolbar no-print">
        <button type="button" className="btn" onClick={addBlankSlide}><FilePlus2 size={14} /> + Slide</button>
        <button type="button" className="btn" onClick={handleOpen} title={t("Mở PowerPoint (.pptx) hoặc .roslide", "Open PowerPoint (.pptx) or .roslide")}><FolderOpen size={14} /> {t("Mở .pptx", "Open .pptx")}</button>
        <button type="button" className="btn btn-primary" onClick={handleSave}><Save size={14} /> {t("Lưu", "Save")}</button>
        <button type="button" className="btn" onClick={() => handleSaveAs("pptx")}><FileDown size={14} /> .pptx</button>
        <button type="button" className="btn" onClick={() => handleSaveAs("html")}>HTML</button>
        <button type="button" className="btn btn-icon" onClick={() => window.print()} title={t("In / Xuất PDF", "Print / Export PDF")}><Printer size={14} /></button>
        <button type="button" className="btn btn-icon" disabled={undoStack.length === 0} onClick={handleUndo} title="Undo (Ctrl+Z)"><Undo2 size={14} /></button>
        <button type="button" className="btn btn-icon" disabled={redoStack.length === 0} onClick={handleRedo} title="Redo (Ctrl+Y)"><Redo2 size={14} /></button>

        <span className="office-sep" />

        <button type="button" className="btn" onClick={() => addElement("text")}><Type size={14} /> {t("Chữ", "Text")}</button>
        <button type="button" className="btn" onClick={() => addElement("shape", "rounded")}><Square size={14} /> {t("Khung", "Box")}</button>
        <button type="button" className="btn" onClick={() => addElement("shape", "circle")}><Circle size={14} /> {t("Tròn", "Circle")}</button>
        <button type="button" className="btn" onClick={() => addElement("stat", "rounded")}>KPI</button>
        <button type="button" className="btn" onClick={addImage}><ImagePlus size={14} /> {t("Ảnh", "Image")}</button>
        <div style={{ position: "relative" }}>
          <button type="button" className={`btn ${iconMenuOpen ? "active" : ""}`} onClick={() => setIconMenuOpen((v) => !v)}><Smile size={14} /> Icon</button>
          {iconMenuOpen && (
            <div style={{ position: "absolute", top: "100%", left: 0, zIndex: 50, marginTop: 4, background: "var(--bg-surface)", border: "1px solid var(--border)", borderRadius: 8, padding: 8, display: "grid", gridTemplateColumns: "repeat(5, 34px)", gap: 4, boxShadow: "0 10px 24px rgba(0,0,0,0.2)" }}>
              {QUICK_ICONS.map((ic) => (
                <button key={ic} type="button" className="btn btn-icon" style={{ fontSize: 18 }} onClick={() => { addElement("text", "rect", ic, 44); setIconMenuOpen(false); }}>{ic}</button>
              ))}
            </div>
          )}
        </div>

        <span className="office-sep" />

        <button type="button" className="btn" onClick={() => setAnimNonce((n) => n + 1)}><Play size={13} /> FX</button>
        <button type="button" className="btn" onClick={() => setTplOpen(true)}><LayoutTemplate size={14} /> {t("100 Mẫu", "100 Tpl")}</button>
        <button type="button" className={`btn ${macroOpen ? "btn-primary" : ""}`} onClick={() => { setMacroOpen((v) => !v); setAiOpen(false); }}><Code2 size={14} /> Script</button>
        <button type="button" className={`btn ${aiOpen ? "btn-primary" : ""}`} onClick={() => { setAiOpen((v) => !v); setMacroOpen(false); }}><Sparkles size={14} /> AI</button>
        <button type="button" className="btn btn-primary" onClick={() => setPresenting(true)} title="F5"><Play size={14} /> F5</button>
        {selectedEl && (
          <>
            <button type="button" className="btn btn-icon" onClick={() => bringLayer(1)} title={t("Đưa lên trên", "Bring Forward")}><Layers size={13} /></button>
            <button type="button" className="btn btn-icon" style={{ color: "var(--danger)" }} onClick={() => { updateCurrentSlide((s) => ({ ...s, elements: s.elements.filter((x) => x.id !== selectedEl.id) })); setSelectedElId(null); }}><Trash2 size={13} /></button>
          </>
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
                    <button type="button" className="btn btn-icon" style={{ width: 20, height: 20, padding: 0 }} onClick={(e) => { e.stopPropagation(); if (idx > 0) { const a = [...deck.slides]; [a[idx - 1], a[idx]] = [a[idx], a[idx - 1]]; commitDeck({ ...deck, slides: a }); setSlideIdx(idx - 1); } }}><ArrowUp size={11} /></button>
                    <button type="button" className="btn btn-icon" style={{ width: 20, height: 20, padding: 0 }} onClick={(e) => { e.stopPropagation(); if (idx < deck.slides.length - 1) { const a = [...deck.slides]; [a[idx + 1], a[idx]] = [a[idx], a[idx + 1]]; commitDeck({ ...deck, slides: a }); setSlideIdx(idx + 1); } }}><ArrowDown size={11} /></button>
                    <button type="button" className="btn btn-icon" style={{ width: 20, height: 20, padding: 0 }} onClick={(e) => { e.stopPropagation(); const c: SlideData = JSON.parse(JSON.stringify(s)); c.id = nextId("s"); c.elements.forEach((x) => (x.id = nextId("el"))); commitDeck({ ...deck, slides: [...deck.slides.slice(0, idx + 1), c, ...deck.slides.slice(idx + 1)] }); setSlideIdx(idx + 1); }}><Copy size={11} /></button>
                    {deck.slides.length > 1 && (
                      <button type="button" className="btn btn-icon" style={{ width: 20, height: 20, padding: 0, color: "var(--danger)" }} onClick={(e) => { e.stopPropagation(); commitDeck({ ...deck, slides: deck.slides.filter((_, i) => i !== idx) }); setSlideIdx(Math.max(0, idx - 1)); }}><Trash2 size={11} /></button>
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
              {/* Smart Snap Guides */}
              {snapGuide.x && <div style={{ position: "absolute", left: "50%", top: 0, bottom: 0, width: 1, background: "#ef4444", pointerEvents: "none", zIndex: 99 }} />}
              {snapGuide.y && <div style={{ position: "absolute", top: "50%", left: 0, right: 0, height: 1, background: "#ef4444", pointerEvents: "none", zIndex: 99 }} />}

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
            <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)" }}>{t("Ghi chú diễn giả (Speaker Notes)", "Speaker Notes")}</div>
            <textarea className="input-field" style={{ flex: 1, resize: "none", fontSize: 12 }} placeholder={t("Nhập lời thuyết trình cho slide này...", "Enter speaker notes...")} value={slide.notes} onChange={(e) => updateCurrentSlide((s) => ({ ...s, notes: e.target.value }))} />
          </div>
        </div>

        {macroOpen ? (
          <SlideMacroPanel open={macroOpen} canUndo={undoStack.length > 0} onRunCode={handleRunMacro} onUndo={handleUndo} onClose={() => setMacroOpen(false)} />
        ) : aiOpen ? (
          <SlideAiPanel
            open={aiOpen}
            deck={deck}
            activeSlide={slide}
            onReplaceDeck={(nextDeck) => { commitDeck(nextDeck); setSlideIdx(0); setSelectedElId(null); setAnimNonce((n) => n + 1); }}
            onUpdateNotes={(notes) => updateCurrentSlide((s) => ({ ...s, notes }))}
            onApplyRewrite={(title, body) => updateCurrentSlide((s) => { const els = [...s.elements]; if (els[0] && title) els[0] = { ...els[0], text: title }; if (els[1] && body) els[1] = { ...els[1], text: body }; return { ...s, elements: els }; })}
            onRunScript={handleRunMacro}
            onClose={() => setAiOpen(false)}
          />
        ) : (
          <aside className="slide-inspector no-print">
            <div style={{ fontWeight: 700, fontSize: 13, borderBottom: "1px solid var(--border)", paddingBottom: 6 }}>{t("Hiệu ứng & Nền Slide", "Slide Background & Transition")}</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 5 }}>
              {BG_PRESETS.map((b) => (
                <button key={b.label} type="button" title={b.label} onClick={() => updateCurrentSlide((s) => ({ ...s, background: b.value }))} style={{ height: 24, borderRadius: 5, background: b.value, border: "1px solid var(--border)", cursor: "pointer" }} />
              ))}
            </div>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>{t("Chuyển cảnh:", "Transition:")}</span>
              <select className="input-field" value={slide.transition} onChange={(e) => { updateCurrentSlide((s) => ({ ...s, transition: e.target.value as TransitionKind })); setAnimNonce((n) => n + 1); }}>
                {TRANSITIONS.map((tr) => <option key={tr.id} value={tr.id}>{lang === "en" ? tr.en : tr.vi}</option>)}
              </select>
            </label>

            {selectedEl ? (
              <>
                <div style={{ fontWeight: 700, fontSize: 13, borderTop: "1px solid var(--border)", paddingTop: 10 }}>{t("Thuộc tính & Hiệu ứng Khối", "Element Style & Animation")}</div>
                <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                  <button type="button" className={`btn btn-icon ${selectedEl.bold ? "active" : ""}`} onClick={() => updateElement(selectedEl.id, { bold: !selectedEl.bold })}><Bold size={13} /></button>
                  <button type="button" className={`btn btn-icon ${selectedEl.italic ? "active" : ""}`} onClick={() => updateElement(selectedEl.id, { italic: !selectedEl.italic })}><Italic size={13} /></button>
                  <button type="button" className={`btn btn-icon ${selectedEl.underline ? "active" : ""}`} onClick={() => updateElement(selectedEl.id, { underline: !selectedEl.underline })}><Underline size={13} /></button>
                  <button type="button" className={`btn btn-icon ${selectedEl.align === "left" ? "active" : ""}`} onClick={() => updateElement(selectedEl.id, { align: "left" })}><AlignLeft size={13} /></button>
                  <button type="button" className={`btn btn-icon ${selectedEl.align === "center" ? "active" : ""}`} onClick={() => updateElement(selectedEl.id, { align: "center" })}><AlignCenter size={13} /></button>
                  <button type="button" className={`btn btn-icon ${selectedEl.align === "right" ? "active" : ""}`} onClick={() => updateElement(selectedEl.id, { align: "right" })}><AlignRight size={13} /></button>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, fontSize: 12 }}>
                  <label style={{ display: "flex", flexDirection: "column", gap: 3 }}><span>{t("Cỡ chữ", "Size")}</span><input type="number" min={10} max={84} className="input-field" value={selectedEl.font_size} onChange={(e) => updateElement(selectedEl.id, { font_size: Number(e.target.value) || 18 })} /></label>
                  <label style={{ display: "flex", flexDirection: "column", gap: 3 }}><span>{t("Bo góc", "Radius")}</span><input type="number" min={0} max={999} className="input-field" value={selectedEl.border_radius ?? 0} onChange={(e) => updateElement(selectedEl.id, { border_radius: Number(e.target.value) || 0 })} /></label>
                  <label style={{ display: "flex", flexDirection: "column", gap: 3 }}><span>{t("Màu chữ", "Color")}</span><input type="color" value={selectedEl.color.startsWith("#") ? selectedEl.color : "#111827"} onChange={(e) => updateElement(selectedEl.id, { color: e.target.value })} style={{ width: "100%", height: 28 }} /></label>
                  <label style={{ display: "flex", flexDirection: "column", gap: 3 }}><span>{t("Màu nền", "Fill")}</span><input type="color" value={selectedEl.bg?.startsWith("#") ? selectedEl.bg : "#ffffff"} onChange={(e) => updateElement(selectedEl.id, { bg: e.target.value })} style={{ width: "100%", height: 28 }} /></label>
                </div>
                <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                  <span>{t("Hiệu ứng xuất hiện:", "Animation:")}</span>
                  <select className="input-field" value={selectedEl.animation} onChange={(e) => { updateElement(selectedEl.id, { animation: e.target.value as AnimationKind }); setAnimNonce((n) => n + 1); }}>
                    {ANIMATIONS.map((a) => <option key={a.id} value={a.id}>{lang === "en" ? a.en : a.vi}</option>)}
                  </select>
                </label>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, fontSize: 12 }}>
                  <label style={{ display: "flex", flexDirection: "column", gap: 3 }}><span>{t("Trễ (s)", "Delay")}</span><input type="number" step={0.1} min={0} max={5} className="input-field" value={selectedEl.anim_delay} onChange={(e) => updateElement(selectedEl.id, { anim_delay: Number(e.target.value) || 0 })} /></label>
                  <label style={{ display: "flex", flexDirection: "column", gap: 3 }}><span>{t("Tốc độ (s)", "Duration")}</span><input type="number" step={0.1} min={0.1} max={3} className="input-field" value={selectedEl.anim_duration} onChange={(e) => updateElement(selectedEl.id, { anim_duration: Number(e.target.value) || 0.5 })} /></label>
                </div>
              </>
            ) : (
              <div style={{ fontSize: 12, color: "var(--text-muted)", borderTop: "1px solid var(--border)", paddingTop: 10 }}>
                {t("Bấm chọn một khối trên slide để chỉnh phông chữ, màu sắc và hiệu ứng xuất hiện.", "Click an element on the slide to edit typography, colors, and animations.")}
              </div>
            )}
          </aside>
        )}
      </div>

      <footer className="slide-statusbar no-print">
        <span>{deck.title} • {statusMsg}</span>
        <span>Slide {slideIdx + 1} / {deck.slides.length}</span>
      </footer>

      <TemplateGalleryModal open={tplOpen} onSelect={applyTemplate} onClose={() => setTplOpen(false)} />
      {presenting && <PresenterOverlay slides={deck.slides} startIndex={slideIdx} onExit={() => setPresenting(false)} />}
    </div>
  );
}
