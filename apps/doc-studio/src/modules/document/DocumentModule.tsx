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
import CharacterCount from "@tiptap/extension-character-count";
import { ask, message, open, save } from "@tauri-apps/plugin-dialog";
import { Plus, X } from "lucide-react";
import { DEFAULT_PAGE_SETUP, PageSetup, tauriApi } from "../../lib/tauriApi";
import {
  ColoredTableCell,
  ColoredTableHeader,
  FontSize,
  Indent,
  LineHeight,
  ResizableImage,
} from "./extensions/wordExtensions";
import { Toolbar } from "./Toolbar";
import { FindReplaceBar } from "./FindReplaceBar";
import { TableBar } from "./TableBar";
import { HeadingItem, OutlineSidebar } from "./OutlineSidebar";
import { TemplateModal } from "./TemplateModal";
import { DocTemplate } from "./templates";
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

interface DocTab {
  id: string;
  title: string;
  filePath: string | null;
  fileFormat: string;
  isImportedDocx: boolean;
  pageSetup: PageSetup;
  html: string;
  dirty: boolean;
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

let tabSeq = 1;
function makeBlankTab(
  title = "Tài liệu mới",
  html = "<h1>Tài liệu mới</h1><p>Bắt đầu soạn thảo văn bản tiếng Việt chuẩn Word tại đây...</p>"
): DocTab {
  return {
    id: `tab-${tabSeq++}`,
    title,
    filePath: null,
    fileFormat: "rodoc",
    isImportedDocx: false,
    pageSetup: { ...DEFAULT_PAGE_SETUP },
    html,
    dirty: false,
  };
}

function paperDimensionsPx(setup: PageSetup): { width: number; minHeight: number } {
  const base =
    setup.paper_size === "A5"
      ? { w: 559, h: 794 }
      : setup.paper_size === "Letter"
      ? { w: 816, h: 1056 }
      : { w: 794, h: 1123 };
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
  const [tabs, setTabs] = useState<DocTab[]>(() => [makeBlankTab()]);
  const [activeTabId, setActiveTabId] = useState<string>(() => tabs[0].id);
  const activeTabIdRef = useRef(activeTabId);
  useEffect(() => {
    activeTabIdRef.current = activeTabId;
  }, [activeTabId]);

  const activeTab = tabs.find((t) => t.id === activeTabId) ?? tabs[0];

  const [docxSavePromptOpen, setDocxSavePromptOpen] = useState(false);
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [outlineOpen, setOutlineOpen] = useState(false);
  const [headings, setHeadings] = useState<HeadingItem[]>([]);
  const [zoom, setZoom] = useState(100);
  const [statusMsg, setStatusMsg] = useState("Sẵn sàng");

  const [savedBrush, setSavedBrush] = useState<SavedFormatBrush | null>(null);
  const brushRef = useRef<SavedFormatBrush | null>(null);
  useEffect(() => {
    brushRef.current = savedBrush;
  }, [savedBrush]);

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

  const refreshHeadings = useCallback((ed: ReturnType<typeof useEditor>) => {
    if (!ed) return;
    const list: HeadingItem[] = [];
    ed.state.doc.descendants((node, pos) => {
      if (node.type.name === "heading") {
        list.push({ level: node.attrs.level || 1, text: node.textContent, pos });
      }
    });
    setHeadings(list);
  }, []);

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
      ColoredTableHeader,
      ColoredTableCell,
      CharacterCount,
    ],
    content: activeTab.html,
    onUpdate: ({ editor: ed }) => {
      const html = ed.getHTML();
      const curId = activeTabIdRef.current;
      setTabs((prev) =>
        prev.map((t) => (t.id === curId ? { ...t, html, dirty: true } : t))
      );
      refreshHeadings(ed);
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

  const updateActiveTab = useCallback((patch: Partial<DocTab>) => {
    const curId = activeTabIdRef.current;
    setTabs((prev) => prev.map((t) => (t.id === curId ? { ...t, ...patch } : t)));
  }, []);

  const switchToTab = useCallback(
    (target: DocTab) => {
      if (!editor) return;
      setActiveTabId(target.id);
      activeTabIdRef.current = target.id;
      editor.commands.setContent(target.html || "<p></p>", false);
      refreshHeadings(editor);
    },
    [editor, refreshHeadings]
  );

  // Report dirty if ANY open tab has unsaved changes
  const anyDirty = tabs.some((t) => t.dirty);
  useEffect(() => {
    onDirtyChange(anyDirty);
  }, [anyDirty, onDirtyChange]);

  // Dynamic @page print rule matching active tab's pageSetup
  useEffect(() => {
    let styleEl = document.getElementById("doc-studio-page-rule") as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = "doc-studio-page-rule";
      document.head.appendChild(styleEl);
    }
    const ps = activeTab.pageSetup;
    styleEl.textContent = `@page { size: ${ps.paper_size} ${ps.orientation}; margin: ${ps.margin_top_mm}mm ${ps.margin_right_mm}mm ${ps.margin_bottom_mm}mm ${ps.margin_left_mm}mm; }`;
  }, [activeTab.pageSetup]);

  // Auto-save active tab draft every 3s when dirty
  useEffect(() => {
    if (!activeTab.dirty || !editor) return;
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(
          DRAFT_KEY,
          JSON.stringify({
            title: activeTab.title,
            html: editor.getHTML(),
            savedAt: Date.now(),
          })
        );
      } catch {
        // ignore quota errors
      }
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [activeTab.dirty, activeTab.title, activeTab.html, editor]);

  const clearDraft = () => {
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      // ignore
    }
    setDraftOffer(null);
  };

  const openTabWithData = useCallback(
    (newTab: DocTab) => {
      if (!editor) return;
      // Reuse current tab if it is untouched and unsaved
      setTabs((prev) => {
        const cur = prev.find((t) => t.id === activeTabIdRef.current);
        if (cur && !cur.dirty && !cur.filePath && prev.length === 1) {
          return [newTab];
        }
        return [...prev, newTab];
      });
      setActiveTabId(newTab.id);
      activeTabIdRef.current = newTab.id;
      editor.commands.setContent(newTab.html || "<p></p>", false);
      refreshHeadings(editor);
    },
    [editor, refreshHeadings]
  );

  const loadDocumentFromPath = useCallback(
    async (path: string) => {
      if (!editor) return;
      // If already open in an existing tab, just focus it
      const existing = tabs.find((t) => t.filePath === path);
      if (existing) {
        switchToTab(existing);
        setStatusMsg(`Chuyển sang tab: ${existing.title}`);
        return;
      }
      try {
        const payload = await tauriApi.docOpen(path);
        const tab: DocTab = {
          id: `tab-${tabSeq++}`,
          title: payload.title,
          filePath: payload.path,
          fileFormat: payload.format,
          isImportedDocx: payload.is_imported_docx,
          pageSetup: payload.page_setup ?? { ...DEFAULT_PAGE_SETUP },
          html: payload.html || "<p></p>",
          dirty: false,
        };
        openTabWithData(tab);
        clearDraft();
        setStatusMsg(`Đã mở: ${payload.title}`);
        onRecordRecent(payload.path);
      } catch (err) {
        await message(String(err), { title: "Lỗi mở tài liệu", kind: "error" });
      }
    },
    [editor, tabs, switchToTab, openTabWithData, onRecordRecent]
  );

  useEffect(() => {
    if (!externalFilePath || !editor) return;
    const pathToOpen = externalFilePath;
    onExternalFileConsumed();
    loadDocumentFromPath(pathToOpen);
  }, [externalFilePath, editor, loadDocumentFromPath, onExternalFileConsumed]);

  useEffect(() => {
    if (pendingInsertImage && editor) {
      editor.chain().focus().setImage({ src: pendingInsertImage }).run();
      updateActiveTab({ html: editor.getHTML(), dirty: true });
      setStatusMsg("Đã chèn ảnh từ phân hệ Hình ảnh");
      onPendingImageConsumed();
    }
  }, [pendingInsertImage, editor, updateActiveTab, onPendingImageConsumed]);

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

  const handleNewTab = useCallback(() => {
    const fresh = makeBlankTab(`Tài liệu ${tabSeq}`, "<p></p>");
    setTabs((prev) => [...prev, fresh]);
    switchToTab(fresh);
    setStatusMsg("Đã mở tab tài liệu mới");
  }, [switchToTab]);

  const handleCloseTab = useCallback(
    async (tabToClose: DocTab) => {
      if (tabToClose.dirty) {
        const ok = await ask(
          `Tab "${tabToClose.title}" có thay đổi chưa lưu. Bạn có chắc muốn đóng tab này?`,
          { title: "Đóng tab", kind: "warning" }
        );
        if (!ok) return;
      }
      if (tabs.length === 1) {
        const fresh = makeBlankTab("Tài liệu mới", "<p></p>");
        setTabs([fresh]);
        switchToTab(fresh);
        return;
      }
      const idx = tabs.findIndex((t) => t.id === tabToClose.id);
      const remaining = tabs.filter((t) => t.id !== tabToClose.id);
      setTabs(remaining);
      if (tabToClose.id === activeTabId) {
        const nextTab = remaining[Math.max(0, idx - 1)];
        switchToTab(nextTab);
      }
    },
    [tabs, activeTabId, switchToTab]
  );

  const handleSelectTemplate = (tpl: DocTemplate) => {
    const tab = makeBlankTab(tpl.name, tpl.html.trim());
    tab.dirty = true;
    openTabWithData(tab);
    setStatusMsg(`Đã tạo từ mẫu: ${tpl.name}`);
  };

  const handleOpen = useCallback(async () => {
    const selected = await open({
      multiple: false,
      filters: [
        { name: "Tài liệu văn bản", extensions: ["rodoc", "docx", "md", "txt", "html"] },
      ],
    });
    if (typeof selected === "string") {
      await loadDocumentFromPath(selected);
    }
  }, [loadDocumentFromPath]);

  const handleSaveAs = useCallback(
    async (preferredFormat?: string) => {
      if (!editor) return;
      const defaultExt = preferredFormat || "rodoc";
      const target = await save({
        defaultPath: `${activeTab.title}.${defaultExt}`,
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
      const html = editor.getHTML();
      if (ext === "txt") {
        if (html.includes("<img") || html.includes("<strong>") || html.includes("<table")) {
          const proceed = await ask(
            "Lưu sang .txt sẽ bỏ định dạng in đậm/bảng/hình ảnh. Tiếp tục?",
            { title: "Cảnh báo mất định dạng", kind: "warning" }
          );
          if (!proceed) return;
        }
      }
      try {
        const newTitle = target.split(/[\\/]/).pop()?.replace(/\.[^.]+$/, "") || activeTab.title;
        await tauriApi.docSave(target, newTitle, html, ext, activeTab.pageSetup);
        updateActiveTab({
          filePath: target,
          title: newTitle,
          fileFormat: ext,
          isImportedDocx: ext === "docx",
          html,
          dirty: false,
        });
        clearDraft();
        setStatusMsg(`Đã lưu: ${target}`);
        onRecordRecent(target);
      } catch (err) {
        await message(String(err), { title: "Lỗi lưu tài liệu", kind: "error" });
      }
    },
    [editor, activeTab, updateActiveTab, onRecordRecent]
  );

  const saveDirectlyToCurrentPath = useCallback(async () => {
    if (!editor || !activeTab.filePath) return;
    const html = editor.getHTML();
    if (activeTab.fileFormat === "txt") {
      if (html.includes("<img") || html.includes("<strong>") || html.includes("<table")) {
        const proceed = await ask(
          "Đang lưu ra .txt (chỉ giữ chữ thuần, không giữ định dạng/ảnh). Tiếp tục?",
          { title: "Cảnh báo", kind: "warning" }
        );
        if (!proceed) return;
      }
    }
    try {
      await tauriApi.docSave(
        activeTab.filePath,
        activeTab.title,
        html,
        activeTab.fileFormat,
        activeTab.pageSetup
      );
      updateActiveTab({ html, dirty: false });
      clearDraft();
      setStatusMsg(`Đã lưu lúc ${new Date().toLocaleTimeString("vi-VN")}`);
    } catch (err) {
      await message(String(err), { title: "Lỗi lưu tài liệu", kind: "error" });
    }
  }, [editor, activeTab, updateActiveTab]);

  const handleSave = useCallback(async () => {
    if (!editor) return;
    if (!activeTab.filePath) {
      await handleSaveAs("rodoc");
      return;
    }
    if (activeTab.isImportedDocx) {
      setDocxSavePromptOpen(true);
      return;
    }
    await saveDirectlyToCurrentPath();
  }, [editor, activeTab, handleSaveAs, saveDirectlyToCurrentPath]);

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
        updateActiveTab({ html: editor.getHTML(), dirty: true });
      } catch (err) {
        await message(String(err), { title: "Lỗi chèn ảnh", kind: "error" });
      }
    }
  }, [editor, updateActiveTab]);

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
        handleNewTab();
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
  }, [active, handleSave, handleOpen, handleNewTab, handleExportPdf]);

  const handleDropImage = (e: React.DragEvent) => {
    const file = e.dataTransfer.files?.[0];
    if (!file || !file.type.startsWith("image/") || !editor) return;
    e.preventDefault();
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        editor.chain().focus().setImage({ src: reader.result }).run();
        updateActiveTab({ html: editor.getHTML(), dirty: true });
      }
    };
    reader.readAsDataURL(file);
  };

  const words = editor?.storage.characterCount.words() ?? 0;
  const chars = editor?.storage.characterCount.characters() ?? 0;
  const dims = paperDimensionsPx(activeTab.pageSetup);
  const padPx = Math.round(activeTab.pageSetup.margin_left_mm * 2.4);

  return (
    <div className="module-pane" style={{ height: "100%" }}>
      {/* Multi-tab bar */}
      <div
        className="no-print"
        style={{
          display: "flex",
          alignItems: "center",
          gap: 4,
          padding: "4px 10px 0",
          background: "var(--bg-surface-2)",
          borderBottom: "1px solid var(--border)",
          overflowX: "auto",
          flexShrink: 0,
        }}
      >
        {tabs.map((t) => {
          const isActive = t.id === activeTab.id;
          return (
            <div
              key={t.id}
              onClick={() => switchToTab(t)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "5px 10px",
                borderTopLeftRadius: 6,
                borderTopRightRadius: 6,
                border: "1px solid var(--border)",
                borderBottom: isActive ? "1px solid var(--bg-surface)" : "1px solid var(--border)",
                background: isActive ? "var(--bg-surface)" : "transparent",
                color: isActive ? "var(--text-primary)" : "var(--text-secondary)",
                fontWeight: isActive ? 600 : 400,
                fontSize: 12.5,
                cursor: "pointer",
                maxWidth: 200,
                userSelect: "none",
              }}
            >
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {t.title}
              </span>
              {t.dirty && <span className="dirty-dot" title="Chưa lưu" />}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleCloseTab(t);
                }}
                title="Đóng tab"
                style={{
                  border: "none",
                  background: "transparent",
                  color: "var(--text-muted)",
                  cursor: "pointer",
                  padding: 1,
                  display: "inline-flex",
                }}
              >
                <X size={13} />
              </button>
            </div>
          );
        })}
        <button
          type="button"
          className="btn btn-icon"
          onClick={handleNewTab}
          title="Mở tab văn bản mới (Ctrl+N)"
          style={{ width: 26, height: 26, minWidth: 26, padding: 2, marginBottom: 2 }}
        >
          <Plus size={14} />
        </button>
      </div>

      <Toolbar
        editor={editor}
        pageSetup={activeTab.pageSetup}
        onPageSetupChange={(next) => updateActiveTab({ pageSetup: next, dirty: true })}
        formatPainterActive={!!savedBrush}
        onToggleFormatPainter={handleToggleFormatPainter}
        outlineOpen={outlineOpen}
        onToggleOutline={() => setOutlineOpen((v) => !v)}
        onOpenTemplates={() => setTemplateModalOpen(true)}
        onNew={handleNewTab}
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
                const tab = makeBlankTab(draftOffer.title, draftOffer.html);
                tab.dirty = true;
                openTabWithData(tab);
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

      {activeTab.isImportedDocx && (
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
            {activeTab.pageSetup.header_text && (
              <div className="doc-header-preview">
                <span>{activeTab.pageSetup.header_text}</span>
                <span>{activeTab.pageSetup.paper_size}</span>
              </div>
            )}

            <EditorContent editor={editor} />

            {(activeTab.pageSetup.footer_text || activeTab.pageSetup.show_page_numbers) && (
              <div className="doc-footer-preview">
                <span>{activeTab.pageSetup.footer_text}</span>
                {activeTab.pageSetup.show_page_numbers && <span>Trang 1</span>}
              </div>
            )}
          </div>
        </div>
      </div>

      <TemplateModal
        open={templateModalOpen}
        onClose={() => setTemplateModalOpen(false)}
        onSelect={handleSelectTemplate}
      />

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
          {activeTab.filePath ? activeTab.filePath : `${activeTab.title} (chưa lưu)`}{" "}
          {activeTab.dirty ? "• Đã sửa" : ""} • {tabs.length} tab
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
