import { useCallback, useEffect, useRef, useState } from "react";
import { message, open, save } from "@tauri-apps/plugin-dialog";
import {
  AlignCenter,
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignLeft,
  AlignRight,
  AlignStartHorizontal,
  AlignStartVertical,
  ArrowDown,
  ArrowUp,
  Bold,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Circle,
  Code2,
  Copy,
  FileDown,
  FilePlus2,
  FolderOpen,
  Grid3X3,
  HelpCircle,
  History,
  ImagePlus,
  Italic,
  Layers,
  LayoutTemplate,
  Lock,
  Menu,
  Palette,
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
  Unlock,
  X,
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
import {
  DESIGN_THEMES,
  DesignThemeDef,
  LESSON_BLOCKS,
  LessonBlockDef,
  SLIDE_LAYOUTS,
  SlideLayoutDef,
} from "./slideDesignPresets";
import { HelpModal, HelpTab } from "../../components/HelpModal";
import { loadUiTypography, saveUiTypography, UiTypography } from "../../lib/storage";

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
  const [presentStartIdx, setPresentStartIdx] = useState(0);
  const [copiedEl, setCopiedEl] = useState<SlideElement | null>(null);
  const [animNonce, setAnimNonce] = useState(0);
  const [undoStack, setUndoStack] = useState<DeckData[]>([]);
  const [redoStack, setRedoStack] = useState<DeckData[]>([]);
  const [editHistory, setEditHistory] = useState<Array<{ id: string; time: string; label: string; deck: DeckData }>>([]);
  const [ribbonTab, setRibbonTab] = useState<"home" | "insert" | "design" | "animate" | "present" | "view" | "scripts" | "help">("home");
  const [ribbonCollapsed, setRibbonCollapsed] = useState(false);
  const [fileMenuOpen, setFileMenuOpen] = useState(false);
  const [editMenuOpen, setEditMenuOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [layoutMenuOpen, setLayoutMenuOpen] = useState(false);
  const [showGrid, setShowGrid] = useState(false);
  const [showThirds, setShowThirds] = useState(false);
  const [showNotesBar, setShowNotesBar] = useState(true);
  const [canvasZoom, setCanvasZoom] = useState(100);
  const [helpOpen, setHelpOpen] = useState(false);
  const [helpTab, setHelpTab] = useState<HelpTab>("guide");
  const [uiTypo, setUiTypo] = useState<UiTypography>(() => loadUiTypography());
  const [snapGuide, setSnapGuide] = useState<{ x?: boolean; y?: boolean }>({});
  const [statusMsg, setStatusMsg] = useState(() =>
    lang === "en" ? "Ready — 100 Templates, Layouts, PPTX & Animations" : "Sẵn sàng — 100 Mẫu, Bố cục Thiết kế, PPTX & Hiệu ứng"
  );

  const adjustMenuFontSize = useCallback((delta: number) => {
    setUiTypo((prev) => {
      const next: UiTypography = { ...prev, fontSizePx: Math.max(11, Math.min(18, +(prev.fontSizePx + delta).toFixed(1))) };
      saveUiTypography(next);
      return next;
    });
  }, []);

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const deckRef = useRef<DeckData>(deck);
  deckRef.current = deck;

  const pushUndoSnapshot = useCallback((snapshot?: DeckData) => {
    const snap = structuredClone(snapshot ?? deckRef.current);
    setUndoStack((st) => [...st.slice(-29), snap]);
    setRedoStack([]);
  }, []);

  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

  // Crash recovery auto-save in browser idle time (prevents lag on large image decks)
  useEffect(() => {
    if (!dirty) return;
    const id = window.setTimeout(() => {
      const saveNow = () => {
        try { localStorage.setItem("mroffice_slide_autosave_v3", JSON.stringify(deck)); } catch {}
      };
      const ric = (window as unknown as { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback;
      if (ric) ric(saveNow);
      else saveNow();
    }, 3500);
    return () => window.clearTimeout(id);
  }, [deck, dirty]);

  const commitDeck = useCallback((next: DeckData, msg?: string) => {
    const snap = structuredClone(deck);
    setUndoStack((st) => [...st.slice(-24), snap]);
    setRedoStack([]);
    setEditHistory((h) => [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        time: new Date().toLocaleTimeString(),
        label: msg || `Slide #${slideIdx + 1}`,
        deck: snap,
      },
      ...h.slice(0, 24),
    ]);
    setDeck(next);
    setDirty(true);
    if (msg) setStatusMsg(msg);
  }, [deck, slideIdx]);

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((st) => st.slice(0, -1));
    setRedoStack((r) => [...r.slice(-24), deck]);
    setDeck(prev);
    setSlideIdx((i) => Math.max(0, Math.min(prev.slides.length - 1, i)));
    setDirty(true);
    setStatusMsg(t("Đã hoàn tác (Ctrl+Z)", "Undid (Ctrl+Z)"));
  }, [undoStack, deck, t]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((st) => st.slice(0, -1));
    setUndoStack((u) => [...u.slice(-24), deck]);
    setDeck(next);
    setSlideIdx((i) => Math.max(0, Math.min(next.slides.length - 1, i)));
    setDirty(true);
    setStatusMsg(t("Đã làm lại (Ctrl+Y)", "Redid (Ctrl+Y)"));
  }, [redoStack, deck, t]);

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
    (mutator: (s: SlideData) => SlideData, recordUndo = false) => {
      if (recordUndo) pushUndoSnapshot();
      setDeck((prev) => ({ ...prev, slides: prev.slides.map((s, i) => (i === slideIdx ? mutator(s) : s)) }));
      setDirty(true);
    },
    [slideIdx, pushUndoSnapshot]
  );

  const updateElement = useCallback(
    (elId: string, patch: Partial<SlideElement>, recordUndo = false) => {
      updateCurrentSlide((s) => ({ ...s, elements: s.elements.map((e) => (e.id === elId ? { ...e, ...patch } : e)) }), recordUndo);
    },
    [updateCurrentSlide]
  );

  const duplicateElement = useCallback(
    (source: SlideElement) => {
      const clone: SlideElement = {
        ...JSON.parse(JSON.stringify(source)),
        id: nextId("el"),
        x: Math.min(90, Number((source.x + 2.5).toFixed(1))),
        y: Math.min(90, Number((source.y + 2.5).toFixed(1))),
      };
      updateCurrentSlide((s) => ({ ...s, elements: [...s.elements, clone] }), true);
      setSelectedElId(clone.id);
      setStatusMsg(t("Đã nhân đôi đối tượng (Ctrl+D)", "Duplicated element (Ctrl+D)"));
    },
    [updateCurrentSlide, t]
  );

  const alignSelectedElement = useCallback(
    (mode: "left" | "centerH" | "right" | "top" | "centerV" | "bottom") => {
      if (!selectedEl) return;
      const patch: Partial<SlideElement> =
        mode === "left"
          ? { x: 4 }
          : mode === "centerH"
            ? { x: Number(((100 - selectedEl.w) / 2).toFixed(1)) }
            : mode === "right"
              ? { x: Number(Math.max(0, 96 - selectedEl.w).toFixed(1)) }
              : mode === "top"
                ? { y: 5 }
                : mode === "centerV"
                  ? { y: Number(((100 - selectedEl.h) / 2).toFixed(1)) }
                  : { y: Number(Math.max(0, 95 - selectedEl.h).toFixed(1)) };
      updateElement(selectedEl.id, patch, true);
    },
    [selectedEl, updateElement]
  );

  const applyBgAndTransitionToAll = useCallback(() => {
    commitDeck(
      {
        ...deck,
        slides: deck.slides.map((s) => ({
          ...s,
          background: slide.background,
          transition: slide.transition,
          transition_duration: slide.transition_duration,
        })),
      },
      t("Đã áp dụng nền & chuyển cảnh cho tất cả Slide!", "Applied background & transition to all slides!")
    );
  }, [deck, slide, commitDeck, t]);

  const handleSaveAs = async (preferred = "roslide") => {
    const target = await save({
      defaultPath: `${deck.title}.${preferred}`,
      filters: [
        { name: "MrOffice Slide (.roslide)", extensions: ["roslide"] },
        { name: t("Trình chiếu chuẩn (.pptx)", "Presentation (.pptx)"), extensions: ["pptx"] },
        { name: "HTML Presentation (.html)", extensions: ["html"] },
      ],
    });
    if (!target) return;
    const ext = target.split(".").pop()?.toLowerCase() || preferred;
    try {
      await slideApi.save(target, deck, ext);
      if (ext === "roslide" || ext === "pptx") {
        const newTitle = target.split(/[\\/]/).pop()?.replace(/\.[^.]+$/, "") || deck.title;
        setDeck((prev) => ({ ...prev, path: target, title: newTitle, format: ext }));
        onRecordRecent(target);
        setDirty(false);
      }
      setStatusMsg(t(`Đã lưu/xuất: ${target}`, `Saved/Exported: ${target}`));
    } catch (err) {
      await message(String(err), { title: t("Lỗi lưu tệp", "Save Error"), kind: "error" });
    }
  };

  const handleSave = useCallback(async () => {
    if (!deck.path || (deck.format !== "roslide" && deck.format !== "pptx")) {
      await handleSaveAs("pptx");
      return;
    }
    try {
      await slideApi.save(deck.path, deck, deck.format);
      setDirty(false);
      setStatusMsg(t("Đã lưu bài trình chiếu", "Presentation saved"));
    } catch (err) {
      await message(String(err), { title: t("Lỗi lưu tệp", "Save Error"), kind: "error" });
    }
  }, [deck, t]);

  const handleOpen = async () => {
    const selected = await open({
      multiple: false,
      filters: [{ name: t("Tệp Trình chiếu (.pptx, .roslide)", "Presentations (.pptx, .roslide)"), extensions: ["pptx", "roslide"] }],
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
    updateCurrentSlide((s) => ({ ...s, elements: [...s.elements, el] }), true);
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
      }), true);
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
    }, true);
  };

  type ResizeHandleDir = "move" | "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

  const startDrag = (el: SlideElement, mode: ResizeHandleDir) => (e: React.MouseEvent) => {
    if (editingElId === el.id) return;
    e.stopPropagation();
    e.preventDefault();
    setSelectedElId(el.id);
    const rect = canvasRef.current?.getBoundingClientRect();
    if (el.locked) {
      e.stopPropagation();
      setSelectedElId(el.id);
      return;
    }
    if (!rect) return;
    const startX = e.clientX;
    const startY = e.clientY;
    const orig = { x: el.x, y: el.y, w: el.w, h: el.h };
    const beforeDragSnapshot: DeckData = structuredClone(deckRef.current);
    let moved = false;
    let rafId: number | null = null;
    let latestEvt: MouseEvent | null = null;

    const applyMoveFrame = () => {
      rafId = null;
      const mv = latestEvt;
      if (!mv) return;
      const dxPct = ((mv.clientX - startX) / rect.width) * 100;
      const dyPct = ((mv.clientY - startY) / rect.height) * 100;
      if (!moved && (Math.abs(dxPct) > 0.2 || Math.abs(dyPct) > 0.2)) {
        moved = true;
        pushUndoSnapshot(beforeDragSnapshot);
      }
      if (mode === "move") {
        let nx = Math.max(-10, Math.min(95, Number((orig.x + dxPct).toFixed(1))));
        let ny = Math.max(-10, Math.min(95, Number((orig.y + dyPct).toFixed(1))));
        let snapX = false;
        let snapY = false;
        const centerX = nx + orig.w / 2;
        const centerY = ny + orig.h / 2;
        if (Math.abs(centerX - 50) < 1.8) { nx = Number((50 - orig.w / 2).toFixed(1)); snapX = true; }
        if (Math.abs(centerY - 50) < 1.8) { ny = Number((50 - orig.h / 2).toFixed(1)); snapY = true; }
        setSnapGuide({ x: snapX, y: snapY });
        updateElement(el.id, { x: nx, y: ny }, false);
      } else {
        let nx = orig.x;
        let ny = orig.y;
        let nw = orig.w;
        let nh = orig.h;
        if (mode.includes("e")) nw = Math.max(6, Math.min(100 - orig.x, orig.w + dxPct));
        if (mode.includes("s")) nh = Math.max(5, Math.min(100 - orig.y, orig.h + dyPct));
        if (mode.includes("w")) {
          const maxDelta = orig.w - 6;
          const d = Math.min(maxDelta, dxPct);
          nx = Math.max(-5, orig.x + d);
          nw = orig.w - (nx - orig.x);
        }
        if (mode.includes("n")) {
          const maxDelta = orig.h - 5;
          const d = Math.min(maxDelta, dyPct);
          ny = Math.max(-5, orig.y + d);
          nh = orig.h - (ny - orig.y);
        }
        updateElement(
          el.id,
          {
            x: Number(nx.toFixed(1)),
            y: Number(ny.toFixed(1)),
            w: Number(Math.max(6, nw).toFixed(1)),
            h: Number(Math.max(5, nh).toFixed(1)),
          },
          false
        );
      }
    };

    const onMove = (mv: MouseEvent) => {
      latestEvt = mv;
      if (rafId === null) {
        rafId = window.requestAnimationFrame(applyMoveFrame);
      }
    };
    const onUp = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        applyMoveFrame();
      }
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
      const isInput = document.activeElement?.tagName === "INPUT" || document.activeElement?.tagName === "TEXTAREA";
      if (e.ctrlKey && e.key.toLowerCase() === "s") { e.preventDefault(); handleSave(); return; }
      if (e.key === "F5") {
        e.preventDefault();
        setPresentStartIdx(e.shiftKey ? slideIdx : 0);
        setPresenting(true);
        return;
      }
      if (e.key === "Escape") {
        if (editingElId) setEditingElId(null);
        else setSelectedElId(null);
        return;
      }
      if (editingElId || isInput) return;

      if (e.ctrlKey && e.key.toLowerCase() === "z") { e.preventDefault(); handleUndo(); return; }
      if (e.ctrlKey && e.key.toLowerCase() === "y") { e.preventDefault(); handleRedo(); return; }
      if (e.ctrlKey && e.key.toLowerCase() === "c" && selectedEl) {
        e.preventDefault();
        setCopiedEl(JSON.parse(JSON.stringify(selectedEl)));
        setStatusMsg(t("Đã sao chép đối tượng (Ctrl+C)", "Copied element (Ctrl+C)"));
        return;
      }
      if (e.ctrlKey && e.key.toLowerCase() === "v" && copiedEl) {
        e.preventDefault();
        duplicateElement(copiedEl);
        return;
      }
      if (e.ctrlKey && e.key.toLowerCase() === "d" && selectedEl) {
        e.preventDefault();
        duplicateElement(selectedEl);
        return;
      }
      if (selectedEl && ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
        e.preventDefault();
        const step = e.shiftKey ? 2.5 : 0.5;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        updateElement(
          selectedEl.id,
          {
            x: Number(Math.max(-10, Math.min(95, selectedEl.x + dx)).toFixed(1)),
            y: Number(Math.max(-10, Math.min(95, selectedEl.y + dy)).toFixed(1)),
          },
          true
        );
        return;
      }
      if ((e.key === "Delete" || e.key === "Backspace") && selectedElId) {
        e.preventDefault();
        updateCurrentSlide((s) => ({ ...s, elements: s.elements.filter((x) => x.id !== selectedElId) }), true);
        setSelectedElId(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, presenting, slideIdx, selectedEl, selectedElId, copiedEl, editingElId, handleSave, handleUndo, handleRedo, duplicateElement, updateElement, updateCurrentSlide, t]);

  const addBlankSlide = () => {
    addSlideFromLayout(SLIDE_LAYOUTS[1]);
  };

  const addSlideFromLayout = (layout: SlideLayoutDef) => {
    const s = layout.build(lang);
    commitDeck(
      { ...deck, slides: [...deck.slides.slice(0, slideIdx + 1), s, ...deck.slides.slice(slideIdx + 1)] },
      t(`Đã thêm Slide bố cục "${layout.nameVi}"`, `Added "${layout.nameEn}" slide`)
    );
    setSlideIdx(slideIdx + 1);
    setSelectedElId(null);
    setLayoutMenuOpen(false);
  };

  const applyDesignTheme = (themeDef: DesignThemeDef) => {
    const nextSlides = deck.slides.map((s, idx) => ({
      ...s,
      background: idx === 0 ? themeDef.coverBg : themeDef.slideBg,
      elements: s.elements.map((el) => {
        if (idx === 0 && el.type === "text" && !el.bg) {
          return { ...el, color: "#ffffff" };
        }
        if (el.type === "text" && !el.bg) {
          return { ...el, color: el.bold && el.font_size >= 26 ? themeDef.titleColor : themeDef.bodyColor };
        }
        if (el.type === "stat") {
          return { ...el, bg: themeDef.accentBg, color: themeDef.accentText };
        }
        return el;
      }),
    }));
    commitDeck(
      { ...deck, slides: nextSlides },
      t(`Đã áp dụng bảng màu "${themeDef.nameVi}" cho toàn bộ bài`, `Applied "${themeDef.nameEn}" theme to deck`)
    );
  };

  const insertLessonBlock = (block: LessonBlockDef) => {
    const els = block.build(lang);
    updateCurrentSlide((s) => ({ ...s, elements: [...s.elements, ...els] }), true);
    setSelectedElId(els[0]?.id ?? null);
    setStatusMsg(t(`Đã chèn khối "${block.nameVi}"`, `Inserted "${block.nameEn}" block`));
  };

  return (
    <div className="office-module-root">
      <div className="ribbon-shell no-print">
        {/* ROW 1: Unified Ribbon Tab Bar */}
        <div className="ribbon-tabbar">
          <div className="ribbon-tabs-left">
            {/* File Dropdown */}
            <div style={{ position: "relative" }}>
              <button
                type="button"
                className="ribbon-file-btn"
                onClick={() => { setFileMenuOpen((v) => !v); setEditMenuOpen(false); setHistoryOpen(false); }}
              >
                <Menu size={13} /> {t("Tệp", "File")}
              </button>
              {fileMenuOpen && (
                <div
                  style={{
                    position: "absolute", top: "100%", left: 0, zIndex: 90, marginTop: 4, minWidth: 225,
                    background: "var(--bg-surface)", border: "1px solid var(--border)", borderRadius: 8,
                    padding: 5, display: "flex", flexDirection: "column", gap: 2, boxShadow: "0 12px 28px rgba(0,0,0,0.22)",
                  }}
                  onMouseLeave={() => setFileMenuOpen(false)}
                >
                  <button type="button" className="btn" style={{ justifyContent: "flex-start", fontSize: 12 }} onClick={() => { setFileMenuOpen(false); commitDeck(createBlankDeck(lang), t("Đã tạo bài trình chiếu mới", "Created new presentation")); setSlideIdx(0); setSelectedElId(null); }}><FilePlus2 size={13} /> {t("Bài trình chiếu mới", "New Presentation")}</button>
                  <button type="button" className="btn" style={{ justifyContent: "flex-start", fontSize: 12 }} onClick={() => { setFileMenuOpen(false); handleOpen(); }}><FolderOpen size={13} /> {t("Mở Trình chiếu (.pptx / .roslide)...", "Open (.pptx / .roslide)...")}</button>
                  <button type="button" className="btn" style={{ justifyContent: "space-between", fontSize: 12 }} onClick={() => { setFileMenuOpen(false); handleSave(); }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Save size={13} /> {t("Lưu", "Save")}</span>
                    <span style={{ opacity: 0.6, fontSize: 11 }}>Ctrl+S</span>
                  </button>
                  <div style={{ height: 1, background: "var(--border)", margin: "3px 0" }} />
                  <button type="button" className="btn" style={{ justifyContent: "flex-start", fontSize: 12 }} onClick={() => { setFileMenuOpen(false); handleSaveAs("pptx"); }}><FileDown size={13} /> {t("Xuất sang .pptx", "Export .pptx")}</button>
                  <button type="button" className="btn" style={{ justifyContent: "flex-start", fontSize: 12 }} onClick={() => { setFileMenuOpen(false); handleSaveAs("html"); }}><FileDown size={13} /> {t("Xuất trang web HTML", "Export HTML")}</button>
                  <div style={{ height: 1, background: "var(--border)", margin: "3px 0" }} />
                  <button type="button" className="btn" style={{ justifyContent: "flex-start", fontSize: 12 }} onClick={() => { setFileMenuOpen(false); window.print(); }}><Printer size={13} /> {t("In / Xuất PDF", "Print / Export PDF")}</button>
                </div>
              )}
            </div>

            {/* Edit Dropdown */}
            <div style={{ position: "relative" }}>
              <button
                type="button"
                className={`ribbon-tab-btn ${editMenuOpen ? "active" : ""}`}
                onClick={() => { setEditMenuOpen((v) => !v); setFileMenuOpen(false); setHistoryOpen(false); }}
              >
                {t("Chỉnh sửa ▾", "Edit ▾")}
              </button>
              {editMenuOpen && (
                <div
                  style={{
                    position: "absolute", top: "100%", left: 0, zIndex: 90, marginTop: 4, minWidth: 230,
                    background: "var(--bg-surface)", border: "1px solid var(--border)", borderRadius: 8,
                    padding: 5, display: "flex", flexDirection: "column", gap: 2, boxShadow: "0 12px 28px rgba(0,0,0,0.22)",
                  }}
                  onMouseLeave={() => setEditMenuOpen(false)}
                >
                  <button type="button" className="btn" disabled={undoStack.length === 0} style={{ justifyContent: "space-between", fontSize: 12 }} onClick={() => { setEditMenuOpen(false); handleUndo(); }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Undo2 size={13} /> {t("Hoàn tác", "Undo")}</span>
                    <span style={{ opacity: 0.6, fontSize: 11 }}>Ctrl+Z</span>
                  </button>
                  <button type="button" className="btn" disabled={redoStack.length === 0} style={{ justifyContent: "space-between", fontSize: 12 }} onClick={() => { setEditMenuOpen(false); handleRedo(); }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Redo2 size={13} /> {t("Phục hồi", "Redo")}</span>
                    <span style={{ opacity: 0.6, fontSize: 11 }}>Ctrl+Y</span>
                  </button>
                  <button type="button" className="btn" style={{ justifyContent: "flex-start", fontSize: 12 }} onClick={() => { setEditMenuOpen(false); setHistoryOpen((v) => !v); }}>
                    <History size={13} /> {t("Lịch sử chỉnh sửa", "Edit History")} ({editHistory.length})
                  </button>
                  <div style={{ height: 1, background: "var(--border)", margin: "3px 0" }} />
                  <button type="button" className="btn" disabled={!selectedEl} style={{ justifyContent: "space-between", fontSize: 12 }} onClick={() => { setEditMenuOpen(false); if (selectedEl) duplicateElement(selectedEl); }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Copy size={13} /> {t("Nhân đôi khối", "Duplicate")}</span>
                    <span style={{ opacity: 0.6, fontSize: 11 }}>Ctrl+D</span>
                  </button>
                  <button type="button" className="btn" disabled={!selectedEl} style={{ justifyContent: "flex-start", fontSize: 12 }} onClick={() => { setEditMenuOpen(false); if (selectedEl) updateElement(selectedEl.id, { locked: !selectedEl.locked }, true); }}>
                    {selectedEl?.locked ? <Unlock size={13} /> : <Lock size={13} />} {selectedEl?.locked ? t("Mở khóa vị trí", "Unlock Element") : t("Khóa vị trí khối", "Lock Element")}
                  </button>
                  <button type="button" className="btn" disabled={!selectedEl} style={{ justifyContent: "space-between", fontSize: 12, color: "var(--danger)" }} onClick={() => { setEditMenuOpen(false); if (selectedEl) { updateCurrentSlide((s) => ({ ...s, elements: s.elements.filter((x) => x.id !== selectedEl.id) }), true); setSelectedElId(null); } }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Trash2 size={13} /> {t("Xóa khối đang chọn", "Delete Element")}</span>
                    <span style={{ opacity: 0.6, fontSize: 11 }}>Del</span>
                  </button>
                </div>
              )}
            </div>

            {(
              [
                ["home", t("Trang chủ", "Home")],
                ["insert", t("Chèn & Đồ họa", "Insert & Graphics")],
                ["design", t("Thiết kế & Mẫu", "Design & Templates")],
                ["animate", t("Hiệu ứng", "Animations")],
                ["present", t("Trình chiếu", "Slideshow")],
                ["view", t("Xem", "View")],
                ["scripts", t("Script & AI", "Scripts & AI")],
                ["help", t("Trợ giúp", "Help")],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={`ribbon-tab-btn ${ribbonTab === id && !ribbonCollapsed ? "active" : ""}`}
                onClick={() => { setRibbonTab(id); setRibbonCollapsed(false); }}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Quick Access Right */}
          <div className="ribbon-quick-right">
            <button type="button" className="btn btn-icon" disabled={undoStack.length === 0} onClick={handleUndo} title="Undo (Ctrl+Z)"><Undo2 size={13} /></button>
            <button type="button" className="btn btn-icon" disabled={redoStack.length === 0} onClick={handleRedo} title="Redo (Ctrl+Y)"><Redo2 size={13} /></button>
            <div style={{ position: "relative" }}>
              <button type="button" className={`btn btn-icon ${historyOpen ? "active" : ""}`} onClick={() => { setHistoryOpen((v) => !v); setFileMenuOpen(false); setEditMenuOpen(false); }} title={t(`Lịch sử chỉnh sửa (${editHistory.length})`, `History (${editHistory.length})`)}><History size={13} /></button>
              {historyOpen && (
                <div style={{ position: "absolute", top: "100%", right: 0, zIndex: 90, marginTop: 4, width: 270, maxHeight: 300, overflowY: "auto", background: "var(--bg-surface)", border: "1px solid var(--border)", borderRadius: 8, padding: 8, display: "flex", flexDirection: "column", gap: 6, boxShadow: "0 14px 32px rgba(0,0,0,0.24)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12, fontWeight: 700 }}>
                    <span>{t("Lịch sử chỉnh sửa", "Edit History")} ({editHistory.length})</span>
                    <button type="button" className="btn btn-icon" style={{ width: 22, height: 22 }} onClick={() => setHistoryOpen(false)}><X size={12} /></button>
                  </div>
                  {editHistory.length === 0 ? (
                    <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>{t("Chưa có mốc lịch sử nào.", "No history snapshots yet.")}</div>
                  ) : (
                    editHistory.map((item) => (
                      <div key={item.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, padding: "5px 6px", borderRadius: 6, background: "var(--bg-surface-2)", fontSize: 11.5 }}>
                        <div style={{ overflow: "hidden" }}>
                          <div style={{ fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.label}</div>
                          <div style={{ fontSize: 10.5, color: "var(--text-muted)" }}>{item.time}</div>
                        </div>
                        <button type="button" className="btn btn-primary" style={{ fontSize: 10.5, padding: "2px 7px", flexShrink: 0 }} onClick={() => { setDeck(structuredClone(item.deck)); setSlideIdx(0); setHistoryOpen(false); setDirty(true); }}>
                          {t("Khôi phục", "Restore")}
                        </button>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
            <button type="button" className="btn btn-primary" style={{ height: 24, fontSize: 11.5, padding: "0 8px" }} onClick={() => { setPresentStartIdx(0); setPresenting(true); }} title="F5"><Play size={12} /> F5</button>
            <button type="button" className="btn btn-icon" onClick={() => setRibbonCollapsed((v) => !v)} title={ribbonCollapsed ? t("Mở rộng", "Expand") : t("Thu gọn", "Collapse")}>
              {ribbonCollapsed ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
            </button>
          </div>
        </div>

        {/* ROW 2: Ribbon Tab Body */}
        {!ribbonCollapsed && (
          <div className="ribbon-body">
            {ribbonTab === "home" && (
              <>
                <div className="ribbon-group">
                  <div className="ribbon-group-content">
                    <div className="ribbon-row">
                      <button type="button" className="btn btn-primary" style={{ height: 27, fontSize: 12 }} onClick={addBlankSlide}><FilePlus2 size={13} /> + Slide</button>
                      <div style={{ position: "relative" }}>
                        <button type="button" className={`ribbon-btn-sm ${layoutMenuOpen ? "active" : ""}`} onClick={() => setLayoutMenuOpen((v) => !v)}>
                          {t("Bố cục ▾", "Layout ▾")}
                        </button>
                        {layoutMenuOpen && (
                          <div style={{ position: "absolute", top: "100%", left: 0, zIndex: 85, marginTop: 4, minWidth: 205, background: "var(--bg-surface)", border: "1px solid var(--border)", borderRadius: 8, padding: 5, display: "flex", flexDirection: "column", gap: 3, boxShadow: "0 12px 28px rgba(0,0,0,0.22)" }} onMouseLeave={() => setLayoutMenuOpen(false)}>
                            {SLIDE_LAYOUTS.map((lay) => (
                              <button key={lay.id} type="button" className="btn" style={{ justifyContent: "flex-start", fontSize: 12 }} onClick={() => addSlideFromLayout(lay)}>
                                <LayoutTemplate size={12} /> {lang === "en" ? lay.nameEn : lay.nameVi}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="ribbon-row">
                      <button type="button" className="ribbon-btn-sm" onClick={() => setTplOpen(true)}><LayoutTemplate size={12} /> {t("100 Mẫu", "100 Templates")}</button>
                      <button type="button" className="ribbon-btn-sm" onClick={handleSave}><Save size={12} /> {t("Lưu", "Save")}</button>
                    </div>
                  </div>
                  <div className="ribbon-group-label">{t("Trang trình chiếu", "Slides")}</div>
                </div>

                <div className="ribbon-group">
                  <div className="ribbon-group-content">
                    <div className="ribbon-row">
                      <button type="button" className="ribbon-btn-sm" onClick={() => addElement("text")}><Type size={12} /> {t("Hộp chữ", "Text")}</button>
                      <button type="button" className="ribbon-btn-sm" onClick={() => addElement("shape", "rounded")}><Square size={12} /> {t("Khung", "Box")}</button>
                      <button type="button" className="ribbon-btn-sm" onClick={() => addElement("shape", "circle")}><Circle size={12} /> {t("Tròn", "Circle")}</button>
                    </div>
                    <div className="ribbon-row">
                      <button type="button" className="ribbon-btn-sm" onClick={addImage}><ImagePlus size={12} /> {t("Chèn ảnh", "Image")}</button>
                      <button type="button" className="ribbon-btn-sm" onClick={() => addElement("stat", "rounded")}>KPI</button>
                      <div style={{ position: "relative" }}>
                        <button type="button" className={`ribbon-btn-sm ${iconMenuOpen ? "active" : ""}`} onClick={() => setIconMenuOpen((v) => !v)}><Smile size={12} /> Icon</button>
                        {iconMenuOpen && (
                          <div style={{ position: "absolute", top: "100%", left: 0, zIndex: 85, marginTop: 4, background: "var(--bg-surface)", border: "1px solid var(--border)", borderRadius: 8, padding: 8, display: "grid", gridTemplateColumns: "repeat(5, 34px)", gap: 4, boxShadow: "0 10px 24px rgba(0,0,0,0.2)" }}>
                            {QUICK_ICONS.map((ic) => (
                              <button key={ic} type="button" className="btn btn-icon" style={{ fontSize: 18 }} onClick={() => { addElement("text", "rect", ic, 44); setIconMenuOpen(false); }}>{ic}</button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="ribbon-group-label">{t("Chèn nhanh", "Quick Insert")}</div>
                </div>

                <div className="ribbon-group">
                  <div className="ribbon-group-content">
                    <div className="ribbon-row">
                      <button type="button" className={`btn btn-icon ${selectedEl?.bold ? "active" : ""}`} disabled={!selectedEl} onClick={() => selectedEl && updateElement(selectedEl.id, { bold: !selectedEl.bold }, true)} title="Bold"><Bold size={13} /></button>
                      <button type="button" className={`btn btn-icon ${selectedEl?.italic ? "active" : ""}`} disabled={!selectedEl} onClick={() => selectedEl && updateElement(selectedEl.id, { italic: !selectedEl.italic }, true)} title="Italic"><Italic size={13} /></button>
                      <button type="button" className={`btn btn-icon ${selectedEl?.underline ? "active" : ""}`} disabled={!selectedEl} onClick={() => selectedEl && updateElement(selectedEl.id, { underline: !selectedEl.underline }, true)} title="Underline"><Underline size={13} /></button>
                      <button type="button" className={`btn btn-icon ${selectedEl?.shadow ? "active" : ""}`} disabled={!selectedEl} onClick={() => selectedEl && updateElement(selectedEl.id, { shadow: !selectedEl.shadow }, true)} title={t("Bật/tắt đổ bóng khối", "Toggle drop shadow")}>☁</button>
                      <button type="button" className={`btn btn-icon ${selectedEl?.locked ? "active" : ""}`} disabled={!selectedEl} onClick={() => selectedEl && updateElement(selectedEl.id, { locked: !selectedEl.locked }, true)} title={t("Khóa/Mở khóa khối", "Lock / Unlock")}>
                        {selectedEl?.locked ? <Lock size={13} /> : <Unlock size={13} />}
                      </button>
                    </div>
                    <div className="ribbon-row">
                      <button type="button" className="btn btn-icon" disabled={!selectedEl} onClick={() => selectedEl && duplicateElement(selectedEl)} title={t("Nhân đôi (Ctrl+D)", "Duplicate (Ctrl+D)")}><Copy size={13} /></button>
                      <button type="button" className="btn btn-icon" disabled={!selectedEl} onClick={() => bringLayer(1)} title={t("Đưa lên trên", "Bring Forward")}><Layers size={13} /><ArrowUp size={10} /></button>
                      <button type="button" className="btn btn-icon" disabled={!selectedEl} onClick={() => bringLayer(-1)} title={t("Đưa xuống dưới", "Send Backward")}><Layers size={13} /><ArrowDown size={10} /></button>
                      <button type="button" className="btn btn-icon" disabled={!selectedEl} style={{ color: "var(--danger)" }} onClick={() => { if (selectedEl) { updateCurrentSlide((s) => ({ ...s, elements: s.elements.filter((x) => x.id !== selectedEl.id) }), true); setSelectedElId(null); } }} title={t("Xóa khối (Del)", "Delete (Del)")}><Trash2 size={13} /></button>
                    </div>
                  </div>
                  <div className="ribbon-group-label">{t("Sắp xếp & Lớp", "Arrange & Layer")}</div>
                </div>
              </>
            )}

            {ribbonTab === "insert" && (
              <>
                <div className="ribbon-group">
                  <div className="ribbon-group-content">
                    <div className="ribbon-row">
                      <button type="button" className="ribbon-btn-sm" onClick={() => addElement("text")}><Type size={12} /> {t("Hộp chữ", "Text")}</button>
                      <button type="button" className="ribbon-btn-sm" onClick={addImage}><ImagePlus size={12} /> {t("Ảnh từ máy", "Image")}</button>
                      <button type="button" className="ribbon-btn-sm" onClick={() => addElement("shape", "rounded")}><Square size={12} /> {t("Khung bo góc", "Rounded")}</button>
                    </div>
                    <div className="ribbon-row">
                      <button type="button" className="ribbon-btn-sm" onClick={() => addElement("shape", "circle")}><Circle size={12} /> {t("Hình tròn", "Circle")}</button>
                      <button type="button" className="ribbon-btn-sm" onClick={() => addElement("shape", "pill", t("Nhãn nổi bật", "Badge Pill"), 16)}>{t("Thẻ Pill", "Pill Badge")}</button>
                      <button type="button" className="ribbon-btn-sm" onClick={() => addElement("stat", "rounded")}>KPI</button>
                    </div>
                  </div>
                  <div className="ribbon-group-label">{t("Hình khối & Đồ họa", "Shapes & Graphics")}</div>
                </div>

                <div className="ribbon-group" style={{ flex: 1 }}>
                  <div className="ribbon-group-content">
                    <div className="ribbon-row" style={{ flexWrap: "wrap", gap: 5 }}>
                      {LESSON_BLOCKS.map((blk) => (
                        <button key={blk.id} type="button" className="ribbon-btn-sm" onClick={() => insertLessonBlock(blk)}>
                          + {lang === "en" ? blk.nameEn : blk.nameVi}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="ribbon-group-label">{t("5 Khối Bài giảng & Thiết kế chèn 1-chạm (Giáo viên / Diễn giả)", "5 One-Click Lesson & Diagram Blocks (Teachers / Designers)")}</div>
                </div>
              </>
            )}

            {ribbonTab === "design" && (
              <>
                <div className="ribbon-group">
                  <div className="ribbon-group-content">
                    <div className="ribbon-row" style={{ flexWrap: "wrap", gap: 5 }}>
                      {DESIGN_THEMES.map((th) => (
                        <button key={th.id} type="button" className="ribbon-btn-sm" onClick={() => applyDesignTheme(th)}>
                          <span style={{ width: 10, height: 10, borderRadius: "50%", background: th.swatch, display: "inline-block" }} />
                          <span>{lang === "en" ? th.nameEn : th.nameVi}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="ribbon-group-label"><Palette size={10} style={{ verticalAlign: "middle" }} /> {t("6 Bảng Phối màu 1-chạm (Áp dụng toàn bộ bài)", "6 One-Click Color Themes (Entire Deck)")}</div>
                </div>

                <div className="ribbon-group">
                  <div className="ribbon-group-content">
                    <div className="ribbon-row">
                      <button type="button" className="btn btn-primary" style={{ height: 28, fontSize: 12 }} onClick={() => setTplOpen(true)}>
                        <LayoutTemplate size={14} /> {t("Thư viện 100 Mẫu Thiết kế", "100 Design Templates")}
                      </button>
                    </div>
                    <div className="ribbon-row">
                      {SLIDE_LAYOUTS.slice(0, 4).map((lay) => (
                        <button key={lay.id} type="button" className="ribbon-btn-sm" onClick={() => addSlideFromLayout(lay)}>
                          + {lang === "en" ? lay.nameEn : lay.nameVi}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="ribbon-group-label">{t("Mẫu & Bố cục Slide", "Templates & Layouts")}</div>
                </div>
              </>
            )}

            {ribbonTab === "animate" && (
              <>
                <div className="ribbon-group">
                  <div className="ribbon-group-content">
                    <div className="ribbon-row">
                      <button type="button" className="btn btn-primary" style={{ height: 28, fontSize: 12 }} onClick={() => setAnimNonce((n) => n + 1)}><Play size={13} /> {t("Xem thử hiệu ứng (FX)", "Preview FX")}</button>
                      <button type="button" className="ribbon-btn-sm" onClick={applyBgAndTransitionToAll}>{t("Áp dụng chuyển cảnh cho cả bài", "Apply Transition to All")}</button>
                    </div>
                    <div className="ribbon-row">
                      {TRANSITIONS.slice(0, 6).map((tr) => (
                        <button
                          key={tr.id}
                          type="button"
                          className={`ribbon-btn-sm ${slide.transition === tr.id ? "active" : ""}`}
                          onClick={() => { updateCurrentSlide((s) => ({ ...s, transition: tr.id }), true); setAnimNonce((n) => n + 1); }}
                        >
                          {lang === "en" ? tr.en : tr.vi.split(" (")[0]}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="ribbon-group-label">{t("Chuyển cảnh & Hiệu ứng khối", "Transitions & Animations")}</div>
                </div>
              </>
            )}

            {ribbonTab === "present" && (
              <>
                <div className="ribbon-group">
                  <div className="ribbon-group-content">
                    <div className="ribbon-row">
                      <button type="button" className="btn btn-primary" style={{ height: 28, fontSize: 12 }} onClick={() => { setPresentStartIdx(0); setPresenting(true); }}><Play size={14} /> {t("Trình chiếu từ đầu (F5)", "From Beginning (F5)")}</button>
                      <button type="button" className="btn" style={{ height: 28, fontSize: 12 }} onClick={() => { setPresentStartIdx(slideIdx); setPresenting(true); }}><Play size={13} /> {t("Từ trang hiện tại (Shift+F5)", "From Current (Shift+F5)")}</button>
                    </div>
                    <div className="ribbon-row">
                      <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                        {t("Trong khi chiếu: L = Laser đỏ • P = Bút vẽ bảng • N = Ghi chú • B/W = Màn hình đen/trắng", "While presenting: L = Laser • P = Draw Pen • N = Notes • B/W = Black/White")}
                      </span>
                    </div>
                  </div>
                  <div className="ribbon-group-label">{t("Điều khiển Trình chiếu Lớp học & Hội thảo", "Classroom & Conference Slideshow")}</div>
                </div>
              </>
            )}

            {ribbonTab === "view" && (
              <>
                <div className="ribbon-group">
                  <div className="ribbon-group-content">
                    <div className="ribbon-row">
                      <button type="button" className={`ribbon-btn-sm ${showGrid ? "active" : ""}`} onClick={() => setShowGrid((v) => !v)}><Grid3X3 size={12} /> {t("Lưới 12 cột", "12-Col Grid")}</button>
                      <button type="button" className={`ribbon-btn-sm ${showThirds ? "active" : ""}`} onClick={() => setShowThirds((v) => !v)}>{t("Tỷ lệ 1/3 (Rule of 3rds)", "Rule of Thirds")}</button>
                    </div>
                    <div className="ribbon-row">
                      <button type="button" className={`ribbon-btn-sm ${showNotesBar ? "active" : ""}`} onClick={() => setShowNotesBar((v) => !v)}>{t("Hiện ghi chú diễn giả", "Speaker Notes")}</button>
                    </div>
                  </div>
                  <div className="ribbon-group-label">{t("Lưới Thiết kế & Hiển thị", "Design Guides & View")}</div>
                </div>

                <div className="ribbon-group">
                  <div className="ribbon-group-content">
                    <div className="ribbon-row">
                      <button type="button" className="ribbon-btn-sm" onClick={() => setCanvasZoom((z) => Math.max(60, z - 10))}>−</button>
                      <button type="button" className="ribbon-btn-sm" onClick={() => setCanvasZoom(100)}>{canvasZoom}%</button>
                      <button type="button" className="ribbon-btn-sm" onClick={() => setCanvasZoom((z) => Math.min(140, z + 10))}>+</button>
                    </div>
                    <div className="ribbon-row">
                      <button type="button" className="ribbon-btn-sm" onClick={() => adjustMenuFontSize(-1)} title={t("Giảm cỡ chữ Menu", "Smaller Menu Font")}>A−</button>
                      <span style={{ fontSize: 11, color: "var(--text-muted)", minWidth: 32, textAlign: "center" }}>{uiTypo.fontSizePx}px</span>
                      <button type="button" className="ribbon-btn-sm" onClick={() => adjustMenuFontSize(1)} title={t("Tăng cỡ chữ Menu", "Larger Menu Font")}>A+</button>
                    </div>
                  </div>
                  <div className="ribbon-group-label">{t("Thu phóng & Cỡ Menu", "Zoom & Menu Font")}</div>
                </div>
              </>
            )}

            {ribbonTab === "scripts" && (
              <div className="ribbon-group">
                <div className="ribbon-group-content">
                  <div className="ribbon-row">
                    <button type="button" className={`btn ${macroOpen ? "btn-primary" : ""}`} style={{ height: 28, fontSize: 12 }} onClick={() => { setMacroOpen((v) => !v); setAiOpen(false); }}><Code2 size={14} /> {t("Trình Script tự động", "Slide Scripts")}</button>
                    <button type="button" className={`btn ${aiOpen ? "btn-primary" : ""}`} style={{ height: 28, fontSize: 12 }} onClick={() => { setAiOpen((v) => !v); setMacroOpen(false); }}><Sparkles size={14} /> {t("Trợ lý AI tạo Slide", "Slide AI Assistant")}</button>
                  </div>
                </div>
                <div className="ribbon-group-label">{t("Tự động hóa & AI", "Automation & AI")}</div>
              </div>
            )}

            {ribbonTab === "help" && (
              <div className="ribbon-group">
                <div className="ribbon-group-content">
                  <div className="ribbon-row">
                    <button type="button" className="btn" style={{ height: 28, fontSize: 12 }} onClick={() => { setHelpTab("guide"); setHelpOpen(true); }}><BookOpen size={14} /> {t("Hướng dẫn sử dụng", "User Guide")}</button>
                    <button type="button" className="btn" style={{ height: 28, fontSize: 12 }} onClick={() => { setHelpTab("shortcuts"); setHelpOpen(true); }}><HelpCircle size={14} /> {t("Phím tắt", "Shortcuts")}</button>
                    <button type="button" className="btn" style={{ height: 28, fontSize: 12 }} onClick={() => { setHelpTab("about"); setHelpOpen(true); }}>{t("Giới thiệu & Cập nhật", "About & Updates")}</button>
                  </div>
                </div>
                <div className="ribbon-group-label">{t("Hỗ trợ MrOffice Pro", "MrOffice Pro Help")}</div>
              </div>
            )}
          </div>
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
                transform: canvasZoom !== 100 ? `scale(${canvasZoom / 100})` : undefined,
                transformOrigin: "center center",
                animation: animNonce > 0 && slide.transition !== "none" ? `tr-${slide.transition} ${slide.transition_duration || 0.45}s ease both` : undefined,
              }}
            >
              {/* Designer 12-Column Grid */}
              {showGrid && (
                <div style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 90, display: "grid", gridTemplateColumns: "repeat(12, 1fr)", gap: 8, padding: "0 4%" }}>
                  {Array.from({ length: 12 }).map((_, i) => (
                    <div key={i} style={{ background: "rgba(37, 99, 235, 0.08)", borderLeft: "1px dashed rgba(37,99,235,0.22)", borderRight: "1px dashed rgba(37,99,235,0.22)" }} />
                  ))}
                </div>
              )}
              {/* Rule of Thirds Composition Guide */}
              {showThirds && (
                <div style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 91 }}>
                  <div style={{ position: "absolute", left: "33.33%", top: 0, bottom: 0, width: 1, borderLeft: "1px dashed rgba(239,68,68,0.55)" }} />
                  <div style={{ position: "absolute", left: "66.66%", top: 0, bottom: 0, width: 1, borderLeft: "1px dashed rgba(239,68,68,0.55)" }} />
                  <div style={{ position: "absolute", top: "33.33%", left: 0, right: 0, height: 1, borderTop: "1px dashed rgba(239,68,68,0.55)" }} />
                  <div style={{ position: "absolute", top: "66.66%", left: 0, right: 0, height: 1, borderTop: "1px dashed rgba(239,68,68,0.55)" }} />
                </div>
              )}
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
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      if (el.type !== "image" && !el.locked) {
                        pushUndoSnapshot();
                        setSelectedElId(el.id);
                        setEditingElId(el.id);
                      }
                    }}
                    style={{
                      left: `${el.x}%`, top: `${el.y}%`, width: `${el.w}%`, height: `${el.h}%`,
                      color: el.color, fontSize: el.font_size, fontWeight: el.bold ? 700 : 400,
                      fontStyle: el.italic ? "italic" : "normal", textDecoration: el.underline ? "underline" : "none",
                      justifyContent: el.align === "center" ? "center" : el.align === "right" ? "flex-end" : "flex-start",
                      textAlign: el.align, background: el.bg || undefined,
                      border: el.border_color ? `2px solid ${el.border_color}` : undefined,
                      borderRadius: el.shape === "circle" ? "50%" : el.shape === "pill" ? 999 : el.border_radius ?? 0,
                      opacity: el.opacity ?? 1,
                      transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
                      boxShadow: el.shadow ? "0 10px 24px rgba(15, 23, 42, 0.18)" : undefined,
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
                    {isSel && !isEdit && (
                      <>
                        {(["nw", "n", "ne", "e", "se", "s", "sw", "w"] as const).map((dir) => (
                          <div
                            key={dir}
                            className={`resize-handle rh-${dir}`}
                            onMouseDown={startDrag(el, dir)}
                          />
                        ))}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {showNotesBar && (
            <div className="notes-bar no-print">
              <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)" }}>{t("Ghi chú diễn giả (Speaker Notes)", "Speaker Notes")}</div>
              <textarea className="input-field" style={{ flex: 1, resize: "none", fontSize: 12 }} placeholder={t("Nhập lời thuyết trình cho slide này...", "Enter speaker notes...")} value={slide.notes} onFocus={() => pushUndoSnapshot()} onChange={(e) => updateCurrentSlide((s) => ({ ...s, notes: e.target.value }))} />
            </div>
          )}
        </div>

        {macroOpen ? (
          <SlideMacroPanel open={macroOpen} canUndo={undoStack.length > 0} onRunCode={handleRunMacro} onUndo={handleUndo} onClose={() => setMacroOpen(false)} />
        ) : aiOpen ? (
          <SlideAiPanel
            open={aiOpen}
            deck={deck}
            activeSlide={slide}
            onReplaceDeck={(nextDeck) => { commitDeck(nextDeck); setSlideIdx(0); setSelectedElId(null); setAnimNonce((n) => n + 1); }}
            onUpdateNotes={(notes) => updateCurrentSlide((s) => ({ ...s, notes }), true)}
            onApplyRewrite={(title, body) => updateCurrentSlide((s) => {
              const els = [...s.elements];
              const textIndices = els
                .map((el, idx) => (el.type === "text" ? idx : -1))
                .filter((idx) => idx >= 0);
              if (textIndices[0] !== undefined && title) els[textIndices[0]] = { ...els[textIndices[0]], text: title };
              if (textIndices[1] !== undefined && body) els[textIndices[1]] = { ...els[textIndices[1]], text: body };
              return { ...s, elements: els };
            }, true)}
            onRunScript={handleRunMacro}
            onClose={() => setAiOpen(false)}
          />
        ) : (
          <aside className="slide-inspector no-print">
            <div style={{ fontWeight: 700, fontSize: 13, borderBottom: "1px solid var(--border)", paddingBottom: 6 }}>{t("Hiệu ứng & Nền Slide", "Slide Background & Transition")}</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 5 }}>
              {BG_PRESETS.map((b) => (
                <button key={b.label} type="button" title={b.label} onClick={() => updateCurrentSlide((s) => ({ ...s, background: b.value }), true)} style={{ height: 24, borderRadius: 5, background: b.value, border: "1px solid var(--border)", cursor: "pointer" }} />
              ))}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12 }}>
              <span style={{ whiteSpace: "nowrap" }}>{t("Màu nền tùy chọn:", "Custom bg:")}</span>
              <input
                type="color"
                value={slide.background.startsWith("#") ? slide.background : "#ffffff"}
                onChange={(e) => updateCurrentSlide((s) => ({ ...s, background: e.target.value }), true)}
                style={{ width: 34, height: 24, padding: 1, border: "1px solid var(--border)", borderRadius: 4, cursor: "pointer" }}
              />
            </div>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>{t("Chuyển cảnh:", "Transition:")}</span>
              <select className="input-field" value={slide.transition} onChange={(e) => { updateCurrentSlide((s) => ({ ...s, transition: e.target.value as TransitionKind }), true); setAnimNonce((n) => n + 1); }}>
                {TRANSITIONS.map((tr) => <option key={tr.id} value={tr.id}>{lang === "en" ? tr.en : tr.vi}</option>)}
              </select>
            </label>
            <button type="button" className="btn" style={{ justifyContent: "center", fontSize: 11.5 }} onClick={applyBgAndTransitionToAll}>
              {t("Áp dụng nền & chuyển cảnh cho tất cả Slide", "Apply background & transition to all")}
            </button>

            {selectedEl ? (
              <>
                <div style={{ fontWeight: 700, fontSize: 13, borderTop: "1px solid var(--border)", paddingTop: 10 }}>{t("Thuộc tính & Hiệu ứng Khối", "Element Style & Animation")}</div>
                <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                  <button type="button" className={`btn btn-icon ${selectedEl.bold ? "active" : ""}`} onClick={() => updateElement(selectedEl.id, { bold: !selectedEl.bold }, true)} title="Bold"><Bold size={13} /></button>
                  <button type="button" className={`btn btn-icon ${selectedEl.italic ? "active" : ""}`} onClick={() => updateElement(selectedEl.id, { italic: !selectedEl.italic }, true)} title="Italic"><Italic size={13} /></button>
                  <button type="button" className={`btn btn-icon ${selectedEl.underline ? "active" : ""}`} onClick={() => updateElement(selectedEl.id, { underline: !selectedEl.underline }, true)} title="Underline"><Underline size={13} /></button>
                  <button type="button" className={`btn btn-icon ${selectedEl.align === "left" ? "active" : ""}`} onClick={() => updateElement(selectedEl.id, { align: "left" }, true)} title={t("Canh trái chữ", "Align text left")}><AlignLeft size={13} /></button>
                  <button type="button" className={`btn btn-icon ${selectedEl.align === "center" ? "active" : ""}`} onClick={() => updateElement(selectedEl.id, { align: "center" }, true)} title={t("Canh giữa chữ", "Align text center")}><AlignCenter size={13} /></button>
                  <button type="button" className={`btn btn-icon ${selectedEl.align === "right" ? "active" : ""}`} onClick={() => updateElement(selectedEl.id, { align: "right" }, true)} title={t("Canh phải chữ", "Align text right")}><AlignRight size={13} /></button>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>{t("Căn vị trí khối trên Slide:", "Align on Slide:")}</span>
                  <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                    <button type="button" className="btn btn-icon" onClick={() => alignSelectedElement("left")} title={t("Sát mép trái", "Align Left")}><AlignStartVertical size={13} /></button>
                    <button type="button" className="btn btn-icon" onClick={() => alignSelectedElement("centerH")} title={t("Căn giữa ngang", "Center Horizontally")}><AlignCenterVertical size={13} /></button>
                    <button type="button" className="btn btn-icon" onClick={() => alignSelectedElement("right")} title={t("Sát mép phải", "Align Right")}><AlignEndVertical size={13} /></button>
                    <button type="button" className="btn btn-icon" onClick={() => alignSelectedElement("top")} title={t("Sát mép trên", "Align Top")}><AlignStartHorizontal size={13} /></button>
                    <button type="button" className="btn btn-icon" onClick={() => alignSelectedElement("centerV")} title={t("Căn giữa dọc", "Center Vertically")}><AlignCenterHorizontal size={13} /></button>
                    <button type="button" className="btn btn-icon" onClick={() => alignSelectedElement("bottom")} title={t("Sát mép dưới", "Align Bottom")}><AlignEndHorizontal size={13} /></button>
                  </div>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, fontSize: 12 }}>
                  <label style={{ display: "flex", flexDirection: "column", gap: 3 }}><span>{t("Cỡ chữ", "Size")}</span><input type="number" min={10} max={96} className="input-field" value={selectedEl.font_size} onChange={(e) => updateElement(selectedEl.id, { font_size: Number(e.target.value) || 18 }, true)} /></label>
                  <label style={{ display: "flex", flexDirection: "column", gap: 3 }}><span>{t("Bo góc", "Radius")}</span><input type="number" min={0} max={999} className="input-field" value={selectedEl.border_radius ?? 0} onChange={(e) => updateElement(selectedEl.id, { border_radius: Number(e.target.value) || 0 }, true)} /></label>
                  <label style={{ display: "flex", flexDirection: "column", gap: 3 }}><span>{t("Màu chữ", "Color")}</span><input type="color" value={selectedEl.color.startsWith("#") ? selectedEl.color : "#111827"} onChange={(e) => updateElement(selectedEl.id, { color: e.target.value }, true)} style={{ width: "100%", height: 28 }} /></label>
                  <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                    <span>{t("Màu nền", "Fill")}</span>
                    <div style={{ display: "flex", gap: 4 }}>
                      <input type="color" value={selectedEl.bg?.startsWith("#") ? selectedEl.bg : "#ffffff"} onChange={(e) => updateElement(selectedEl.id, { bg: e.target.value }, true)} style={{ flex: 1, height: 28 }} />
                      <button type="button" className="btn" style={{ padding: "2px 6px", fontSize: 11 }} onClick={() => updateElement(selectedEl.id, { bg: null }, true)} title={t("Đặt nền trong suốt", "Transparent fill")}>{t("Không", "None")}</button>
                    </div>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                    <span>{t("Màu viền", "Border")}</span>
                    <div style={{ display: "flex", gap: 4 }}>
                      <input type="color" value={selectedEl.border_color?.startsWith("#") ? selectedEl.border_color : "#2563eb"} onChange={(e) => updateElement(selectedEl.id, { border_color: e.target.value }, true)} style={{ flex: 1, height: 28 }} />
                      <button type="button" className="btn" style={{ padding: "2px 6px", fontSize: 11 }} onClick={() => updateElement(selectedEl.id, { border_color: null }, true)} title={t("Bỏ viền", "No border")}>{t("Bỏ", "Off")}</button>
                    </div>
                  </div>
                  <label style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                    <span>{t("Độ mờ", "Opacity")} ({Math.round((selectedEl.opacity ?? 1) * 100)}%)</span>
                    <input type="range" min={10} max={100} value={Math.round((selectedEl.opacity ?? 1) * 100)} onMouseDown={() => pushUndoSnapshot()} onChange={(e) => updateElement(selectedEl.id, { opacity: Number(e.target.value) / 100 }, false)} />
                  </label>
                  <label style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                    <span>{t("Xoay góc", "Rotate")} ({selectedEl.rotation ?? 0}°)</span>
                    <input type="range" min={-180} max={180} value={selectedEl.rotation ?? 0} onMouseDown={() => pushUndoSnapshot()} onChange={(e) => updateElement(selectedEl.id, { rotation: Number(e.target.value) }, false)} />
                  </label>
                  <div style={{ display: "flex", alignItems: "flex-end", gap: 4 }}>
                    <button type="button" className={`btn ${selectedEl.shadow ? "active" : ""}`} style={{ flex: 1, fontSize: 11, padding: "4px 6px" }} onClick={() => updateElement(selectedEl.id, { shadow: !selectedEl.shadow }, true)}>
                      {t("Đổ bóng", "Shadow")}
                    </button>
                    <button type="button" className={`btn ${selectedEl.locked ? "active" : ""}`} style={{ flex: 1, fontSize: 11, padding: "4px 6px" }} onClick={() => updateElement(selectedEl.id, { locked: !selectedEl.locked }, true)}>
                      {selectedEl.locked ? t("Đã khóa", "Locked") : t("Khóa", "Lock")}
                    </button>
                  </div>
                </div>
                <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                  <span>{t("Hiệu ứng xuất hiện:", "Animation:")}</span>
                  <select className="input-field" value={selectedEl.animation} onChange={(e) => { updateElement(selectedEl.id, { animation: e.target.value as AnimationKind }, true); setAnimNonce((n) => n + 1); }}>
                    {ANIMATIONS.map((a) => <option key={a.id} value={a.id}>{lang === "en" ? a.en : a.vi}</option>)}
                  </select>
                </label>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, fontSize: 12 }}>
                  <label style={{ display: "flex", flexDirection: "column", gap: 3 }}><span>{t("Trễ (s)", "Delay")}</span><input type="number" step={0.1} min={0} max={5} className="input-field" value={selectedEl.anim_delay} onChange={(e) => updateElement(selectedEl.id, { anim_delay: Number(e.target.value) || 0 }, true)} /></label>
                  <label style={{ display: "flex", flexDirection: "column", gap: 3 }}><span>{t("Tốc độ (s)", "Duration")}</span><input type="number" step={0.1} min={0.1} max={3} className="input-field" value={selectedEl.anim_duration} onChange={(e) => updateElement(selectedEl.id, { anim_duration: Number(e.target.value) || 0.5 }, true)} /></label>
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
      <HelpModal open={helpOpen} initialTab={helpTab} onClose={() => setHelpOpen(false)} />
      {presenting && <PresenterOverlay slides={deck.slides} startIndex={presentStartIdx} onExit={() => setPresenting(false)} />}

      {/* Dedicated Multi-Slide Print / PDF Deck (hidden on screen, printed 1 slide per 16:9 page) */}
      <div className="slide-print-deck">
        {deck.slides.map((s) => (
          <div key={s.id} className="slide-print-page" style={{ background: s.background }}>
            {s.elements.map((el) => (
              <div
                key={el.id}
                className="slide-el"
                style={{
                  left: `${el.x}%`, top: `${el.y}%`, width: `${el.w}%`, height: `${el.h}%`,
                  color: el.color, fontSize: el.font_size, fontWeight: el.bold ? 700 : 400,
                  fontStyle: el.italic ? "italic" : "normal", textDecoration: el.underline ? "underline" : "none",
                  justifyContent: el.align === "center" ? "center" : el.align === "right" ? "flex-end" : "flex-start",
                  textAlign: el.align, background: el.bg || undefined,
                  border: el.border_color ? `2px solid ${el.border_color}` : undefined,
                  borderRadius: el.shape === "circle" ? "50%" : el.shape === "pill" ? 999 : el.border_radius ?? 0,
                  opacity: el.opacity ?? 1,
                }}
              >
                {el.type === "image" && el.src ? (
                  <img src={el.src} alt="" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
                ) : (
                  <div style={{ width: "100%" }}>{el.text}</div>
                )}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
