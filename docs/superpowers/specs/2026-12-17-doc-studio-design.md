# Design: Rust Office — App #1: Doc Studio (Văn bản + PDF + Ảnh tích hợp)

**Date:** 2026-12-17  
**Status:** Approved  
**Target Workspace:** `e:\TEmp\rust-office\`

---

## 1. Intent & Why

Build a fast, lightweight, 100% offline personal office suite for Windows written with Rust, structured as **independent standalone applications** so each app can be built, maintained, and launched as its own `.exe`.

The suite is split into two independent apps built one at a time:
1. **App #1 (`doc-studio`) — This design:** A unified Document app that integrates **Văn bản (Document Editor)**, **PDF (PDF Reader & Creator)**, and **Hình ảnh (Image Viewer & Basic Editor)** so daily document work, image prep/insertion, and PDF viewing/creation happen in one cohesive tool.
2. **App #2 (`sheet-studio`) — Future, separate design:** A standalone Spreadsheet application, to be designed and built after App #1 is complete.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
1. **Independent app structure:** Live under `e:\TEmp\rust-office\apps\doc-studio\` and build to a standalone Windows `.exe` via Tauri v2, leaving room for `apps\sheet-studio\` and shared Rust crates under `crates\` later without coupling the apps.
2. **Document module (Văn bản):**
   - WYSIWYG rich-text editing with reliable Vietnamese input (UniKey / Windows Telex & VNI IME).
   - Core formatting: headings (H1–H3), bold, italic, underline, strikethrough, text color, highlight, alignment (left/center/right/justify), bulleted & numbered lists, tables, blockquotes, horizontal rules, undo/redo, find & replace, live word/character count.
   - Inline images: insert from disk, drag-and-drop, or send directly from the integrated Image module; support resizing and alignment.
   - File formats:
     - **`.rodoc`** (native self-contained JSON/HTML document format with embedded assets) for lossless round-trip editing.
     - **`.docx`** import & export via Rust backend (supporting headings, paragraphs, inline styles bold/italic/underline, lists, basic tables, and embedded images).
     - **`.md`**, **`.txt`**, **`.html`** open & save.
     - **Export to PDF** with clean A4 page layout and full Vietnamese Unicode support.
3. **Integrated PDF module (PDF):**
   - **Reader:** Open local `.pdf` files with smooth page rendering, zoom (in/out/fit-width/fit-page), page navigation, page thumbnails, text selection/copy, and in-document text search.
   - **Creator & utilities (Rust backend):**
     - Convert one or more images into a single PDF (**Ảnh → PDF**).
     - Merge multiple PDF files into one (**Ghép PDF**).
     - Split / extract a selected page range into a new PDF (**Tách PDF**).
4. **Integrated Image module (Hình ảnh):**
   - **Viewer:** Open `PNG`, `JPG/JPEG`, `WEBP`, `BMP`, `GIF` with zoom, pan, fit-to-screen, and file info (dimensions, format, file size).
   - **Basic Editor (Rust backend + interactive canvas):**
     - Crop (freeform + common aspect ratios), Rotate (90° CW/CCW), Flip (horizontal/vertical), Resize (with aspect-ratio lock).
     - Quick adjustments: brightness, contrast, grayscale.
     - Basic annotations (freehand pen, rectangle, arrow, text label) flattened on export/save.
     - Undo/redo edit stack.
   - **Cross-module actions:** Save as `PNG`/`JPG`/`WEBP`, **Chèn vào văn bản đang mở** (insert directly into the active Document), or **Xuất sang PDF** (export image to PDF).
5. **Personal desktop UX:**
   - Single window with a clean mode switcher (**Văn bản** | **PDF** | **Hình ảnh**), recent files list, and Vietnamese UI by default.
   - Light & Dark themes.
   - 100% offline: all scripts, PDF workers, and fonts bundled locally (zero external CDN calls).
   - Unsaved-changes warning before closing or discarding edits.

### Non-Goals (v1)
- Cloud sync, user accounts, telemetry, or real-time multi-user collaboration.
- Pixel-identical compatibility with complex Microsoft Word features (macros, SmartArt, comments/track changes, complex multi-column floating layouts).
- In-place PDF text editing (reflowing existing PDF text like Acrobat Pro) or OCR.
- Layer-based Photoshop-style photo manipulation or RAW image editing.
- Spreadsheet features (reserved for App #2).

### Anti-Goals (Failure Conditions)
- Broken Vietnamese IME typing (dropped tones, duplicated characters, or cursor jumps).
- Heavy Electron-style bundle size or sluggish startup.
- Silent data loss when closing the window or opening another file over unsaved changes.
- Tight coupling that prevents App #2 (Spreadsheet) from being built independently.

---

## 3. Constraints

- **Platform:** Windows 10/11 (x86_64) primary target.
- **Installed environment:** Rust `1.100.1` + Cargo, Node `26.14` + npm, Windows Edge WebView2 Runtime `159.x`.
- **Workspace location:** `e:\TEmp\rust-office\`.
- **Offline operation:** Must function completely without internet access after build.

---

## 4. Approaches Considered

### Approach 1 — Tauri v2 (Rust backend + Windows WebView2 UI) **[Selected]**
- **How it works:** All file I/O, `.docx` parsing/generation, PDF merge/split/images-to-PDF, and image processing run in native **Rust** via Tauri v2 IPC commands. The UI renders in Windows' built-in Edge WebView2, keeping the `.exe` small (~10–15 MB) and memory footprint low.
- **Trade-offs:**
  - Pros: True Word-like WYSIWYG editing, rock-solid Vietnamese IME (UniKey/Telex/VNI), crisp PDF rendering, smooth HTML5 Canvas cropping/annotation, fast native Rust file & image processing.
  - Cons: UI layer uses TypeScript/HTML/CSS alongside Rust rather than 100% pure Rust UI code.

### Approach 2 — 100% Pure Rust GUI (`eframe` / `egui`) **[Rejected]**
- **How it works:** Single pure-Rust binary rendering all UI directly on GPU with no WebView.
- **Trade-offs:**
  - Pros: 100% Rust codebase, sub-100ms cold start, zero WebView dependency.
  - Cons: No mature WYSIWYG rich-text editor with inline images/tables, and custom text widgets have fragile Windows Vietnamese IME support. Would force a Markdown-only workflow instead of a Word-like personal office app.

**Why Approach 1 was picked:** Recommended by assistant and approved by user (`ok`) because smooth Vietnamese WYSIWYG editing, crisp PDF viewing, and interactive image editing are essential for daily personal office use, while Rust still owns all heavy processing and OS integration.

---

## 5. Decisions Made

### Decided by User
- Personal office suite built with Rust, separated into independent apps.
- App #1 integrates **Văn bản + PDF + Ảnh** in one application; **Bảng tính** is App #2 (separate).
- Technical architecture: **Tauri v2** (Rust backend + WebView2 UI).

### Assistant's Calls (open for user review)
- **Workspace layout:** Monorepo folder `e:\TEmp\rust-office\` with `apps/doc-studio/` as a standalone Tauri v2 project (and `apps/sheet-studio/` later).
- **Frontend stack:** Vite + React + TypeScript + **Tiptap** (ProseMirror-based WYSIWYG editor) + **`pdfjs-dist`** (bundled locally for offline PDF viewing) + HTML5 Canvas for interactive image crop/annotation.
- **Rust backend crates:**
  - `tauri` v2 + `tauri-plugin-dialog` + `tauri-plugin-fs` for native Windows file open/save dialogs.
  - `zip` + `quick-xml` (and/or `docx-rs`) for `.docx` import and export.
  - `lopdf` and `printpdf` for PDF merge, split/extract, and Images → PDF.
  - `image` for lossless/high-quality image transforms (crop, rotate, flip, resize, brightness/contrast, grayscale, format conversion).
- **Document → PDF export:** Use WebView2's native print/PDF pipeline (`window.print()` with dedicated `@media print` A4 page rules, or WebView2 `PrintToPdf` via Tauri/Windows API if saving silently to a chosen file path) so Vietnamese Unicode typography, tables, and inline images match the editor 1:1. (Preferred: silent save to chosen `.pdf` path via WebView2 `PrintToPdf` on Windows, with `window.print()` fallback.)
- **Multi-document handling in v1:** One active document per module (Văn bản, PDF, Hình ảnh) preserved in memory when switching between the 3 modes, plus a **Recent Files** list (persisted locally in `%APPDATA%`). This keeps v1 simple while letting the user edit an image in the Image tab and insert it straight into their open Document.
- **Document canvas layout in v1:** Continuous A4-width paper sheet in the editor (supporting explicit page breaks) with full A4 pagination applied on PDF export/print — avoiding a fragile custom live-pagination engine in v1 while keeping the Word-like paper aesthetic.
- **Safe Save vs. Export behavior:**
  - `.rodoc` (native), `.html`, `.md`, and `.txt` save directly via `Ctrl+S` (warning once if saving rich formatting/images to plain `.txt`).
  - Opening an external `.docx` tracks it as an imported document: `Ctrl+S` offers saving as lossless `.rodoc` or explicitly confirming overwrite of `.docx`, preventing silent loss of unsupported Word features; **Export to `.docx`** and **Export to `.pdf`** remain 1-click actions.
- **Windows distribution & file opening:** Build a standalone runnable `.exe` (plus optional NSIS installer from Tauri v2 bundle) that accepts a file path as a CLI argument (for Windows "Open With" / drag-and-drop onto `.exe`) and automatically opens the matching module (Văn bản, PDF, or Hình ảnh) with dynamic Rust file-read permissions.
- **UI language & appearance:** Vietnamese interface by default, clean modern office styling, Light & Dark mode toggle.

---

## 6. Architecture Overview

```text
e:\TEmp\rust-office\
├── docs\superpowers\specs\        # Design docs per app
└── apps\
    └── doc-studio\                # App #1: Văn bản + PDF + Ảnh (Tauri v2)
        ├── src\                   # Frontend (React + TS + Vite)
        │   ├── modules\
        │   │   ├── document\      # Tiptap WYSIWYG editor, toolbar, print styles
        │   │   ├── pdf\           # pdf.js viewer + merge/split/img-to-pdf UI
        │   │   └── image\         # Canvas viewer, crop/resize/annotate UI
        │   ├── components\        # App shell, mode switcher, recent files, theme
        │   └── lib\               # Typed Tauri IPC wrappers & state
        └── src-tauri\             # Rust backend
            └── src\
                ├── commands\
                │   ├── document.rs  # .rodoc / .docx / .md / .txt / .html I/O + PDF export
                │   ├── pdf.rs       # merge, split, images_to_pdf, metadata
                │   └── image.rs     # load info, crop, rotate, flip, resize, adjust, save
                └── main.rs / lib.rs
```

---

## 7. Left to the Builder

- Exact Tiptap extension set, toolbar grouping, keyboard shortcuts (`Ctrl+S`, `Ctrl+O`, `Ctrl+N`, `Ctrl+P`, `Ctrl+F`, `Ctrl+Z/Y`).
- Exact CSS/Tailwind or custom design tokens for Light/Dark mode.
- Exact Rust crate versions and internal module boundaries.
- Tauri v2 capability/permission JSON configuration.
- Unit tests for Rust backend modules (`.docx` round-trip, PDF merge/split/images-to-pdf, image transforms) and frontend smoke/build verification.
