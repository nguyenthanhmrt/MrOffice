import { useCallback, useEffect, useRef, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { ask, message, open, save } from "@tauri-apps/plugin-dialog";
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
  Globe,
  Home,
  ImagePlus,
  Italic,
  LayoutTemplate,
  Palette,
  Play,
  Plus,
  Save,
  Sparkles,
  Square,
  Trash2,
  Type,
  Underline,
} from "lucide-react";
import "./styles/slide.css";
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
} from "./lib/slideApi";
import { AppTheme, loadSlideTheme, saveSlideTheme, SLIDE_THEMES, useAppLang, useT } from "./lib/i18n";
import { buildDeckFromTemplate, createBlankDeck, SlideTemplateMeta } from "./lib/slideTemplates";
import { runSlideMacro } from "./lib/slideMacros";
import { TemplateGalleryModal } from "./components/TemplateGalleryModal";
import { SlideMacroPanel } from "./components/SlideMacroPanel";
import { SlideAiPanel } from "./components/SlideAiPanel";
import { PresenterOverlay } from "./components/PresenterOverlay";
import {
  clearSlideRecent,
  loadSlideRecent,
  recordSlideRecent,
  SlideRecentFile,
  SlideStartScreen,
} from "./components/SlideStartScreen";

export default function App() {
  const [lang, setLang] = useAppLang();
  const t = useT();

  const [theme, setTheme] = useState<AppTheme>(() => loadSlideTheme());
  useEffect(() => {
    saveSlideTheme(theme);
  }, [theme]);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = lang === "en" ? "MrOffice Slide — Presentation" : "MrOffice Slide — Trình chiếu PowerPoint";
  }, [lang]);

  const [showStart, setShowStart] = useState(true);
  const [hasEntered, setHasEntered] = useState(false);
  const [recentFiles, setRecentFiles] = useState<SlideRecentFile[]>(() => loadSlideRecent());

  const [deck, setDeck] = useState<DeckData>(() => createBlankDeck("vi"));
  const [slideIdx, setSlideIdx] = useState(0);
  const [selectedElId, setSelectedElId] = useState<string | null>(null);
  const [editingElId, setEditingElId] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const dirtyRef = useRef(false);
  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);

  const [tplOpen, setTplOpen] = useState(false);
  const [macroOpen, setMacroOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [presenting, setPresenting] = useState(false);
  const [animNonce, setAnimNonce] = useState(0);
  const [undoDeck, setUndoDeck] = useState<DeckData | null>(null);
  const [statusMsg, setStatusMsg] = useState(() =>
    lang === "en" ? "Ready — 100 Templates & Full Animations" : "Sẵn sàng — 100 Mẫu & Hiệu ứng đầy đủ"
  );

  const canvasRef = useRef<HTMLDivElement | null>(null);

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
        setShowStart(false);
        setHasEntered(true);
        setRecentFiles(recordSlideRecent(filePath));
        setStatusMsg(t(`Đã mở: ${loaded.title}`, `Opened: ${loaded.title}`));
      } catch (err) {
        await message(String(err), { title: t("Lỗi mở tệp", "Open Error"), kind: "error" });
      }
    },
    [t]
  );

  useEffect(() => {
    slideApi
      .getInitialFile()
      .then((p) => {
        if (p) openDeckFromPath(p);
      })
      .catch(() => {});
  }, [openDeckFromPath]);

  // Close guard
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    try {
      const win = getCurrentWindow();
      win
        .onCloseRequested(async (ev) => {
          if (dirtyRef.current) {
            ev.preventDefault();
            const ok = await ask(
              lang === "en"
                ? "Current presentation has unsaved changes. Close MrOffice Slide?"
                : "Bài thuyết trình có thay đổi chưa lưu. Bạn có chắc muốn đóng MrOffice Slide?",
              { title: lang === "en" ? "Confirm Close" : "Xác nhận đóng", kind: "warning" }
            );
            if (ok) await win.destroy();
          }
        })
        .then((fn) => (unlisten = fn))
        .catch(() => {});
    } catch {}
    return () => {
      if (unlisten) unlisten();
    };
  }, [lang]);

  const updateCurrentSlide = useCallback(
    (mutator: (s: SlideData) => SlideData) => {
      setDeck((prev) => ({
        ...prev,
        slides: prev.slides.map((s, idx) => (idx === slideIdx ? mutator(s) : s)),
      }));
      setDirty(true);
    },
    [slideIdx]
  );

  const updateElement = useCallback(
    (elId: string, patch: Partial<SlideElement>) => {
      updateCurrentSlide((s) => ({
        ...s,
        elements: s.elements.map((e) => (e.id === elId ? { ...e, ...patch } : e)),
      }));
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
        setRecentFiles(recordSlideRecent(target));
        setDirty(false);
      }
      setStatusMsg(t(`Đã lưu/xuất: ${target}`, `Saved/Exported: ${target}`));
    } catch (err) {
      await message(String(err), { title: t("Lỗi lưu tệp", "Save Error"), kind: "error" });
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
      setStatusMsg(t(`Đã lưu lúc ${new Date().toLocaleTimeString("vi-VN")}`, `Saved at ${new Date().toLocaleTimeString("en-US")}`));
    } catch (err) {
      await message(String(err), { title: t("Lỗi lưu tệp", "Save Error"), kind: "error" });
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
    setShowStart(false);
    setHasEntered(true);
    setAnimNonce((n) => n + 1);
    setStatusMsg(t(`Đã áp dụng mẫu: ${tpl.nameVi}`, `Applied template: ${tpl.nameEn}`));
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
      text:
        kind === "stat"
          ? "99%\nChỉ số mới"
          : kind === "shape"
          ? t("Khung nội dung", "Shape Box")
          : t("Nhấp đúp để nhập văn bản", "Double-click to edit text"),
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
      const el: SlideElement = {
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
      };
      updateCurrentSlide((s) => ({ ...s, elements: [...s.elements, el] }));
      setSelectedElId(id);
    } catch (err) {
      await message(String(err), { title: t("Lỗi chèn ảnh", "Image Error"), kind: "error" });
    }
  };

  // Drag / Resize elements on 16:9 canvas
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

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (presenting) return;
      if (e.ctrlKey && e.key.toLowerCase() === "s") {
        e.preventDefault();
        handleSave();
      } else if (e.key === "F5" && !showStart) {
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
  }, [presenting, showStart, selectedElId, editingElId, handleSave, updateCurrentSlide]);

  const addBlankSlide = () => {
    const s: SlideData = {
      id: nextId("s"),
      background: "#ffffff",
      transition: "slideLeft",
      transition_duration: 0.45,
      notes: "",
      elements: [
        {
          id: nextId("el"),
          type: "text",
          x: 7,
          y: 10,
          w: 86,
          h: 15,
          text: t("Tiêu đề Slide mới", "New Slide Title"),
          src: null,
          shape: "rect",
          font_size: 32,
          bold: true,
          italic: false,
          underline: false,
          align: "left",
          color: "#0f172a",
          bg: null,
          border_color: null,
          border_radius: 8,
          opacity: 1,
          animation: "flyLeft",
          anim_delay: 0.05,
          anim_duration: 0.5,
        },
        {
          id: nextId("el"),
          type: "text",
          x: 7,
          y: 30,
          w: 86,
          h: 50,
          text: t("• Nhấp đúp để chỉnh sửa nội dung\n• Kéo thả để di chuyển vị trí\n• Chọn hiệu ứng ở bảng bên phải", "• Double-click to edit content\n• Drag to reposition\n• Pick animations on the right panel"),
          src: null,
          shape: "rect",
          font_size: 20,
          bold: false,
          italic: false,
          underline: false,
          align: "left",
          color: "#334155",
          bg: null,
          border_color: null,
          border_radius: 8,
          opacity: 1,
          animation: "flyUp",
          anim_delay: 0.18,
          anim_duration: 0.55,
        },
      ],
    };
    setDeck((prev) => ({
      ...prev,
      slides: [...prev.slides.slice(0, slideIdx + 1), s, ...prev.slides.slice(slideIdx + 1)],
    }));
    setSlideIdx(slideIdx + 1);
    setSelectedElId(null);
    setDirty(true);
  };

  const duplicateSlide = (idx: number) => {
    const copy: SlideData = JSON.parse(JSON.stringify(deck.slides[idx]));
    copy.id = nextId("s");
    copy.elements.forEach((e) => (e.id = nextId("el")));
    setDeck((prev) => ({
      ...prev,
      slides: [...prev.slides.slice(0, idx + 1), copy, ...prev.slides.slice(idx + 1)],
    }));
    setSlideIdx(idx + 1);
    setDirty(true);
  };

  const moveSlide = (idx: number, delta: number) => {
    const target = idx + delta;
    if (target < 0 || target >= deck.slides.length) return;
    setDeck((prev) => {
      const arr = [...prev.slides];
      const [item] = arr.splice(idx, 1);
      arr.splice(target, 0, item);
      return { ...prev, slides: arr };
    });
    setSlideIdx(target);
    setDirty(true);
  };

  const deleteSlide = (idx: number) => {
    if (deck.slides.length <= 1) return;
    setDeck((prev) => ({ ...prev, slides: prev.slides.filter((_, i) => i !== idx) }));
    setSlideIdx(Math.max(0, idx - 1));
    setSelectedElId(null);
    setDirty(true);
  };

  return (
    <div className="app-root">
      <header className="topbar no-print">
        <div className="brand">
          <button type="button" className={`btn btn-icon ${showStart ? "active" : ""}`} onClick={() => setShowStart((v) => !v)} title={t("Màn hình Khởi động", "Start Screen")}>
            <Home size={15} />
          </button>
          <span className="brand-badge">P</span>
          <span>MrOffice Slide</span>
          {!showStart && (
            <span style={{ fontSize: 12.5, fontWeight: 400, color: "var(--text-muted)" }}>
              — {deck.title} {dirty ? t("• Chưa lưu", "• Unsaved") : ""}
            </span>
          )}
        </div>
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          {!showStart && (
            <>
              <button type="button" className="btn" onClick={() => setTplOpen(true)}>
                <LayoutTemplate size={14} /> {t("100 Mẫu", "100 Templates")}
              </button>
              <button type="button" className={`btn ${macroOpen ? "btn-primary" : ""}`} onClick={() => { setMacroOpen((v) => !v); setAiOpen(false); }}>
                <Code2 size={14} /> {t("Script (30)", "Scripts (30)")}
              </button>
              <button type="button" className={`btn ${aiOpen ? "btn-primary" : ""}`} onClick={() => { setAiOpen((v) => !v); setMacroOpen(false); }}>
                <Sparkles size={14} /> {t("Trợ lý AI", "AI Assistant")}
              </button>
              <button type="button" className="btn btn-primary" onClick={() => setPresenting(true)} title="F5">
                <Play size={14} /> {t("Trình chiếu (F5)", "Present (F5)")}
              </button>
            </>
          )}
          <button type="button" className="btn" onClick={() => setLang(lang === "vi" ? "en" : "vi")}>
            <Globe size={14} /> {lang === "vi" ? "VN" : "EN"}
          </button>
          <button
            type="button"
            className="btn btn-icon"
            onClick={() => {
              const i = SLIDE_THEMES.findIndex((x) => x.id === theme);
              setTheme(SLIDE_THEMES[(i + 1) % SLIDE_THEMES.length].id);
            }}
            title={t("Đổi 6 chủ đề màu", "Cycle 6 Themes")}
          >
            <Palette size={15} />
          </button>
        </div>
      </header>

      {showStart ? (
        <SlideStartScreen
          recentFiles={recentFiles}
          theme={theme}
          hasActiveWork={hasEntered || dirty}
          onSelectTheme={setTheme}
          onCreateBlank={() => {
            setDeck(createBlankDeck(lang));
            setSlideIdx(0);
            setSelectedElId(null);
            setDirty(false);
            setShowStart(false);
            setHasEntered(true);
          }}
          onSelectTemplate={applyTemplate}
          onOpenFilePath={openDeckFromPath}
          onClearRecent={() => setRecentFiles(clearSlideRecent())}
          onResumeWorkspace={() => setShowStart(false)}
        />
      ) : (
        <>
          <div className="toolbar no-print">
            <button type="button" className="btn" onClick={addBlankSlide}><FilePlus2 size={14} /> {t("+ Slide", "+ Slide")}</button>
            <button type="button" className="btn" onClick={handleOpen}><FolderOpen size={14} /> {t("Mở", "Open")}</button>
            <button type="button" className="btn btn-primary" onClick={handleSave}><Save size={14} /> {t("Lưu", "Save")}</button>
            <button type="button" className="btn" onClick={() => handleSaveAs("pptx")}><FileDown size={14} /> {t("Xuất PowerPoint (.pptx)", "Export .pptx")}</button>
            <button type="button" className="btn" onClick={() => handleSaveAs("html")}>{t("Xuất HTML", "Export HTML")}</button>

            <span className="sep" />

            <button type="button" className="btn" onClick={() => addElement("text")}><Type size={14} /> {t("Chữ", "Text")}</button>
            <button type="button" className="btn" onClick={() => addElement("shape", "rounded")}><Square size={14} /> {t("Khung", "Box")}</button>
            <button type="button" className="btn" onClick={() => addElement("shape", "circle")}><Circle size={14} /> {t("Tròn", "Circle")}</button>
            <button type="button" className="btn" onClick={() => addElement("stat", "rounded")}>KPI</button>
            <button type="button" className="btn" onClick={addImage}><ImagePlus size={14} /> {t("Ảnh", "Image")}</button>

            <span className="sep" />

            <button type="button" className="btn" onClick={() => setAnimNonce((n) => n + 1)} title={t("Xem thử hiệu ứng slide hiện tại", "Preview current slide animations")}>
              <Play size={13} /> {t("Xem hiệu ứng", "Preview FX")}
            </button>
            {selectedEl && (
              <button
                type="button"
                className="btn"
                style={{ color: "var(--danger)" }}
                onClick={() => {
                  updateCurrentSlide((s) => ({ ...s, elements: s.elements.filter((x) => x.id !== selectedEl.id) }));
                  setSelectedElId(null);
                }}
              >
                <Trash2 size={13} /> {t("Xóa khối", "Delete")}
              </button>
            )}
          </div>

          <div className="workspace">
            {/* Left Filmstrip */}
            <aside className="filmstrip no-print">
              <div style={{ padding: "8px 10px", borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center", fontWeight: 700, fontSize: 12 }}>
                <span>Slides ({deck.slides.length})</span>
                <button type="button" className="btn btn-icon" style={{ width: 24, height: 24 }} onClick={addBlankSlide}><Plus size={13} /></button>
              </div>
              <div className="filmstrip-list">
                {deck.slides.map((s, idx) => (
                  <div
                    key={s.id}
                    className={`thumb-card ${idx === slideIdx ? "active" : ""}`}
                    onClick={() => {
                      setSlideIdx(idx);
                      setSelectedElId(null);
                      setEditingElId(null);
                    }}
                  >
                    <div className="thumb-preview" style={{ background: s.background }}>
                      {s.elements.map((el) => (
                        <div
                          key={el.id}
                          style={{
                            position: "absolute",
                            left: `${el.x}%`,
                            top: `${el.y}%`,
                            width: `${el.w}%`,
                            height: `${el.h}%`,
                            background: el.bg || undefined,
                            borderRadius: el.shape === "circle" ? "50%" : 3,
                            color: el.color,
                            fontSize: 5,
                            overflow: "hidden",
                            padding: 1,
                            fontWeight: el.bold ? 700 : 400,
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
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 11 }}>
                      <strong>#{idx + 1}</strong>
                      <div style={{ display: "flex", gap: 2 }}>
                        <button type="button" className="btn btn-icon" style={{ width: 20, height: 20, padding: 0 }} onClick={(e) => { e.stopPropagation(); moveSlide(idx, -1); }}><ArrowUp size={11} /></button>
                        <button type="button" className="btn btn-icon" style={{ width: 20, height: 20, padding: 0 }} onClick={(e) => { e.stopPropagation(); moveSlide(idx, 1); }}><ArrowDown size={11} /></button>
                        <button type="button" className="btn btn-icon" style={{ width: 20, height: 20, padding: 0 }} onClick={(e) => { e.stopPropagation(); duplicateSlide(idx); }}><Copy size={11} /></button>
                        {deck.slides.length > 1 && (
                          <button type="button" className="btn btn-icon" style={{ width: 20, height: 20, padding: 0, color: "var(--danger)" }} onClick={(e) => { e.stopPropagation(); deleteSlide(idx); }}><Trash2 size={11} /></button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </aside>

            {/* Center 16:9 Canvas + Speaker Notes */}
            <div className="canvas-area">
              <div className="stage-wrap" onClick={() => { setSelectedElId(null); setEditingElId(null); }}>
                <div
                  key={`${slide.id}-${animNonce}`}
                  ref={canvasRef}
                  className="slide-canvas"
                  style={{
                    background: slide.background,
                    animation:
                      animNonce > 0 && slide.transition !== "none"
                        ? `tr-${slide.transition} ${slide.transition_duration || 0.45}s ease both`
                        : undefined,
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
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          if (el.type !== "image") {
                            setSelectedElId(el.id);
                            setEditingElId(el.id);
                          }
                        }}
                        style={{
                          left: `${el.x}%`,
                          top: `${el.y}%`,
                          width: `${el.w}%`,
                          height: `${el.h}%`,
                          color: el.color,
                          fontSize: el.font_size,
                          fontWeight: el.bold ? 700 : 400,
                          fontStyle: el.italic ? "italic" : "normal",
                          textDecoration: el.underline ? "underline" : "none",
                          justifyContent: el.align === "center" ? "center" : el.align === "right" ? "flex-end" : "flex-start",
                          textAlign: el.align,
                          background: el.bg || undefined,
                          border: el.border_color ? `2px solid ${el.border_color}` : undefined,
                          borderRadius: el.shape === "circle" ? "50%" : el.shape === "pill" ? 999 : el.border_radius ?? 0,
                          opacity: el.opacity ?? 1,
                          animation:
                            animNonce > 0 && el.animation !== "none"
                              ? `anim-${el.animation} ${el.anim_duration || 0.55}s ease ${el.anim_delay || 0}s both`
                              : undefined,
                        }}
                      >
                        {el.type === "image" && el.src ? (
                          <img src={el.src} alt="" draggable={false} style={{ width: "100%", height: "100%", objectFit: "contain", pointerEvents: "none" }} />
                        ) : isEdit ? (
                          <textarea
                            autoFocus
                            value={el.text}
                            onChange={(e) => updateElement(el.id, { text: e.target.value })}
                            onBlur={() => setEditingElId(null)}
                            onMouseDown={(e) => e.stopPropagation()}
                            style={{
                              width: "100%",
                              height: "100%",
                              border: "none",
                              outline: "none",
                              background: "transparent",
                              color: "inherit",
                              font: "inherit",
                              textAlign: el.align,
                              resize: "none",
                            }}
                          />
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
                <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)" }}>
                  {t("Ghi chú diễn giả (Speaker Notes)", "Speaker Notes")}
                </div>
                <textarea
                  className="input-field"
                  style={{ flex: 1, resize: "none", fontSize: 12 }}
                  placeholder={t("Nhập lời thuyết trình cho slide này...", "Enter speaker notes for this slide...")}
                  value={slide.notes}
                  onChange={(e) => updateCurrentSlide((s) => ({ ...s, notes: e.target.value }))}
                />
              </div>
            </div>

            {/* Right Panel: Macro OR AI OR Properties/Animations Inspector */}
            {macroOpen ? (
              <SlideMacroPanel
                open={macroOpen}
                canUndo={Boolean(undoDeck)}
                onRunCode={handleRunMacro}
                onUndo={() => {
                  if (!undoDeck) return;
                  setDeck(undoDeck);
                  setUndoDeck(null);
                  setStatusMsg(t("Đã hoàn tác Script vừa chạy", "Undid last Script"));
                }}
                onClose={() => setMacroOpen(false)}
              />
            ) : aiOpen ? (
              <SlideAiPanel
                open={aiOpen}
                deck={deck}
                activeSlide={slide}
                onReplaceDeck={(nextDeck) => {
                  setUndoDeck(deck);
                  setDeck(nextDeck);
                  setSlideIdx(0);
                  setSelectedElId(null);
                  setDirty(true);
                  setAnimNonce((n) => n + 1);
                }}
                onUpdateNotes={(notes) => updateCurrentSlide((s) => ({ ...s, notes }))}
                onApplyRewrite={(title, body) => {
                  updateCurrentSlide((s) => {
                    const els = [...s.elements];
                    if (els[0] && title) els[0] = { ...els[0], text: title };
                    if (els[1] && body) els[1] = { ...els[1], text: body };
                    return { ...s, elements: els };
                  });
                }}
                onRunScript={handleRunMacro}
                onClose={() => setAiOpen(false)}
              />
            ) : (
              <aside className="inspector no-print">
                <div style={{ fontWeight: 700, fontSize: 13, borderBottom: "1px solid var(--border)", paddingBottom: 6 }}>
                  {t("Hiệu ứng & Nền Slide", "Slide Background & Transition")}
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 5 }}>
                  {BG_PRESETS.map((b) => (
                    <button
                      key={b.label}
                      type="button"
                      title={b.label}
                      onClick={() => updateCurrentSlide((s) => ({ ...s, background: b.value }))}
                      style={{ height: 24, borderRadius: 5, background: b.value, border: "1px solid var(--border)", cursor: "pointer" }}
                    />
                  ))}
                </div>
                <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                  <span>{t("Chuyển cảnh (Transition):", "Transition:")}</span>
                  <select
                    className="input-field"
                    value={slide.transition}
                    onChange={(e) => {
                      updateCurrentSlide((s) => ({ ...s, transition: e.target.value as TransitionKind }));
                      setAnimNonce((n) => n + 1);
                    }}
                  >
                    {TRANSITIONS.map((tr) => (
                      <option key={tr.id} value={tr.id}>{lang === "en" ? tr.en : tr.vi}</option>
                    ))}
                  </select>
                </label>

                {selectedEl ? (
                  <>
                    <div style={{ fontWeight: 700, fontSize: 13, borderTop: "1px solid var(--border)", paddingTop: 10 }}>
                      {t("Thuộc tính & Hiệu ứng Khối", "Element Style & Animation")}
                    </div>
                    <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                      <button type="button" className={`btn btn-icon ${selectedEl.bold ? "active" : ""}`} onClick={() => updateElement(selectedEl.id, { bold: !selectedEl.bold })}><Bold size={13} /></button>
                      <button type="button" className={`btn btn-icon ${selectedEl.italic ? "active" : ""}`} onClick={() => updateElement(selectedEl.id, { italic: !selectedEl.italic })}><Italic size={13} /></button>
                      <button type="button" className={`btn btn-icon ${selectedEl.underline ? "active" : ""}`} onClick={() => updateElement(selectedEl.id, { underline: !selectedEl.underline })}><Underline size={13} /></button>
                      <button type="button" className={`btn btn-icon ${selectedEl.align === "left" ? "active" : ""}`} onClick={() => updateElement(selectedEl.id, { align: "left" })}><AlignLeft size={13} /></button>
                      <button type="button" className={`btn btn-icon ${selectedEl.align === "center" ? "active" : ""}`} onClick={() => updateElement(selectedEl.id, { align: "center" })}><AlignCenter size={13} /></button>
                      <button type="button" className={`btn btn-icon ${selectedEl.align === "right" ? "active" : ""}`} onClick={() => updateElement(selectedEl.id, { align: "right" })}><AlignRight size={13} /></button>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, fontSize: 12 }}>
                      <label style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                        <span>{t("Cỡ chữ", "Font size")}</span>
                        <input type="number" min={10} max={84} className="input-field" value={selectedEl.font_size} onChange={(e) => updateElement(selectedEl.id, { font_size: Number(e.target.value) || 18 })} />
                      </label>
                      <label style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                        <span>{t("Bo góc (px)", "Radius")}</span>
                        <input type="number" min={0} max={999} className="input-field" value={selectedEl.border_radius ?? 0} onChange={(e) => updateElement(selectedEl.id, { border_radius: Number(e.target.value) || 0 })} />
                      </label>
                      <label style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                        <span>{t("Màu chữ", "Text color")}</span>
                        <input type="color" value={selectedEl.color.startsWith("#") ? selectedEl.color : "#111827"} onChange={(e) => updateElement(selectedEl.id, { color: e.target.value })} style={{ width: "100%", height: 28 }} />
                      </label>
                      <label style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                        <span>{t("Màu nền", "Fill color")}</span>
                        <input type="color" value={selectedEl.bg?.startsWith("#") ? selectedEl.bg : "#ffffff"} onChange={(e) => updateElement(selectedEl.id, { bg: e.target.value })} style={{ width: "100%", height: 28 }} />
                      </label>
                    </div>

                    <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                      <span>{t("Hiệu ứng xuất hiện (Animation):", "Entrance Animation:")}</span>
                      <select
                        className="input-field"
                        value={selectedEl.animation}
                        onChange={(e) => {
                          updateElement(selectedEl.id, { animation: e.target.value as AnimationKind });
                          setAnimNonce((n) => n + 1);
                        }}
                      >
                        {ANIMATIONS.map((a) => (
                          <option key={a.id} value={a.id}>{lang === "en" ? a.en : a.vi}</option>
                        ))}
                      </select>
                    </label>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, fontSize: 12 }}>
                      <label style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                        <span>{t("Trễ (giây)", "Delay (s)")}</span>
                        <input type="number" step={0.1} min={0} max={5} className="input-field" value={selectedEl.anim_delay} onChange={(e) => updateElement(selectedEl.id, { anim_delay: Number(e.target.value) || 0 })} />
                      </label>
                      <label style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                        <span>{t("Tốc độ (s)", "Duration (s)")}</span>
                        <input type="number" step={0.1} min={0.1} max={3} className="input-field" value={selectedEl.anim_duration} onChange={(e) => updateElement(selectedEl.id, { anim_duration: Number(e.target.value) || 0.5 })} />
                      </label>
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

          <footer className="statusbar no-print">
            <span>{statusMsg}</span>
            <span>Slide {slideIdx + 1} / {deck.slides.length} • MrOffice Slide — Nguyễn Thanh</span>
          </footer>

          <TemplateGalleryModal open={tplOpen} onSelect={applyTemplate} onClose={() => setTplOpen(false)} />
          {presenting && <PresenterOverlay slides={deck.slides} startIndex={slideIdx} onExit={() => setPresenting(false)} />}
        </>
      )}
    </div>
  );
}
