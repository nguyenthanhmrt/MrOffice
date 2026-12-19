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
import TableRow from "@tiptap/extension-table-row";
import CharacterCount from "@tiptap/extension-character-count";
import { ask, message, open, save } from "@tauri-apps/plugin-dialog";
import { Plus, X } from "lucide-react";
import { DEFAULT_PAGE_SETUP, DocComment, DocVersion, PageSetup, tauriApi } from "../../lib/tauriApi";
import { getAudioAiCredentials, loadAiConfig } from "../../lib/aiConfig";
import {
  BorderlessTable,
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
import { Ruler, VerticalRuler } from "./Ruler";
import { SignatureModal } from "./SignatureModal";
import { TextBubbleMenu } from "./TextBubbleMenu";
import { MathDiagramModal } from "./MathDiagramModal";
import { MailMergeModal } from "./MailMergeModal";
import { DiffCompareModal } from "./DiffCompareModal";
import { HelpModal, HelpTab } from "../../components/HelpModal";
import { numberToVietnameseWords, numberToVndWords } from "../../lib/vnNumberToWords";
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
  const [pinnedRuler, setPinnedRuler] = useState<boolean>(() => {
    try { return localStorage.getItem("mroffice_pinned_ruler_v1") !== "0"; } catch { return true; }
  });
  const [focusMode, setFocusMode] = useState(false);
  const [readingAloud, setReadingAloud] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [outlineOpen, setOutlineOpen] = useState(false);
  const [rightPanel, setRightPanel] = useState<"none" | "ai" | "script" | "comments">("none");
  const [commentsInitialTab, setCommentsInitialTab] = useState<"comments" | "versions">("comments");
  const [showInvisibles, setShowInvisibles] = useState(false);
  const [showPageGuides, setShowPageGuides] = useState(true);
  const [showGridlines, setShowGridlines] = useState(false);
  const [viewMode, setViewMode] = useState<"print" | "web" | "read">("print");
  const [nd30AuditOpen, setNd30AuditOpen] = useState(false);
  const [nd30Results, setNd30Results] = useState<Array<{ ok: boolean; label: string; detail: string }>>([]);
  const [helpOpen, setHelpOpen] = useState(false);
  const [helpInitialTab, setHelpInitialTab] = useState<HelpTab>("guide");
  const [numWordsOpen, setNumWordsOpen] = useState(false);
  const [numWordsInput, setNumWordsInput] = useState("4500000");
  const [numWordsChan, setNumWordsChan] = useState(true);
  const [docCtxMenu, setDocCtxMenu] = useState<{ x: number; y: number } | null>(null);
  const [pendingInsertImg, setPendingInsertImg] = useState<{
    dataUrl: string;
    naturalW: number;
    naturalH: number;
    widthPx: number;
    useFullWidth: boolean;
    align: "center" | "in-front" | "float-left" | "float-right";
  } | null>(null);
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
  const [voiceLang, setVoiceLang] = useState<"vi-VN" | "en-US">("vi-VN");
  const [voiceMode, setVoiceMode] = useState<"auto" | "live" | "ai">("auto");
  const [voiceLevel, setVoiceLevel] = useState(0);
  const [voiceSeconds, setVoiceSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const speechRecRef = useRef<any>(null);
  const voiceAudioCtxRef = useRef<AudioContext | null>(null);
  const voiceRafRef = useRef<number | null>(null);
  const voiceTimerRef = useRef<number | null>(null);

  // Live Read-Aloud HUD state (shows exact sentence & highlighted word being read)
  const [readSentences, setReadSentences] = useState<string[]>([]);
  const [readIdx, setReadIdx] = useState(0);
  const [readPaused, setReadPaused] = useState(false);
  const [readRate, setReadRate] = useState(1.0);
  const [readLang, setReadLang] = useState<"vi-VN" | "en-US">("vi-VN");
  const [readWordRange, setReadWordRange] = useState<{ start: number; end: number }>({ start: 0, end: 0 });
  const readActiveRef = useRef(false);
  const readSentencesRef = useRef<string[]>([]);
  const readRateRef = useRef(1.0);
  const readLangRef = useRef<"vi-VN" | "en-US">("vi-VN");
  useEffect(() => { readRateRef.current = readRate; }, [readRate]);
  useEffect(() => { readLangRef.current = readLang; }, [readLang]);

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
      BorderlessTable.configure({ resizable: true }),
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
        const natW = info.width || 480;
        const natH = info.height || 320;
        setPendingInsertImg({
          dataUrl: info.data_url,
          naturalW: natW,
          naturalH: natH,
          widthPx: Math.max(80, Math.min(460, natW)),
          useFullWidth: false,
          align: "center",
        });
      } catch (err) {
        await message(String(err), { title: "Lỗi chèn ảnh", kind: "error" });
      }
    }
  }, [editor]);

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

  const speakSentenceAt = useCallback((sentences: string[], idx: number) => {
    if (!readActiveRef.current || idx < 0 || idx >= sentences.length) {
      readActiveRef.current = false;
      setReadingAloud(false);
      setReadPaused(false);
      setReadWordRange({ start: 0, end: 0 });
      setStatusMsg(t("Đã đọc xong văn bản", "Finished reading aloud"));
      return;
    }
    const sentence = sentences[idx];
    setReadIdx(idx);
    setReadWordRange({ start: 0, end: Math.min(sentence.length, sentence.indexOf(" ") > 0 ? sentence.indexOf(" ") : sentence.length) });
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(sentence);
    utter.lang = readLangRef.current;
    utter.rate = readRateRef.current;
    utter.onboundary = (ev) => {
      if (typeof ev.charIndex === "number") {
        const start = ev.charIndex;
        let len = (ev as any).charLength || 0;
        if (!len) {
          const nextSpace = sentence.indexOf(" ", start);
          len = nextSpace > start ? nextSpace - start : sentence.length - start;
        }
        setReadWordRange({ start, end: Math.min(sentence.length, start + Math.max(1, len)) });
      }
    };
    utter.onend = () => {
      if (readActiveRef.current) {
        speakSentenceAt(sentences, idx + 1);
      }
    };
    utter.onerror = (ev: SpeechSynthesisErrorEvent) => {
      if (ev.error === "canceled" || ev.error === "interrupted") return;
      if (readActiveRef.current) {
        readActiveRef.current = false;
        setReadingAloud(false);
        setReadPaused(false);
      }
    };
    window.speechSynthesis.speak(utter);
  }, [t]);

  const stopReadAloud = useCallback(() => {
    readActiveRef.current = false;
    window.speechSynthesis?.cancel();
    setReadingAloud(false);
    setReadPaused(false);
    setReadWordRange({ start: 0, end: 0 });
    setStatusMsg(t("Đã dừng đọc soát lỗi", "Stopped reading aloud"));
  }, [t]);

  const handleToggleReadAloud = useCallback(() => {
    if (!("speechSynthesis" in window)) {
      message(t("Trình duyệt WebView chưa hỗ trợ đọc văn bản thành tiếng.", "WebView does not support SpeechSynthesis."), {
        title: t("Đọc soát lỗi", "Read Aloud"),
        kind: "info",
      });
      return;
    }
    if (readingAloud) {
      stopReadAloud();
      return;
    }
    if (!editor) return;
    const { from, to } = editor.state.selection;
    const text =
      from !== to ? editor.state.doc.textBetween(from, to, "\n") : editor.getText();
    const sentences = text
      .split(/(?<=[.!?\n])\s+|\n+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    if (sentences.length === 0) return;

    readSentencesRef.current = sentences;
    setReadSentences(sentences);
    readActiveRef.current = true;
    setReadingAloud(true);
    setReadPaused(false);
    setStatusMsg(t(`Đang đọc soát lỗi (${sentences.length} câu)...`, `Reading aloud (${sentences.length} sentences)...`));
    speakSentenceAt(sentences, 0);
  }, [readingAloud, editor, stopReadAloud, speakSentenceAt, t]);

  const handlePauseResumeRead = useCallback(() => {
    if (!("speechSynthesis" in window)) return;
    if (readPaused) {
      window.speechSynthesis.resume();
      setReadPaused(false);
    } else {
      window.speechSynthesis.pause();
      setReadPaused(true);
    }
  }, [readPaused]);

  const handleJumpSentence = useCallback((delta: number) => {
    const list = readSentencesRef.current;
    if (!list.length) return;
    const nextIdx = Math.max(0, Math.min(list.length - 1, readIdx + delta));
    setReadPaused(false);
    speakSentenceAt(list, nextIdx);
  }, [readIdx, speakSentenceAt]);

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

  const applyVoicePunctuation = (raw: string): string => {
    return raw
      .replace(/\b(xuống dòng|new line)\b/gi, "\n")
      .replace(/\s*\b(chấm hỏi|question mark)\b/gi, "?")
      .replace(/\s*\b(chấm than|exclamation mark)\b/gi, "!")
      .replace(/\s*\b(hai chấm|colon)\b/gi, ":")
      .replace(/\s*\b(chấm phẩy|semicolon)\b/gi, ";")
      .replace(/\s*\b(phẩy|comma)\b/gi, ",")
      .replace(/\s*\b(dấu chấm|chấm|period)\b/gi, ".")
      .trim();
  };

  const voiceMicStreamRef = useRef<MediaStream | null>(null);

  const stopVoiceMeters = useCallback(() => {
    if (voiceRafRef.current) { cancelAnimationFrame(voiceRafRef.current); voiceRafRef.current = null; }
    if (voiceTimerRef.current) { window.clearInterval(voiceTimerRef.current); voiceTimerRef.current = null; }
    if (voiceAudioCtxRef.current) { voiceAudioCtxRef.current.close().catch(() => {}); voiceAudioCtxRef.current = null; }
    if (voiceMicStreamRef.current) {
      voiceMicStreamRef.current.getTracks().forEach((tr) => tr.stop());
      voiceMicStreamRef.current = null;
    }
    setVoiceLevel(0);
    setVoiceSeconds(0);
  }, []);

  useEffect(() => {
    return () => {
      readActiveRef.current = false;
      window.speechSynthesis?.cancel();
      if (speechRecRef.current) { try { speechRecRef.current.stop(); } catch {} speechRecRef.current = null; }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        try { mediaRecorderRef.current.stop(); } catch {}
      }
      stopVoiceMeters();
    };
  }, [stopVoiceMeters]);

  const startMicMeter = useCallback((stream: MediaStream) => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      voiceAudioCtxRef.current = ctx;
      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const avg = sum / data.length;
        setVoiceLevel(Math.min(100, Math.round((avg / 90) * 100)));
        voiceRafRef.current = requestAnimationFrame(tick);
      };
      voiceRafRef.current = requestAnimationFrame(tick);
    } catch {}
    setVoiceSeconds(0);
    voiceTimerRef.current = window.setInterval(() => setVoiceSeconds((s) => s + 1), 1000);
  }, []);

  const handleToggleVoice = useCallback(async () => {
    if (voiceProcessing) return;

    // Stop active recording / live speech recognition
    if (voiceListening) {
      if (speechRecRef.current) {
        try { speechRecRef.current.stop(); } catch {}
        speechRecRef.current = null;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
      stopVoiceMeters();
      setVoiceListening(false);
      return;
    }

    const aiCreds = getAudioAiCredentials(loadAiConfig());
    const SpeechRecCtor = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const useAiMode = (voiceMode === "ai" || (voiceMode === "auto" && Boolean(aiCreds))) && Boolean(aiCreds);

    // Free Real-Time Web Speech Recognition mode (no API key needed, inserts live as you speak!)
    if (!useAiMode && SpeechRecCtor) {
      try {
        const rec = new SpeechRecCtor();
        rec.lang = voiceLang;
        rec.continuous = true;
        rec.interimResults = true;
        rec.onresult = (ev: any) => {
          let interim = "";
          for (let i = ev.resultIndex; i < ev.results.length; i++) {
            const txt = ev.results[i][0]?.transcript || "";
            if (ev.results[i].isFinal) {
              const formatted = applyVoicePunctuation(txt);
              if (formatted && editor) {
                if (formatted.includes("\n")) {
                  editor.chain().focus().insertContent(formatted.replace(/\n/g, "<br/>") + " ").run();
                } else {
                  editor.chain().focus().insertContent(`${formatted} `).run();
                }
              }
            } else {
              interim += txt;
            }
          }
          setVoiceInterim(interim || t("Đang lắng nghe trực tiếp... (hỗ trợ khẩu lệnh: chấm, phẩy, xuống dòng)", "Listening live..."));
        };
        rec.onerror = (ev: any) => {
          setStatusMsg(`Lỗi nhận diện giọng nói: ${ev.error || "unknown"}`);
        };
        rec.onend = () => {
          speechRecRef.current = null;
          stopVoiceMeters();
          setVoiceListening(false);
          setVoiceInterim("");
        };
        rec.start();
        speechRecRef.current = rec;
        if (navigator.mediaDevices?.getUserMedia) {
          navigator.mediaDevices.getUserMedia({ audio: true }).then((st) => {
            voiceMicStreamRef.current = st;
            startMicMeter(st);
          }).catch(() => {});
        }
        setVoiceListening(true);
        setVoiceInterim(t("Đang lắng nghe trực tiếp... hãy nói vào Micro!", "Listening live... speak into your microphone!"));
        setStatusMsg(t("Nhập liệu giọng nói trực tiếp (Miễn phí)", "Live Voice Dictation active"));
        return;
      } catch {}
    }

    if (!aiCreds) {
      setRightPanel("ai");
      await message(
        t(
          "WebView hiện không hỗ trợ SpeechRecognition trực tiếp. Vui lòng nhập API Key của Google Gemini / Groq / OpenAI ở bảng Trợ lý AI bên phải để dùng Nhập giọng nói AI, hoặc nhấn Windows + H.",
          "Live SpeechRecognition unavailable. Add a Gemini/Groq/OpenAI API Key in AI Settings for AI Voice Transcription, or press Windows + H."
        ),
        { title: t("Cần API Key cho Giọng nói AI", "Voice API Key Needed"), kind: "info" }
      );
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      await message(
        t("Không tìm thấy thiết bị Micro. Vui lòng kiểm tra quyền Micro của Windows.", "Microphone not accessible. Check Windows privacy settings."),
        { title: t("Không truy cập được Micro", "Microphone Unavailable"), kind: "warning" }
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      startMicMeter(stream);
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : "audio/webm";
      const recorder = new MediaRecorder(stream, { mimeType });
      audioChunksRef.current = [];

      // Also run live preview captions alongside AI recording if supported
      if (SpeechRecCtor) {
        try {
          const previewRec = new SpeechRecCtor();
          previewRec.lang = voiceLang;
          previewRec.continuous = true;
          previewRec.interimResults = true;
          previewRec.onresult = (ev: any) => {
            let txt = "";
            for (let i = Math.max(0, ev.results.length - 3); i < ev.results.length; i++) {
              txt += (ev.results[i][0]?.transcript || "") + " ";
            }
            if (txt.trim()) setVoiceInterim(txt.trim());
          };
          previewRec.start();
          speechRecRef.current = previewRec;
        } catch {}
      }

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        mediaRecorderRef.current = null;
        stopVoiceMeters();
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        if (blob.size < 200) {
          setStatusMsg(t("Đoạn ghi âm quá ngắn.", "Recording too short."));
          return;
        }
        setVoiceProcessing(true);
        setVoiceInterim(t("Đang chuyển giọng nói thành chữ bằng AI...", "Transcribing with AI..."));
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
            const formatted = applyVoicePunctuation(transcript);
            editor.chain().focus().insertContent(`${formatted} `).run();
            setStatusMsg(t("Đã chèn văn bản từ giọng nói AI", "Inserted AI voice transcript"));
          }
        } catch (err) {
          await message(String(err), { title: t("Lỗi chuyển giọng nói thành chữ", "Transcription Error"), kind: "error" });
        } finally {
          setVoiceProcessing(false);
          setVoiceInterim("");
        }
      };

      recorder.start();
      mediaRecorderRef.current = recorder;
      setVoiceListening(true);
      setVoiceInterim(t("Đang ghi âm AI — nói xong bấm Dừng & Chuyển chữ", "Recording for AI — click Stop & Transcribe when done"));
      setStatusMsg(t("Đang ghi âm giọng nói AI...", "Recording AI voice..."));
    } catch (err) {
      stopVoiceMeters();
      await message(
        `Không mở được Micro (${String(err)}). Vui lòng cấp quyền Micro trong Windows Settings > Privacy > Microphone.`,
        { title: "Lỗi Micro", kind: "error" }
      );
    }
  }, [voiceListening, voiceProcessing, voiceLang, voiceMode, editor, startMicMeter, stopVoiceMeters, t]);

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
        if (viewMode === "read") {
          setViewMode("print");
          editor?.setEditable(true);
          return;
        }
      }
      if (e.ctrlKey && e.altKey && e.key.toLowerCase() === "h") {
        e.preventDefault();
        setCommentsInitialTab("versions");
        setRightPanel((cur) => (cur === "comments" ? "none" : "comments"));
        return;
      }
      if (e.ctrlKey && !e.altKey && e.key.toLowerCase() === "h") {
        e.preventDefault();
        setFindOpen(true);
        return;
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
  }, [active, slashOpen, focusMode, handleToggleVoice, handleSave, handleOpen, handleNewTab, handleExportPdf]);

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

  const runNd30Audit = useCallback(() => {
    if (!editor) return;
    const html = editor.getHTML();
    const plain = editor.getText();
    const ps = activeTab.pageSetup;
    const marginsOk =
      ps.margin_top_mm >= 20 && ps.margin_top_mm <= 25 &&
      ps.margin_bottom_mm >= 20 && ps.margin_bottom_mm <= 25 &&
      ps.margin_left_mm >= 30 && ps.margin_left_mm <= 35 &&
      ps.margin_right_mm >= 15 && ps.margin_right_mm <= 20;
    const pageNumOk = ps.show_page_numbers && ps.page_number_position === "top-center" && Boolean(ps.hide_first_page_number);
    const hasQuocHieu = plain.toUpperCase().includes("CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM");
    const hasNoiNhan = /nơi nhận/i.test(plain);
    const doubleSpaces = (plain.match(/ {2,}/g) ?? []).length;
    const badPunct = (plain.match(/\s+[.,;:!?]/g) ?? []).length;
    const fontOk = !html.includes("font-family:") || html.includes("Times New Roman");

    setNd30Results([
      {
        ok: ps.paper_size === "A4" && marginsOk,
        label: "Khổ giấy A4 & Lề chuẩn NĐ30 (Trên/Dưới 20–25mm, Trái 30–35mm, Phải 15–20mm)",
        detail: `Hiện tại: ${ps.paper_size} — Trên ${ps.margin_top_mm} / Dưới ${ps.margin_bottom_mm} / Trái ${ps.margin_left_mm} / Phải ${ps.margin_right_mm} mm`,
      },
      {
        ok: pageNumOk,
        label: "Đánh số trang giữa lề trên, ẩn trang thứ nhất (NĐ30 Phụ lục I)",
        detail: pageNumOk ? "Đạt chuẩn (Top-Center, ẩn trang 1)" : `Hiện tại: ${ps.show_page_numbers ? (ps.page_number_position || "bottom-center") : "Đang tắt"}`,
      },
      {
        ok: fontOk,
        label: "Phông chữ chuẩn Times New Roman (13–14pt)",
        detail: fontOk ? "Đạt chuẩn Times New Roman" : "Phát hiện phông chữ khác Times New Roman trong văn bản",
      },
      {
        ok: hasQuocHieu,
        label: "Quốc hiệu & Tiêu ngữ",
        detail: hasQuocHieu ? "Đã có Quốc hiệu" : "Chưa thấy dòng CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM (có thể chèn ở tab Chèn → Quốc hiệu NĐ30)",
      },
      {
        ok: hasNoiNhan,
        label: "Mục Nơi nhận",
        detail: hasNoiNhan ? "Đã có mục Nơi nhận" : "Chưa thấy mục Nơi nhận (có thể chèn ở tab Chèn → Nơi nhận + KT.)",
      },
      {
        ok: doubleSpaces === 0 && badPunct === 0,
        label: "Lỗi chính tả khoảng trắng (khoảng trắng kép / dấu câu cách trước)",
        detail: doubleSpaces === 0 && badPunct === 0 ? "Không có lỗi khoảng trắng thừa" : `Phát hiện ${doubleSpaces} khoảng trắng kép và ${badPunct} dấu câu sai khoảng cách`,
      },
    ]);
    setNd30AuditOpen(true);
  }, [editor, activeTab.pageSetup]);

  const autoFixNd30 = useCallback(() => {
    if (!editor) return;
    // Clean double spaces & space before punctuation in HTML text nodes
    const cleanedHtml = editor
      .getHTML()
      .replace(/(?<=>)([^<]+)(?=<)/g, (txt) =>
        txt.replace(/ {2,}/g, " ").replace(/ ([.,;:!?])/g, "$1")
      );
    editor.commands.setContent(cleanedHtml, false);
    editor.chain().focus().selectAll().setFontFamily("Times New Roman").setFontSize("13pt").setLineHeight("1.3").run();
    updateActiveTab({
      html: editor.getHTML(),
      dirty: true,
      pageSetup: {
        ...activeTab.pageSetup,
        paper_size: "A4",
        orientation: "portrait",
        margin_top_mm: 20,
        margin_bottom_mm: 20,
        margin_left_mm: 30,
        margin_right_mm: 15,
        show_page_numbers: true,
        page_number_position: "top-center",
        hide_first_page_number: true,
      },
    });
    setNd30AuditOpen(false);
    setStatusMsg("Đã tự động chuẩn hóa văn bản theo Nghị định 30/2020/NĐ-CP!");
  }, [editor, activeTab.pageSetup, updateActiveTab]);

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
        onToggleRightPanel={(p) => {
          if (p === "comments") setCommentsInitialTab("comments");
          setRightPanel((cur) => (cur === p ? "none" : p));
        }}
        onOpenHistory={() => {
          setCommentsInitialTab("versions");
          setRightPanel((cur) => (cur === "comments" && commentsInitialTab === "versions" ? "none" : "comments"));
        }}
        voiceListening={voiceListening}
        onToggleVoice={handleToggleVoice}
        showRuler={showRuler}
        onToggleRuler={() => setShowRuler((v) => !v)}
        pinnedRuler={pinnedRuler}
        onTogglePinnedRuler={() => {
          setPinnedRuler((v) => {
            const next = !v;
            try { localStorage.setItem("mroffice_pinned_ruler_v1", next ? "1" : "0"); } catch {}
            return next;
          });
        }}
        showInvisibles={showInvisibles}
        onToggleInvisibles={() => setShowInvisibles((v) => !v)}
        showPageGuides={showPageGuides}
        onTogglePageGuides={() => setShowPageGuides((v) => !v)}
        showGridlines={showGridlines}
        onToggleGridlines={() => setShowGridlines((v) => !v)}
        viewMode={viewMode}
        onChangeViewMode={(m) => {
          setViewMode(m);
          editor?.setEditable(m !== "read");
        }}
        zoom={zoom}
        onChangeZoom={setZoom}
        onOpenDiffCompare={() => setDiffOpen(true)}
        onCheckNd30={runNd30Audit}
        onOpenNumToWords={() => {
          if (editor) {
            const { from, to } = editor.state.selection;
            if (from !== to) {
              const sel = editor.state.doc.textBetween(from, to, " ").trim();
              if (/\d/.test(sel)) setNumWordsInput(sel);
            }
          }
          setNumWordsOpen(true);
        }}
        onResetDefaults={() => {
          setViewMode("print");
          editor?.setEditable(true);
          setZoom(100);
          setShowRuler(true);
          setPinnedRuler(true);
          setShowInvisibles(false);
          setShowGridlines(false);
          setShowPageGuides(true);
          try { localStorage.setItem("mroffice_pinned_ruler_v1", "1"); } catch {}
          updateActiveTab({ pageSetup: { ...DEFAULT_PAGE_SETUP }, dirty: true });
          editor?.chain().focus().selectAll().unsetFontFamily().unsetFontSize().setLineHeight("1.5").run();
          setStatusMsg(t("Đã đặt lại phông chữ, cỡ chữ Menu và bố cục trang về mặc định!", "Reset font, menu typography & page layout to defaults!"));
        }}
        onOpenHelp={(ht) => { setHelpInitialTab(ht); setHelpOpen(true); }}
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
        <div className="banner-warn no-print" style={{ background: "#fef2f2", color: "#991b1b", borderBottom: "1px solid #fecaca", flexWrap: "wrap", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flex: 1, minWidth: 260 }}>
            <span style={{ fontSize: 16 }}>🎙️</span>
            {/* Live 10-bar Mic Level Meter */}
            {voiceListening && (
              <div style={{ display: "inline-flex", alignItems: "flex-end", gap: 2, height: 18 }} title={t("Cường độ âm thanh Micro", "Live Microphone Level")}>
                {Array.from({ length: 10 }, (_, i) => {
                  const activeBar = voiceLevel >= (i + 1) * 10;
                  return (
                    <span
                      key={i}
                      style={{
                        width: 3,
                        height: 5 + i * 1.3,
                        borderRadius: 2,
                        background: activeBar ? (i > 7 ? "#dc2626" : "#ef4444") : "#fecaca",
                        transition: "background 80ms",
                      }}
                    />
                  );
                })}
              </div>
            )}
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 12.5 }}>
                {voiceProcessing
                  ? t("Đang chuyển giọng nói thành chữ bằng AI...", "Transcribing with AI...")
                  : `${t("Đang nghe giọng nói", "Listening")} (${String(Math.floor(voiceSeconds / 60)).padStart(2, "0")}:${String(voiceSeconds % 60).padStart(2, "0")})`}
              </div>
              {voiceInterim && (
                <div style={{ fontSize: 12, color: "#7f1d1d", fontStyle: "italic", marginTop: 2 }}>
                  “{voiceInterim}”
                </div>
              )}
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <select
              className="input-field"
              style={{ fontSize: 11.5, padding: "2px 6px", height: 26 }}
              value={voiceLang}
              onChange={(e) => setVoiceLang(e.target.value as "vi-VN" | "en-US")}
              disabled={voiceListening}
            >
              <option value="vi-VN">Tiếng Việt</option>
              <option value="en-US">English</option>
            </select>
            <select
              className="input-field"
              style={{ fontSize: 11.5, padding: "2px 6px", height: 26 }}
              value={voiceMode}
              onChange={(e) => setVoiceMode(e.target.value as "auto" | "live" | "ai")}
              disabled={voiceListening}
            >
              <option value="auto">{t("Tự động", "Auto")}</option>
              <option value="live">{t("Trực tiếp (Miễn phí)", "Live (Free)")}</option>
              <option value="ai">{t("AI Chính xác cao", "AI High Accuracy")}</option>
            </select>
            {voiceListening && (
              <button type="button" className="btn btn-primary" style={{ background: "#dc2626", borderColor: "#dc2626" }} onClick={handleToggleVoice}>
                {t("Dừng & Chèn chữ", "Stop & Insert")}
              </button>
            )}
          </div>
        </div>
      )}

      {readingAloud && readSentences.length > 0 && (
        <div
          className="banner-warn no-print"
          style={{
            background: "var(--bg-surface)",
            color: "var(--text-primary)",
            borderBottom: "2px solid var(--accent)",
            flexDirection: "column",
            alignItems: "stretch",
            gap: 6,
            padding: "8px 14px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
            <span style={{ fontWeight: 700, fontSize: 12.5, color: "var(--accent)" }}>
              🔊 {t(`Đang đọc câu ${readIdx + 1} / ${readSentences.length}`, `Reading sentence ${readIdx + 1} / ${readSentences.length}`)}
              {readPaused ? ` (${t("Tạm dừng", "Paused")})` : ""}
            </span>
            <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
              <button type="button" className="btn" style={{ padding: "2px 7px", fontSize: 11.5 }} onClick={() => handleJumpSentence(-1)} disabled={readIdx <= 0}>◀</button>
              <button type="button" className="btn btn-primary" style={{ padding: "2px 9px", fontSize: 11.5 }} onClick={handlePauseResumeRead}>
                {readPaused ? t("▶ Tiếp tục", "▶ Resume") : t("⏸ Tạm dừng", "⏸ Pause")}
              </button>
              <button type="button" className="btn" style={{ padding: "2px 7px", fontSize: 11.5 }} onClick={() => handleJumpSentence(1)} disabled={readIdx >= readSentences.length - 1}>▶</button>
              <select
                className="input-field"
                style={{ fontSize: 11.5, padding: "2px 5px", height: 24 }}
                value={readRate}
                onChange={(e) => {
                  const r = Number(e.target.value);
                  setReadRate(r);
                  readRateRef.current = r;
                  speakSentenceAt(readSentencesRef.current, readIdx);
                }}
              >
                <option value={0.8}>0.8x</option>
                <option value={1}>1.0x</option>
                <option value={1.25}>1.25x</option>
                <option value={1.5}>1.5x</option>
              </select>
              <select
                className="input-field"
                style={{ fontSize: 11.5, padding: "2px 5px", height: 24 }}
                value={readLang}
                onChange={(e) => {
                  const l = e.target.value as "vi-VN" | "en-US";
                  setReadLang(l);
                  readLangRef.current = l;
                  speakSentenceAt(readSentencesRef.current, readIdx);
                }}
              >
                <option value="vi-VN">VN</option>
                <option value="en-US">EN</option>
              </select>
              <button type="button" className="btn" style={{ padding: "2px 8px", fontSize: 11.5, color: "var(--danger)" }} onClick={stopReadAloud}>
                ⏹ {t("Dừng", "Stop")}
              </button>
            </div>
          </div>

          {/* Live Highlighted Sentence Display */}
          {(() => {
            const cur = readSentences[readIdx] || "";
            const s = Math.max(0, Math.min(cur.length, readWordRange.start));
            const e = Math.max(s, Math.min(cur.length, readWordRange.end));
            return (
              <div style={{ fontSize: 13.5, lineHeight: 1.5, padding: "6px 10px", borderRadius: 6, background: "var(--bg-surface-2)", border: "1px solid var(--border)" }}>
                <span>{cur.slice(0, s)}</span>
                <mark style={{ background: "#fde047", color: "#111827", fontWeight: 700, padding: "1px 4px", borderRadius: 4 }}>
                  {cur.slice(s, e)}
                </mark>
                <span>{cur.slice(e)}</span>
              </div>
            );
          })()}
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

      {viewMode === "read" && (
        <div className="banner-warn no-print" style={{ justifyContent: "space-between", background: "rgba(37,99,235,0.1)", color: "var(--accent)", borderBottom: "1px solid var(--border)" }}>
          <span>📖 {t("Đang ở Chế độ Đọc (khóa chỉnh sửa) — Nhấn Esc hoặc bấm nút bên phải để quay lại soạn thảo.", "Read Mode (read-only) — Press Esc or click to return to Editing.")}</span>
          <button
            type="button"
            className="btn btn-primary"
            style={{ height: 24, fontSize: 11.5 }}
            onClick={() => { setViewMode("print"); editor?.setEditable(true); }}
          >
            {t("Quay lại Chỉnh sửa", "Exit Read Mode")}
          </button>
        </div>
      )}

      <div className="doc-body-row">
        <OutlineSidebar
          open={outlineOpen && !focusMode}
          headings={headings}
          editor={editor}
          onClose={() => setOutlineOpen(false)}
        />

        <div
          className="doc-workspace"
          style={{
            flexDirection: "column",
            alignItems: "center",
            padding: pinnedRuler && showRuler && !focusMode ? "0 20px 60px 0" : undefined,
          }}
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDropImage}
        >
          {showRuler && !focusMode && (
            <div
              className="no-print"
              style={
                pinnedRuler
                  ? {
                      position: "sticky",
                      top: 0,
                      zIndex: 25,
                      width: "100%",
                      display: "flex",
                      justifyContent: "center",
                      padding: "4px 0 2px 32px",
                      background: "var(--bg-app)",
                      borderBottom: "1px solid var(--border)",
                      marginBottom: 14,
                    }
                  : { paddingLeft: viewMode === "print" ? 32 : 0 }
              }
            >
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
            </div>
          )}

          <div
            style={{
              display: "flex",
              alignItems: "stretch",
              gap: 8,
              width: pinnedRuler && showRuler && !focusMode ? "100%" : undefined,
              maxWidth: "100%",
              justifyContent: "center",
              position: "relative",
            }}
          >
            {showRuler && !focusMode && viewMode === "print" && (
              <div
                className="no-print"
                style={
                  pinnedRuler
                    ? {
                        position: "sticky",
                        left: 0,
                        zIndex: 24,
                        marginRight: "auto",
                        display: "flex",
                        alignSelf: "stretch",
                        background: "var(--bg-app)",
                        paddingLeft: 2,
                      }
                    : { display: "flex", alignSelf: "stretch" }
                }
              >
                <VerticalRuler
                  paperHeightPx={dims.minHeight}
                  pageSetup={activeTab.pageSetup}
                  onChangeVerticalMargins={(topMm, bottomMm) =>
                    updateActiveTab({
                      pageSetup: {
                        ...activeTab.pageSetup,
                        margin_top_mm: topMm,
                        margin_bottom_mm: bottomMm,
                      },
                      dirty: true,
                    })
                  }
                />
              </div>
            )}

          <div
            className={[
              "doc-paper",
              showInvisibles ? "show-invisibles" : "",
              showPageGuides && !showGridlines && viewMode === "print" ? "show-page-guides" : "",
              showGridlines ? "show-gridlines" : "",
              viewMode === "web" ? "view-web" : viewMode === "read" ? "view-read" : "",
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
              setDocCtxMenu(null);
              if (e.target === e.currentTarget && editor) {
                editor.commands.focus("end");
              }
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              setDocCtxMenu({
                x: Math.min(e.clientX, window.innerWidth - 230),
                y: Math.min(e.clientY, window.innerHeight - 280),
              });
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
            {(activeTab.pageSetup.header_text || (activeTab.pageSetup.show_page_numbers && activeTab.pageSetup.page_number_position === "top-center")) && (
              <div className="doc-header-preview" style={{ justifyContent: "space-between", alignItems: "center" }}>
                <span>{activeTab.pageSetup.header_text}</span>
                {activeTab.pageSetup.show_page_numbers && activeTab.pageSetup.page_number_position === "top-center" && (
                  <span style={{ fontWeight: 600 }}>
                    {activeTab.pageSetup.hide_first_page_number ? "— Số trang giữa lề trên (ẩn trang 1 • NĐ30) —" : "1"}
                  </span>
                )}
                <span>{activeTab.pageSetup.paper_size}</span>
              </div>
            )}

            <TextBubbleMenu editor={editor} onOpenAi={() => setRightPanel("ai")} />
            <EditorContent editor={editor} />

            {(activeTab.pageSetup.footer_text || (activeTab.pageSetup.show_page_numbers && activeTab.pageSetup.page_number_position !== "top-center")) && (
              <div className="doc-footer-preview">
                <span>{activeTab.pageSetup.footer_text}</span>
                {activeTab.pageSetup.show_page_numbers && activeTab.pageSetup.page_number_position !== "top-center" && (
                  <span>{activeTab.pageSetup.hide_first_page_number ? "Trang 2+" : "Trang 1"}</span>
                )}
              </div>
            )}
          </div>
          {pinnedRuler && showRuler && !focusMode && viewMode === "print" && (
            <div style={{ marginLeft: "auto", width: 26, flexShrink: 0 }} aria-hidden="true" />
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
          initialSubTab={commentsInitialTab}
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
        onInsert={(dataUrl, blockHtml, widthPx) => {
          if (!editor) return;
          const w = Math.max(48, Math.min(600, widthPx || 180));
          if (blockHtml) {
            editor.chain().focus().insertContent(blockHtml).run();
          } else {
            editor.chain().focus().insertContent(`<img src="${dataUrl}" data-align="in-front" style="width: ${w}px" />`).run();
          }
          updateActiveTab({ html: editor.getHTML(), dirty: true });
          setStatusMsg(`Đã chèn chữ ký / con dấu (${w}px — giữ chuột kéo di chuyển hoặc đổi kích thước tự do)`);
        }}
      />

      {/* Insert Image Size & Position Dialog */}
      {pendingInsertImg && (
        <div className="modal-backdrop no-print" onClick={() => setPendingInsertImg(null)}>
          <div
            className="modal-card"
            style={{ width: "min(520px, 94vw)", display: "flex", flexDirection: "column" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <span>{t("Chỉnh kích thước & vị trí Ảnh trước khi chèn", "Resize & Position Image Before Insert")}</span>
              <button type="button" className="btn btn-icon" onClick={() => setPendingInsertImg(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div
                style={{
                  background: "var(--bg-surface-2)",
                  border: "1px dashed var(--border)",
                  borderRadius: 8,
                  padding: 12,
                  display: "flex",
                  justifyContent: "center",
                  alignItems: "center",
                  minHeight: 160,
                  maxHeight: 240,
                  overflow: "hidden",
                }}
              >
                <img
                  src={pendingInsertImg.dataUrl}
                  alt="Preview"
                  style={{
                    width: pendingInsertImg.useFullWidth ? "100%" : `${Math.min(pendingInsertImg.widthPx, 440)}px`,
                    maxHeight: 215,
                    objectFit: "contain",
                    borderRadius: 4,
                  }}
                />
              </div>
              <div style={{ fontSize: 12, color: "var(--text-muted)", display: "flex", justifyContent: "space-between" }}>
                <span>{t("Kích thước gốc:", "Original:")} {pendingInsertImg.naturalW} × {pendingInsertImg.naturalH} px</span>
                <span>
                  {t("Chèn với chiều rộng:", "Insert width:")}{" "}
                  <strong>{pendingInsertImg.useFullWidth ? "100%" : `${pendingInsertImg.widthPx} px`}</strong>
                </span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <input
                  type="range"
                  min={60}
                  max={720}
                  step={10}
                  value={pendingInsertImg.widthPx}
                  onChange={(e) =>
                    setPendingInsertImg((p) => (p ? { ...p, widthPx: Number(e.target.value), useFullWidth: false } : null))
                  }
                  style={{ flex: 1, minWidth: 120 }}
                />
                <input
                  type="number"
                  className="input-field"
                  min={48}
                  max={900}
                  value={pendingInsertImg.widthPx}
                  onChange={(e) =>
                    setPendingInsertImg((p) =>
                      p ? { ...p, widthPx: Math.max(48, Math.min(900, Number(e.target.value) || 320)), useFullWidth: false } : null
                    )
                  }
                  style={{ width: 68, height: 28, fontSize: 12, textAlign: "center" }}
                />
                <span style={{ fontSize: 12, color: "var(--text-muted)" }}>px</span>
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {[
                  { label: t("Nhỏ (180px)", "Small (180px)"), w: 180, full: false },
                  { label: t("Vừa (340px)", "Medium (340px)"), w: 340, full: false },
                  { label: t("Lớn (520px)", "Large (520px)"), w: 520, full: false },
                  { label: t("Tràn trang (100%)", "Full (100%)"), w: pendingInsertImg.widthPx, full: true },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    className={`btn ${(opt.full ? pendingInsertImg.useFullWidth : !pendingInsertImg.useFullWidth && pendingInsertImg.widthPx === opt.w) ? "btn-primary" : ""}`}
                    style={{ fontSize: 11.5, padding: "3px 8px" }}
                    onClick={() => setPendingInsertImg((p) => (p ? { ...p, widthPx: opt.w, useFullWidth: opt.full } : null))}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", fontSize: 12 }}>
                <span style={{ fontWeight: 600 }}>{t("Kiểu đặt ảnh:", "Placement:")}</span>
                {(
                  [
                    ["center", t("Căn giữa", "Center")],
                    ["in-front", t("Nổi trên chữ (kéo tự do)", "In Front (Free drag)")],
                    ["float-left", t("Ôm chữ trái", "Wrap Left")],
                    ["float-right", t("Ôm chữ phải", "Wrap Right")],
                  ] as const
                ).map(([val, lbl]) => (
                  <button
                    key={val}
                    type="button"
                    className={`btn ${pendingInsertImg.align === val ? "btn-primary" : ""}`}
                    style={{ fontSize: 11.5, padding: "3px 8px" }}
                    onClick={() => setPendingInsertImg((p) => (p ? { ...p, align: val } : null))}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 4 }}>
                <button type="button" className="btn" onClick={() => setPendingInsertImg(null)}>
                  {t("Hủy", "Cancel")}
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    if (!editor || !pendingInsertImg) return;
                    const styleAttr = pendingInsertImg.useFullWidth ? "" : ` style="width: ${pendingInsertImg.widthPx}px"`;
                    editor
                      .chain()
                      .focus()
                      .insertContent(`<img src="${pendingInsertImg.dataUrl}" data-align="${pendingInsertImg.align}"${styleAttr} />`)
                      .run();
                    updateActiveTab({ html: editor.getHTML(), dirty: true });
                    setStatusMsg(
                      t(
                        `Đã chèn ảnh (${pendingInsertImg.useFullWidth ? "100%" : `${pendingInsertImg.widthPx}px`}) — nhấp vào ảnh để kéo đổi kích thước tiếp`,
                        `Inserted image (${pendingInsertImg.useFullWidth ? "100%" : `${pendingInsertImg.widthPx}px`})`
                      )
                    );
                    setPendingInsertImg(null);
                  }}
                >
                  {t("Chèn vào văn bản", "Insert Image")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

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
            <div className="modal-header">Lưu tệp văn bản (.docx) đã nhập</div>
            <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <p style={{ margin: 0, lineHeight: 1.5 }}>
                Tệp này được nhập từ chuẩn OpenXML (<strong>.docx</strong>). Bạn nên lưu sang{" "}
                <code>.rodoc</code> để giữ trọn vẹn mọi định dạng, hoặc xác nhận ghi đè lên tệp{" "}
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

      <HelpModal open={helpOpen} initialTab={helpInitialTab} onClose={() => setHelpOpen(false)} />

      {/* Vietnamese Number-to-Words Converter Modal */}
      {numWordsOpen && (
        <div className="modal-backdrop no-print" onClick={() => setNumWordsOpen(false)}>
          <div className="modal-card" style={{ width: "min(520px, 94vw)" }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span>123→Chữ — {t("Chuyển số thành chữ Tiếng Việt (Chuẩn Kế toán)", "Vietnamese Number to Words")}</span>
              <button type="button" className="btn btn-icon" onClick={() => setNumWordsOpen(false)}><X size={16} /></button>
            </div>
            <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <input
                  autoFocus
                  className="input-field"
                  style={{ flex: 1, fontSize: 14, fontWeight: 700 }}
                  value={numWordsInput}
                  onChange={(e) => setNumWordsInput(e.target.value)}
                  placeholder="Nhập số tiền (vd: 4.500.000 hoặc 12500000)..."
                />
                <label style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12, whiteSpace: "nowrap" }}>
                  <input type="checkbox" checked={numWordsChan} onChange={(e) => setNumWordsChan(e.target.checked)} />
                  Thêm "chẵn"
                </label>
              </div>
              {(() => {
                const vndText = numberToVndWords(numWordsInput, numWordsChan);
                const plainText = numberToVietnameseWords(numWordsInput);
                return (
                  <>
                    <div style={{ padding: 10, borderRadius: 8, background: "var(--bg-surface-2)", border: "1px solid var(--border)" }}>
                      <div style={{ fontSize: 11, color: "var(--text-muted)", marginBottom: 3 }}>Đọc tiền tệ (VNĐ):</div>
                      <div style={{ fontSize: 13.5, fontWeight: 700, color: "var(--accent)" }}>
                        {vndText || "(Nhập một số hợp lệ)"}
                      </div>
                    </div>
                    <div style={{ padding: 10, borderRadius: 8, background: "var(--bg-surface-2)", border: "1px solid var(--border)" }}>
                      <div style={{ fontSize: 11, color: "var(--text-muted)", marginBottom: 3 }}>Đọc số thuần:</div>
                      <div style={{ fontSize: 13, fontWeight: 600 }}>
                        {plainText || "—"}
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "flex-end", marginTop: 4 }}>
                      <button
                        type="button"
                        className="btn"
                        disabled={!plainText}
                        onClick={() => {
                          if (!editor || !plainText) return;
                          editor.chain().focus().insertContent(plainText).run();
                          updateActiveTab({ html: editor.getHTML(), dirty: true });
                          setNumWordsOpen(false);
                        }}
                      >
                        Chèn số thuần
                      </button>
                      <button
                        type="button"
                        className="btn"
                        disabled={!vndText}
                        onClick={() => {
                          if (!editor || !vndText) return;
                          editor.chain().focus().insertContent(vndText).run();
                          updateActiveTab({ html: editor.getHTML(), dirty: true });
                          setNumWordsOpen(false);
                        }}
                      >
                        Chèn chữ tiền
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={!vndText}
                        onClick={() => {
                          if (!editor || !vndText) return;
                          const { from, to } = editor.state.selection;
                          if (from !== to) {
                            editor.chain().focus().setTextSelection(to).insertContent(` <em>(Bằng chữ: ${vndText}./.)</em>`).run();
                          } else {
                            editor.chain().focus().insertContent(`<em>(Bằng chữ: ${vndText}./.)</em>`).run();
                          }
                          updateActiveTab({ html: editor.getHTML(), dirty: true });
                          setNumWordsOpen(false);
                        }}
                      >
                        Chèn "(Bằng chữ: …/.)"
                      </button>
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* NĐ30 Compliance Audit Modal */}
      {nd30AuditOpen && (
        <div className="modal-backdrop no-print" onClick={() => setNd30AuditOpen(false)}>
          <div className="modal-card" style={{ width: "min(560px, 94vw)" }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span>✓ {t("Kiểm tra Thể thức Hành chính (Nghị định 30/2020/NĐ-CP)", "VN Decree 30 Compliance Audit")}</span>
              <button type="button" className="btn btn-icon" onClick={() => setNd30AuditOpen(false)}><X size={16} /></button>
            </div>
            <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {nd30Results.map((r, i) => (
                <div
                  key={i}
                  style={{
                    padding: "8px 10px",
                    borderRadius: 8,
                    border: `1px solid ${r.ok ? "#bbf7d0" : "#fed7aa"}`,
                    background: r.ok ? "rgba(22,163,74,0.08)" : "rgba(234,88,12,0.08)",
                    fontSize: 12.5,
                  }}
                >
                  <div style={{ fontWeight: 700, color: r.ok ? "#15803d" : "#c2410c" }}>
                    {r.ok ? "✅" : "⚠️"} {r.label}
                  </div>
                  <div style={{ fontSize: 11.5, color: "var(--text-secondary)", marginTop: 2 }}>{r.detail}</div>
                </div>
              ))}
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 8 }}>
                <button type="button" className="btn" onClick={() => setNd30AuditOpen(false)}>
                  {t("Đóng", "Close")}
                </button>
                <button type="button" className="btn btn-primary" onClick={autoFixNd30}>
                  ✨ {t("Tự động chuẩn hóa toàn bộ theo NĐ30", "Auto-Fix to NĐ30 Standard")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Editor Right-Click Context Menu */}
      {docCtxMenu && editor && (
        <div
          className="no-print"
          style={{
            position: "fixed",
            left: docCtxMenu.x,
            top: docCtxMenu.y,
            zIndex: 1300,
            minWidth: 215,
            background: "var(--bg-surface)",
            border: "1px solid var(--border)",
            borderRadius: 8,
            padding: 5,
            display: "flex",
            flexDirection: "column",
            gap: 2,
            boxShadow: "0 14px 32px rgba(0,0,0,0.22)",
          }}
          onMouseLeave={() => setDocCtxMenu(null)}
        >
          <button type="button" className="btn" style={{ justifyContent: "space-between", fontSize: 12 }} onClick={() => { setDocCtxMenu(null); document.execCommand("cut"); }}>
            <span>{t("Cắt", "Cut")}</span><span style={{ opacity: 0.6, fontSize: 11 }}>Ctrl+X</span>
          </button>
          <button type="button" className="btn" style={{ justifyContent: "space-between", fontSize: 12 }} onClick={() => { setDocCtxMenu(null); document.execCommand("copy"); }}>
            <span>{t("Sao chép", "Copy")}</span><span style={{ opacity: 0.6, fontSize: 11 }}>Ctrl+C</span>
          </button>
          <button
            type="button"
            className="btn"
            style={{ justifyContent: "space-between", fontSize: 12 }}
            onClick={async () => {
              setDocCtxMenu(null);
              try {
                const txt = await navigator.clipboard.readText();
                if (txt) editor.chain().focus().insertContent(txt).run();
              } catch { document.execCommand("paste"); }
            }}
          >
            <span>{t("Dán chỉ văn bản", "Paste Plain Text")}</span><span style={{ opacity: 0.6, fontSize: 11 }}>Ctrl+V</span>
          </button>
          <div style={{ height: 1, background: "var(--border)", margin: "3px 0" }} />
          <button type="button" className="btn" style={{ justifyContent: "space-between", fontSize: 12 }} onClick={() => { setDocCtxMenu(null); editor.chain().focus().insertContent("\u00A0\u00A0\u00A0\u00A0").run(); }}>
            <span>⇥ {t("Chèn Tab", "Insert Tab")}</span><span style={{ opacity: 0.6, fontSize: 11 }}>Tab</span>
          </button>
          <button type="button" className="btn" style={{ justifyContent: "flex-start", fontSize: 12 }} onClick={() => { setDocCtxMenu(null); editor.chain().focus().insertContent("……………………………………………").run(); }}>
            …… {t("Chèn dòng chấm điền tay", "Insert Dotted Line")}
          </button>
          <button
            type="button"
            className="btn"
            style={{ justifyContent: "flex-start", fontSize: 12 }}
            onClick={() => {
              setDocCtxMenu(null);
              const { from, to } = editor.state.selection;
              if (from !== to) {
                const sel = editor.state.doc.textBetween(from, to, " ").trim();
                if (/\d/.test(sel)) setNumWordsInput(sel);
              }
              setNumWordsOpen(true);
            }}
          >
            123→Chữ {t("Đổi số thành chữ", "Number to Words")}
          </button>
          <button
            type="button"
            className="btn"
            style={{ justifyContent: "flex-start", fontSize: 12 }}
            onClick={() => {
              setDocCtxMenu(null);
              const { from, to } = editor.state.selection;
              if (from !== to) {
                const sel = editor.state.doc.textBetween(from, to, "\n");
                editor.chain().focus().deleteSelection().insertContent(sel === sel.toUpperCase() ? sel.toLowerCase() : sel.toUpperCase()).run();
              }
            }}
          >
            Aa {t("Đổi CHỮ HOA / chữ thường", "Toggle UPPER / lower")}
          </button>
          <button type="button" className="btn" style={{ justifyContent: "flex-start", fontSize: 12 }} onClick={() => { setDocCtxMenu(null); editor.chain().focus().unsetAllMarks().clearNodes().run(); }}>
            {t("Xóa định dạng", "Clear Formatting")}
          </button>
          <div style={{ height: 1, background: "var(--border)", margin: "3px 0" }} />
          <button type="button" className="btn" style={{ justifyContent: "flex-start", fontSize: 12, color: "var(--accent)", fontWeight: 600 }} onClick={() => { setDocCtxMenu(null); runNd30Audit(); }}>
            ✓ {t("Kiểm tra thể thức NĐ30", "Audit NĐ30 Formatting")}
          </button>
        </div>
      )}

      <footer className="status-bar no-print">
        <span>
          {activeTab.filePath ? activeTab.filePath : `${activeTab.title} (${t("chưa lưu", "unsaved")})`}{" "}
          {activeTab.dirty ? `• ${t("Đã sửa", "Modified")}` : ""} •{" "}
          <strong>
            {t("Trang", "Page")} ~{Math.max(1, Math.ceil(words / 360))}
          </strong>
          {activeTab.pageSetup.margin_left_mm === 30 && activeTab.pageSetup.margin_right_mm === 15 && (
            <span style={{ marginLeft: 6, padding: "1px 6px", borderRadius: 4, background: "rgba(37,99,235,0.14)", color: "var(--accent)", fontWeight: 700, fontSize: 10.5 }}>
              NĐ30
            </span>
          )}{" "}
          • {tabs.length} {t("tab", "tabs")}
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
          <div style={{ display: "inline-flex", alignItems: "center", gap: 2 }}>
            {(
              [
                ["print", "📄", t("Bố cục In (A4)", "Print Layout")],
                ["read", "📖", t("Chế độ Đọc", "Read Mode")],
                ["web", "🌐", t("Bố cục Web", "Web Layout")],
              ] as const
            ).map(([m, icon, lbl]) => (
              <button
                key={m}
                type="button"
                className={`btn ${viewMode === m ? "btn-primary" : ""}`}
                style={{ height: 21, padding: "0 6px", fontSize: 11 }}
                title={lbl}
                onClick={() => { setViewMode(m); editor?.setEditable(m !== "read"); }}
              >
                {icon}
              </button>
            ))}
          </div>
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
