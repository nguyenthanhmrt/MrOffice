import { invoke } from "@tauri-apps/api/core";

export interface CellStyle {
  bold: boolean;
  italic: boolean;
  underline?: boolean;
  wrap_text?: boolean;
  font_size?: number | null;
  border?: "all" | "outer" | "bottom" | "bottom_double" | "none" | null;
  decimals?: number | null;
  align?: "left" | "center" | "right" | null;
  bg?: string | null;
  color?: string | null;
  num_format?: "general" | "currency_vnd" | "accounting_vnd" | "currency_usd" | "integer" | "percent" | "number" | "date_vn" | "datetime_vn" | "time_vn" | null;
}

export interface CellData {
  raw: string;
  display: string;
  style: CellStyle;
}

export interface SheetData {
  name: string;
  rows: number;
  cols: number;
  cells: Record<string, CellData>;
  col_widths: Record<number, number>;
  row_heights?: Record<number, number>;
  freeze_header: boolean;
  freeze_col?: boolean;
  merges?: string[];
}

export interface WorkbookData {
  path: string | null;
  title: string;
  format: string;
  sheets: SheetData[];
}

export interface AiRequest {
  provider?: string;
  base_url: string;
  api_key: string;
  model: string;
  system_prompt: string;
  user_prompt: string;
}

export const sheetApi = {
  getInitialFile: () => invoke<string | null>("get_initial_file"),
  open: (path: string) => invoke<WorkbookData>("sheet_open", { path }),
  save: (path: string, workbook: WorkbookData, format: string) =>
    invoke<string>("sheet_save", { path, workbook, format }),
  recalc: (sheet: SheetData) => invoke<SheetData>("sheet_recalc", { sheet }),
  recalcWorkbook: (workbook: WorkbookData) => invoke<WorkbookData>("sheet_recalc_workbook", { workbook }),
  aiChat: (request: AiRequest) => invoke<string>("sheet_ai_chat", { request }),
};

export function colToLetter(col: number): string {
  let s = "";
  let n = col;
  while (true) {
    s = String.fromCharCode(65 + (n % 26)) + s;
    if (n < 26) break;
    n = Math.floor(n / 26) - 1;
  }
  return s;
}

export function cellKey(row: number, col: number): string {
  return `${colToLetter(col)}${row + 1}`;
}

/** Parses a sheet cell's numeric value accurately, handling Vietnamese thousands dots ("4.500.000 ₫"),
 *  percentages ("12.5%"), and excluding dates/times ("18/12/2026", "09:30:00"). */
export function parseSheetNumber(cell?: CellData | null): number {
  if (!cell) return NaN;
  const fmt = cell.style?.num_format;
  if (fmt === "date_vn" || fmt === "datetime_vn" || fmt === "time_vn") return NaN;
  const raw = (cell.raw ?? "").trim();
  // Prefer raw for non-formula plain numbers (exact, unaffected by display separators)
  if (raw && !raw.startsWith("=") && !/[/:]/.test(raw)) {
    const cleanedRaw = raw.replace(/,/g, "");
    if (/^-?\d+(\.\d+)?$/.test(cleanedRaw)) {
      const n = Number(cleanedRaw);
      if (Number.isFinite(n)) return n;
    }
  }
  const disp = (cell.display ?? "").trim();
  if (!disp || /[/:]/.test(disp)) return NaN;
  if (disp.startsWith("(") && disp.endsWith(")") && disp.length > 2) {
    const inner = disp.slice(1, -1).replace(/[^\d.,-]/g, "").replace(/\./g, "").replace(",", ".");
    const n = parseFloat(inner);
    return Number.isFinite(n) ? -Math.abs(n) : NaN;
  }
  if (fmt === "currency_vnd" || fmt === "accounting_vnd" || disp.includes("₫")) {
    // Vietnamese currency uses '.' for thousands and ',' for decimals: "4.500.000 ₫" -> 4500000
    const normalized = disp.replace(/[^\d.,-]/g, "").replace(/\./g, "").replace(",", ".");
    const n = parseFloat(normalized);
    return Number.isFinite(n) ? n : NaN;
  }
  if (fmt === "percent" || disp.endsWith("%")) {
    const n = parseFloat(disp.replace(/[^\d.,-]/g, "").replace(/,/g, ""));
    return Number.isFinite(n) ? n / 100 : NaN;
  }
  // Standard formatted number: "1,234.56" or "4.500.000" (multiple dots => thousands sep)
  const stripped = disp.replace(/[^\d.,-]/g, "");
  if (!stripped) return NaN;
  const dotCount = (stripped.match(/\./g) || []).length;
  const commaCount = (stripped.match(/,/g) || []).length;
  let normalized = stripped;
  if (dotCount > 1 && commaCount === 0) {
    normalized = stripped.replace(/\./g, "");
  } else if (dotCount === 1 && commaCount === 0 && /\.\d{3}$/.test(stripped)) {
    normalized = stripped.replace(/\./g, "");
  } else {
    normalized = stripped.replace(/,/g, "");
  }
  const n = parseFloat(normalized);
  return Number.isFinite(n) ? n : NaN;
}

export function createSampleWorkbook(): WorkbookData {
  const hdr: CellStyle = { bold: true, italic: false, align: "center", bg: "#dcfce7", color: "#14532d" };
  const vnd: CellStyle = { bold: false, italic: false, align: "right", num_format: "currency_vnd" };
  const vndBold: CellStyle = { bold: true, italic: false, align: "right", bg: "#fef9c3", num_format: "currency_vnd" };

  return {
    path: null,
    title: "Chi tiêu cá nhân",
    format: "rosheet",
    sheets: [
      {
        name: "Tháng 12",
        rows: 50,
        cols: 16,
        freeze_header: true,
        col_widths: { 0: 180, 1: 130, 2: 140, 3: 150 },
        cells: {
          A1: { raw: "Khoản mục", display: "Khoản mục", style: hdr },
          B1: { raw: "Nhóm", display: "Nhóm", style: hdr },
          C1: { raw: "Số tiền", display: "Số tiền", style: hdr },
          D1: { raw: "Đánh giá", display: "Đánh giá", style: hdr },
          A2: { raw: "Tiền nhà & điện nước", display: "Tiền nhà & điện nước", style: { bold: false, italic: false } },
          B2: { raw: "Cố định", display: "Cố định", style: { bold: false, italic: false } },
          C2: { raw: "4500000", display: "4.500.000 ₫", style: vnd },
          D2: { raw: '=IF(C2>3000000,"Chi lớn","Bình thường")', display: "Chi lớn", style: { bold: false, italic: false } },
          A3: { raw: "Ăn uống", display: "Ăn uống", style: { bold: false, italic: false } },
          B3: { raw: "Sinh hoạt", display: "Sinh hoạt", style: { bold: false, italic: false } },
          C3: { raw: "3200000", display: "3.200.000 ₫", style: vnd },
          D3: { raw: '=IF(C3>3000000,"Chi lớn","Bình thường")', display: "Chi lớn", style: { bold: false, italic: false } },
          A4: { raw: "Đi lại & xăng xe", display: "Đi lại & xăng xe", style: { bold: false, italic: false } },
          B4: { raw: "Sinh hoạt", display: "Sinh hoạt", style: { bold: false, italic: false } },
          C4: { raw: "850000", display: "850.000 ₫", style: vnd },
          D4: { raw: '=IF(C4>3000000,"Chi lớn","Bình thường")', display: "Bình thường", style: { bold: false, italic: false } },
          A5: { raw: "Tổng chi tiêu", display: "Tổng chi tiêu", style: { bold: true, italic: false, bg: "#fef9c3" } },
          C5: { raw: "=SUM(C2:C4)", display: "8.550.000 ₫", style: vndBold },
          A6: { raw: "Trung bình / mục", display: "Trung bình / mục", style: { bold: true, italic: false } },
          C6: { raw: "=AVERAGE(C2:C4)", display: "2.850.000 ₫", style: vnd },
        },
      },
    ],
  };
}
