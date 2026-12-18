# Third-Party Open-Source Licenses — MrOffice Pro

MrOffice Pro (Copyright © 2026 Nguyễn Thanh) uses the following open-source libraries under permissive licenses (MIT, Apache-2.0, ISC). No GPL/AGPL copyleft dependencies are included.

## Frontend Libraries (TypeScript / React)
| Package | License | Purpose |
| :--- | :--- | :--- |
| React & ReactDOM | MIT | UI rendering framework |
| Tauri API & Plugins (`@tauri-apps/*`) | MIT / Apache-2.0 | Desktop runtime, file & dialog bindings |
| TipTap (`@tiptap/*`) & ProseMirror | MIT | Rich text document editor engine |
| KaTeX | MIT | Mathematical formula typesetting |
| Lucide React | ISC | Vector icon set |
| PDF.js (`pdfjs-dist`) | Apache-2.0 | PDF rendering engine |
| Vite & TypeScript | MIT / Apache-2.0 | Build toolchain |

## Backend Libraries (Rust)
| Crate | License | Purpose |
| :--- | :--- | :--- |
| `tauri`, `tauri-plugin-dialog`, `tauri-plugin-fs` | MIT / Apache-2.0 | Native Windows desktop shell |
| `serde`, `serde_json` | MIT / Apache-2.0 | Data serialization |
| `calamine` | MIT | OpenXML spreadsheet reader (`.xlsx`, `.xls`, `.ods`) |
| `rust_xlsxwriter` | MIT / Apache-2.0 | OpenXML spreadsheet writer (`.xlsx`) |
| `zip` | MIT | ZIP archive read/write for OOXML containers |
| `quick-xml` | MIT | Streaming XML parser |
| `lopdf` | MIT | PDF manipulation & editing |
| `image` | MIT / Apache-2.0 | Image decoding, crop, rotate, resize & encoding |
| `pulldown-cmark` | MIT | Markdown parser |
| `aes-gcm`, `pbkdf2`, `sha2`, `hmac`, `rand` | MIT / Apache-2.0 | AES-256-GCM document encryption |
| `ureq` | MIT / Apache-2.0 | HTTP client for AI API & auto-update checks |
| `chrono`, `base64` | MIT / Apache-2.0 | Date/time & Base64 utilities |

## Open Standards & Trademark Notice
- Document, spreadsheet, and presentation compatibility (`.docx`, `.xlsx`, `.pptx`) implements the public **ISO/IEC 29500 / ECMA-376 (Office Open XML)** standard.
- MrOffice Pro is an independent software product developed by **Nguyễn Thanh** and is not affiliated with, endorsed by, or sponsored by any third-party office suite vendor.
- System fonts referenced in CSS (such as system serif/sans-serif fonts installed on Windows) are not bundled inside the application binary.
