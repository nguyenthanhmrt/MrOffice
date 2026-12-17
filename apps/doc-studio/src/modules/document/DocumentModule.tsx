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
import { DEFAULT_PAGE_SETUP, DocComment, DocVersion, PageSetup, tauriApi } from "../../lib/tauriApi";
import { getAudioAiCredentials, loadAiConfig } from "../../lib/aiConfig";
import {
  ColoredTableCell,
  ColoredTableHeader,
  DropCap,
  FirstLineIndent,
  FontSize,
  Indent,
  LetterSpacing,
  LineHeight,
  PageBreak,
  ParagraphSpacing,
  ResizableImage,
} from "./extensions/wordExtensions";
import { DocStylePreset, StylePresetsModal } from "./StylePresetsModal";
import { Toolbar } from "./Toolbar";
import { FindReplaceBar } from "./FindReplaceBar";
import { TableBar } from "./TableBar";
import { HeadingItem, OutlineSidebar } from "./OutlineSidebar";
import { TemplateModal } from "./TemplateModal";
import { DocTemplate } from "./templates";
import { AiPanel } from "./AiPanel";
import { ScriptPanel } from "./ScriptPanel";
import { SlashMenu } from "./SlashMenu";
import { CommentsVersionsPanel } from "./CommentsVersionsPanel";
import { Ruler } from "./Ruler";
import { SignatureModal } from "./SignatureModal";
import { TextBubbleMenu } from "./TextBubbleMenu";
import { MathDiagramModal } from "./MathDiagramModal";
import { MailMergeModal } from "./MailMergeModal";
import { DiffCompareModal } from "./DiffCompareModal";
import { transformVietnameseWord, VnImeMode } from "./vietnameseIme";
import { useT } from "../../lib/i18n";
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
  comments: DocComment[];
  versions: DocVersion[];
  password?: string;
  dirty: boolean;
}

interface DocumentModuleProps {
  active: boolean;
  externalFilePath: string | null;
  onExternalFileConsumed: () => void;
  pendingTemplate: DocTemplate | null;
  onPendingTemplateConsumed: () => void;
  pendingNewBlank: number;
  defaultIme: VnImeMode;
  autoSaveEnabled: boolean;
  pendingInsertImage: string | null;
  onPendingImageConsumed: () => void;
  pendingInsertHtml?: string | null;
  onPendingHtmlConsumed?: () => void;
  onConvertToSlides?: (title: string, html: string) => void;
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
    comments: [],
    versions: [],
    dirty: false,
  };
}

function fileToCompressedDataUrl(file: File, maxDim = 1600): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Không đọc được file ảnh"));
    reader.onload = () => {
      const rawUrl = String(reader.result || "");
      const img = new Image();
      img.onload = () => {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (w <= maxDim && h <= maxDim) {
          resolve(rawUrl);
          return;
        }
        const scale = maxDim / Math.max(w, h);
        const c = document.createElement("canvas");
        c.width = Math.round(w * scale);
        c.height = Math.round(h * scale);
        c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
        const isPng = file.type === "image/png" || file.type === "image/webp";
        resolve(c.toDataURL(isPng ? "image/png" : "image/jpeg", 0.88));
      };
      img.onerror = () => resolve(rawUrl);
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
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
  pendingTemplate,
  onPendingTemplateConsumed,
  pendingNewBlank,
  defaultIme,
  autoSaveEnabled,
  pendingInsertImage,
  onPendingImageConsumed,
  pendingInsertHtml,
  onPendingHtmlConsumed,
  onConvertToSlides,
  onDirtyChange,
  onRecordRecent,
}: DocumentModuleProps) {
  const [tabs, setTabs] = useState<DocTab[]>(() => [makeBlankTab()]);
  const t = useT();
  const [activeTabId, setActiveTabId] = useState<string>(() => tabs[0].id);
  const activeTabIdRef = useRef(activeTabId);
  useEffect(() => {
    activeTabIdRef.current = activeTabId;
  }, [activeTabId]);

  const activeTab = tabs.find((t) => t.id === activeTabId) ?? tabs[0];

  const [docxSavePromptOpen, setDocxSavePromptOpen] = useState(false);
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [stylePresetsOpen, setStylePresetsOpen] = useState(false);
  const [signatureOpen, setSignatureOpen] = useState(false);
  const [mathDiagramOpen, setMathDiagramOpen] = useState(false);
  const [mailMergeOpen, setMailMergeOpen] = useState(false);
  const [diffOpen, setDiffOpen] = useState(false);
  const [showRuler, setShowRuler] = useState(true);
  const [focusMode, setFocusMode] = useState(false);
  const [readingAloud, setReadingAloud] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [outlineOpen, setOutlineOpen] = useState(false);
  const [rightPanel, setRightPanel] = useState<"none" | "ai" | "script" | "comments">("none");
  const [slashOpen, setSlashOpen] = useState(false);
  const [vnImeMode, setVnImeMode] = useState<VnImeMode>(defaultIme);
  const vnImeRef = useRef<VnImeMode>(defaultIme);
  useEffect(() => {
    setVnImeMode(defaultIme);
  }, [defaultIme]);
  useEffect(() => {
    vnImeRef.current = vnImeMode;
  }, [vnImeMode]);

  const [voiceListening, setVoiceListening] = useState(false);
  const [voiceProcessing, setVoiceProcessing] = useState(false);
  const [voiceInterim, setVoiceInterim] = useState("");
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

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
      ParagraphSpacing,
      FirstLineIndent,
      LetterSpacing,
      DropCap,
      PageBreak,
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
    editable: true,
    content: activeTab.html,
    editorProps: {
      handlePaste(view, event) {
        const items = event.clipboardData?.items;
        if (!items) return false;
        for (const item of Array.from(items)) {
          if (item.type.startsWith("image/")) {
            const file = item.getAsFile();
            if (!file) continue;
            event.preventDefault();
            fileToCompressedDataUrl(file)
              .then((dataUrl) => {
                const { schema } = view.state;
                const node = schema.nodes.image?.create({ src: dataUrl });
                if (node) {
                  view.dispatch(view.state.tr.replaceSelectionWith(node));
                  setStatusMsg("Đã dán ảnh từ Clipboard");
                }
              })
              .catch(() => {});
            return true;
          }
        }
        return false;
      },
      handleDrop(view, event, _slice, moved) {
        if (moved) return false;
        const files = event.dataTransfer?.files;
        if (!files || files.length === 0) return false;
        const imgFiles = Array.from(files).filter((f) => f.type.startsWith("image/"));
        if (imgFiles.length === 0) return false;
        event.preventDefault();
        event.stopPropagation();
        const coords = view.posAtCoords({ left: event.clientX, top: event.clientY });
        Promise.all(imgFiles.map((f) => fileToCompressedDataUrl(f)))
          .then((urls) => {
            const { schema } = view.state;
            let tr = view.state.tr;
            let insertPos = coords?.pos ?? view.state.selection.from;
            for (const url of urls) {
              const node = schema.nodes.image?.create({ src: url });
              if (node) {
                tr = tr.insert(insertPos, node);
                insertPos += node.nodeSize;
              }
            }
            view.dispatch(tr);
            setStatusMsg(`Đã chèn ${urls.length} ảnh bằng kéo-thả`);
          })
          .catch(() => {});
        return true;
      },
      handleTextInput(view, from, to, text) {
        // Trigger Slash Command menu when typing '/' at start of line or after space
        if (text === "/") {
          const before = from > 1 ? view.state.doc.textBetween(from - 1, from) : "";
          if (!before || /\s/.test(before)) {
            setTimeout(() => setSlashOpen(true), 0);
          }
          return false;
        }
        // Built-in Vietnamese IME (Telex / VNI)
        const mode = vnImeRef.current;
        if (mode !== "off" && text.length === 1 && from === to) {
          const scanStart = Math.max(1, from - 16);
          const beforeText = view.state.doc.textBetween(scanStart, from, "\n");
          const match = beforeText.match(/[\p{L}]+$/u);
          if (match) {
            const word = match[0];
            const transformed = transformVietnameseWord(word, text, mode);
            if (transformed && transformed !== word) {
              const tr = view.state.tr.insertText(transformed, from - word.length, from);
              view.dispatch(tr);
              return true;
            }
          }
        }
        return false;
      },
    },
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

  // Auto-focus editor whenever entering Document workspace so user can type immediately
  useEffect(() => {
    if (active && editor) {
      const id = window.requestAnimationFrame(() => {
        editor.commands.focus("end");
      });
      return () => window.cancelAnimationFrame(id);
    }
  }, [active, editor]);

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
    if (!autoSaveEnabled || !activeTab.dirty || !editor) return;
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
  }, [autoSaveEnabled, activeTab.dirty, activeTab.title, activeTab.html, editor]);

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
        let payload;
        let usedPassword: string | undefined;
        try {
          payload = await tauriApi.docOpen(path);
        } catch (err) {
          const msg = String(err);
          if (msg.includes("PASSWORD_REQUIRED:")) {
            const pw = window.prompt("File .rodoc này được khóa bằng AES-256. Nhập mật khẩu để mở:");
            if (!pw) return;
            usedPassword = pw;
            payload = await tauriApi.docOpen(path, pw);
          } else {
            throw err;
          }
        }
        const tab: DocTab = {
          id: `tab-${tabSeq++}`,
          title: payload.title,
          filePath: payload.path,
          fileFormat: payload.format,
          isImportedDocx: payload.is_imported_docx,
          pageSetup: payload.page_setup ?? { ...DEFAULT_PAGE_SETUP },
          html: payload.html || "<p></p>",
          comments: payload.comments ?? [],
          versions: payload.versions ?? [],
          password: usedPassword,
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
    if (!pendingTemplate || !editor) return;
    const tpl = pendingTemplate;
    onPendingTemplateConsumed();
    const tab = makeBlankTab(tpl.name, tpl.html.trim());
    tab.dirty = true;
    openTabWithData(tab);
    setStatusMsg(`Đã tạo từ mẫu: ${tpl.name}`);
  }, [pendingTemplate, editor, openTabWithData, onPendingTemplateConsumed]);

  const prevBlankSeq = useRef(pendingNewBlank);
  useEffect(() => {
    if (pendingNewBlank !== prevBlankSeq.current && editor) {
      prevBlankSeq.current = pendingNewBlank;
      const fresh = makeBlankTab(`Tài liệu ${tabSeq}`, "<p></p>");
      openTabWithData(fresh);
      setStatusMsg("Đã tạo văn bản trống mới");
    }
  }, [pendingNewBlank, editor, openTabWithData]);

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
        await tauriApi.docSave(
          target,
          newTitle,
          html,
          ext,
          activeTab.pageSetup,
          activeTab.comments,
          activeTab.versions,
          ext === "rodoc" ? activeTab.password : undefined
        );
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
        activeTab.pageSetup,
        activeTab.comments,
        activeTab.versions,
        activeTab.fileFormat === "rodoc" ? activeTab.password : undefined
      );
      updateActiveTab({ html, dirty: false });
      clearDraft();
      setStatusMsg(`Đã lưu lúc ${new Date().toLocaleTimeString("vi-VN")}`);
    } catch (err) {
      await message(String(err), { title: "Lỗi lưu tài liệu", kind: "error" });
    }
  }, [editor, activeTab, updateActiveTab]);

  // Insert HTML table from Excel module
  useEffect(() => {
    if (pendingInsertHtml && editor) {
      editor.chain().focus().insertContent(pendingInsertHtml).run();
      updateActiveTab({ html: editor.getHTML(), dirty: true });
      setStatusMsg(t("Đã chèn bảng dữ liệu từ Excel!", "Inserted table from Excel!"));
      onPendingHtmlConsumed?.();
    }
  }, [pendingInsertHtml, editor, updateActiveTab, onPendingHtmlConsumed, t]);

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

  const handleInsertToc = useCallback(() => {
    if (!editor) return;
    const list: HeadingItem[] = [];
    editor.state.doc.descendants((node, pos) => {
      if (node.type.name === "heading") {
        list.push({ level: node.attrs.level || 1, text: node.textContent, pos });
      }
    });
    if (list.length === 0) {
      message("Tài liệu chưa có Tiêu đề 1–3 nào để tạo Mục lục tự động.", {
        title: "Mục lục tự động",
        kind: "info",
      });
      return;
    }
    const itemsHtml = list
      .map((h) => {
        const prefix = h.level === 1 ? "" : h.level === 2 ? "— " : "—— ";
        return `<li><p>${prefix}${h.text.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</p></li>`;
      })
      .join("");
    editor
      .chain()
      .focus()
      .insertContent(`<h2>MỤC LỤC</h2><ul>${itemsHtml}</ul><hr /><p></p>`)
      .run();
    setStatusMsg(`Đã chèn Mục lục (${list.length} đề mục)`);
  }, [editor]);

  const handleInsertFootnote = useCallback(() => {
    if (!editor) return;
    const note = window.prompt("Nhập nội dung chú thích cuối trang (Footnote):");
    if (!note || !note.trim()) return;
    const existingCount = (editor.getHTML().match(/data-footnote=/g) || []).length;
    const num = existingCount + 1;
    const escaped = note.trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    editor.chain().focus().insertContent(`<sup>[${num}]</sup>`).run();
    const endPos = editor.state.doc.content.size;
    editor
      .chain()
      .focus()
      .insertContentAt(
        endPos,
        `<p data-footnote="${num}"><em>[${num}] ${escaped}</em></p>`
      )
      .run();
    setStatusMsg(`Đã thêm chú thích cuối trang [${num}]`);
  }, [editor]);

  const handleAcceptAllSuggestions = useCallback(() => {
    if (!editor) return;
    let html = editor.getHTML();
    // Remove suggested deletions (red highlight + strike)
    html = html.replace(/<mark[^>]*#fee2e2[^>]*>[\s\S]*?<\/mark>/gi, "");
    // Unwrap suggested additions (green highlight)
    html = html.replace(/<mark[^>]*#dcfce7[^>]*>([\s\S]*?)<\/mark>/gi, "$1");
    html = html.replace(/color:\s*#15803d;?/gi, "");
    editor.commands.setContent(html, true);
    setStatusMsg("Đã chấp nhận toàn bộ đề xuất sửa");
  }, [editor]);

  const handleRejectAllSuggestions = useCallback(() => {
    if (!editor) return;
    let html = editor.getHTML();
    // Remove suggested additions (green highlight)
    html = html.replace(/<mark[^>]*#dcfce7[^>]*>[\s\S]*?<\/mark>/gi, "");
    // Restore suggested deletions (unwrap red highlight & <s>)
    html = html.replace(/<mark[^>]*#fee2e2[^>]*>([\s\S]*?)<\/mark>/gi, "$1");
    html = html.replace(/<s>([\s\S]*?)<\/s>/gi, "$1");
    html = html.replace(/color:\s*#b91c1c;?/gi, "");
    editor.commands.setContent(html, true);
    setStatusMsg("Đã từ chối toàn bộ đề xuất sửa");
  }, [editor]);

  const handleToggleReadAloud = useCallback(() => {
    if (!("speechSynthesis" in window)) {
      message("Trình duyệt WebView chưa hỗ trợ đọc văn bản thành tiếng.", {
        title: "Đọc soát lỗi",
        kind: "info",
      });
      return;
    }
    if (readingAloud) {
      window.speechSynthesis.cancel();
      setReadingAloud(false);
      setStatusMsg("Đã dừng đọc soát lỗi");
      return;
    }
    if (!editor) return;
    const { from, to } = editor.state.selection;
    const text =
      from !== to ? editor.state.doc.textBetween(from, to, " ") : editor.getText();
    if (!text.trim()) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text.slice(0, 4000));
    utter.lang = "vi-VN";
    utter.onend = () => setReadingAloud(false);
    utter.onerror = () => setReadingAloud(false);
    setReadingAloud(true);
    setStatusMsg("Đang đọc soát lỗi (Tiếng Việt)...");
    window.speechSynthesis.speak(utter);
  }, [readingAloud, editor]);

  const handleConfigurePassword = useCallback(() => {
    if (activeTab.password) {
      const remove = window.confirm(
        "Tài liệu này đang bật khóa mật khẩu AES-256 khi lưu .rodoc. Nhấn OK để GỠ mật khẩu, hoặc Cancel để giữ nguyên."
      );
      if (remove) {
        updateActiveTab({ password: undefined, dirty: true });
        setStatusMsg("Đã gỡ mật khẩu AES-256 (nhớ nhấn Lưu)");
      }
      return;
    }
    const pw = window.prompt(
      "Đặt mật khẩu mã hóa AES-256 cho file .rodoc này (nhớ lưu file ở định dạng .rodoc):"
    );
    if (pw && pw.trim()) {
      updateActiveTab({ password: pw.trim(), dirty: true });
      setStatusMsg("Đã bật khóa mật khẩu AES-256 (nhấn Lưu để mã hóa file .rodoc)");
    }
  }, [activeTab.password, updateActiveTab]);

  const handleToggleVoice = useCallback(async () => {
    if (voiceProcessing) return;

    // If currently recording -> stop & send audio to Rust AI transcription
    if (voiceListening && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setVoiceListening(false);
      return;
    }

    const aiCreds = getAudioAiCredentials(loadAiConfig());
    if (!aiCreds) {
      setRightPanel("ai");
      await message(
        "Để dùng Nhập giọng nói AI Tiếng Việt chính xác ngay trong app, vui lòng nhập API Key của Google Gemini (AIza...), Groq (gsk_...) hoặc OpenAI (sk-...) ở bảng Trợ lý AI bên phải (hoặc trong Cài đặt).\n\nMẹo miễn phí không cần API: nhấn phím tắt Windows + H để dùng bộ gõ giọng nói Tiếng Việt có sẵn của Windows.",
        { title: "Cần API Key cho Giọng nói AI", kind: "info" }
      );
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      await message(
        "Không tìm thấy thiết bị Micro trong WebView. Vui lòng kiểm tra quyền Micro của Windows hoặc dùng Windows + H.",
        { title: "Không truy cập được Micro", kind: "warning" }
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : "audio/webm";
      const recorder = new MediaRecorder(stream, { mimeType });
      audioChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        mediaRecorderRef.current = null;
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        if (blob.size < 200) {
          setStatusMsg("Đoạn ghi âm quá ngắn.");
          return;
        }
        setVoiceProcessing(true);
        setVoiceInterim("Đang chuyển giọng nói thành chữ bằng AI...");
        try {
          const base64Audio = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => {
              const str = String(reader.result || "");
              const idx = str.indexOf(",");
              resolve(idx >= 0 ? str.slice(idx + 1) : str);
            };
            reader.onerror = () => reject("Lỗi đọc dữ liệu ghi âm");
            reader.readAsDataURL(blob);
          });

          const transcript = await tauriApi.aiTranscribeAudio({
            provider: aiCreds.provider,
            base_url: aiCreds.baseUrl,
            api_key: aiCreds.apiKey,
            model: aiCreds.model,
            audio_base64: base64Audio,
            mime_type: mimeType,
          });

          if (transcript && editor) {
            editor.chain().focus().insertContent(`${transcript} `).run();
            setStatusMsg("Đã chèn văn bản từ giọng nói AI");
          }
        } catch (err) {
          await message(String(err), { title: "Lỗi chuyển giọng nói thành chữ", kind: "error" });
        } finally {
          setVoiceProcessing(false);
          setVoiceInterim("");
        }
      };

      recorder.start();
      mediaRecorderRef.current = recorder;
      setVoiceListening(true);
      setVoiceInterim("Đang ghi âm Tiếng Việt — nói xong bấm Dừng & Chuyển chữ");
      setStatusMsg("Đang ghi âm giọng nói Tiếng Việt...");
    } catch (err) {
      await message(
        `Không mở được Micro (${String(err)}). Vui lòng cấp quyền Micro trong Windows Settings > Privacy > Microphone.`,
        { title: "Lỗi Micro", kind: "error" }
      );
    }
  }, [voiceListening, voiceProcessing, editor]);

  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F11") {
        e.preventDefault();
        setFocusMode((v) => !v);
        return;
      }
      if (e.key === "Escape") {
        if (slashOpen) {
          setSlashOpen(false);
          return;
        }
        if (focusMode) {
          setFocusMode(false);
          return;
        }
      }
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "s") {
        e.preventDefault();
        handleToggleVoice();
      } else if (e.ctrlKey && e.key.toLowerCase() === "s") {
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
  }, [active, slashOpen, handleToggleVoice, handleSave, handleOpen, handleNewTab, handleExportPdf]);

  const handleDropImage = (e: React.DragEvent) => {
    if (e.defaultPrevented) return;
    const file = e.dataTransfer.files?.[0];
    if (!file || !file.type.startsWith("image/") || !editor) return;
    e.preventDefault();
    fileToCompressedDataUrl(file)
      .then((dataUrl) => {
        editor.chain().focus().setImage({ src: dataUrl }).run();
        updateActiveTab({ html: editor.getHTML(), dirty: true });
        setStatusMsg("Đã chèn ảnh bằng kéo-thả");
      })
      .catch(() => {});
  };

  const words = editor?.storage.characterCount.words() ?? 0;
  const chars = editor?.storage.characterCount.characters() ?? 0;
  const dims = paperDimensionsPx(activeTab.pageSetup);
  const padPx = Math.round(activeTab.pageSetup.margin_left_mm * 2.4);

  return (
    <div className="module-pane" style={{ height: "100%", position: "relative" }}>
      {focusMode && (
        <button
          type="button"
          className="btn btn-primary no-print"
          onClick={() => setFocusMode(false)}
          style={{ position: "fixed", top: 14, right: 18, zIndex: 500, boxShadow: "0 6px 18px rgba(0,0,0,0.25)" }}
        >
          Thoát chế độ Tập trung (Esc / F11)
        </button>
      )}

      {/* Multi-tab bar */}
      {!focusMode && (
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
        <div style={{ marginLeft: "auto", display: "flex", gap: 5, paddingBottom: 3 }}>
          <button type="button" className="btn" style={{ padding: "2px 8px", fontSize: 11.5 }} onClick={() => setDiffOpen(true)}>
            {t("So sánh (Diff)", "Compare (Diff)")}
          </button>
          {onConvertToSlides && (
            <button
              type="button"
              className="btn"
              style={{ padding: "2px 8px", fontSize: 11.5 }}
              onClick={() => onConvertToSlides(activeTab.title, editor?.getHTML() || activeTab.html)}
              title={t("Tự động chuyển tài liệu Word này thành bộ Slide PowerPoint", "Convert this Word document into a PowerPoint deck")}
            >
              → PowerPoint
            </button>
          )}
        </div>
      </div>
      )}

      {!focusMode && (
      <Toolbar
        editor={editor}
        pageSetup={activeTab.pageSetup}
        onPageSetupChange={(next) => updateActiveTab({ pageSetup: next, dirty: true })}
        formatPainterActive={!!savedBrush}
        onToggleFormatPainter={handleToggleFormatPainter}
        outlineOpen={outlineOpen}
        onToggleOutline={() => setOutlineOpen((v) => !v)}
        rightPanel={rightPanel}
        onToggleRightPanel={(p) => setRightPanel((cur) => (cur === p ? "none" : p))}
        voiceListening={voiceListening}
        onToggleVoice={handleToggleVoice}
        showRuler={showRuler}
        onToggleRuler={() => setShowRuler((v) => !v)}
        readingAloud={readingAloud}
        onToggleReadAloud={handleToggleReadAloud}
        hasPassword={!!activeTab.password}
        onConfigurePassword={handleConfigurePassword}
        onToggleFocusMode={() => setFocusMode((v) => !v)}
        onOpenSignature={() => setSignatureOpen(true)}
        onOpenMathDiagram={() => setMathDiagramOpen(true)}
        onOpenMailMerge={() => setMailMergeOpen(true)}
        onInsertToc={handleInsertToc}
        onInsertFootnote={handleInsertFootnote}
        onAcceptAllSuggestions={handleAcceptAllSuggestions}
        onRejectAllSuggestions={handleRejectAllSuggestions}
        onOpenTemplates={() => setTemplateModalOpen(true)}
        onOpenStylePresets={() => setStylePresetsOpen(true)}
        onNew={handleNewTab}
        onOpen={handleOpen}
        onSave={handleSave}
        onSaveAs={() => handleSaveAs()}
        onExportDocx={() => handleSaveAs("docx")}
        onExportPdf={handleExportPdf}
        onInsertImage={handleInsertImage}
        onToggleFind={() => setFindOpen((v) => !v)}
      />
      )}

      {(voiceListening || voiceProcessing) && (
        <div className="banner-warn no-print" style={{ background: "#fee2e2", color: "#991b1b" }}>
          <span>
            🎙️ <strong>{voiceProcessing ? "Đang chuyển giọng nói thành chữ bằng AI..." : "Đang ghi âm Tiếng Việt"}</strong>{" "}
            {voiceInterim && <em>— {voiceInterim}</em>}
          </span>
          {voiceListening && (
            <button type="button" className="btn btn-primary" onClick={handleToggleVoice}>
              Dừng &amp; Chuyển thành chữ
            </button>
          )}
        </div>
      )}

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
          open={outlineOpen && !focusMode}
          headings={headings}
          editor={editor}
          onClose={() => setOutlineOpen(false)}
        />

        <div
          className="doc-workspace"
          style={{ flexDirection: "column", alignItems: "center" }}
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDropImage}
        >
          {showRuler && !focusMode && (
            <Ruler
              paperWidthPx={dims.width}
              pageSetup={activeTab.pageSetup}
              onChangeMargins={(leftMm, rightMm) =>
                updateActiveTab({
                  pageSetup: {
                    ...activeTab.pageSetup,
                    margin_left_mm: leftMm,
                    margin_right_mm: rightMm,
                  },
                  dirty: true,
                })
              }
            />
          )}

          <div
            className={[
              "doc-paper",
              activeTab.pageSetup.page_border && activeTab.pageSetup.page_border !== "none"
                ? `doc-border-${activeTab.pageSetup.page_border}`
                : "",
              activeTab.pageSetup.columns === 2
                ? "doc-cols-2"
                : activeTab.pageSetup.columns === 3
                ? "doc-cols-3"
                : "",
            ]
              .filter(Boolean)
              .join(" ")}
            onClick={(e) => {
              if (e.target === e.currentTarget && editor) {
                editor.commands.focus("end");
              }
            }}
            style={{
              width: dims.width,
              minHeight: dims.minHeight,
              background: activeTab.pageSetup.page_bg || undefined,
              padding: `${Math.round(activeTab.pageSetup.margin_top_mm * 2.4)}px ${Math.round(
                activeTab.pageSetup.margin_right_mm * 2.4
              )}px ${Math.round(activeTab.pageSetup.margin_bottom_mm * 2.4)}px ${padPx}px`,
              transform: zoom === 100 ? undefined : `scale(${zoom / 100})`,
            }}
          >
            {activeTab.pageSetup.watermark && (
              <div className="doc-watermark">
                <span>{activeTab.pageSetup.watermark}</span>
              </div>
            )}
            {activeTab.pageSetup.header_text && (
              <div className="doc-header-preview">
                <span>{activeTab.pageSetup.header_text}</span>
                <span>{activeTab.pageSetup.paper_size}</span>
              </div>
            )}

            <TextBubbleMenu editor={editor} onOpenAi={() => setRightPanel("ai")} />
            <EditorContent editor={editor} />

            {(activeTab.pageSetup.footer_text || activeTab.pageSetup.show_page_numbers) && (
              <div className="doc-footer-preview">
                <span>{activeTab.pageSetup.footer_text}</span>
                {activeTab.pageSetup.show_page_numbers && <span>Trang 1</span>}
              </div>
            )}
          </div>
        </div>

        <AiPanel
          open={rightPanel === "ai"}
          editor={editor}
          onClose={() => setRightPanel("none")}
        />

        <ScriptPanel
          open={rightPanel === "script"}
          editor={editor}
          onClose={() => setRightPanel("none")}
        />

        <CommentsVersionsPanel
          open={rightPanel === "comments"}
          editor={editor}
          comments={activeTab.comments}
          versions={activeTab.versions}
          onAddComment={(quote, text) => {
            const item: DocComment = {
              id: `c-${Date.now()}`,
              quote,
              text,
              created_at: new Date().toLocaleString("vi-VN"),
              resolved: false,
            };
            updateActiveTab({ comments: [item, ...activeTab.comments], dirty: true });
          }}
          onToggleResolveComment={(id) => {
            updateActiveTab({
              comments: activeTab.comments.map((c) =>
                c.id === id ? { ...c, resolved: !c.resolved } : c
              ),
              dirty: true,
            });
          }}
          onDeleteComment={(id) => {
            updateActiveTab({
              comments: activeTab.comments.filter((c) => c.id !== id),
              dirty: true,
            });
          }}
          onSaveVersion={(label) => {
            if (!editor) return;
            const snap: DocVersion = {
              id: `v-${Date.now()}`,
              label,
              saved_at: new Date().toLocaleString("vi-VN"),
              html: editor.getHTML(),
            };
            updateActiveTab({ versions: [snap, ...activeTab.versions], dirty: true });
            setStatusMsg(`Đã lưu mốc phiên bản: ${label}`);
          }}
          onRestoreVersion={(ver) => {
            if (!editor) return;
            editor.commands.setContent(ver.html, true);
            updateActiveTab({ html: ver.html, dirty: true });
            setStatusMsg(`Đã khôi phục phiên bản: ${ver.label}`);
          }}
          onClose={() => setRightPanel("none")}
        />
      </div>

      <SlashMenu
        open={slashOpen}
        editor={editor}
        onClose={() => setSlashOpen(false)}
        onOpenAi={() => setRightPanel("ai")}
      />

      <TemplateModal
        open={templateModalOpen}
        onClose={() => setTemplateModalOpen(false)}
        onSelect={handleSelectTemplate}
      />

      <StylePresetsModal
        open={stylePresetsOpen}
        onClose={() => setStylePresetsOpen(false)}
        onApplyPreset={(preset: DocStylePreset) => {
          if (!editor) return;
          editor
            .chain()
            .focus()
            .selectAll()
            .setFontFamily(preset.fontFamily)
            .setFontSize(preset.fontSize)
            .setLineHeight(preset.lineHeight)
            .setTextAlign(preset.textAlign)
            .setParagraphSpacing("0pt", preset.paraAfter)
            .run();
          // Set firstLineIndent consistently across all paragraphs
          const { tr, doc } = editor.state;
          doc.descendants((node, pos) => {
            if (node.type.name === "paragraph") {
              tr.setNodeMarkup(pos, undefined, {
                ...node.attrs,
                firstLineIndent: preset.firstLineIndent,
              });
            }
          });
          editor.view.dispatch(tr);
          editor.commands.setTextSelection(editor.state.doc.content.size);
          updateActiveTab({
            pageSetup: { ...activeTab.pageSetup, ...preset.pagePatch },
            html: editor.getHTML(),
            dirty: true,
          });
          setStatusMsg(`Đã áp dụng bộ phong cách: ${preset.name}`);
        }}
      />

      <SignatureModal
        open={signatureOpen}
        onClose={() => setSignatureOpen(false)}
        onInsert={(dataUrl, blockHtml) => {
          if (!editor) return;
          if (blockHtml) {
            editor.chain().focus().insertContent(blockHtml).run();
          } else {
            editor.chain().focus().insertContent(`<img src="${dataUrl}" data-align="center" style="width: 180px" />`).run();
          }
          updateActiveTab({ html: editor.getHTML(), dirty: true });
          setStatusMsg("Đã chèn chữ ký / con dấu vào văn bản");
        }}
      />

      <MathDiagramModal
        open={mathDiagramOpen}
        onClose={() => setMathDiagramOpen(false)}
        onInsertHtml={(htmlChunk) => {
          if (!editor) return;
          editor.chain().focus().insertContent(htmlChunk).run();
          updateActiveTab({ html: editor.getHTML(), dirty: true });
          setStatusMsg("Đã chèn công thức toán học");
        }}
        onInsertImage={(dataUrl) => {
          if (!editor) return;
          editor.chain().focus().setImage({ src: dataUrl }).run();
          updateActiveTab({ html: editor.getHTML(), dirty: true });
          setStatusMsg("Đã chèn sơ đồ quy trình");
        }}
      />

      <MailMergeModal
        open={mailMergeOpen}
        templateHtml={editor?.getHTML() ?? activeTab.html}
        pageSetup={activeTab.pageSetup}
        onClose={() => setMailMergeOpen(false)}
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

      <DiffCompareModal
        open={diffOpen}
        currentText={editor?.getText() || ""}
        versions={activeTab.versions}
        onRestoreHtml={(html) => {
          editor?.commands.setContent(html, false);
          updateActiveTab({ html, dirty: true });
        }}
        onClose={() => setDiffOpen(false)}
      />
      <footer className="status-bar no-print">
        <span>
          {activeTab.filePath ? activeTab.filePath : `${activeTab.title} (${t("chưa lưu", "unsaved")})`}{" "}
          {activeTab.dirty ? `• ${t("Đã sửa", "Modified")}` : ""} • {tabs.length} {t("tab", "tabs")} •{" "}
          <strong>MrOffice</strong> ({t("Phát triển bởi Nguyễn Thanh", "by Nguyễn Thanh")})
        </span>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 12 }}>
          <span>
            {words} {t("từ", "words")} • {chars} {t("ký tự", "chars")} • {statusMsg}
          </span>
          <label style={{ display: "inline-flex", alignItems: "center", gap: 4 }} title={t("Bộ gõ Tiếng Việt tích hợp (tắt nếu đang dùng UniKey)", "Built-in Vietnamese IME (turn off if using UniKey)")}>
            {t("Bộ gõ:", "IME:")}
            <select
              className="input-field"
              style={{ padding: "1px 4px", height: 22, fontSize: 11.5 }}
              value={vnImeMode}
              onChange={(e) => setVnImeMode(e.target.value as VnImeMode)}
            >
              <option value="off">{t("Tắt (UniKey)", "Off (System)")}</option>
              <option value="telex">VN: Telex</option>
              <option value="vni">VN: VNI</option>
            </select>
          </label>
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
