# Doc Studio (App #1: Văn bản + PDF + Ảnh tích hợp) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build `doc-studio`, a standalone, 100% offline Windows desktop application in Rust (Tauri v2) that integrates a WYSIWYG Document Editor (Văn bản), a PDF Reader & Utility suite (PDF), and an Image Viewer & Basic Editor (Hình ảnh).

**Architecture:** `e:\TEmp\rust-office\apps\doc-studio\` is a self-contained Tauri v2 project (leaving `apps\sheet-studio\` independent for App #2). Pure Rust core modules in `src-tauri/src/core/` handle all file formats (`.rodoc`, `.docx`, `.md`, `.txt`, `.html`), PDF manipulation (`lopdf`), and image transformations (`image`), exposed through thin Tauri commands in `src-tauri/src/commands/`. The React + TypeScript + Vite frontend runs in Windows Edge WebView2 with Tiptap for WYSIWYG editing, locally bundled `pdfjs-dist` for offline PDF viewing, and HTML5 Canvas for interactive cropping/annotation.

**Tech Stack:** Rust `1.100.1`, Tauri v2 (`tauri`, `tauri-plugin-dialog`, `tauri-plugin-fs`), `zip`, `quick-xml`, `lopdf`, `image`, `base64`, `serde`/`serde_json`, `pulldown-cmark`; Frontend: Vite, React 19, TypeScript, `@tiptap/react` + `@tiptap/starter-kit` + table/image/color/align/underline extensions, `pdfjs-dist`, `lucide-react`.

**Spec:** `e:\TEmp\rust-office\docs\superpowers\specs\2026-12-17-doc-studio-design.md`

## Global Constraints

- Target platform: Windows 10/11 (x86_64) standalone `.exe` (with optional NSIS installer).
- Workspace location: `e:\TEmp\rust-office\apps\doc-studio\`, completely decoupled from future `apps\sheet-studio\`.
- 100% offline at runtime: zero external CDN requests; `pdfjs-dist` worker and all UI assets bundled locally.
- Vietnamese UI copy by default, supporting Light & Dark themes.
- Vietnamese IME (UniKey / Telex / VNI) must work natively in the Document Editor without custom keystroke interception that breaks composition.
- No silent data loss: warn on unsaved changes before closing window or replacing an open document; imported `.docx` files must prompt before overwriting.
- All Rust core logic must live in testable library modules (`src-tauri/src/core/`) covered by `cargo test`.

## Review Focus

1. **Vietnamese UTF-8 & diacritics in `.docx` round-trip:** Opening and saving `.docx` files containing Vietnamese characters (`Tiếng Việt có dấu: ă, â, đ, ê, ô, ơ, ư`) and XML special characters (`&`, `<`, `>`) must preserve text accurately without mojibake or invalid XML. *(Pinned to Task 2)*
2. **Corrupt or non-standard `.docx` / `.rodoc` files:** Opening a truncated zip, invalid JSON, or non-OOXML file must return a clear Vietnamese error message rather than panicking or crashing the app. *(Pinned to Task 2)*
3. **Invalid PDF split ranges or malformed PDFs:** Passing out-of-bounds page ranges (`"0-5"`, `"10-2"`, `"999"` on a 3-page PDF) or non-PDF files to `pdf_split` / `pdf_merge` must return a clean `Err(String)` without panicking. *(Pinned to Task 3)*
4. **Out-of-bounds image crop & zero-dimension resize:** Cropping past image edges or passing `width = 0` / `height = 0` to `image_transform` must clamp or reject cleanly with an error instead of panicking inside the `image` crate. *(Pinned to Task 4)*
5. **Unsaved-changes protection across modes & window close:** Editing a document or image, switching tabs, or clicking window Close must never silently discard unsaved work; imported `.docx` files must not silently overwrite the original `.docx` on `Ctrl+S`. *(Pinned to Task 5 & Task 6)*

---

### Task 1: Repository Init & Tauri v2 + React/TS Offline Scaffold

**Files:**
- Create: `e:\TEmp\rust-office\.gitignore`
- Create: `e:\TEmp\rust-office\apps\doc-studio\package.json`
- Create: `e:\TEmp\rust-office\apps\doc-studio\tsconfig.json`
- Create: `e:\TEmp\rust-office\apps\doc-studio\vite.config.ts`
- Create: `e:\TEmp\rust-office\apps\doc-studio\index.html`
- Create: `e:\TEmp\rust-office\apps\doc-studio\src\main.tsx`
- Create: `e:\TEmp\rust-office\apps\doc-studio\src\App.tsx`
- Create: `e:\TEmp\rust-office\apps\doc-studio\src-tauri\Cargo.toml`
- Create: `e:\TEmp\rust-office\apps\doc-studio\src-tauri\build.rs`
- Create: `e:\TEmp\rust-office\apps\doc-studio\src-tauri\tauri.conf.json`
- Create: `e:\TEmp\rust-office\apps\doc-studio\src-tauri\capabilities\default.json`
- Create: `e:\TEmp\rust-office\apps\doc-studio\src-tauri\src\lib.rs`
- Create: `e:\TEmp\rust-office\apps\doc-studio\src-tauri\src\main.rs`
- Create: `e:\TEmp\rust-office\apps\doc-studio\src-tauri\icons\icon.ico` (and `32x32.png`, `128x128.png`)

**Interfaces:**
- Produces:
  - Tauri command `get_initial_file() -> Option<String>` (returns first CLI file path argument if passed at startup and exists on disk).
  - Tauri app configured with `tauri-plugin-dialog`, `tauri-plugin-fs`, and local Vite build output `../dist`.
  - Offline `pdfjs-dist` worker asset bundled via Vite `?url` import.

- [ ] **Step 1: Initialize git repo and `.gitignore` at `e:\TEmp\rust-office\`**
  Run `git init` in `e:\TEmp\rust-office\`, add `.gitignore` ignoring `node_modules/`, `dist/`, `target/`, `*.log`, and commit the approved design doc.

- [ ] **Step 2: Create frontend project files in `apps\doc-studio\`**
  Create `package.json` (with React 19, Vite, TypeScript, `@tauri-apps/api`, `@tauri-apps/plugin-dialog`, `@tauri-apps/plugin-fs`, `@tiptap/react`, `@tiptap/starter-kit`, `@tiptap/extension-underline`, `@tiptap/extension-text-align`, `@tiptap/extension-text-style`, `@tiptap/extension-color`, `@tiptap/extension-highlight`, `@tiptap/extension-image`, `@tiptap/extension-table`, `@tiptap/extension-table-row`, `@tiptap/extension-table-cell`, `@tiptap/extension-table-header`, `@tiptap/extension-character-count`, `pdfjs-dist`, `lucide-react`), `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, and minimal `src/App.tsx`. Run `npm install`.

- [ ] **Step 3: Create Tauri v2 Rust backend scaffold in `apps\doc-studio\src-tauri\`**
  Create `Cargo.toml` (with `tauri` v2, `tauri-plugin-dialog`, `tauri-plugin-fs`, `serde`, `serde_json`, `zip`, `quick-xml`, `lopdf`, `image`, `base64`, `pulldown-cmark`, `chrono`), `build.rs`, `tauri.conf.json` (app title `"Doc Studio"`, identifier `"com.rustoffice.docstudio"`, bundle icons), `capabilities/default.json`, valid placeholder app icons, `src/main.rs`, and `src/lib.rs` implementing `get_initial_file() -> Option<String>`.

- [ ] **Step 4: Write unit test for CLI file argument parsing and verify build**
  Add unit test `test_parse_initial_file_arg` in `src-tauri/src/lib.rs` verifying existing path returns `Some(path)` and non-existent path / flags return `None`.
  Run:
  - `cargo test` in `apps\doc-studio\src-tauri` → Expected: PASS.
  - `npm run build` in `apps\doc-studio` → Expected: exit code 0, `dist/` created.

- [ ] **Step 5: Commit**
  Commit scaffold to git (`feat(doc-studio): scaffold Tauri v2 and React/TS offline app`).

---

### Task 2: Rust Document Engine (`.rodoc`, `.docx`, `.md`, `.txt`, `.html`)

**Files:**
- Create: `e:\TEmp\rust-office\apps\doc-studio\src-tauri\src\core\mod.rs`
- Create: `e:\TEmp\rust-office\apps\doc-studio\src-tauri\src\core\document.rs`
- Create: `e:\TEmp\rust-office\apps\doc-studio\src-tauri\src\commands\mod.rs`
- Create: `e:\TEmp\rust-office\apps\doc-studio\src-tauri\src\commands\document.rs`
- Modify: `e:\TEmp\rust-office\apps\doc-studio\src-tauri\src\lib.rs`

**Interfaces:**
- Produces (Rust core + Tauri commands):
  - `pub struct DocumentPayload { pub path: String, pub title: String, pub format: String, pub html: String, pub is_imported_docx: bool }`
  - `doc_open(path: String) -> Result<DocumentPayload, String>` (supports `.rodoc`, `.docx`, `.md`, `.txt`, `.html`)
  - `doc_save(path: String, title: String, html: String, format: String) -> Result<String, String>` (supports `"rodoc"`, `"docx"`, `"md"`, `"txt"`, `"html"`)

- [ ] **Step 1: Write failing unit tests in `src-tauri/src/core/document.rs`**
  Write tests:
  - `test_rodoc_roundtrip`: saves and re-opens `.rodoc` JSON with Vietnamese title, headings, and inline `data:image/png;base64,...`, asserting exact `title` and `html` equality.
  - `test_docx_roundtrip_vietnamese_and_formatting`: exports HTML containing `<h1>Tiêu đề Tiếng Việt &amp; ký tự đặc biệt</h1><p>Đoạn <strong>đậm</strong>, <em>nghiêng</em>, <u>gạch chân</u></p><ul><li>Mục 1</li></ul>` plus a 1x1 PNG `<img>` to `.docx`, re-opens via `open_document`, and asserts text, Vietnamese diacritics, formatting tags, list item, and embedded `data:image/` are preserved.
  - `test_md_and_txt_io`: saves/opens `.md` and `.txt` verifying plain text extraction and Markdown-to-HTML rendering.
  - `test_corrupt_docx_and_rodoc_return_err`: passes invalid bytes to `.docx` and malformed JSON to `.rodoc`, asserting `Err` with non-empty message (Review Focus #1 & #2).

- [ ] **Step 2: Run tests to verify failure**
  Run: `cargo test core::document` in `apps\doc-studio\src-tauri` → Expected: FAIL (module/functions not yet implemented).

- [ ] **Step 3: Implement `src-tauri/src/core/document.rs` and `src-tauri/src/commands/document.rs`**
  - `.rodoc`: serde JSON (`version: 1`, `title`, `html`, `updated_at`).
  - `.md`: read via `pulldown-cmark` to HTML; write via clean HTML-to-Markdown converter.
  - `.txt`: read wrapping lines in `<p>` (XML-escaped); write stripping HTML tags with newline preservation.
  - `.html`: read body HTML; write standalone UTF-8 HTML5 document.
  - `.docx` import: open ZIP with `zip`, parse `word/_rels/document.xml.rels` for image targets, base64-encode embedded `word/media/*`, parse `word/document.xml` with `quick-xml` mapping headings (`Heading1`–`Heading3`), paragraphs, runs (`b`, `i`, `u`), lists (`numPr`), tables (`tbl`/`tr`/`tc`), and drawings (`a:blip r:embed`) to clean Tiptap-compatible HTML.
  - `.docx` export: parse HTML blocks/inline tags/tables/base64 images and write valid OOXML ZIP (`[Content_Types].xml`, `_rels/.rels`, `word/document.xml`, `word/_rels/document.xml.rels`, `word/styles.xml`, `word/media/imageN.png`).
  - Register `doc_open` and `doc_save` in `src-tauri/src/lib.rs`.

- [ ] **Step 4: Run tests to verify pass**
  Run: `cargo test core::document` → Expected: all 4 tests PASS.

- [ ] **Step 5: Commit**
  Commit (`feat(doc-studio): implement Rust document engine for rodoc, docx, md, txt, html`).

---

### Task 3: Rust PDF Engine (Info, Merge, Split, Images → PDF)

**Files:**
- Create: `e:\TEmp\rust-office\apps\doc-studio\src-tauri\src\core\pdf.rs`
- Create: `e:\TEmp\rust-office\apps\doc-studio\src-tauri\src\commands\pdf.rs`
- Modify: `e:\TEmp\rust-office\apps\doc-studio\src-tauri\src\core\mod.rs`
- Modify: `e:\TEmp\rust-office\apps\doc-studio\src-tauri\src\commands\mod.rs`
- Modify: `e:\TEmp\rust-office\apps\doc-studio\src-tauri\src\lib.rs`

**Interfaces:**
- Produces (Rust core + Tauri commands):
  - `pub struct PdfInfo { pub path: String, pub page_count: u32, pub file_size_bytes: u64 }`
  - `pdf_info(path: String) -> Result<PdfInfo, String>`
  - `pdf_read_bytes(path: String) -> Result<Vec<u8>, String>` (reads local PDF safely for offline `pdf.js` rendering regardless of Explorer path scope)
  - `pdf_merge(input_paths: Vec<String>, output_path: String) -> Result<PdfInfo, String>`
  - `pdf_split(input_path: String, page_ranges: String, output_path: String) -> Result<PdfInfo, String>` (1-based ranges like `"1-2, 4"`)
  - `images_to_pdf(image_paths: Vec<String>, output_path: String) -> Result<PdfInfo, String>`

- [ ] **Step 1: Write failing unit tests in `src-tauri/src/core/pdf.rs`**
  Write tests:
  - `test_images_to_pdf_and_info`: generates 2 temporary PNGs in memory/tempdir, calls `images_to_pdf`, calls `pdf_info`, asserts `page_count == 2` and `file_size_bytes > 0`.
  - `test_pdf_merge`: merges a 2-page PDF and a 1-page PDF, asserts output `page_count == 3`.
  - `test_pdf_split_valid_range`: splits a 3-page PDF with `"1, 3"`, asserts output `page_count == 2`.
  - `test_pdf_split_invalid_ranges_and_bad_file`: asserts `"0-2"`, `"3-1"`, `"5"`, and non-PDF input all return `Err` (Review Focus #3).

- [ ] **Step 2: Run tests to verify failure**
  Run: `cargo test core::pdf` → Expected: FAIL.

- [ ] **Step 3: Implement `src-tauri/src/core/pdf.rs` and `src-tauri/src/commands/pdf.rs`**
  - `images_to_pdf`: decode each image via `image`, encode RGB JPEG bytes, build a clean `lopdf::Document` with A4 MediaBox (`595.28 x 841.89 pt`), scaling each image proportionally with 36pt margins centered on the page.
  - `pdf_merge`: renumber objects and combine page trees across all input `lopdf::Document`s into a single valid PDF.
  - `pdf_split`: parse 1-based range string, validate all pages `1..=page_count`, delete unselected pages or clone selected pages into a new `lopdf::Document` and prune unused objects.
  - Register `pdf_info`, `pdf_read_bytes`, `pdf_merge`, `pdf_split`, `images_to_pdf` in `lib.rs`.

- [ ] **Step 4: Run tests to verify pass**
  Run: `cargo test core::pdf` → Expected: all 4 tests PASS.

- [ ] **Step 5: Commit**
  Commit (`feat(doc-studio): implement Rust PDF engine for info, merge, split, images-to-pdf`).

---

### Task 4: Rust Image Processing Engine

**Files:**
- Create: `e:\TEmp\rust-office\apps\doc-studio\src-tauri\src\core\image_ops.rs`
- Create: `e:\TEmp\rust-office\apps\doc-studio\src-tauri\src\commands\image.rs`
- Modify: `e:\TEmp\rust-office\apps\doc-studio\src-tauri\src\core\mod.rs`
- Modify: `e:\TEmp\rust-office\apps\doc-studio\src-tauri\src\commands\mod.rs`
- Modify: `e:\TEmp\rust-office\apps\doc-studio\src-tauri\src\lib.rs`

**Interfaces:**
- Produces (Rust core + Tauri commands):
  - `pub struct ImageInfo { pub path: Option<String>, pub width: u32, pub height: u32, pub format: String, pub file_size_bytes: u64, pub data_url: String }`
  - `pub struct CropRect { pub x: u32, pub y: u32, pub width: u32, pub height: u32 }`
  - `pub struct ImageTransformOps { pub crop: Option<CropRect>, pub rotate_deg: Option<i32>, pub flip_h: bool, pub flip_v: bool, pub resize_width: Option<u32>, pub resize_height: Option<u32>, pub brightness: Option<i32>, pub contrast: Option<f32>, pub grayscale: bool }`
  - `image_inspect(path: String) -> Result<ImageInfo, String>`
  - `image_transform(data_url: String, ops: ImageTransformOps) -> Result<ImageInfo, String>`
  - `image_save(data_url: String, output_path: String, format: String, quality: Option<u8>) -> Result<ImageInfo, String>`

- [ ] **Step 1: Write failing unit tests in `src-tauri/src/core/image_ops.rs`**
  Write tests:
  - `test_image_inspect_and_save_formats`: creates a 100x60 PNG, inspects it, saves as JPG and WEBP, verifies dimensions and valid decoded output.
  - `test_image_transform_crop_rotate_resize_grayscale`: crops 50x40, rotates 90° (expecting 40x50), resizes to 20x25, applies grayscale, asserts final dimensions `20x25` and valid `data:image/png;base64,`.
  - `test_image_transform_clamps_crop_and_rejects_zero_resize`: passes out-of-bounds crop (clamped safely or rejected cleanly) and `resize_width: Some(0)` (returns `Err`) without panicking (Review Focus #4).

- [ ] **Step 2: Run tests to verify failure**
  Run: `cargo test core::image_ops` → Expected: FAIL.

- [ ] **Step 3: Implement `src-tauri/src/core/image_ops.rs` and `src-tauri/src/commands/image.rs`**
  Use `image` crate (`DynamicImage::crop_imm`, `rotate90`/`180`/`270`, `fliph`, `flipv`, `resize_exact` with `FilterType::Lanczos3`, `brighten`, `adjust_contrast`, `grayscale`). Encode previews as PNG data URLs; support saving `png`, `jpg`/`jpeg` (with quality), and `webp`. Register commands in `lib.rs`.

- [ ] **Step 4: Run tests to verify pass**
  Run: `cargo test core::image_ops` → Expected: all 3 tests PASS.

- [ ] **Step 5: Commit**
  Commit (`feat(doc-studio): implement Rust image inspect, transform, and save engine`).

---

### Task 5: App Shell, Mode Switcher, Theme, Recent Files & Close Guard

**Files:**
- Create: `e:\TEmp\rust-office\apps\doc-studio\src\lib\tauriApi.ts`
- Create: `e:\TEmp\rust-office\apps\doc-studio\src\lib\storage.ts`
- Create: `e:\TEmp\rust-office\apps\doc-studio\src\styles\theme.css`
- Create: `e:\TEmp\rust-office\apps\doc-studio\src\components\TopBar.tsx`
- Create: `e:\TEmp\rust-office\apps\doc-studio\src\components\RecentFilesModal.tsx`
- Modify: `e:\TEmp\rust-office\apps\doc-studio\src\App.tsx`

**Interfaces:**
- Consumes: Tauri commands from Tasks 1–4 (`get_initial_file`, `doc_open`, `doc_save`, `pdf_info`, `pdf_read_bytes`, `pdf_merge`, `pdf_split`, `images_to_pdf`, `image_inspect`, `image_transform`, `image_save`).
- Produces:
  - Typed `tauriApi` wrappers for all backend commands.
  - `AppMode = 'document' | 'pdf' | 'image'`
  - Cross-module callbacks passed to modules: `onInsertImageToDoc(dataUrl: string)`, `onOpenPdfPath(path: string)`, `onDirtyChange(module: 'document' | 'image', dirty: boolean)`, `onRecordRecent(entry: RecentFile)`.

- [ ] **Step 1: Create `src/lib/tauriApi.ts` and `src/lib/storage.ts`**
  Define TypeScript interfaces matching exact Rust structs (`DocumentPayload`, `PdfInfo`, `ImageInfo`, `ImageTransformOps`) and `localStorage`-backed `RecentFile` list (max 15 items) + Light/Dark theme persistence.

- [ ] **Step 2: Create `src/styles/theme.css`, `src/components/TopBar.tsx`, and `src/components/RecentFilesModal.tsx`**
  Clean, modern Vietnamese office shell with Light/Dark CSS variables, 3-mode segmented switcher (**Văn bản** | **PDF** | **Hình ảnh**) with dirty-dot indicator, Recent Files button, and Theme toggle.

- [ ] **Step 3: Wire `src/App.tsx`**
  Keep all 3 modules mounted (hidden via CSS `display: none` when inactive so state is preserved), handle `get_initial_file()` on startup to route `.rodoc`/`.docx`/`.md`/`.txt`/`.html` → `document`, `.pdf` → `pdf`, images → `image`, and attach Tauri `getCurrentWindow().onCloseRequested(...)` prompting via native `ask()` dialog if `document` or `image` has unsaved edits (Review Focus #5).

- [ ] **Step 4: Verify TypeScript & Vite build**
  Run: `npx tsc --noEmit` and `npm run build` in `apps\doc-studio` → Expected: 0 errors.

- [ ] **Step 5: Commit**
  Commit (`feat(doc-studio): add app shell, mode switcher, theme, recent files, and close guard`).

---

### Task 6: Document Editor Module (Tiptap WYSIWYG + Safe Save + A4 PDF Export)

**Files:**
- Create: `e:\TEmp\rust-office\apps\doc-studio\src\modules\document\DocumentModule.tsx`
- Create: `e:\TEmp\rust-office\apps\doc-studio\src\modules\document\Toolbar.tsx`
- Create: `e:\TEmp\rust-office\apps\doc-studio\src\modules\document\FindReplaceBar.tsx`
- Create: `e:\TEmp\rust-office\apps\doc-studio\src\modules\document\print.css`
- Modify: `e:\TEmp\rust-office\apps\doc-studio\src\App.tsx`

**Interfaces:**
- Consumes: `tauriApi.docOpen`, `tauriApi.docSave`, `tauriApi.imageInspect`, `pendingInsertImage` prop from `App.tsx`.
- Produces: Complete `DocumentModule` component mounted in `App.tsx`.

- [ ] **Step 1: Create `Toolbar.tsx`, `FindReplaceBar.tsx`, and `print.css`**
  - `Toolbar.tsx`: File actions (Mới, Mở, Lưu `Ctrl+S`, Lưu thành..., Xuất `.docx`, Xuất PDF), Undo/Redo, Headings (Đoạn / H1 / H2 / H3), Bold/Italic/Underline/Strike, Text Color & Highlight, Alignment (Trái/Giữa/Phải/Đều), Bullet/Numbered List, Blockquote, Horizontal Rule, Insert Table (3x3 + add/remove row/col), Insert Image from disk, Insert Page Break, Find & Replace toggle.
  - `print.css`: `@page { size: A4; margin: 20mm; }` and `@media print` hiding chrome/toolbars so `window.print()` produces clean A4 PDF output with full Vietnamese fonts and inline images.

- [ ] **Step 2: Create `DocumentModule.tsx`**
  - Tiptap editor inside centered A4-width (`794px`) paper sheet with drag-and-drop image support, inline image width controls, live word & character count in status bar, and `Ctrl+S` / `Ctrl+O` / `Ctrl+N` / `Ctrl+F` / `Ctrl+P` shortcuts.
  - **Safe Save rules (Review Focus #5):**
    - `.rodoc`, `.html`, `.md`: direct save on `Ctrl+S`.
    - `.txt`: warn once if document contains formatting/images before saving plain text.
    - Imported `.docx`: show subtle banner `"Đang mở file Word (.docx) đã nhập"`; `Ctrl+S` prompts user to save as lossless `.rodoc` or explicitly confirm overwriting `.docx`.
  - When `pendingInsertImage` arrives from Image Module, insert it at cursor and mark document dirty.

- [ ] **Step 3: Mount `DocumentModule` in `App.tsx` and verify build**
  Run: `npx tsc --noEmit` and `npm run build` → Expected: 0 errors.

- [ ] **Step 4: Commit**
  Commit (`feat(doc-studio): implement Tiptap WYSIWYG document editor with safe save and A4 PDF export`).

---

### Task 7: Integrated PDF Module (Offline `pdf.js` Viewer + Merge/Split/Images→PDF)

**Files:**
- Create: `e:\TEmp\rust-office\apps\doc-studio\src\modules\pdf\PdfModule.tsx`
- Create: `e:\TEmp\rust-office\apps\doc-studio\src\modules\pdf\PdfViewer.tsx`
- Create: `e:\TEmp\rust-office\apps\doc-studio\src\modules\pdf\PdfToolsPanel.tsx`
- Modify: `e:\TEmp\rust-office\apps\doc-studio\src\App.tsx`

**Interfaces:**
- Consumes: `tauriApi.pdfReadBytes`, `tauriApi.pdfInfo`, `tauriApi.pdfMerge`, `tauriApi.pdfSplit`, `tauriApi.imagesToPdf`, `externalPdfPath` prop from `App.tsx`.
- Produces: Complete `PdfModule` component mounted in `App.tsx`.

- [ ] **Step 1: Create `PdfViewer.tsx` with offline `pdfjs-dist` worker**
  Import worker locally (`import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'; pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;`), render pages onto `<canvas>` with selectable text layer, zoom controls (50%–250%, Fit Width, Fit Page), page number input + Prev/Next, collapsible thumbnail sidebar, and in-document text search highlighting matches.

- [ ] **Step 2: Create `PdfToolsPanel.tsx` and `PdfModule.tsx`**
  Provide 3 clean Rust-powered tools in a collapsible side panel:
  - **Ảnh → PDF:** pick multiple images, reorder, save `.pdf`, auto-open result.
  - **Ghép PDF:** pick multiple PDFs, reorder, save merged `.pdf`, auto-open result.
  - **Tách PDF:** enter page range (e.g. `1-3, 5`) for current or chosen PDF, save `.pdf`, auto-open result.

- [ ] **Step 3: Mount `PdfModule` in `App.tsx` and verify offline bundle**
  Run: `npx tsc --noEmit` and `npm run build` → Expected: 0 errors, `pdf.worker` emitted inside `dist/assets/`.

- [ ] **Step 4: Commit**
  Commit (`feat(doc-studio): implement offline pdf.js viewer and Rust PDF merge/split/images-to-pdf tools`).

---

### Task 8: Integrated Image Module (Viewer + Crop/Transform/Annotate + Cross-Module Actions)

**Files:**
- Create: `e:\TEmp\rust-office\apps\doc-studio\src\modules\image\ImageModule.tsx`
- Create: `e:\TEmp\rust-office\apps\doc-studio\src\modules\image\ImageCanvas.tsx`
- Create: `e:\TEmp\rust-office\apps\doc-studio\src\modules\image\ImageToolbar.tsx`
- Modify: `e:\TEmp\rust-office\apps\doc-studio\src\App.tsx`

**Interfaces:**
- Consumes: `tauriApi.imageInspect`, `tauriApi.imageTransform`, `tauriApi.imageSave`, `tauriApi.imagesToPdf`, `onInsertImageToDoc`, `onOpenPdfPath`.
- Produces: Complete `ImageModule` component mounted in `App.tsx`.

- [ ] **Step 1: Create `ImageCanvas.tsx`**
  Displays current image with zoom/pan/fit controls, interactive drag-to-crop rectangle overlay (Freeform, 1:1, 4:3, 16:9), and interactive annotation drawing layer (Pen, Rectangle, Arrow, Text label) with flatten-to-dataURL helper.

- [ ] **Step 2: Create `ImageToolbar.tsx` and `ImageModule.tsx`**
  - Rust-backed transforms: Apply Crop, Rotate 90° CW/CCW, Flip H/V, Resize modal (with aspect-ratio lock), Brightness/Contrast sliders, Grayscale toggle — each pushing to an Undo/Redo history stack.
  - File info bar: dimensions (`W × H px`), format, file size.
  - Export/cross-module actions: **Lưu ảnh** (`PNG`/`JPG`/`WEBP`), **Chèn vào văn bản đang mở** (flattens annotations + inserts into Document Module), **Xuất sang PDF** (saves temp image + calls `images_to_pdf` + opens in PDF Module).

- [ ] **Step 3: Mount `ImageModule` in `App.tsx` and verify build**
  Run: `npx tsc --noEmit` and `npm run build` → Expected: 0 errors.

- [ ] **Step 4: Commit**
  Commit (`feat(doc-studio): implement image viewer, Rust transforms, annotations, and cross-module actions`).

---

### Task 9: Full Verification & Windows Standalone `.exe` Build

**Files:**
- Modify (if needed for any discovered issues): `apps\doc-studio\`

- [ ] **Step 1: Run all Rust unit tests**
  Run: `cargo test` in `e:\TEmp\rust-office\apps\doc-studio\src-tauri` → Expected: all tests PASS, 0 failures.

- [ ] **Step 2: Run TypeScript typecheck & frontend production build**
  Run: `npx tsc --noEmit` and `npm run build` in `e:\TEmp\rust-office\apps\doc-studio` → Expected: 0 errors.

- [ ] **Step 3: Build Windows standalone `.exe` via Tauri**
  Run: `npx tauri build --no-bundle` (or `npx tauri build`) in `e:\TEmp\rust-office\apps\doc-studio` → Expected: release binary created at `src-tauri\target\release\doc-studio.exe`.

- [ ] **Step 4: Smoke-check release binary**
  Verify `doc-studio.exe` exists, check its file size, and verify no external CDN URLs exist in `dist/`.

- [ ] **Step 5: Final commit**
  Commit any build/polish adjustments.
