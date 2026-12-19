import { Extension, Node } from "@tiptap/core";
import Image from "@tiptap/extension-image";
import Table from "@tiptap/extension-table";
import TableCell from "@tiptap/extension-table-cell";
import TableHeader from "@tiptap/extension-table-header";
import { NodeViewWrapper, ReactNodeViewRenderer, NodeViewProps } from "@tiptap/react";
import React, { useRef, useState } from "react";
import { ImageStudioModal, removeWhiteBackground } from "../../../components/ImageStudioModal";
import { useT } from "../../../lib/i18n";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    fontSize: {
      setFontSize: (size: string) => ReturnType;
      unsetFontSize: () => ReturnType;
    };
    lineHeight: {
      setLineHeight: (lineHeight: string) => ReturnType;
    };
    indent: {
      indent: () => ReturnType;
      outdent: () => ReturnType;
    };
    paragraphSpacing: {
      setParagraphSpacing: (before: string | null, after: string | null) => ReturnType;
    };
    firstLineIndent: {
      toggleFirstLineIndent: () => ReturnType;
    };
    letterSpacing: {
      setLetterSpacing: (spacing: string | null) => ReturnType;
    };
    dropCap: {
      toggleDropCap: () => ReturnType;
    };
    pageBreak: {
      insertPageBreak: () => ReturnType;
    };
    borderlessTable: {
      toggleTableBorderless: () => ReturnType;
    };
  }
}

export const FontSize = Extension.create({
  name: "fontSize",
  addOptions() {
    return { types: ["textStyle"] };
  },
  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          fontSize: {
            default: null,
            parseHTML: (element) => element.style.fontSize || null,
            renderHTML: (attributes) => {
              if (!attributes.fontSize) return {};
              return { style: `font-size: ${attributes.fontSize}` };
            },
          },
        },
      },
    ];
  },
  addCommands() {
    return {
      setFontSize:
        (fontSize: string) =>
        ({ chain }) =>
          chain().setMark("textStyle", { fontSize }).run(),
      unsetFontSize:
        () =>
        ({ chain }) =>
          chain().setMark("textStyle", { fontSize: null }).removeEmptyTextStyle().run(),
    };
  },
});

export const LineHeight = Extension.create({
  name: "lineHeight",
  addOptions() {
    return { types: ["paragraph", "heading"] };
  },
  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          lineHeight: {
            default: null,
            parseHTML: (element) => element.style.lineHeight || null,
            renderHTML: (attributes) => {
              if (!attributes.lineHeight) return {};
              return { style: `line-height: ${attributes.lineHeight}` };
            },
          },
        },
      },
    ];
  },
  addCommands() {
    return {
      setLineHeight:
        (lineHeight: string) =>
        ({ commands }) => {
          let applied = false;
          for (const type of this.options.types as string[]) {
            if (commands.updateAttributes(type, { lineHeight })) applied = true;
          }
          return applied;
        },
    };
  },
});

export const Indent = Extension.create({
  name: "indent",
  addOptions() {
    return { types: ["paragraph", "heading"], minLevel: 0, maxLevel: 6 };
  },
  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          indent: {
            default: 0,
            parseHTML: (element) => {
              const ml = parseInt(element.style.marginLeft || "0", 10);
              return Number.isFinite(ml) && ml > 0 ? Math.min(6, Math.round(ml / 32)) : 0;
            },
            renderHTML: (attributes) => {
              if (!attributes.indent || attributes.indent <= 0) return {};
              return { style: `margin-left: ${attributes.indent * 32}px` };
            },
          },
        },
      },
    ];
  },
  addCommands() {
    return {
      indent:
        () =>
        ({ tr, state, dispatch }) => {
          const { selection } = state;
          let changed = false;
          state.doc.nodesBetween(selection.from, selection.to, (node, pos) => {
            if (this.options.types.includes(node.type.name)) {
              const cur = node.attrs.indent || 0;
              if (cur < this.options.maxLevel) {
                tr.setNodeMarkup(pos, undefined, { ...node.attrs, indent: cur + 1 });
                changed = true;
              }
            }
          });
          if (changed && dispatch) dispatch(tr);
          return changed;
        },
      outdent:
        () =>
        ({ tr, state, dispatch }) => {
          const { selection } = state;
          let changed = false;
          state.doc.nodesBetween(selection.from, selection.to, (node, pos) => {
            if (this.options.types.includes(node.type.name)) {
              const cur = node.attrs.indent || 0;
              if (cur > this.options.minLevel) {
                tr.setNodeMarkup(pos, undefined, { ...node.attrs, indent: cur - 1 });
                changed = true;
              }
            }
          });
          if (changed && dispatch) dispatch(tr);
          return changed;
        },
    };
  },
  addKeyboardShortcuts() {
    return {
      Tab: () => {
        if (
          this.editor.isActive("table") ||
          this.editor.isActive("bulletList") ||
          this.editor.isActive("orderedList") ||
          this.editor.isActive("taskList")
        ) {
          return false;
        }
        const { selection } = this.editor.state;
        // If multi-line selection or cursor at start of paragraph, indent paragraph; otherwise insert a 4-space tab stop
        if (!selection.empty || selection.$from.parentOffset === 0) {
          return this.editor.commands.indent();
        }
        return this.editor.commands.insertContent("\u00A0\u00A0\u00A0\u00A0");
      },
      "Shift-Tab": () => {
        if (
          this.editor.isActive("table") ||
          this.editor.isActive("bulletList") ||
          this.editor.isActive("orderedList") ||
          this.editor.isActive("taskList")
        ) {
          return false;
        }
        return this.editor.commands.outdent();
      },
    };
  },
});

function ResizableImageView({
  node,
  updateAttributes,
  selected,
  deleteNode,
}: NodeViewProps) {
  const t = useT();
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [studioOpen, setStudioOpen] = useState(false);
  const [editingCaption, setEditingCaption] = useState(false);

  const align = (node.attrs.align as string) || "center";
  const width = node.attrs.width as string | null;
  const radius = (node.attrs.radius as string) || "4px";
  const shadow = Boolean(node.attrs.shadow);
  const bordered = Boolean(node.attrs.bordered);
  const filter = (node.attrs.filter as string) || "none";
  const caption = (node.attrs.caption as string) || "";
  const posX = Number(node.attrs.posX || 0);
  const posY = Number(node.attrs.posY || 0);
  const [draggingPos, setDraggingPos] = useState(false);

  const isFloating = align === "in-front" || align === "behind";

  const startMoveDrag = (e: React.MouseEvent, forceFloat = false) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = isFloating ? posX : 0;
    const origY = isFloating ? posY : 0;
    if (forceFloat && !isFloating) {
      updateAttributes({ align: "in-front", posX: 0, posY: 0 });
    }
    setDraggingPos(true);

    let rafId: number | null = null;
    let latestEvt: MouseEvent | null = null;
    const applyFrame = () => {
      rafId = null;
      if (!latestEvt) return;
      const nx = Math.round(origX + (latestEvt.clientX - startX));
      const ny = Math.round(origY + (latestEvt.clientY - startY));
      updateAttributes({ posX: nx, posY: ny });
    };
    const onMove = (mv: MouseEvent) => {
      latestEvt = mv;
      if (rafId === null) rafId = window.requestAnimationFrame(applyFrame);
    };
    const onUp = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        applyFrame();
      }
      setDraggingPos(false);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startW = imgRef.current?.getBoundingClientRect().width || 300;

    let rafId: number | null = null;
    let latestX = startX;
    const applyResize = () => {
      rafId = null;
      const nextW = Math.max(48, Math.min(900, Math.round(startW + (latestX - startX))));
      updateAttributes({ width: `${nextW}px` });
    };
    const onMove = (mv: MouseEvent) => {
      latestX = mv.clientX;
      if (rafId === null) rafId = window.requestAnimationFrame(applyResize);
    };
    const onUp = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        applyResize();
      }
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const quickRotate90 = () => {
    const img = imgRef.current;
    if (!img) return;
    const c = document.createElement("canvas");
    c.width = img.naturalHeight || img.height;
    c.height = img.naturalWidth || img.width;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.translate(c.width / 2, c.height / 2);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(img, -(img.naturalWidth || img.width) / 2, -(img.naturalHeight || img.height) / 2);
    updateAttributes({ src: c.toDataURL("image/png") });
  };

  const quickRemoveWhite = () => {
    const img = imgRef.current;
    if (!img) return;
    const c = document.createElement("canvas");
    c.width = img.naturalWidth || img.width;
    c.height = img.naturalHeight || img.height;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, c.width, c.height);
    removeWhiteBackground(data, 225);
    ctx.putImageData(data, 0, 0);
    updateAttributes({ src: c.toDataURL("image/png") });
  };

  const cycleRadius = () => {
    const seq = ["0px", "8px", "18px", "9999px"];
    const next = seq[(seq.indexOf(radius) + 1) % seq.length];
    updateAttributes({ radius: next });
  };

  const cycleFilter = () => {
    const seq = ["none", "grayscale", "scan"];
    const next = seq[(seq.indexOf(filter) + 1) % seq.length];
    updateAttributes({ filter: next });
  };

  const cssFilter =
    filter === "grayscale"
      ? "grayscale(100%)"
      : filter === "scan"
      ? "grayscale(100%) contrast(155%) brightness(108%)"
      : "none";

  const isFloatLeft = align === "float-left";
  const isFloatRight = align === "float-right";
  const wrapperStyle: React.CSSProperties = isFloating
    ? {
        position: "relative",
        height: 0,
        overflow: "visible",
        display: "flex",
        justifyContent: "center",
        zIndex: align === "in-front" ? 18 : 1,
        pointerEvents: "none",
      }
    : isFloatLeft
    ? { float: "left", margin: "4px 16px 8px 0", maxWidth: "65%" }
    : isFloatRight
    ? { float: "right", margin: "4px 0 8px 16px", maxWidth: "65%" }
    : {
        display: "flex",
        justifyContent: align === "left" ? "flex-start" : align === "right" ? "flex-end" : "center",
        margin: "10px 0",
        clear: "both",
      };

  return (
    <NodeViewWrapper className="resizable-image-wrapper" style={wrapperStyle}>
      <div
        onMouseDown={isFloating ? (e) => startMoveDrag(e, false) : undefined}
        style={{
          position: "relative",
          display: "inline-block",
          maxWidth: isFloating ? "none" : "100%",
          pointerEvents: "auto",
          transform: isFloating ? `translate3d(${posX}px, ${posY}px, 0)` : undefined,
          willChange: draggingPos ? "transform" : undefined,
          cursor: isFloating ? (draggingPos ? "grabbing" : "grab") : undefined,
          opacity: align === "behind" ? 0.85 : 1,
          outline: selected ? "2px solid var(--accent)" : "none",
          outlineOffset: 3,
          borderRadius: 6,
          userSelect: "none",
        }}
      >
        <img
          ref={imgRef}
          src={node.attrs.src}
          alt={node.attrs.alt || caption || ""}
          draggable={false}
          style={{
            width: width || "auto",
            maxWidth: "100%",
            height: "auto",
            display: "block",
            borderRadius: radius,
            border: bordered ? "1.5px solid #94a3b8" : "none",
            boxShadow: shadow ? "0 8px 22px rgba(15,23,42,0.22)" : "none",
            filter: cssFilter,
          }}
        />
        {draggingPos && isFloating && (
          <div
            className="no-print"
            style={{
              position: "absolute",
              bottom: -24,
              left: "50%",
              transform: "translateX(-50%)",
              background: "#0f172a",
              color: "#fff",
              fontSize: 10.5,
              padding: "2px 7px",
              borderRadius: 4,
              whiteSpace: "nowrap",
              pointerEvents: "none",
            }}
          >
            X: {posX}px, Y: {posY}px
          </div>
        )}
        {(caption || editingCaption) && (
          <div style={{ textAlign: "center", marginTop: 4 }}>
            {editingCaption ? (
              <input
                className="input-field no-print"
                autoFocus
                style={{ fontSize: 11.5, textAlign: "center", width: "100%", padding: "2px 6px" }}
                placeholder="Nhập chú thích ảnh (vd: Hình 1: Sơ đồ tổng thể)..."
                value={caption}
                onChange={(e) => updateAttributes({ caption: e.target.value })}
                onBlur={() => setEditingCaption(false)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === "Escape") setEditingCaption(false);
                }}
              />
            ) : (
              <div
                onDoubleClick={() => setEditingCaption(true)}
                style={{ fontSize: 12, fontStyle: "italic", color: "#475569" }}
              >
                {caption}
              </div>
            )}
          </div>
        )}

        {selected && (
          <>
            <div
              className="no-print"
              onMouseDown={(e) => e.stopPropagation()}
              style={{
                position: "absolute",
                top: -66,
                left: "50%",
                transform: "translateX(-50%)",
                display: "flex",
                flexDirection: "column",
                gap: 3,
                background: "var(--bg-surface)",
                border: "1px solid var(--border)",
                borderRadius: 8,
                padding: "4px 6px",
                boxShadow: "0 8px 24px rgba(0,0,0,0.22)",
                zIndex: 30,
                whiteSpace: "nowrap",
              }}
            >
              {/* Row 1: Crop, Rotate, Remove BG, Size, Delete */}
              <div style={{ display: "flex", gap: 3, alignItems: "center" }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ padding: "2px 7px", fontSize: 11 }}
                  onClick={() => setStudioOpen(true)}
                  title="Mở trình cắt tỷ lệ, tách nền trắng, làm mờ Mosaic và đánh số"
                >
                  ✂ {t("Cắt & Sửa", "Crop & Edit")}
                </button>
                <button type="button" className="btn" style={{ padding: "2px 6px", fontSize: 11 }} onClick={quickRotate90} title="Rotate 90°">
                  ↻ 90°
                </button>
                <button type="button" className="btn" style={{ padding: "2px 6px", fontSize: 11 }} onClick={quickRemoveWhite} title={t("Tách nền trắng thành PNG trong suốt", "Remove white background")}>
                  ✨ {t("Tách nền", "Remove BG")}
                </button>
                <button type="button" className="btn" style={{ padding: "2px 5px", fontSize: 11 }} onClick={() => updateAttributes({ width: "25%" })}>25%</button>
                <button type="button" className="btn" style={{ padding: "2px 5px", fontSize: 11 }} onClick={() => updateAttributes({ width: "50%" })}>50%</button>
                <button type="button" className="btn" style={{ padding: "2px 5px", fontSize: 11 }} onClick={() => updateAttributes({ width: "75%" })}>75%</button>
                <button type="button" className="btn" style={{ padding: "2px 5px", fontSize: 11 }} onClick={() => updateAttributes({ width: null })}>100%</button>
                <button
                  type="button"
                  className="btn"
                  style={{ padding: "2px 5px", fontSize: 11 }}
                  onClick={() => {
                    const cur = Math.round(imgRef.current?.getBoundingClientRect().width || 200);
                    updateAttributes({ width: `${Math.max(48, cur - 24)}px` });
                  }}
                  title={t("Thu nhỏ (-24px)", "Shrink (-24px)")}
                >
                  −
                </button>
                <input
                  type="number"
                  className="input-field"
                  min={48}
                  max={900}
                  value={Math.round(parseFloat(width || "") || imgRef.current?.getBoundingClientRect().width || 200)}
                  onChange={(e) => {
                    const v = Math.max(48, Math.min(900, Number(e.target.value) || 180));
                    updateAttributes({ width: `${v}px` });
                  }}
                  style={{ width: 54, height: 22, fontSize: 11, textAlign: "center", padding: "0 3px" }}
                  title={t("Chiều rộng ảnh / chữ ký (px)", "Width (px)")}
                />
                <button
                  type="button"
                  className="btn"
                  style={{ padding: "2px 5px", fontSize: 11 }}
                  onClick={() => {
                    const cur = Math.round(imgRef.current?.getBoundingClientRect().width || 200);
                    updateAttributes({ width: `${Math.min(900, cur + 24)}px` });
                  }}
                  title={t("Phóng to (+24px)", "Enlarge (+24px)")}
                >
                  +
                </button>
                <button type="button" className="btn" style={{ padding: "2px 6px", fontSize: 11, color: "var(--danger)" }} onClick={deleteNode}>
                  {t("Xóa", "Delete")}
                </button>
              </div>
              {/* Row 2: WPS / Office Wrap Modes + Free Drag + Effects */}
              <div
                style={{ display: "flex", gap: 3, alignItems: "center" }}
                onMouseDown={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  className={`btn ${align === "in-front" ? "btn-primary" : ""}`}
                  style={{ padding: "2px 6px", fontSize: 11 }}
                  onClick={() => updateAttributes({ align: "in-front" })}
                  title={t("Nổi trên chữ — kéo thả tự do chữ ký/ảnh khắp trang", "In Front of Text — drag freely anywhere")}
                >
                  ✥ {t("Nổi trên chữ", "In Front")}
                </button>
                <button
                  type="button"
                  className={`btn ${align === "behind" ? "btn-primary" : ""}`}
                  style={{ padding: "2px 6px", fontSize: 11 }}
                  onClick={() => updateAttributes({ align: "behind" })}
                  title={t("Chìm dưới chữ — phù hợp con dấu đỏ / hình mờ", "Behind Text — great for stamps")}
                >
                  {t("Dưới chữ", "Behind")}
                </button>
                <button type="button" className={`btn ${align === "left" ? "btn-primary" : ""}`} style={{ padding: "2px 6px", fontSize: 11 }} onClick={() => updateAttributes({ align: "left", posX: 0, posY: 0 })}>{t("Trái", "Left")}</button>
                <button type="button" className={`btn ${align === "center" ? "btn-primary" : ""}`} style={{ padding: "2px 6px", fontSize: 11 }} onClick={() => updateAttributes({ align: "center", posX: 0, posY: 0 })}>{t("Giữa", "Center")}</button>
                <button type="button" className={`btn ${align === "right" ? "btn-primary" : ""}`} style={{ padding: "2px 6px", fontSize: 11 }} onClick={() => updateAttributes({ align: "right", posX: 0, posY: 0 })}>{t("Phải", "Right")}</button>
                <button type="button" className={`btn ${align === "float-left" ? "btn-primary" : ""}`} style={{ padding: "2px 6px", fontSize: 11 }} onClick={() => updateAttributes({ align: "float-left", posX: 0, posY: 0 })}>{t("Cuộn trái", "Wrap L")}</button>
                <button type="button" className={`btn ${align === "float-right" ? "btn-primary" : ""}`} style={{ padding: "2px 6px", fontSize: 11 }} onClick={() => updateAttributes({ align: "float-right", posX: 0, posY: 0 })}>{t("Cuộn phải", "Wrap R")}</button>
                {isFloating && (posX !== 0 || posY !== 0) && (
                  <button type="button" className="btn" style={{ padding: "2px 6px", fontSize: 11 }} onClick={() => updateAttributes({ posX: 0, posY: 0 })} title={t("Đặt lại tọa độ gốc", "Reset position")}>
                    ↺ 0,0
                  </button>
                )}
                <button type="button" className="btn" style={{ padding: "2px 6px", fontSize: 11 }} onClick={cycleRadius}>{t("Bo góc", "Radius")}</button>
                <button type="button" className={`btn ${bordered ? "btn-primary" : ""}`} style={{ padding: "2px 6px", fontSize: 11 }} onClick={() => updateAttributes({ bordered: !bordered })}>{t("Viền", "Border")}</button>
                <button type="button" className={`btn ${shadow ? "btn-primary" : ""}`} style={{ padding: "2px 6px", fontSize: 11 }} onClick={() => updateAttributes({ shadow: !shadow })}>{t("Bóng", "Shadow")}</button>
                <button type="button" className={`btn ${filter !== "none" ? "btn-primary" : ""}`} style={{ padding: "2px 6px", fontSize: 11 }} onClick={cycleFilter}>
                  {filter === "none" ? t("Lọc", "Filter") : filter === "grayscale" ? t("Đen-Trắng", "B&W") : "Scan"}
                </button>
                <button type="button" className="btn" style={{ padding: "2px 6px", fontSize: 11 }} onClick={() => setEditingCaption(true)}>{t("Chú thích", "Caption")}</button>
              </div>
            </div>
            {/* Dedicated Free-Move Grip (auto-switches to In Front of Text when dragged!) */}
            <div
              className="no-print"
              onMouseDown={(e) => startMoveDrag(e, true)}
              title={t("Giữ & kéo để di chuyển tự do chữ ký / hình ảnh trên trang", "Drag to freely move signature/image anywhere on page")}
              style={{
                position: "absolute",
                left: -8,
                top: -8,
                width: 22,
                height: 22,
                borderRadius: "50%",
                background: "#ea580c",
                color: "#fff",
                border: "2px solid #fff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 12,
                fontWeight: 800,
                cursor: "grab",
                boxShadow: "0 2px 8px rgba(0,0,0,0.28)",
                zIndex: 25,
              }}
            >
              ✥
            </div>
            <div
              className="no-print"
              onMouseDown={startResize}
              title="Kéo để đổi kích thước ảnh"
              style={{
                position: "absolute",
                right: -6,
                bottom: -6,
                width: 14,
                height: 14,
                borderRadius: 3,
                background: "var(--accent)",
                border: "2px solid #fff",
                cursor: "nwse-resize",
                zIndex: 20,
              }}
            />
          </>
        )}
      </div>

      <ImageStudioModal
        open={studioOpen}
        imageSrc={node.attrs.src}
        title="Cắt & Chỉnh sửa ảnh trong tài liệu"
        onClose={() => setStudioOpen(false)}
        onApply={(nextDataUrl) => updateAttributes({ src: nextDataUrl })}
      />
    </NodeViewWrapper>
  );
}

export const ResizableImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: null,
        parseHTML: (el) => el.style.width || el.getAttribute("width") || null,
        renderHTML: (attrs) => (attrs.width ? { style: `width: ${attrs.width}` } : {}),
      },
      align: {
        default: "center",
        parseHTML: (el) => el.getAttribute("data-align") || "center",
        renderHTML: (attrs) => ({ "data-align": attrs.align || "center" }),
      },
      radius: {
        default: "4px",
        parseHTML: (el) => el.getAttribute("data-radius") || "4px",
        renderHTML: (attrs) => ({ "data-radius": attrs.radius || "4px" }),
      },
      shadow: {
        default: false,
        parseHTML: (el) => el.getAttribute("data-shadow") === "true",
        renderHTML: (attrs) => (attrs.shadow ? { "data-shadow": "true" } : {}),
      },
      bordered: {
        default: false,
        parseHTML: (el) => el.getAttribute("data-bordered") === "true",
        renderHTML: (attrs) => (attrs.bordered ? { "data-bordered": "true" } : {}),
      },
      filter: {
        default: "none",
        parseHTML: (el) => el.getAttribute("data-filter") || "none",
        renderHTML: (attrs) => (attrs.filter && attrs.filter !== "none" ? { "data-filter": attrs.filter } : {}),
      },
      caption: {
        default: "",
        parseHTML: (el) => el.getAttribute("data-caption") || "",
        renderHTML: (attrs) => (attrs.caption ? { "data-caption": attrs.caption } : {}),
      },
      posX: {
        default: 0,
        parseHTML: (el) => Number(el.getAttribute("data-pos-x") || 0),
        renderHTML: (attrs) => (attrs.posX ? { "data-pos-x": String(attrs.posX) } : {}),
      },
      posY: {
        default: 0,
        parseHTML: (el) => Number(el.getAttribute("data-pos-y") || 0),
        renderHTML: (attrs) => (attrs.posY ? { "data-pos-y": String(attrs.posY) } : {}),
      },
    };
  },
  addNodeView() {
    return ReactNodeViewRenderer(ResizableImageView);
  },
});

const cellBackgroundAttr = {
  backgroundColor: {
    default: null,
    parseHTML: (element: HTMLElement) => element.style.backgroundColor || null,
    renderHTML: (attributes: Record<string, unknown>) => {
      if (!attributes.backgroundColor) return {};
      return { style: `background-color: ${attributes.backgroundColor}` };
    },
  },
  verticalAlign: {
    default: null,
    parseHTML: (element: HTMLElement) => element.style.verticalAlign || null,
    renderHTML: (attributes: Record<string, unknown>) => {
      if (!attributes.verticalAlign) return {};
      return { style: `vertical-align: ${attributes.verticalAlign}` };
    },
  },
};

export const BorderlessTable = Table.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      borderless: {
        default: false,
        parseHTML: (el: HTMLElement) =>
          el.getAttribute("data-borderless") === "true" || el.classList.contains("doc-table-borderless"),
        renderHTML: (attrs: Record<string, unknown>) =>
          attrs.borderless ? { "data-borderless": "true", class: "doc-table-borderless" } : {},
      },
    };
  },
  addCommands() {
    return {
      ...this.parent?.(),
      toggleTableBorderless:
        () =>
        ({ state, tr, dispatch }: { state: any; tr: any; dispatch?: (t: any) => void }) => {
          const { $from } = state.selection;
          for (let d = $from.depth; d > 0; d--) {
            const node = $from.node(d);
            if (node.type.name === "table") {
              const pos = $from.before(d);
              tr.setNodeMarkup(pos, undefined, { ...node.attrs, borderless: !node.attrs.borderless });
              if (dispatch) dispatch(tr);
              return true;
            }
          }
          return false;
        },
    };
  },
});

export const ColoredTableCell = TableCell.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      ...cellBackgroundAttr,
    };
  },
});

export const ColoredTableHeader = TableHeader.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      ...cellBackgroundAttr,
    };
  },
});

export const ParagraphSpacing = Extension.create({
  name: "paragraphSpacing",
  addOptions() {
    return { types: ["paragraph", "heading"] };
  },
  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          marginTop: {
            default: null,
            parseHTML: (el) => el.style.marginTop || null,
            renderHTML: (attrs) => (attrs.marginTop ? { style: `margin-top: ${attrs.marginTop}` } : {}),
          },
          marginBottom: {
            default: null,
            parseHTML: (el) => el.style.marginBottom || null,
            renderHTML: (attrs) => (attrs.marginBottom ? { style: `margin-bottom: ${attrs.marginBottom}` } : {}),
          },
        },
      },
    ];
  },
  addCommands() {
    return {
      setParagraphSpacing:
        (before: string | null, after: string | null) =>
        ({ commands }) => {
          let applied = false;
          for (const type of this.options.types as string[]) {
            if (commands.updateAttributes(type, { marginTop: before, marginBottom: after })) applied = true;
          }
          return applied;
        },
    };
  },
});

export const FirstLineIndent = Extension.create({
  name: "firstLineIndent",
  addOptions() {
    return { types: ["paragraph"] };
  },
  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          firstLineIndent: {
            default: false,
            parseHTML: (el) => Boolean(el.style.textIndent && el.style.textIndent !== "0px"),
            renderHTML: (attrs) => (attrs.firstLineIndent ? { style: "text-indent: 1.27cm" } : {}),
          },
        },
      },
    ];
  },
  addCommands() {
    return {
      toggleFirstLineIndent:
        () =>
        ({ tr, state, dispatch }) => {
          const { selection } = state;
          let changed = false;
          state.doc.nodesBetween(selection.from, selection.to, (node, pos) => {
            if (node.type.name === "paragraph") {
              tr.setNodeMarkup(pos, undefined, {
                ...node.attrs,
                firstLineIndent: !node.attrs.firstLineIndent,
              });
              changed = true;
            }
          });
          if (changed && dispatch) dispatch(tr);
          return changed;
        },
    };
  },
});

export const LetterSpacing = Extension.create({
  name: "letterSpacing",
  addOptions() {
    return { types: ["textStyle"] };
  },
  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          letterSpacing: {
            default: null,
            parseHTML: (el) => el.style.letterSpacing || null,
            renderHTML: (attrs) =>
              attrs.letterSpacing ? { style: `letter-spacing: ${attrs.letterSpacing}` } : {},
          },
        },
      },
    ];
  },
  addCommands() {
    return {
      setLetterSpacing:
        (spacing: string | null) =>
        ({ chain }) =>
          spacing
            ? chain().setMark("textStyle", { letterSpacing: spacing }).run()
            : chain().setMark("textStyle", { letterSpacing: null }).removeEmptyTextStyle().run(),
    };
  },
});

export const DropCap = Extension.create({
  name: "dropCap",
  addOptions() {
    return { types: ["paragraph"] };
  },
  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          dropCap: {
            default: false,
            parseHTML: (el) => el.getAttribute("data-dropcap") === "true",
            renderHTML: (attrs) => (attrs.dropCap ? { "data-dropcap": "true" } : {}),
          },
        },
      },
    ];
  },
  addCommands() {
    return {
      toggleDropCap:
        () =>
        ({ tr, state, dispatch }) => {
          const { selection } = state;
          let changed = false;
          state.doc.nodesBetween(selection.from, selection.to, (node, pos) => {
            if (node.type.name === "paragraph") {
              tr.setNodeMarkup(pos, undefined, { ...node.attrs, dropCap: !node.attrs.dropCap });
              changed = true;
            }
          });
          if (changed && dispatch) dispatch(tr);
          return changed;
        },
    };
  },
});

export const PageBreak = Node.create({
  name: "pageBreak",
  group: "block",
  atom: true,
  parseHTML() {
    return [{ tag: 'div[data-page-break="true"]' }];
  },
  renderHTML() {
    return ["div", { "data-page-break": "true", class: "doc-page-break" }];
  },
  addCommands() {
    return {
      insertPageBreak:
        () =>
        ({ chain }) =>
          chain().insertContent({ type: this.name }).insertContent("<p></p>").run(),
    };
  },
});
