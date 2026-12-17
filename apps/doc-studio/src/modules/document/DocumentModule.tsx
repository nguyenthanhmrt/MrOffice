import { useCallback, useEffect, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
import TextStyle from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import Highlight from "@tiptap/extension-highlight";
import Image from "@tiptap/extension-image";
import Table from "@tiptap/extension-table";
import TableRow from "@tiptap/extension-table-row";
import TableCell from "@tiptap/extension-table-cell";
import TableHeader from "@tiptap/extension-table-header";
import CharacterCount from "@tiptap/extension-character-count";
import { ask, message, open, save } from "@tauri-apps/plugin-dialog";
import { tauriApi } from "../../lib/tauriApi";
import { Toolbar } from "./Toolbar";
import { FindReplaceBar } from "./FindReplaceBar";
import "./print.css";

interface DocumentModuleProps {
  active: boolean;
  externalFilePath: string | null;
  onExternalFileConsumed: () => void;
  pendingInsertImage: string | null;
  onPendingImageConsumed: () => void;
  onDirtyChange: (dirty: boolean) => void;
  onRecordRecent: (path: string) => void;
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
  const [isImportedDocx, setIsImportedDocx] = useState(false);
  const [docxSavePromptOpen, setDocxSavePromptOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [statusMsg, setStatusMsg] = useState("Sẵn sàng");

  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Image.configure({ inline: false, allowBase64: true }),
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
      CharacterCount,
    ],
    content: "<h1>Tài liệu mới</h1><p>Bắt đầu soạn thảo văn bản tiếng Việt tại đây...</p>",
    onUpdate: () => {
      setDirty(true);
    },
  });

  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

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
        setDirty(false);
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
    setIsImportedDocx(false);
    setDirty(false);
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
        await tauriApi.docSave(target, newTitle, editor.getHTML(), ext);
        setFilePath(target);
        setTitle(newTitle);
        setFileFormat(ext);
        setIsImportedDocx(ext === "docx");
        setDirty(false);
        setStatusMsg(`Đã lưu: ${target}`);
        onRecordRecent(target);
      } catch (err) {
        await message(String(err), { title: "Lỗi lưu tài liệu", kind: "error" });
      }
    },
    [editor, title, onRecordRecent]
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
      await tauriApi.docSave(filePath, title, editor.getHTML(), fileFormat);
      setDirty(false);
      setStatusMsg(`Đã lưu lúc ${new Date().toLocaleTimeString("vi-VN")}`);
    } catch (err) {
      await message(String(err), { title: "Lỗi lưu tài liệu", kind: "error" });
    }
  }, [editor, filePath, fileFormat, title]);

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

  // Keyboard shortcuts when Document module is active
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

  // Drag & drop local image files directly onto paper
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

  return (
    <div className="module-pane" style={{ height: "100%" }}>
      <Toolbar
        editor={editor}
        onNew={handleNew}
        onOpen={handleOpen}
        onSave={handleSave}
        onSaveAs={() => handleSaveAs()}
        onExportDocx={() => handleSaveAs("docx")}
        onExportPdf={handleExportPdf}
        onInsertImage={handleInsertImage}
        onToggleFind={() => setFindOpen((v) => !v)}
      />

      {isImportedDocx && (
        <div className="banner-warn no-print">
          <span>
            Đang mở file Word (<strong>.docx</strong>) đã nhập. Nhấn <strong>Lưu</strong> để lưu sang{" "}
            <code>.rodoc</code> (an toàn, giữ đủ định dạng) hoặc xác nhận ghi đè <code>.docx</code>.
          </span>
          <button type="button" className="btn" onClick={() => handleSaveAs("rodoc")}>
            Lưu thành .rodoc
          </button>
        </div>
      )}

      <FindReplaceBar editor={editor} open={findOpen} onClose={() => setFindOpen(false)} />

      <div className="doc-workspace" onDragOver={(e) => e.preventDefault()} onDrop={handleDropImage}>
        <div className="doc-paper">
          <EditorContent editor={editor} />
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
        <span>
          {words} từ • {chars} ký tự • {statusMsg}
        </span>
      </footer>
    </div>
  );
}
