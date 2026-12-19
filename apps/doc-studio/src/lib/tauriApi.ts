import { invoke } from "@tauri-apps/api/core";

export type AppMode = "document" | "sheet" | "slide" | "pdf" | "image";

export interface PageSetup {
  paper_size: "A4" | "A5" | "Letter";
  orientation: "portrait" | "landscape";
  margin_top_mm: number;
  margin_right_mm: number;
  margin_bottom_mm: number;
  margin_left_mm: number;
  header_text: string;
  footer_text: string;
  show_page_numbers: boolean;
  page_number_position?: "top-center" | "bottom-center" | "bottom-right";
  hide_first_page_number?: boolean;
  columns?: 1 | 2 | 3;
  watermark?: string;
  page_border?: "none" | "single" | "double" | "dashed";
  page_bg?: string;
}

export const DEFAULT_PAGE_SETUP: PageSetup = {
  paper_size: "A4",
  orientation: "portrait",
  margin_top_mm: 20,
  margin_right_mm: 20,
  margin_bottom_mm: 20,
  margin_left_mm: 20,
  header_text: "",
  footer_text: "",
  show_page_numbers: true,
  page_number_position: "bottom-center",
  hide_first_page_number: false,
  columns: 1,
  watermark: "",
  page_border: "none",
  page_bg: "",
};

export interface DocComment {
  id: string;
  quote: string;
  text: string;
  created_at: string;
  resolved: boolean;
}

export interface DocVersion {
  id: string;
  label: string;
  saved_at: string;
  html: string;
}

export interface AiRequest {
  provider: string;
  base_url: string;
  api_key: string;
  model: string;
  system_prompt: string;
  user_prompt: string;
}

export interface AudioTranscribeRequest {
  provider: string;
  base_url: string;
  api_key: string;
  model: string;
  audio_base64: string;
  mime_type: string;
}

export interface AiStatusRequest {
  provider: string;
  base_url: string;
  api_key: string;
}

export interface AiStatusInfo {
  ok: boolean;
  summary: string;
  quota_info: string;
  models: string[];
}

export interface DocumentPayload {
  path: string;
  title: string;
  format: string;
  html: string;
  is_imported_docx: boolean;
  page_setup?: PageSetup;
  comments?: DocComment[];
  versions?: DocVersion[];
}

export interface PdfInfo {
  path: string;
  page_count: number;
  file_size_bytes: number;
}

export interface PdfCompressResult {
  path: string;
  page_count: number;
  original_bytes: number;
  compressed_bytes: number;
}

export interface PdfPageEdit {
  page_num: number;
  kind: "whiteout" | "redact" | "highlight" | "image";
  x_norm: number;
  y_norm: number;
  w_norm: number;
  h_norm: number;
  image_data_url?: string | null;
}

export interface ImageInfo {
  path: string | null;
  width: number;
  height: number;
  format: string;
  file_size_bytes: number;
  data_url: string;
}

export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ImageTransformOps {
  crop?: CropRect | null;
  rotate_deg?: number | null;
  flip_h: boolean;
  flip_v: boolean;
  resize_width?: number | null;
  resize_height?: number | null;
  brightness?: number | null;
  contrast?: number | null;
  grayscale: boolean;
}

export interface OnlineScriptResult {
  id: string;
  name: string;
  description: string;
  author: string;
  stars: number;
  html_url: string;
  raw_url: string;
}

export interface UpdateInfo {
  current_version: string;
  latest_version: string;
  has_update: boolean;
  release_notes: string;
  download_url: string;
  html_url: string;
}

export const tauriApi = {
  getInitialFile: () => invoke<string | null>("get_initial_file"),

  aiChat: (request: AiRequest) => invoke<string>("ai_chat", { request }),
  aiTranscribeAudio: (request: AudioTranscribeRequest) =>
    invoke<string>("ai_transcribe_audio", { request }),
  aiCheckStatus: (request: AiStatusRequest) =>
    invoke<AiStatusInfo>("ai_check_status", { request }),

  scriptsSearchOnline: (query: string) =>
    invoke<OnlineScriptResult[]>("scripts_search_online", { query }),
  scriptsFetchUrl: (url: string) =>
    invoke<string>("scripts_fetch_url", { url }),
  appCheckUpdate: (repo?: string) =>
    invoke<UpdateInfo>("app_check_update", { repo }),
  appApplyUpdate: (downloadUrl: string) =>
    invoke<string>("app_apply_update", { downloadUrl }),

  docOpen: (path: string, password?: string) =>
    invoke<DocumentPayload>("doc_open", { path, password }),
  docSave: (
    path: string,
    title: string,
    html: string,
    format: string,
    pageSetup?: PageSetup,
    comments?: DocComment[],
    versions?: DocVersion[],
    password?: string
  ) =>
    invoke<string>("doc_save", {
      path,
      title,
      html,
      format,
      pageSetup,
      comments,
      versions,
      password,
    }),
  docMailMerge: (
    templateHtml: string,
    csvPath: string,
    outputDir: string,
    namePrefix: string,
    pageSetup?: PageSetup
  ) =>
    invoke<string[]>("doc_mail_merge", {
      templateHtml,
      csvPath,
      outputDir,
      namePrefix,
      pageSetup,
    }),

  pdfInfo: (path: string) => invoke<PdfInfo>("pdf_info", { path }),
  pdfReadBytes: (path: string) => invoke<number[]>("pdf_read_bytes", { path }),
  imagesToPdf: (imagePaths: string[], outputPath: string) =>
    invoke<PdfInfo>("images_to_pdf", { imagePaths, outputPath }),
  pdfMerge: (inputPaths: string[], outputPath: string) =>
    invoke<PdfInfo>("pdf_merge", { inputPaths, outputPath }),
  pdfSplit: (inputPath: string, pageRanges: string, outputPath: string) =>
    invoke<PdfInfo>("pdf_split", { inputPath, pageRanges, outputPath }),
  pdfRotate: (inputPath: string, pageRanges: string, angle: number, outputPath: string) =>
    invoke<PdfInfo>("pdf_rotate", { inputPath, pageRanges, angle, outputPath }),
  pdfDeletePages: (inputPath: string, pageRanges: string, outputPath: string) =>
    invoke<PdfInfo>("pdf_delete_pages", { inputPath, pageRanges, outputPath }),
  pdfReorder: (inputPath: string, orderSpec: string, outputPath: string) =>
    invoke<PdfInfo>("pdf_reorder", { inputPath, orderSpec, outputPath }),
  pdfAddWatermark: (inputPath: string, watermarkText: string, outputPath: string) =>
    invoke<PdfInfo>("pdf_add_watermark", { inputPath, watermarkText, outputPath }),
  pdfAddPageNumbers: (inputPath: string, outputPath: string) =>
    invoke<PdfInfo>("pdf_add_page_numbers", { inputPath, outputPath }),
  pdfCompress: (inputPath: string, outputPath: string) =>
    invoke<PdfCompressResult>("pdf_compress", { inputPath, outputPath }),
  pdfUnlock: (inputPath: string, password: string, outputPath: string) =>
    invoke<PdfInfo>("pdf_unlock", { inputPath, password, outputPath }),
  pdfEditMetadata: (
    inputPath: string,
    title: string,
    author: string,
    subject: string,
    keywords: string,
    outputPath: string
  ) =>
    invoke<PdfInfo>("pdf_edit_metadata", {
      inputPath,
      title,
      author,
      subject,
      keywords,
      outputPath,
    }),
  pdfApplyEdits: (inputPath: string, edits: PdfPageEdit[], outputPath: string) =>
    invoke<PdfInfo>("pdf_apply_edits", { inputPath, edits, outputPath }),

  imageInspect: (path: string) => invoke<ImageInfo>("image_inspect", { path }),
  imageTransform: (dataUrl: string, ops: ImageTransformOps) =>
    invoke<ImageInfo>("image_transform", { dataUrl, ops }),
  imageSave: (
    dataUrl: string,
    outputPath: string,
    format: string,
    quality?: number
  ) => invoke<ImageInfo>("image_save", { dataUrl, outputPath, format, quality }),
  imageDataUrlToPdf: (dataUrl: string, outputPath: string) =>
    invoke<PdfInfo>("image_data_url_to_pdf", { dataUrl, outputPath }),
  runWindowsVbs: (code: string) => invoke<string>("run_windows_vbs", { code }),
};

export function detectModeFromPath(path: string): AppMode {
  const ext = path.split(".").pop()?.toLowerCase() ?? "";
  if (["xlsx", "xls", "ods", "csv", "rosheet"].includes(ext)) return "sheet";
  if (ext === "roslide" || ext === "pptx") return "slide";
  if (ext === "pdf") return "pdf";
  if (["png", "jpg", "jpeg", "webp", "bmp", "gif"].includes(ext)) return "image";
  return "document";
}
