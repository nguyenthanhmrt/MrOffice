import { CellData, CellStyle, cellKey, colToLetter, SheetData } from "./sheetApi";

export type MacroCategory = "format" | "clean" | "calc" | "template" | "util";

export interface SheetMacroTemplate {
  id: string;
  category: MacroCategory;
  nameVi: string;
  nameEn: string;
  descVi: string;
  descEn: string;
  code: string;
}

export interface MacroRunContext {
  activeRow: number;
  activeCol: number;
  r1: number;
  r2: number;
  c1: number;
  c2: number;
}

export interface MacroRunResult {
  sheet: SheetData;
  logs: string[];
  error?: string;
}

function parseKey(k: string): { r: number; c: number } | null {
  const m = k.trim().toUpperCase().match(/^([A-Z]+)(\d+)$/);
  if (!m) return null;
  let col = 0;
  for (const ch of m[1]) {
    col = col * 26 + (ch.charCodeAt(0) - 64);
  }
  const row = parseInt(m[2], 10);
  if (col < 1 || row < 1) return null;
  return { r: row - 1, c: col - 1 };
}

export function runSheetMacro(
  sheet: SheetData,
  ctx: MacroRunContext,
  code: string
): MacroRunResult {
  const next: SheetData = {
    ...sheet,
    cells: Object.fromEntries(
      Object.entries(sheet.cells).map(([k, v]) => [k, { ...v, style: { ...v.style } }])
    ),
    col_widths: { ...sheet.col_widths },
  };
  const logs: string[] = [];

  const getRaw = (r: number, c: number): string => next.cells[cellKey(r, c)]?.raw ?? "";
  const getDisplay = (r: number, c: number): string => next.cells[cellKey(r, c)]?.display ?? "";
  const getNum = (r: number, c: number): number => {
    const d = (getDisplay(r, c) || getRaw(r, c)).replace(/[^\d.-]/g, "");
    const n = parseFloat(d);
    return Number.isFinite(n) ? n : NaN;
  };
  const setCell = (r: number, c: number, raw: string | number, style?: Partial<CellStyle>) => {
    if (r < 0 || c < 0) return;
    if (r >= next.rows) next.rows = r + 10;
    if (c >= next.cols) next.cols = c + 4;
    const k = cellKey(r, c);
    const prev: CellData = next.cells[k] ?? {
      raw: "",
      display: "",
      style: { bold: false, italic: false },
    };
    const rawStr = String(raw);
    next.cells[k] = {
      raw: rawStr,
      display: rawStr,
      style: style ? { ...prev.style, ...style } : prev.style,
    };
  };
  const styleCell = (r: number, c: number, patch: Partial<CellStyle>) => {
    const k = cellKey(r, c);
    const prev: CellData = next.cells[k] ?? {
      raw: "",
      display: "",
      style: { bold: false, italic: false },
    };
    next.cells[k] = { ...prev, style: { ...prev.style, ...patch } };
  };
  const clearCell = (r: number, c: number) => {
    delete next.cells[cellKey(r, c)];
  };
  const lastUsedRow = (): number => {
    let maxR = -1;
    for (const k of Object.keys(next.cells)) {
      const p = parseKey(k);
      if (p && (next.cells[k].raw.trim() !== "")) maxR = Math.max(maxR, p.r);
    }
    return maxR;
  };
  const lastUsedCol = (): number => {
    let maxC = -1;
    for (const k of Object.keys(next.cells)) {
      const p = parseKey(k);
      if (p && (next.cells[k].raw.trim() !== "")) maxC = Math.max(maxC, p.c);
    }
    return maxC;
  };

  const api = {
    rows: next.rows,
    cols: next.cols,
    activeRow: ctx.activeRow,
    activeCol: ctx.activeCol,
    selection: { r1: ctx.r1, r2: ctx.r2, c1: ctx.c1, c2: ctx.c2 },
    colToLetter,
    cellKey,
    get: getRaw,
    getDisplay,
    getNum,
    getCell: (a1: string) => {
      const p = parseKey(a1);
      return p ? getRaw(p.r, p.c) : "";
    },
    set: setCell,
    setCell: (a1: string, val: string | number, style?: Partial<CellStyle>) => {
      const p = parseKey(a1);
      if (p) setCell(p.r, p.c, val, style);
    },
    style: styleCell,
    styleRange: (r1: number, c1: number, r2: number, c2: number, patch: Partial<CellStyle>) => {
      for (let r = r1; r <= r2; r++) {
        for (let c = c1; c <= c2; c++) {
          styleCell(r, c, patch);
        }
      }
    },
    clear: clearCell,
    clearRange: (r1: number, c1: number, r2: number, c2: number) => {
      for (let r = r1; r <= r2; r++) {
        for (let c = c1; c <= c2; c++) {
          clearCell(r, c);
        }
      }
    },
    setColWidth: (c: number, width: number) => {
      next.col_widths[c] = width;
    },
    lastUsedRow,
    lastUsedCol,
    log: (...args: unknown[]) => logs.push(args.map((a) => String(a)).join(" ")),
  };

  try {
    const fn = new Function("sheet", `"use strict";\n${code}`);
    fn(api);
    if (logs.length === 0) logs.push("OK");
    return { sheet: next, logs };
  } catch (err) {
    return { sheet, logs, error: String(err) };
  }
}

export const MACRO_CATEGORIES: Array<{ id: MacroCategory | "all"; vi: string; en: string }> = [
  { id: "all", vi: "Tất cả (30)", en: "All (30)" },
  { id: "format", vi: "Định dạng", en: "Format" },
  { id: "clean", vi: "Làm sạch", en: "Clean Data" },
  { id: "calc", vi: "Tính toán", en: "Calculate" },
  { id: "template", vi: "Mẫu VN", en: "VN Templates" },
  { id: "util", vi: "Tiện ích", en: "Utilities" },
];

export const SHEET_MACROS: SheetMacroTemplate[] = [
  // FORMAT (6)
  {
    id: "fmt-header",
    category: "format",
    nameVi: "Tô tiêu đề chuẩn báo cáo (Dòng 1)",
    nameEn: "Format Report Header (Row 1)",
    descVi: "In đậm, căn giữa, nền xanh lá đậm và chữ trắng cho dòng 1.",
    descEn: "Bold, center, dark green background and white text on row 1.",
    code: `const maxC = Math.max(sheet.lastUsedCol(), 3);
for (let c = 0; c <= maxC; c++) {
  sheet.style(0, c, { bold: true, align: "center", bg: "#15803d", color: "#ffffff" });
}
sheet.log("Đã định dạng tiêu đề dòng 1 (A1:" + sheet.colToLetter(maxC) + "1)");`,
  },
  {
    id: "fmt-zebra",
    category: "format",
    nameVi: "Kẻ sọc xen kẽ (Zebra Rows)",
    nameEn: "Zebra Striping (Alternating Rows)",
    descVi: "Tô nền xám nhẹ cho các dòng chẵn giúp dễ đọc bảng dài.",
    descEn: "Applies subtle alternating row shading across used rows.",
    code: `const maxR = sheet.lastUsedRow();
const maxC = Math.max(sheet.lastUsedCol(), 0);
for (let r = 1; r <= maxR; r++) {
  const bg = r % 2 === 0 ? "#f1f5f9" : null;
  for (let c = 0; c <= maxC; c++) {
    sheet.style(r, c, { bg });
  }
}
sheet.log("Đã kẻ sọc " + maxR + " dòng dữ liệu.");`,
  },
  {
    id: "fmt-vnd",
    category: "format",
    nameVi: "Định dạng Tiền tệ VNĐ (₫) vùng chọn",
    nameEn: "Format Selection as VND Currency (₫)",
    descVi: "Căn phải và áp dụng định dạng 1.000.000 ₫ cho vùng đang chọn.",
    descEn: "Right-aligns and formats selected cells as VND currency.",
    code: `const { r1, r2, c1, c2 } = sheet.selection;
sheet.styleRange(r1, c1, r2, c2, { num_format: "currency_vnd", align: "right" });
sheet.log("Đã định dạng tiền tệ VNĐ cho vùng chọn.");`,
  },
  {
    id: "fmt-neg-red",
    category: "format",
    nameVi: "Tô đỏ số âm / Xanh số dương",
    nameEn: "Color Negative Red / Positive Green",
    descVi: "Tự động tô màu chữ đỏ cho số < 0 và xanh lá cho số > 0 trong vùng chọn.",
    descEn: "Colors negative numbers red and positive numbers green in selection.",
    code: `const { r1, r2, c1, c2 } = sheet.selection;
let neg = 0, pos = 0;
for (let r = r1; r <= r2; r++) {
  for (let c = c1; c <= c2; c++) {
    const n = sheet.getNum(r, c);
    if (Number.isFinite(n)) {
      if (n < 0) { sheet.style(r, c, { color: "#dc2626", bold: true }); neg++; }
      else if (n > 0) { sheet.style(r, c, { color: "#15803d" }); pos++; }
    }
  }
}
sheet.log("Đã tô " + neg + " số âm (đỏ), " + pos + " số dương (xanh).");`,
  },
  {
    id: "fmt-top3",
    category: "format",
    nameVi: "Nổi bật Top 3 giá trị lớn nhất",
    nameEn: "Highlight Top 3 Highest Values",
    descVi: "Tô nền vàng đậm cho 3 ô có giá trị số cao nhất trong cột đang chọn.",
    descEn: "Highlights the top 3 numeric cells in the active column.",
    code: `const c = sheet.activeCol;
const maxR = sheet.lastUsedRow();
const items = [];
for (let r = 1; r <= maxR; r++) {
  const n = sheet.getNum(r, c);
  if (Number.isFinite(n) && !sheet.get(r, c).startsWith("=")) items.push({ r, n });
}
items.sort((a, b) => b.n - a.n);
for (const it of items.slice(0, 3)) {
  sheet.style(it.r, c, { bg: "#fde047", bold: true, color: "#854d0e" });
}
sheet.log("Đã đánh dấu Top " + Math.min(3, items.length) + " cột " + sheet.colToLetter(c));`,
  },
  {
    id: "fmt-clear",
    category: "format",
    nameVi: "Xóa toàn bộ định dạng vùng chọn",
    nameEn: "Clear Formatting in Selection",
    descVi: "Đưa chữ, màu nền, căn lề vùng chọn về mặc định.",
    descEn: "Resets font weight, colors, alignment, and number format.",
    code: `const { r1, r2, c1, c2 } = sheet.selection;
sheet.styleRange(r1, c1, r2, c2, { bold: false, italic: false, align: null, bg: null, color: null, num_format: "general" });
sheet.log("Đã xóa định dạng vùng chọn.");`,
  },

  // CLEAN DATA (6)
  {
    id: "clean-trim",
    category: "clean",
    nameVi: "Xóa khoảng trắng thừa toàn bảng (TRIM)",
    nameEn: "Trim Extra Whitespace (Entire Sheet)",
    descVi: "Loại bỏ dấu cách đầu/cuối và nhiều dấu cách liên tiếp ở mọi ô văn bản.",
    descEn: "Removes leading/trailing and duplicate spaces across all text cells.",
    code: `const maxR = sheet.lastUsedRow();
const maxC = sheet.lastUsedCol();
let count = 0;
for (let r = 0; r <= maxR; r++) {
  for (let c = 0; c <= maxC; c++) {
    const v = sheet.get(r, c);
    if (v && !v.startsWith("=")) {
      const cleaned = v.trim().replace(/\\s+/g, " ");
      if (cleaned !== v) { sheet.set(r, c, cleaned); count++; }
    }
  }
}
sheet.log("Đã làm sạch khoảng trắng ở " + count + " ô.");`,
  },
  {
    id: "clean-proper",
    category: "clean",
    nameVi: "Viết Hoa Chữ Cái Đầu (Proper Case)",
    nameEn: "Convert Selection to Proper Case",
    descVi: "Chuẩn hóa tên người / địa danh thành Viết Hoa Chữ Đầu Mỗi Từ.",
    descEn: "Capitalizes the first letter of each word in the selection.",
    code: `const { r1, r2, c1, c2 } = sheet.selection;
let n = 0;
for (let r = r1; r <= r2; r++) {
  for (let c = c1; c <= c2; c++) {
    const v = sheet.get(r, c);
    if (v && !v.startsWith("=")) {
      const p = v.toLowerCase().replace(/(^|\\s)(\\S)/g, (m, sp, ch) => sp + ch.toUpperCase());
      sheet.set(r, c, p); n++;
    }
  }
}
sheet.log("Đã chuẩn hóa Proper Case cho " + n + " ô.");`,
  },
  {
    id: "clean-upper",
    category: "clean",
    nameVi: "Chuyển vùng chọn thành CHỮ IN HOA",
    nameEn: "Convert Selection to UPPERCASE",
    descVi: "Đổi toàn bộ văn bản vùng đang chọn sang chữ in hoa.",
    descEn: "Converts all text in the selected range to UPPERCASE.",
    code: `const { r1, r2, c1, c2 } = sheet.selection;
let n = 0;
for (let r = r1; r <= r2; r++) {
  for (let c = c1; c <= c2; c++) {
    const v = sheet.get(r, c);
    if (v && !v.startsWith("=")) { sheet.set(r, c, v.toUpperCase()); n++; }
  }
}
sheet.log("Đã đổi " + n + " ô sang IN HOA.");`,
  },
  {
    id: "clean-highlight-dup",
    category: "clean",
    nameVi: "Đánh dấu giá trị trùng lặp (Cột đang chọn)",
    nameEn: "Highlight Duplicates (Active Column)",
    descVi: "Tô nền hồng nhạt & chữ đỏ cho mọi ô bị trùng trong cột hiện tại.",
    descEn: "Highlights duplicate entries in the active column.",
    code: `const c = sheet.activeCol;
const maxR = sheet.lastUsedRow();
const freq = {};
for (let r = 1; r <= maxR; r++) {
  const k = sheet.getDisplay(r, c).trim().toLowerCase();
  if (k) freq[k] = (freq[k] || 0) + 1;
}
let dups = 0;
for (let r = 1; r <= maxR; r++) {
  const k = sheet.getDisplay(r, c).trim().toLowerCase();
  if (k && freq[k] > 1) {
    sheet.style(r, c, { bg: "#fee2e2", color: "#991b1b", bold: true });
    dups++;
  }
}
sheet.log("Tìm thấy " + dups + " ô trùng lặp ở cột " + sheet.colToLetter(c));`,
  },
  {
    id: "clean-remove-dup",
    category: "clean",
    nameVi: "Xóa dòng trùng lặp (Theo cột đang chọn)",
    nameEn: "Remove Duplicate Rows (Active Column)",
    descVi: "Giữ lại dòng đầu tiên và xóa các dòng trùng giá trị ở cột hiện tại.",
    descEn: "Removes duplicate rows based on active column values.",
    code: `const c = sheet.activeCol;
const maxR = sheet.lastUsedRow();
const maxC = sheet.lastUsedCol();
const seen = new Set();
const kept = [];
let removed = 0;
for (let r = 1; r <= maxR; r++) {
  const key = sheet.getDisplay(r, c).trim().toLowerCase();
  if (key && seen.has(key)) { removed++; continue; }
  if (key) seen.add(key);
  const row = [];
  for (let j = 0; j <= maxC; j++) row.push(sheet.get(r, j));
  kept.push(row);
}
for (let r = 1; r <= maxR; r++) {
  for (let j = 0; j <= maxC; j++) sheet.clear(r, j);
}
kept.forEach((row, idx) => {
  row.forEach((val, j) => { if (val) sheet.set(idx + 1, j, val); });
});
sheet.log("Đã xóa " + removed + " dòng trùng lặp.");`,
  },
  {
    id: "clean-fill-zero",
    category: "clean",
    nameVi: "Điền số 0 vào các ô trống vùng chọn",
    nameEn: "Fill Empty Cells with 0",
    descVi: "Tự động điền 0 vào mọi ô đang trống trong vùng chọn.",
    descEn: "Fills all blank cells in the selected range with 0.",
    code: `const { r1, r2, c1, c2 } = sheet.selection;
let n = 0;
for (let r = r1; r <= r2; r++) {
  for (let c = c1; c <= c2; c++) {
    if (!sheet.get(r, c).trim()) { sheet.set(r, c, 0); n++; }
  }
}
sheet.log("Đã điền số 0 vào " + n + " ô trống.");`,
  },

  // CALCULATE & FINANCE (7)
  {
    id: "calc-auto-sum",
    category: "calc",
    nameVi: "Thêm dòng Tổng cộng (=SUM) cuối bảng",
    nameEn: "Append Total Row (=SUM)",
    descVi: "Tự động chèn dòng Tổng cộng với công thức =SUM cho mọi cột số.",
    descEn: "Appends a bold Total row with =SUM formulas for numeric columns.",
    code: `const maxR = sheet.lastUsedRow();
const maxC = sheet.lastUsedCol();
const sumRow = maxR + 1;
sheet.set(sumRow, 0, "TỔNG CỘNG", { bold: true, bg: "#fef08a" });
let cols = 0;
for (let c = 1; c <= maxC; c++) {
  let hasNum = false;
  for (let r = 1; r <= maxR; r++) {
    if (Number.isFinite(sheet.getNum(r, c))) { hasNum = true; break; }
  }
  if (hasNum) {
    const L = sheet.colToLetter(c);
    sheet.set(sumRow, c, "=SUM(" + L + "2:" + L + (maxR + 1) + ")", { bold: true, align: "right", bg: "#fef08a", num_format: "currency_vnd" });
    cols++;
  }
}
sheet.log("Đã thêm dòng Tổng cộng tại dòng " + (sumRow + 1) + " cho " + cols + " cột.");`,
  },
  {
    id: "calc-vat-8",
    category: "calc",
    nameVi: "Thêm cột VAT 8% & Thành tiền sau thuế",
    nameEn: "Add 8% VAT & Grand Total Columns",
    descVi: "Dựa vào cột số tiền đang chọn, tự tạo 2 cột VAT 8% và Tổng sau thuế.",
    descEn: "Creates 8% VAT and Total columns next to the active numeric column.",
    code: `const c = sheet.activeCol;
const L = sheet.colToLetter(c);
const maxR = sheet.lastUsedRow();
const cVat = sheet.lastUsedCol() + 1;
const cTot = cVat + 1;
sheet.set(0, cVat, "VAT (8%)", { bold: true, align: "center", bg: "#dbeafe" });
sheet.set(0, cTot, "Sau thuế", { bold: true, align: "center", bg: "#dcfce7" });
for (let r = 1; r <= maxR; r++) {
  if (Number.isFinite(sheet.getNum(r, c))) {
    const row1 = r + 1;
    sheet.set(r, cVat, "=ROUND(" + L + row1 + "*0.08, 0)", { align: "right", num_format: "currency_vnd" });
    sheet.set(r, cTot, "=" + L + row1 + "+" + sheet.colToLetter(cVat) + row1, { bold: true, align: "right", num_format: "currency_vnd" });
  }
}
sheet.log("Đã tạo cột VAT 8% và Sau thuế.");`,
  },
  {
    id: "calc-vat-10",
    category: "calc",
    nameVi: "Thêm cột VAT 10% & Thành tiền sau thuế",
    nameEn: "Add 10% VAT & Grand Total Columns",
    descVi: "Tự tạo 2 cột VAT 10% và Tổng sau thuế từ cột đang chọn.",
    descEn: "Creates 10% VAT and Total columns next to the active column.",
    code: `const c = sheet.activeCol;
const L = sheet.colToLetter(c);
const maxR = sheet.lastUsedRow();
const cVat = sheet.lastUsedCol() + 1;
const cTot = cVat + 1;
sheet.set(0, cVat, "VAT (10%)", { bold: true, align: "center", bg: "#dbeafe" });
sheet.set(0, cTot, "Sau thuế", { bold: true, align: "center", bg: "#dcfce7" });
for (let r = 1; r <= maxR; r++) {
  if (Number.isFinite(sheet.getNum(r, c))) {
    const row1 = r + 1;
    sheet.set(r, cVat, "=ROUND(" + L + row1 + "*0.1, 0)", { align: "right", num_format: "currency_vnd" });
    sheet.set(r, cTot, "=" + L + row1 + "+" + sheet.colToLetter(cVat) + row1, { bold: true, align: "right", num_format: "currency_vnd" });
  }
}
sheet.log("Đã tạo cột VAT 10% và Sau thuế.");`,
  },
  {
    id: "calc-share-pct",
    category: "calc",
    nameVi: "Tính cột Tỷ trọng (%) từng dòng",
    nameEn: "Add Percentage Share (%) Column",
    descVi: "Tạo cột % tỷ trọng của từng dòng so với tổng cột đang chọn.",
    descEn: "Adds a column showing each row's percentage of the column total.",
    code: `const c = sheet.activeCol;
const L = sheet.colToLetter(c);
const maxR = sheet.lastUsedRow();
const outC = sheet.lastUsedCol() + 1;
sheet.set(0, outC, "Tỷ trọng (%)", { bold: true, align: "center", bg: "#ede9fe" });
for (let r = 1; r <= maxR; r++) {
  if (Number.isFinite(sheet.getNum(r, c)) && !sheet.get(r, c).toUpperCase().startsWith("=SUM")) {
    const row1 = r + 1;
    sheet.set(r, outC, "=IFERROR(" + L + row1 + "/SUM(" + L + "2:" + L + (maxR + 1) + "), 0)", { align: "right", num_format: "percent" });
  }
}
sheet.log("Đã thêm cột Tỷ trọng (%) ở cột " + sheet.colToLetter(outC));`,
  },
  {
    id: "calc-round-1000",
    category: "calc",
    nameVi: "Làm tròn hàng nghìn (VNĐ) vùng chọn",
    nameEn: "Round Selection to Nearest 1,000",
    descVi: "Làm tròn tất cả giá trị số trong vùng chọn đến hàng nghìn gần nhất.",
    descEn: "Rounds numeric values in selection to the nearest 1,000.",
    code: `const { r1, r2, c1, c2 } = sheet.selection;
let n = 0;
for (let r = r1; r <= r2; r++) {
  for (let c = c1; c <= c2; c++) {
    const v = sheet.getNum(r, c);
    if (Number.isFinite(v) && !sheet.get(r, c).startsWith("=")) {
      sheet.set(r, c, Math.round(v / 1000) * 1000);
      n++;
    }
  }
}
sheet.log("Đã làm tròn hàng nghìn cho " + n + " ô.");`,
  },
  {
    id: "calc-increase-10",
    category: "calc",
    nameVi: "Tăng 10% toàn bộ số trong vùng chọn",
    nameEn: "Increase Selection Numbers by 10%",
    descVi: "Nhân toàn bộ các ô số trong vùng chọn với 1.1 (tăng 10%).",
    descEn: "Multiplies numeric cells in selection by 1.1 (+10%).",
    code: `const { r1, r2, c1, c2 } = sheet.selection;
let n = 0;
for (let r = r1; r <= r2; r++) {
  for (let c = c1; c <= c2; c++) {
    const v = sheet.getNum(r, c);
    if (Number.isFinite(v) && !sheet.get(r, c).startsWith("=")) {
      sheet.set(r, c, Math.round(v * 1.1));
      n++;
    }
  }
}
sheet.log("Đã tăng 10% cho " + n + " ô.");`,
  },
  {
    id: "calc-rank",
    category: "calc",
    nameVi: "Thêm cột Xếp hạng (=RANK)",
    nameEn: "Add Rank Column (=RANK)",
    descVi: "Xếp hạng từ cao xuống thấp cho cột số đang chọn.",
    descEn: "Ranks rows descending based on the active column.",
    code: `const c = sheet.activeCol;
const L = sheet.colToLetter(c);
const maxR = sheet.lastUsedRow();
const outC = sheet.lastUsedCol() + 1;
sheet.set(0, outC, "Xếp hạng", { bold: true, align: "center", bg: "#fef3c7" });
for (let r = 1; r <= maxR; r++) {
  if (Number.isFinite(sheet.getNum(r, c))) {
    sheet.set(r, outC, "=RANK(" + L + (r + 1) + ", " + L + "2:" + L + (maxR + 1) + ", 0)", { align: "center", bold: true });
  }
}
sheet.log("Đã thêm cột Xếp hạng ở cột " + sheet.colToLetter(outC));`,
  },

  // VN BUSINESS TEMPLATES (5)
  {
    id: "tpl-payroll",
    category: "template",
    nameVi: "Tạo mẫu Bảng Lương Nhân Viên (BHXH/Thực lĩnh)",
    nameEn: "Generate Payroll Template (Insurance & Net)",
    descVi: "Khởi tạo bảng lương chuẩn VN gồm Lương CB, Phụ cấp, BHXH 10.5%, Thực lĩnh.",
    descEn: "Creates a Vietnamese payroll sheet with Base, Allowance, 10.5% Insurance & Net Pay.",
    code: `sheet.clearRange(0, 0, 20, 10);
const hdr = { bold: true, align: "center", bg: "#15803d", color: "#ffffff" };
const vnd = { align: "right", num_format: "currency_vnd" };
["STT","Họ và tên","Chức vụ","Lương cơ bản","Phụ cấp","BHXH (10.5%)","Thực lĩnh"].forEach((h, i) => sheet.set(0, i, h, hdr));
const rows = [
  [1, "Nguyễn Văn An", "Trưởng phòng", 18000000, 2500000],
  [2, "Trần Thị Bình", "Kế toán", 12000000, 1500000],
  [3, "Lê Minh Cường", "Kỹ sư", 15000000, 2000000],
];
rows.forEach((r, idx) => {
  const row = idx + 1;
  const r1 = row + 1;
  sheet.set(row, 0, r[0], { align: "center" });
  sheet.set(row, 1, r[1]);
  sheet.set(row, 2, r[2]);
  sheet.set(row, 3, r[3], vnd);
  sheet.set(row, 4, r[4], vnd);
  sheet.set(row, 5, "=ROUND(D" + r1 + "*0.105, 0)", vnd);
  sheet.set(row, 6, "=D" + r1 + "+E" + r1 + "-F" + r1, { ...vnd, bold: true, bg: "#dcfce7" });
});
sheet.set(4, 1, "TỔNG CỘNG", { bold: true, bg: "#fef08a" });
[3, 4, 5, 6].forEach(c => {
  const L = sheet.colToLetter(c);
  sheet.set(4, c, "=SUM(" + L + "2:" + L + "4)", { ...vnd, bold: true, bg: "#fef08a" });
});
sheet.setColWidth(1, 170); sheet.setColWidth(3, 130); sheet.setColWidth(6, 140);
sheet.log("Đã tạo mẫu Bảng Lương Nhân Viên.");`,
  },
  {
    id: "tpl-invoice",
    category: "template",
    nameVi: "Tạo mẫu Bảng Kê Hóa Đơn VAT",
    nameEn: "Generate VAT Invoice Table",
    descVi: "Mẫu bảng kê hàng hóa có Số lượng × Đơn giá, VAT 8% và Tổng cộng.",
    descEn: "Invoice table with Qty × Unit Price, 8% VAT, and Grand Total.",
    code: `sheet.clearRange(0, 0, 20, 10);
const hdr = { bold: true, align: "center", bg: "#1d4ed8", color: "#ffffff" };
const vnd = { align: "right", num_format: "currency_vnd" };
["STT","Tên hàng hóa / Dịch vụ","ĐVT","Số lượng","Đơn giá","Thành tiền","VAT 8%","Tổng thanh toán"].forEach((h, i) => sheet.set(0, i, h, hdr));
const items = [
  [1, "Giấy A4 Double A", "Ram", 10, 85000],
  [2, "Mực in Laser HP", "Hộp", 2, 650000],
  [3, "Dịch vụ bảo trì IT", "Gói", 1, 2500000],
];
items.forEach((it, idx) => {
  const row = idx + 1, r1 = row + 1;
  sheet.set(row, 0, it[0], { align: "center" });
  sheet.set(row, 1, it[1]);
  sheet.set(row, 2, it[2], { align: "center" });
  sheet.set(row, 3, it[3], { align: "right" });
  sheet.set(row, 4, it[4], vnd);
  sheet.set(row, 5, "=D" + r1 + "*E" + r1, vnd);
  sheet.set(row, 6, "=ROUND(F" + r1 + "*0.08, 0)", vnd);
  sheet.set(row, 7, "=F" + r1 + "+G" + r1, { ...vnd, bold: true });
});
sheet.set(4, 1, "TỔNG THANH TOÁN", { bold: true, bg: "#fef08a" });
[5, 6, 7].forEach(c => {
  const L = sheet.colToLetter(c);
  sheet.set(4, c, "=SUM(" + L + "2:" + L + "4)", { ...vnd, bold: true, bg: "#fef08a" });
});
sheet.setColWidth(1, 200); sheet.setColWidth(7, 145);
sheet.log("Đã tạo mẫu Bảng Kê Hóa Đơn VAT.");`,
  },
  {
    id: "tpl-inventory",
    category: "template",
    nameVi: "Tạo mẫu Quản Lý Kho (Nhập - Xuất - Tồn)",
    nameEn: "Generate Inventory (In - Out - Stock)",
    descVi: "Tự tính Tồn cuối kỳ và cảnh báo Cần nhập hàng khi tồn < 10.",
    descEn: "Tracks Opening, In, Out, Closing stock and Low Stock alerts.",
    code: `sheet.clearRange(0, 0, 20, 10);
const hdr = { bold: true, align: "center", bg: "#0f766e", color: "#ffffff" };
["Mã SP","Tên sản phẩm","Tồn đầu","Nhập kho","Xuất kho","Tồn cuối","Cảnh báo"].forEach((h, i) => sheet.set(0, i, h, hdr));
const items = [
  ["SP01", "Laptop Dell 15", 15, 10, 18],
  ["SP02", "Chuột Logitech", 40, 20, 25],
  ["SP03", "Bàn phím cơ", 12, 5, 14],
];
items.forEach((it, idx) => {
  const row = idx + 1, r1 = row + 1;
  sheet.set(row, 0, it[0], { align: "center" });
  sheet.set(row, 1, it[1]);
  sheet.set(row, 2, it[2], { align: "right" });
  sheet.set(row, 3, it[3], { align: "right" });
  sheet.set(row, 4, it[4], { align: "right" });
  sheet.set(row, 5, "=C" + r1 + "+D" + r1 + "-E" + r1, { align: "right", bold: true });
  sheet.set(row, 6, '=IF(F' + r1 + '<10,"Cần nhập thêm","Ổn định")', { align: "center" });
});
sheet.setColWidth(1, 170); sheet.setColWidth(6, 130);
sheet.log("Đã tạo mẫu Quản lý Nhập-Xuất-Tồn.");`,
  },
  {
    id: "tpl-cashbook",
    category: "template",
    nameVi: "Tạo mẫu Sổ Quỹ Thu - Chi Tiền Mặt",
    nameEn: "Generate Cashbook (Income & Expense)",
    descVi: "Theo dõi Thu, Chi và tự động tính Tồn quỹ lũy kế từng giao dịch.",
    descEn: "Tracks daily income, expenses, and running cash balance.",
    code: `sheet.clearRange(0, 0, 20, 10);
const hdr = { bold: true, align: "center", bg: "#b45309", color: "#ffffff" };
const vnd = { align: "right", num_format: "currency_vnd" };
["Ngày","Diễn giải","Thu","Chi","Tồn quỹ"].forEach((h, i) => sheet.set(0, i, h, hdr));
sheet.set(1, 0, "01/12/2026", { align: "center" });
sheet.set(1, 1, "Số dư đầu kỳ");
sheet.set(1, 2, 20000000, vnd);
sheet.set(1, 3, 0, vnd);
sheet.set(1, 4, "=C2-D2", { ...vnd, bold: true });
sheet.set(2, 0, "05/12/2026", { align: "center" });
sheet.set(2, 1, "Thu tiền khách hàng A");
sheet.set(2, 2, 12500000, vnd);
sheet.set(2, 3, 0, vnd);
sheet.set(2, 4, "=E2+C3-D3", { ...vnd, bold: true });
sheet.set(3, 0, "10/12/2026", { align: "center" });
sheet.set(3, 1, "Chi tiền văn phòng phẩm");
sheet.set(3, 2, 0, vnd);
sheet.set(3, 3, 1850000, vnd);
sheet.set(3, 4, "=E3+C4-D4", { ...vnd, bold: true });
sheet.setColWidth(1, 210); sheet.setColWidth(4, 140);
sheet.log("Đã tạo mẫu Sổ Quỹ Thu - Chi.");`,
  },
  {
    id: "tpl-loan",
    category: "template",
    nameVi: "Tạo mẫu Tính Lãi Vay Trả Góp (=PMT)",
    nameEn: "Generate Loan Payment Calculator (=PMT)",
    descVi: "Bảng tính tiền trả góp hàng tháng bằng hàm tài chính =PMT.",
    descEn: "Monthly loan installment calculator using =PMT.",
    code: `sheet.clearRange(0, 0, 15, 6);
const hdr = { bold: true, bg: "#4338ca", color: "#ffffff" };
const vnd = { align: "right", num_format: "currency_vnd" };
sheet.set(0, 0, "Thông số khoản vay", hdr);
sheet.set(0, 1, "Giá trị", { ...hdr, align: "right" });
sheet.set(1, 0, "Số tiền vay (VNĐ)"); sheet.set(1, 1, 500000000, vnd);
sheet.set(2, 0, "Lãi suất năm (%)"); sheet.set(2, 1, 0.085, { align: "right", num_format: "percent" });
sheet.set(3, 0, "Thời hạn (tháng)"); sheet.set(3, 1, 60, { align: "right" });
sheet.set(4, 0, "Trả góp hàng tháng", { bold: true, bg: "#fef08a" });
sheet.set(4, 1, "=ROUND(PMT(B3/12, B4, -B2), 0)", { ...vnd, bold: true, bg: "#fef08a" });
sheet.set(5, 0, "Tổng tiền phải trả", { bold: true });
sheet.set(5, 1, "=B5*B4", vnd);
sheet.set(6, 0, "Tổng tiền lãi", { bold: true, color: "#dc2626" });
sheet.set(6, 1, "=B6-B2", { ...vnd, color: "#dc2626" });
sheet.setColWidth(0, 200); sheet.setColWidth(1, 160);
sheet.log("Đã tạo bảng tính Lãi vay trả góp (=PMT).");`,
  },

  // UTILITIES (6)
  {
    id: "util-stt",
    category: "util",
    nameVi: "Đánh số thứ tự 1, 2, 3... (Cột đang chọn)",
    nameEn: "Auto-Number 1, 2, 3... (Active Column)",
    descVi: "Điền số thứ tự liên tiếp từ dòng 2 đến dòng cuối cùng có dữ liệu.",
    descEn: "Fills sequential numbers 1..N in the active column.",
    code: `const c = sheet.activeCol;
const maxR = Math.max(sheet.lastUsedRow(), 10);
sheet.set(0, c, "STT", { bold: true, align: "center" });
for (let r = 1; r <= maxR; r++) {
  sheet.set(r, c, r, { align: "center" });
}
sheet.log("Đã đánh STT từ 1 đến " + maxR);`,
  },
  {
    id: "util-dates-7",
    category: "util",
    nameVi: "Điền nhanh 7 ngày liên tiếp từ hôm nay",
    nameEn: "Fill Next 7 Consecutive Days",
    descVi: "Điền 7 ngày liên tiếp (dd/mm/yyyy) xuống dưới từ ô đang chọn.",
    descEn: "Fills 7 consecutive dates downwards from the active cell.",
    code: `const startR = sheet.activeRow;
const c = sheet.activeCol;
const now = new Date();
for (let i = 0; i < 7; i++) {
  const d = new Date(now.getTime() + i * 86400000);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  sheet.set(startR + i, c, dd + "/" + mm + "/" + d.getFullYear(), { align: "center" });
}
sheet.log("Đã điền 7 ngày liên tiếp.");`,
  },
  {
    id: "util-split-name",
    category: "util",
    nameVi: "Tách Họ và Tên thành 2 cột riêng",
    nameEn: "Split Full Name into Last & First Name",
    descVi: "Tách cột Họ tên đang chọn thành 2 cột mới: Họ đệm và Tên.",
    descEn: "Splits full names in active column into two new columns.",
    code: `const c = sheet.activeCol;
const maxR = sheet.lastUsedRow();
const cHo = sheet.lastUsedCol() + 1;
const cTen = cHo + 1;
sheet.set(0, cHo, "Họ và đệm", { bold: true, bg: "#e0f2fe" });
sheet.set(0, cTen, "Tên", { bold: true, bg: "#e0f2fe" });
let count = 0;
for (let r = 1; r <= maxR; r++) {
  const full = sheet.getDisplay(r, c).trim();
  if (!full) continue;
  const parts = full.split(/\\s+/);
  const ten = parts.pop() || "";
  const ho = parts.join(" ");
  sheet.set(r, cHo, ho);
  sheet.set(r, cTen, ten);
  count++;
}
sheet.log("Đã tách Họ & Tên cho " + count + " dòng.");`,
  },
  {
    id: "util-merge-2cols",
    category: "util",
    nameVi: "Gộp 2 cột kế tiếp thành 1 cột mới",
    nameEn: "Merge 2 Adjacent Columns",
    descVi: "Gộp cột đang chọn và cột bên phải thành 1 cột mới bằng dấu cách.",
    descEn: "Combines the active column and the column to its right.",
    code: `const c = sheet.activeCol;
const maxR = sheet.lastUsedRow();
const outC = sheet.lastUsedCol() + 1;
sheet.set(0, outC, "Cột gộp", { bold: true, bg: "#e0f2fe" });
for (let r = 1; r <= maxR; r++) {
  const a = sheet.getDisplay(r, c).trim();
  const b = sheet.getDisplay(r, c + 1).trim();
  if (a || b) sheet.set(r, outC, (a + " " + b).trim());
}
sheet.log("Đã gộp cột " + sheet.colToLetter(c) + " + " + sheet.colToLetter(c + 1) + " → " + sheet.colToLetter(outC));`,
  },
  {
    id: "util-reverse-rows",
    category: "util",
    nameVi: "Đảo ngược thứ tự các dòng dữ liệu",
    nameEn: "Reverse Data Rows Order",
    descVi: "Giữ nguyên dòng tiêu đề 1 và đảo ngược toàn bộ các dòng dữ liệu.",
    descEn: "Keeps row 1 header and reverses all data rows.",
    code: `const maxR = sheet.lastUsedRow();
const maxC = sheet.lastUsedCol();
const rows = [];
for (let r = 1; r <= maxR; r++) {
  const row = [];
  for (let c = 0; c <= maxC; c++) row.push(sheet.get(r, c));
  rows.push(row);
}
rows.reverse();
rows.forEach((row, idx) => {
  for (let c = 0; c <= maxC; c++) {
    if (row[c]) sheet.set(idx + 1, c, row[c]); else sheet.clear(idx + 1, c);
  }
});
sheet.log("Đã đảo ngược " + rows.length + " dòng dữ liệu.");`,
  },
  {
    id: "util-summary-log",
    category: "util",
    nameVi: "Thống kê nhanh toàn bảng (Log)",
    nameEn: "Quick Sheet Statistics (Log)",
    descVi: "Đếm số dòng, cột, tổng số ô số, tổng giá trị và số công thức.",
    descEn: "Logs row/col counts, numeric cells, sum, and formula count.",
    code: `const maxR = sheet.lastUsedRow();
const maxC = sheet.lastUsedCol();
let filled = 0, nums = 0, formulas = 0, sum = 0;
for (let r = 0; r <= maxR; r++) {
  for (let c = 0; c <= maxC; c++) {
    const raw = sheet.get(r, c);
    if (!raw) continue;
    filled++;
    if (raw.startsWith("=")) formulas++;
    const n = sheet.getNum(r, c);
    if (Number.isFinite(n)) { nums++; sum += n; }
  }
}
sheet.log("Vùng dữ liệu: " + (maxR + 1) + " dòng × " + (maxC + 1) + " cột");
sheet.log("Tổng ô có dữ liệu: " + filled + " | Công thức: " + formulas + " | Ô số: " + nums);
sheet.log("Tổng tất cả giá trị số: " + sum.toLocaleString("vi-VN"));`,
  },
];
