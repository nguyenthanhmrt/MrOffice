import { useCallback, useEffect, useRef, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
import TextStyle from "@tiptap/extension-text-style";
import FontFamily from "@tiptap/extension-font-family";
import Color from "@tiptap/extension-color";
import Highlight from "@tiptap/extension-highlight";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import Link from "@tiptap/extension-link";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import Table from "@tiptap/extension-table";
import TableRow from "@tiptap/extension-table-row";
import TableCell from "@tiptap/extension-table-cell";
import TableHeader from "@tiptap/extension-table-header";
import CharacterCount from "@tiptap/extension-character-count";
import { ask, message, open, save } from "@tauri-apps/plugin-dialog";
import { DEFAULT_PAGE_SETUP, PageSetup, tauriApi } from "../../lib/tauriApi";
import { FontSize, Indent, LineHeight, ResizableImage } from "./extensions/wordExtensions";
import { Toolbar } from "./Toolbar";
import { FindReplaceBar } from "./FindReplaceBar";
import { TableBar } from "./TableBar";
import { HeadingItem, OutlineSidebar } from "./OutlineSidebar";
import "./print.css";

const DRAFT_KEY = "doc_studio_autosave_draft_v1";

interface SavedFormatBrush {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  color?: string;
  fontFamily?: string;
  fontSize?: string;
}

interface DocumentModuleProps {
  active: boolean;
  externalFilePath: string | null;
  onExternalFileConsumed: () => void;
  pendingInsertImage: string | null;
  onPendingImageConsumed: () => void;
  onDirtyChange: (dirty: boolean) => void;
  onRecordRecent: (path: string) => void;
}

function paperDimensionsPx(setup: PageSetup): { width: number; minHeight: number } {
  const base =
    setup.paper_size === "A5"
      ? { w: 559, h: 794 }
      : setup.paper_size === "Letter"
      ? { w: 816, h: 1056 }
      : { w: 794, h: 1123 }; // A4 at 96dpi
  return setup.orientation === "landscape"
    ? { width: base.h, minHeight: base.w }
    : { width: base.w, minHeight: base.h };
}

export function DocumentModule({
  active,
  externalFilePath,
  onExternalFileConsumed,
  pendingInsertImage,
  onPendingImageConsumed,
  onDirtyChange,
  onRecordRecent,
}: DocumentModuleProps) {
  const [filePath, setFilePath] = useState<string | null>(null);
  const [fileFormat, setFileFormat] = useState<string>("rodoc");
  const [title, setTitle] = useState<string>("Tài liệu mới");
  const [pageSetup, setPageSetup] = useState<PageSetup>(DEFAULT_PAGE_SETUP);
  const [isImportedDocx, setIsImportedDocx] = useState(false);
  const [docxSavePromptOpen, setDocxSavePromptOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [outlineOpen, setOutlineOpen] = useState(false);
  const [headings, setHeadings] = useState<HeadingItem[]>([]);
  const [zoom, setZoom] = useState(100);
  const [statusMsg, setStatusMsg] = useState("Sẵn sàng");

  // Format Painter state
  const [savedBrush, setSavedBrush] = useState<SavedFormatBrush | null>(null);
  const brushRef = useRef<SavedFormatBrush | null>(null);
  useEffect(() => {
    brushRef.current = savedBrush;
  }, [savedBrush]);

  // Auto-save recovery banner
  const [draftOffer, setDraftOffer] = useState<{ title: string; html: string; savedAt: number } | null>(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed?.html ? parsed : null;
    } catch {
      return null;
    }
  });

  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      TextStyle,
      FontFamily,
      FontSize,
      LineHeight,
      Indent,
      Color,
      Highlight.configure({ multicolor: true }),
      Subscript,
      Superscript,
      Link.configure({ openOnClick: false }),
      TaskList,
      TaskItem.configure({ nested: true }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      ResizableImage.configure({ inline: false, allowBase64: true }),
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
      CharacterCount,
    ],
    content: "<h1>Tài liệu mới</h1><p>Bắt đầu soạn thảo văn bản tiếng Việt chuẩn Word tại đây...</p>",
    onUpdate: ({ editor: ed }) => {
      setDirty(true);
      const list: HeadingItem[] = [];
      ed.state.doc.descendants((node, pos) => {
        if (node.type.name === "heading") {
          list.push({ level: node.attrs.level || 1, text: node.textContent, pos });
        }
      });
      setHeadings(list);
    },
    onSelectionUpdate: ({ editor: ed }) => {
      const brush = brushRef.current;
      if (!brush || ed.state.selection.empty) return;
      const chain = ed.chain().focus();
      if (brush.bold) chain.setBold(); else chain.unsetBold();
      if (brush.italic) chain.setItalic(); else chain.unsetItalic();
      if (brush.underline) chain.setUnderline(); else chain.unsetUnderline();
      if (brush.strike) chain.setStrike(); else chain.unsetStrike();
      if (brush.color) chain.setColor(brush.color); else chain.unsetColor();
      if (brush.fontFamily) chain.setFontFamily(brush.fontFamily); else chain.unsetFontFamily();
      if (brush.fontSize) chain.setFontSize(brush.fontSize); else chain.unsetFontSize();
      chain.run();
      setSavedBrush(null);
      setStatusMsg("Đã áp dụng định dạng (Format Painter)");
    },
  });

  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

  // Dynamic @page print rule matching selected paper size, orientation, and margins
  useEffect(() => {
    let styleEl = document.getElementById("doc-studio-page-rule") as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = "doc-studio-page-rule";
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = `@page { size: ${pageSetup.paper_size} ${pageSetup.orientation}; margin: ${pageSetup.margin_top_mm}mm ${pageSetup.margin_right_mm}mm ${pageSetup.margin_bottom_mm}mm ${pageSetup.margin_left_mm}mm; }`;
  }, [pageSetup]);

  // Auto-save draft every 3 seconds when dirty
  useEffect(() => {
    if (!dirty || !editor) return;
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(
          DRAFT_KEY,
          JSON.stringify({ title, html: editor.getHTML(), savedAt: Date.now() })
        );
      } catch {
        // ignore quota errors
      }
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [dirty, editor, title]);

  const clearDraft = () => {
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      // ignore
    }
    setDraftOffer(null);
  };

  const loadDocumentFromPath = useCallback(
    async (path: string) => {
      if (!editor) return;
      try {
        const payload = await tauriApi.docOpen(path);
        editor.commands.setContent(payload.html || "<p></p>", false);
        setFilePath(payload.path);
        setTitle(payload.title);
        setFileFormat(payload.format);
        setIsImportedDocx(payload.is_imported_docx);
        setPageSetup(payload.page_setup ?? DEFAULT_PAGE_SETUP);
        setDirty(false);
        clearDraft();
        setStatusMsg(`Đã mở: ${payload.title}`);
        onRecordRecent(payload.path);
      } catch (err) {
        await message(String(err), { title: "Lỗi mở tài liệu", kind: "error" });
      }
    },
    [editor, onRecordRecent]
  );

  useEffect(() => {
    if (!externalFilePath || !editor) return;
    const pathToOpen = externalFilePath;
    onExternalFileConsumed();
    (async () => {
      if (dirty) {
        const ok = await ask(
          "Tài liệu hiện tại có thay đổi chưa lưu. Bạn có chắc muốn mở file khác và bỏ thay đổi?",
          { title: "Xác nhận", kind: "warning" }
        );
        if (!ok) return;
      }
      await loadDocumentFromPath(pathToOpen);
    })();
  }, [externalFilePath, editor, dirty, loadDocumentFromPath, onExternalFileConsumed]);

  useEffect(() => {
    if (pendingInsertImage && editor) {
      editor.chain().focus().setImage({ src: pendingInsertImage }).run();
      setDirty(true);
      setStatusMsg("Đã chèn ảnh từ phân hệ Hình ảnh");
      onPendingImageConsumed();
    }
  }, [pendingInsertImage, editor, onPendingImageConsumed]);

  const handleToggleFormatPainter = () => {
    if (!editor) return;
    if (savedBrush) {
      setSavedBrush(null);
      return;
    }
    const ts = editor.getAttributes("textStyle");
    setSavedBrush({
      bold: editor.isActive("bold"),
      italic: editor.isActive("italic"),
      underline: editor.isActive("underline"),
      strike: editor.isActive("strike"),
      color: ts.color,
      fontFamily: ts.fontFamily,
      fontSize: ts.fontSize,
    });
    setStatusMsg("Format Painter đang bật — hãy bôi đen đoạn văn bản cần áp định dạng");
  };

  const handleNew = useCallback(async () => {
    if (!editor) return;
    if (dirty) {
      const ok = await ask("Tài liệu hiện tại có thay đổi chưa lưu. Tạo mới và bỏ thay đổi?", {
        title: "Xác nhận",
        kind: "warning",
      });
      if (!ok) return;
    }
    editor.commands.setContent("<p></p>", false);
    setFilePath(null);
    setTitle("Tài liệu mới");
    setFileFormat("rodoc");
    setPageSetup(DEFAULT_PAGE_SETUP);
    setIsImportedDocx(false);
    setDirty(false);
    clearDraft();
    setStatusMsg("Đã tạo tài liệu mới");
  }, [editor, dirty]);

  const handleOpen = useCallback(async () => {
    if (dirty) {
      const ok = await ask("Tài liệu hiện tại chưa lưu. Bạn vẫn muốn mở file khác?", {
        title: "Xác nhận",
        kind: "warning",
      });
      if (!ok) return;
    }
    const selected = await open({
      multiple: false,
      filters: [
        { name: "Tài liệu văn bản", extensions: ["rodoc", "docx", "md", "txt", "html"] },
      ],
    });
    if (typeof selected === "string") {
      await loadDocumentFromPath(selected);
    }
  }, [dirty, loadDocumentFromPath]);

  const handleSaveAs = useCallback(
    async (preferredFormat?: string) => {
      if (!editor) return;
      const defaultExt = preferredFormat || "rodoc";
      const target = await save({
        defaultPath: `${title}.${defaultExt}`,
        filters: [
          { name: "Doc Studio (.rodoc)", extensions: ["rodoc"] },
          { name: "Word (.docx)", extensions: ["docx"] },
          { name: "Markdown (.md)", extensions: ["md"] },
          { name: "HTML (.html)", extensions: ["html"] },
          { name: "Văn bản thuần (.txt)", extensions: ["txt"] },
        ],
      });
      if (!target) return;
      const ext = target.split(".").pop()?.toLowerCase() || defaultExt;
      if (ext === "txt") {
        const html = editor.getHTML();
        if (html.includes("<img") || html.includes("<strong>") || html.includes("<table")) {
          const proceed = await ask(
            "Lưu sang .txt sẽ bỏ định dạng in đậm/bảng/hình ảnh. Tiếp tục?",
            { title: "Cảnh báo mất định dạng", kind: "warning" }
          );
          if (!proceed) return;
        }
      }
      try {
        const newTitle = target.split(/[\\/]/).pop()?.replace(/\.[^.]+$/, "") || title;
        await tauriApi.docSave(target, newTitle, editor.getHTML(), ext, pageSetup);
        setFilePath(target);
        setTitle(newTitle);
        setFileFormat(ext);
        setIsImportedDocx(ext === "docx");
        setDirty(false);
        clearDraft();
        setStatusMsg(`Đã lưu: ${target}`);
        onRecordRecent(target);
      } catch (err) {
        await message(String(err), { title: "Lỗi lưu tài liệu", kind: "error" });
      }
    },
    [editor, title, pageSetup, onRecordRecent]
  );

  const saveDirectlyToCurrentPath = useCallback(async () => {
    if (!editor || !filePath) return;
    if (fileFormat === "txt") {
      const html = editor.getHTML();
      if (html.includes("<img") || html.includes("<strong>") || html.includes("<table")) {
        const proceed = await ask(
          "Đang lưu ra .txt (chỉ giữ chữ thuần, không giữ định dạng/ảnh). Tiếp tục?",
          { title: "Cảnh báo", kind: "warning" }
        );
        if (!proceed) return;
      }
    }
    try {
      await tauriApi.docSave(filePath, title, editor.getHTML(), fileFormat, pageSetup);
      setDirty(false);
      clearDraft();
      setStatusMsg(`Đã lưu lúc ${new Date().toLocaleTimeString("vi-VN")}`);
    } catch (err) {
      await message(String(err), { title: "Lỗi lưu tài liệu", kind: "error" });
    }
  }, [editor, filePath, fileFormat, title, pageSetup]);

  const handleSave = useCallback(async () => {
    if (!editor) return;
    if (!filePath) {
      await handleSaveAs("rodoc");
      return;
    }
    if (isImportedDocx) {
      setDocxSavePromptOpen(true);
      return;
    }
    await saveDirectlyToCurrentPath();
  }, [editor, filePath, isImportedDocx, handleSaveAs, saveDirectlyToCurrentPath]);

  const handleInsertImage = useCallback(async () => {
    if (!editor) return;
    const selected = await open({
      multiple: false,
      filters: [{ name: "Hình ảnh", extensions: ["png", "jpg", "jpeg", "webp", "bmp", "gif"] }],
    });
    if (typeof selected === "string") {
      try {
        const info = await tauriApi.imageInspect(selected);
        editor.chain().focus().setImage({ src: info.data_url }).run();
        setDirty(true);
      } catch (err) {
        await message(String(err), { title: "Lỗi chèn ảnh", kind: "error" });
      }
    }
  }, [editor]);

  const handleExportPdf = useCallback(() => {
    window.print();
  }, []);

  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key.toLowerCase() === "s") {
        e.preventDefault();
        handleSave();
      } else if (e.ctrlKey && e.key.toLowerCase() === "o") {
        e.preventDefault();
        handleOpen();
      } else if (e.ctrlKey && e.key.toLowerCase() === "n") {
        e.preventDefault();
        handleNew();
      } else if (e.ctrlKey && e.key.toLowerCase() === "f") {
        e.preventDefault();
        setFindOpen((v) => !v);
      } else if (e.ctrlKey && e.key.toLowerCase() === "p") {
        e.preventDefault();
        handleExportPdf();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active, handleSave, handleOpen, handleNew, handleExportPdf]);

  const handleDropImage = (e: React.DragEvent) => {
    const file = e.dataTransfer.files?.[0];
    if (!file || !file.type.startsWith("image/") || !editor) return;
    e.preventDefault();
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        editor.chain().focus().setImage({ src: reader.result }).run();
        setDirty(true);
      }
    };
    reader.readAsDataURL(file);
  };

  const words = editor?.storage.characterCount.words() ?? 0;
  const chars = editor?.storage.characterCount.characters() ?? 0;
  const dims = paperDimensionsPx(pageSetup);
  const padPx = Math.round(pageSetup.margin_left_mm * 2.4);

  return (
    <div className="module-pane" style={{ height: "100%" }}>
      <Toolbar
        editor={editor}
        pageSetup={pageSetup}
        onPageSetupChange={(next) => {
          setPageSetup(next);
          setDirty(true);
        }}
        formatPainterActive={!!savedBrush}
        onToggleFormatPainter={handleToggleFormatPainter}
        outlineOpen={outlineOpen}
        onToggleOutline={() => setOutlineOpen((v) => !v)}
        onNew={handleNew}
        onOpen={handleOpen}
        onSave={handleSave}
        onSaveAs={() => handleSaveAs()}
        onExportDocx={() => handleSaveAs("docx")}
        onExportPdf={handleExportPdf}
        onInsertImage={handleInsertImage}
        onToggleFind={() => setFindOpen((v) => !v)}
      />

      {draftOffer && (
        <div className="banner-warn no-print">
          <span>
            Tìm thấy bản nháp tự động lưu (<strong>{draftOffer.title}</strong> lúc{" "}
            {new Date(draftOffer.savedAt).toLocaleTimeString("vi-VN")}). Khôi phục không?
          </span>
          <div style={{ display: "flex", gap: 6 }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                if (editor) {
                  editor.commands.setContent(draftOffer.html, false);
                  setTitle(draftOffer.title);
                  setDirty(true);
                }
                clearDraft();
              }}
            >
              Khôi phục
            </button>
            <button type="button" className="btn" onClick={clearDraft}>
              Bỏ qua
            </button>
          </div>
        </div>
      )}

      {isImportedDocx && (
        <div className="banner-warn no-print">
          <span>
            Đang mở file Word (<strong>.docx</strong>) đã nhập. Nhấn <strong>Lưu</strong> để lưu sang{" "}
            <code>.rodoc</code> hoặc xác nhận ghi đè <code>.docx</code>.
          </span>
          <button type="button" className="btn" onClick={() => handleSaveAs("rodoc")}>
            Lưu thành .rodoc
          </button>
        </div>
      )}

      <TableBar editor={editor} />
      <FindReplaceBar editor={editor} open={findOpen} onClose={() => setFindOpen(false)} />

      <div className="doc-body-row">
        <OutlineSidebar
          open={outlineOpen}
          headings={headings}
          editor={editor}
          onClose={() => setOutlineOpen(false)}
        />

        <div className="doc-workspace" onDragOver={(e) => e.preventDefault()} onDrop={handleDropImage}>
          <div
            className="doc-paper"
            style={{
              width: dims.width,
              minHeight: dims.minHeight,
              padding: `${padPx}px`,
              transform: zoom === 100 ? undefined : `scale(${zoom / 100})`,
            }}
          >
            {pageSetup.header_text && (
              <div className="doc-header-preview">
                <span>{pageSetup.header_text}</span>
                <span>{pageSetup.paper_size}</span>
              </div>
            )}

            <EditorContent editor={editor} />

            {(pageSetup.footer_text || pageSetup.show_page_numbers) && (
              <div className="doc-footer-preview">
                <span>{pageSetup.footer_text}</span>
                {pageSetup.show_page_numbers && <span>Trang 1</span>}
              </div>
            )}
          </div>
        </div>
      </div>

      {docxSavePromptOpen && (
        <div className="modal-backdrop no-print" onClick={() => setDocxSavePromptOpen(false)}>
          <div className="modal-card" style={{ width: 440 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">Lưu file Word (.docx) đã nhập</div>
            <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <p style={{ margin: 0, lineHeight: 1.5 }}>
                File này được nhập từ Microsoft Word (<strong>.docx</strong>). Bạn nên lưu sang{" "}
                <code>.rodoc</code> để giữ trọn vẹn mọi định dạng, hoặc xác nhận ghi đè lên file{" "}
                <code>.docx</code> gốc.
              </p>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, flexWrap: "wrap" }}>
                <button type="button" className="btn" onClick={() => setDocxSavePromptOpen(false)}>
                  Hủy
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={async () => {
                    setDocxSavePromptOpen(false);
                    await saveDirectlyToCurrentPath();
                  }}
                >
                  Ghi đè .docx
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={async () => {
                    setDocxSavePromptOpen(false);
                    await handleSaveAs("rodoc");
                  }}
                >
                  Lưu thành .rodoc
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <footer className="status-bar no-print">
        <span>
          {filePath ? filePath : `${title} (chưa lưu)`} {dirty ? "• Đã sửa" : ""}
        </span>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 12 }}>
          <span>
            {words} từ • {chars} ký tự • {statusMsg}
          </span>
          <label style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
            Zoom:
            <input
              type="range"
              min={60}
              max={160}
              step={10}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              style={{ width: 76 }}
            />
            <span style={{ minWidth: 36 }}>{zoom}%</span>
          </label>
        </div>
      </footer>
    </div>
  );
}
