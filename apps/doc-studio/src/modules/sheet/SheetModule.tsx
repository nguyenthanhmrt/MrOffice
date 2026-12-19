import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ask, message, open, save } from "@tauri-apps/plugin-dialog";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDownAZ,
  ArrowUpZA,
  BarChart3,
  Bold,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Code2,
  Copy,
  Eye,
  FileDown,
  FilePlus2,
  FileText,
  Filter,
  FolderOpen,
  FunctionSquare,
  Hash,
  HelpCircle,
  History,
  Italic,
  LayoutTemplate,
  Menu,
  Pin,
  Plus,
  Presentation,
  Printer,
  Redo2,
  Save,
  Scissors,
  Search,
  Sparkles,
  Table2,
  Trash2,
  Underline,
  Undo2,
  WrapText,
  X,
} from "lucide-react";
import { useAppLang, useT } from "../../lib/i18n";
import {
  CellData,
  CellStyle,
  cellKey,
  colToLetter,
  createSampleWorkbook,
  parseSheetNumber,
  sheetApi,
  SheetData,
  WorkbookData,
} from "./sheetApi";
import { ChartModal } from "./ChartModal";
import { FORMULA_CATALOG, FORMULA_CATEGORIES, FormulaDoc, getFormulaParams } from "./formulaCatalog";
import { FormulaPickerModal } from "./FormulaPickerModal";
import { PivotModal } from "./PivotModal";
import { SheetAiPanel } from "./SheetAiPanel";
import { SheetMacroPanel } from "./SheetMacroPanel";
import { runSheetMacro } from "./sheetMacros";
import { SHEET_TEMPLATES, SheetTemplateItem } from "./sheetTemplates";
import { HelpModal, HelpTab } from "../../components/HelpModal";
import { loadUiTypography, saveUiTypography, UiTypography } from "../../lib/storage";

function colLetterToIdx(letters: string): number {
  let n = 0;
  for (const ch of letters.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

/** Auto-pick readable ink color when a cell has a custom background fill but no explicit text color (prevents white-on-yellow in Dark themes). */
function autoContrastForBg(bg?: string | null): string | undefined {
  if (!bg) return undefined;
  const m = bg.trim().match(/^#([0-9a-f]{6})$/i);
  if (!m) return undefined;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.55 ? "#0f172a" : "#f8fafc";
}

function transformFormulaCellRefs(
  formula: string,
  replacer: (cAbs: string, colStr: string, rAbs: string, rowStr: string) => string
): string {
  if (!formula.startsWith("=")) return formula;
  // Walk formula skipping quoted strings "..." and sheet prefixes ('Sheet 1'! or Sheet1!)
  let out = "";
  let i = 0;
  const n = formula.length;
  while (i < n) {
    const ch = formula[i];
    if (ch === '"') {
      let j = i + 1;
      while (j < n) {
        if (formula[j] === '"') {
          if (j + 1 < n && formula[j + 1] === '"') { j += 2; continue; }
          j++;
          break;
        }
        j++;
      }
      out += formula.slice(i, j);
      i = j;
      continue;
    }
    if (ch === "'") {
      let j = i + 1;
      while (j < n) {
        if (formula[j] === "'") {
          if (j + 1 < n && formula[j + 1] === "'") { j += 2; continue; }
          j++;
          break;
        }
        j++;
      }
      if (j < n && formula[j] === "!") {
        out += formula.slice(i, j + 1);
        i = j + 1;
        continue;
      }
    }
    const rest = formula.slice(i);
    // Preserve unquoted sheet prefix like Thang1! or Sheet_2! without shifting its digits
    const sheetPref = rest.match(/^([A-Za-z0-9_]+!)/);
    if (sheetPref) {
      out += sheetPref[1];
      i += sheetPref[1].length;
      continue;
    }
    const refM = rest.match(/^(\$?)([A-Z]{1,3})(\$?)(\d+)/);
    if (refM) {
      const prevCh = i > 0 ? formula[i - 1] : "";
      const afterIdx = i + refM[0].length;
      const nextCh = afterIdx < n ? formula[afterIdx] : "";
      if (!/[A-Za-z0-9_]/.test(prevCh) && !/[A-Za-z0-9_(]/.test(nextCh)) {
        out += replacer(refM[1], refM[2], refM[3], refM[4]);
        i = afterIdx;
        continue;
      }
    }
    out += ch;
    i++;
  }
  return out;
}

function shiftFormulaRefs(formula: string, dRow: number, dCol: number): string {
  return transformFormulaCellRefs(formula, (cAbs, colStr, rAbs, rowStr) => {
    const c = colLetterToIdx(colStr);
    const r = parseInt(rowStr, 10) - 1;
    const nextC = cAbs ? c : Math.max(0, c + dCol);
    const nextR = rAbs ? r : Math.max(0, r + dRow);
    return `${cAbs}${colToLetter(nextC)}${rAbs}${nextR + 1}`;
  });
}

function detectDateOrTimeInputFormat(raw: string): "date_vn" | "datetime_vn" | "time_vn" | "percent" | null {
  const t = raw.trim();
  if (!t || t.startsWith("=")) return null;
  if (/^-?\d+(?:[.,]\d+)?\s*%$/.test(t)) {
    return "percent";
  }
  if (
    /^\d{1,2}[/.-]\d{1,2}[/.-](\d{2}|\d{4})\s+\d{1,2}:\d{2}(:\d{2})?(\s*(am|pm))?$/i.test(t) ||
    /^\d{4}[/.-]\d{1,2}[/.-]\d{1,2}[ T]\d{1,2}:\d{2}(:\d{2})?$/i.test(t)
  ) {
    return "datetime_vn";
  }
  if (
    /^\d{1,2}[/.-]\d{1,2}[/.-](\d{2}|\d{4})$/.test(t) ||
    /^\d{4}[/.-]\d{1,2}[/.-]\d{1,2}$/.test(t)
  ) {
    return "date_vn";
  }
  if (/^\d{1,2}:\d{2}(:\d{2})?(\s*(am|pm))?$/i.test(t)) {
    return "time_vn";
  }
  return null;
}

function shiftFormulaRefsAt(formula: string, axis: "row" | "col", threshold: number, delta: number): string {
  return transformFormulaCellRefs(formula, (cAbs, colStr, rAbs, rowStr) => {
    let c = colLetterToIdx(colStr);
    let r = parseInt(rowStr, 10) - 1;
    if (axis === "row" && r >= threshold) r = Math.max(0, r + delta);
    if (axis === "col" && c >= threshold) c = Math.max(0, c + delta);
    return `${cAbs}${colToLetter(c)}${rAbs}${r + 1}`;
  });
}

function shiftMergesAt(merges: string[] | undefined, axis: "row" | "col", threshold: number, delta: number): string[] {
  if (!merges || merges.length === 0) return [];
  const out: string[] = [];
  for (const ref of merges) {
    const m = ref.match(/^([A-Z]+)(\d+):([A-Z]+)(\d+)$/i);
    if (!m) continue;
    let c1 = colLetterToIdx(m[1]), r1 = parseInt(m[2], 10) - 1;
    let c2 = colLetterToIdx(m[3]), r2 = parseInt(m[4], 10) - 1;
    if (delta < 0) {
      if (axis === "row") {
        if (r1 === threshold && r2 === threshold) continue;
        if (r1 > threshold) r1 += delta;
        if (r2 >= threshold) r2 = Math.max(r1, r2 + delta);
      } else {
        if (c1 === threshold && c2 === threshold) continue;
        if (c1 > threshold) c1 += delta;
        if (c2 >= threshold) c2 = Math.max(c1, c2 + delta);
      }
    } else {
      if (axis === "row") {
        if (r1 >= threshold) r1 += delta;
        if (r2 >= threshold) r2 += delta;
      } else {
        if (c1 >= threshold) c1 += delta;
        if (c2 >= threshold) c2 += delta;
      }
    }
    if (r2 > r1 || c2 > c1) out.push(`${cellKey(r1, c1)}:${cellKey(r2, c2)}`);
  }
  return out;
}

function parseVnDateStr(s: string): Date | null {
  const t = s.trim().split(/[ T]/)[0] ?? "";
  let m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/);
  if (m) {
    const d = parseInt(m[1], 10);
    const mo = parseInt(m[2], 10);
    let y = parseInt(m[3], 10);
    if (m[3].length === 2) y += y <= 69 ? 2000 : 1900;
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31 && y >= 1900 && y <= 2999) {
      const dt = new Date(Date.UTC(y, mo - 1, d));
      if (dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d) return dt;
    }
  }
  m = t.match(/^(\d{4})[/.-](\d{1,2})[/.-](\d{1,2})$/);
  if (m) {
    const y = parseInt(m[1], 10);
    const mo = parseInt(m[2], 10);
    const d = parseInt(m[3], 10);
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31 && y >= 1900 && y <= 2999) {
      const dt = new Date(Date.UTC(y, mo - 1, d));
      if (dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d) return dt;
    }
  }
  return null;
}

function formatVnDateObj(dt: Date): string {
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const yyyy = dt.getUTCFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

/** Smart Office-style Auto-Fill value generator (formulas, dates, 2-cell series, STT numbers, text+number suffixes). */
function computeSmartFillValue(
  srcSeries: string[],
  stepIndex: number, // 1, 2, 3... past the end of srcSeries
  dRow: number,
  dCol: number,
  copyOnly: boolean
): string {
  const n = srcSeries.length;
  if (n === 0) return "";
  const baseIdx = (stepIndex - 1) % n;
  const baseRaw = srcSeries[baseIdx] ?? "";

  // Formulas always shift relative references
  if (baseRaw.startsWith("=")) {
    return shiftFormulaRefs(baseRaw, dRow, dCol);
  }
  if (copyOnly) return baseRaw;

  // Date series (dd/mm/yyyy): multi-cell step or single-cell +1 day
  const parsedDates = srcSeries.map(parseVnDateStr);
  if (parsedDates.every((d): d is Date => d !== null)) {
    const lastDate = parsedDates[n - 1];
    const dayStep =
      n >= 2
        ? Math.round((parsedDates[n - 1].getTime() - parsedDates[n - 2].getTime()) / 86400000)
        : 1;
    const nextDate = new Date(lastDate.getTime() + dayStep * stepIndex * 86400000);
    return formatVnDateObj(nextDate);
  }

  // Multi-cell numeric series (e.g. 1, 2 -> 3, 4; 10, 20 -> 30, 40; 01, 02 -> 03, 04)
  if (n >= 2) {
    const nums = srcSeries.map((s) => (s.trim() !== "" && /^-?\d+(\.\d+)?$/.test(s.trim()) ? Number(s.trim()) : NaN));
    if (nums.every((v) => Number.isFinite(v))) {
      const step = nums[n - 1] - nums[n - 2];
      const nextVal = nums[n - 1] + step * stepIndex;
      const lastTrim = srcSeries[n - 1].trim();
      if (/^0\d+$/.test(lastTrim) && Number.isInteger(nextVal) && nextVal >= 0) {
        return String(nextVal).padStart(lastTrim.length, "0");
      }
      return Number.isInteger(nextVal) ? String(nextVal) : String(Number(nextVal.toFixed(4)));
    }
  }

  // Single numeric cell (e.g. 1 -> 2, 3, 4... or 01 -> 02, 03...)
  const trimmed = baseRaw.trim();
  if (trimmed !== "" && /^-?\d+(\.\d+)?$/.test(trimmed)) {
    const num = Number(trimmed);
    const nextVal = num + stepIndex;
    if (/^0\d+$/.test(trimmed) && Number.isInteger(nextVal) && nextVal >= 0) {
      return String(nextVal).padStart(trimmed.length, "0");
    }
    return Number.isInteger(nextVal) ? String(nextVal) : String(Number(nextVal.toFixed(4)));
  }

  // Text with trailing number (e.g. "SP01" -> "SP02", "Tháng 1" -> "Tháng 2", "NV-001" -> "NV-002")
  const suffixM = trimmed.match(/^(.*?)(\d+)$/);
  if (suffixM) {
    const prefix = suffixM[1];
    const numStr = suffixM[2];
    const nextNum = parseInt(numStr, 10) + stepIndex;
    const padded = numStr.startsWith("0") ? String(nextNum).padStart(numStr.length, "0") : String(nextNum);
    return `${prefix}${padded}`;
  }

  return baseRaw;
}

function autoCloseFormulaParens(raw: string): string {
  if (!raw.startsWith("=")) return raw;
  let openCount = 0;
  let closeCount = 0;
  let inQuotes = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === '"') inQuotes = !inQuotes;
    if (inQuotes) continue;
    if (ch === "(") openCount++;
    else if (ch === ")") closeCount++;
  }
  return openCount > closeCount ? `${raw}${")".repeat(openCount - closeCount)}` : raw;
}

const EXCEL_REF_COLORS = ["#2563eb", "#dc2626", "#9333ea", "#16a34a", "#ea580c", "#0891b2"];

interface FormulaHighlight {
  r1: number;
  r2: number;
  c1: number;
  c2: number;
  color: string;
  isActivePick: boolean;
  label: string;
}

function parseFormulaHighlights(
  formula: string,
  viewingSheetName: string,
  isViewingOriginSheet: boolean,
  activeToken: { start: number; end: number } | null
): FormulaHighlight[] {
  if (!formula.startsWith("=")) return [];
  const results: FormulaHighlight[] = [];
  // Strip quoted strings while keeping character indices intact
  let masked = "";
  let inQuotes = false;
  for (let i = 0; i < formula.length; i++) {
    const ch = formula[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
      masked += " ";
    } else {
      masked += inQuotes ? " " : ch;
    }
  }
  const re = /(?:(?:'([^']+)'|([A-Za-z0-9_]+))!)?\$?([A-Za-z]{1,3})\$?(\d+)(?::\$?([A-Za-z]{1,3})\$?(\d+))?/g;
  let m: RegExpExecArray | null;
  let colorIdx = 0;
  while ((m = re.exec(masked)) !== null) {
    const [full, refQuotedSheet, refPlainSheet, c1Str, r1Str, c2Str, r2Str] = m;
    const refSheet = refQuotedSheet || refPlainSheet;
    // Skip if preceded/followed by identifier char (e.g. inside a function name like LOG10)
    const beforeCh = m.index > 0 ? masked[m.index - 1] : "";
    const afterCh = m.index + full.length < masked.length ? masked[m.index + full.length] : "";
    if (/[A-Za-z0-9_]/.test(beforeCh) || /[A-Za-z0-9_(]/.test(afterCh)) continue;

    const belongsToView = refSheet
      ? refSheet.toLowerCase() === viewingSheetName.toLowerCase()
      : isViewingOriginSheet;
    const color = EXCEL_REF_COLORS[colorIdx % EXCEL_REF_COLORS.length];
    colorIdx++;
    if (!belongsToView) continue;

    const ra = parseInt(r1Str, 10) - 1;
    const ca = colLetterToIdx(c1Str);
    const rb = r2Str ? parseInt(r2Str, 10) - 1 : ra;
    const cb = c2Str ? colLetterToIdx(c2Str) : ca;
    if (ra < 0 || ca < 0 || rb < 0 || cb < 0) continue;

    const isActivePick = Boolean(
      activeToken && m.index >= activeToken.start && m.index + full.length <= activeToken.end
    );
    results.push({
      r1: Math.min(ra, rb),
      r2: Math.max(ra, rb),
      c1: Math.min(ca, cb),
      c2: Math.max(ca, cb),
      color,
      isActivePick,
      label: full,
    });
  }
  return results;
}

function toggleF4AbsoluteAtCursor(value: string, cursorPos: number): { nextValue: string; nextCursor: number } | null {
  if (!value.startsWith("=")) return null;
  const before = value.slice(0, cursorPos);
  const m = before.match(/(\$?)([A-Za-z]{1,3})(\$?)(\d+)$/);
  if (!m || m.index === undefined) return null;
  const [full, cAbs, colStr, rAbs, rowStr] = m;
  let nextRef: string;
  if (!cAbs && !rAbs) nextRef = `$${colStr}$${rowStr}`;
  else if (cAbs && rAbs) nextRef = `${colStr}$${rowStr}`;
  else if (!cAbs && rAbs) nextRef = `$${colStr}${rowStr}`;
  else nextRef = `${colStr}${rowStr}`;
  const start = m.index;
  const nextValue = `${value.slice(0, start)}${nextRef}${value.slice(start + full.length)}`;
  return { nextValue, nextCursor: start + nextRef.length };
}

interface SheetModuleProps {
  active: boolean;
  externalFilePath: string | null;
  onExternalFileConsumed: () => void;
  onDirtyChange: (dirty: boolean) => void;
  onRecordRecent: (path: string) => void;
  onSendTableToWord?: (htmlTable: string) => void;
  onSendTableToSlide?: (title: string, rows: string[][]) => void;
}

export function SheetModule({
  active,
  externalFilePath,
  onExternalFileConsumed,
  onDirtyChange,
  onRecordRecent,
  onSendTableToWord,
  onSendTableToSlide,
}: SheetModuleProps) {
  const [lang] = useAppLang();
  const t = useT();
  const locale = lang === "en" ? "en-US" : "vi-VN";

  const [wb, setWb] = useState<WorkbookData>(() => {
    try {
      const saved = localStorage.getItem("mroffice_sheet_autosave_v3");
      if (saved) return JSON.parse(saved);
    } catch {}
    return createSampleWorkbook();
  });
  const [sheetIdx, setSheetIdx] = useState(0);
  const [dirty, setDirty] = useState(false);

  const [activePos, setActivePos] = useState<{ r: number; c: number }>({ r: 0, c: 0 });
  const [selEnd, setSelEnd] = useState<{ r: number; c: number }>({ r: 0, c: 0 });
  const [draggingSel, setDraggingSel] = useState(false);
  const headerDragRef = useRef<{ kind: "col" | "row"; start: number } | null>(null);
  const hoverRafRef = useRef<number | null>(null);
  const pendingHoverPosRef = useRef<{ r: number; c: number } | null>(null);
  const [editing, setEditing] = useState(false);
  const [editValue, setEditValue] = useState("");
  const [acIdx, setAcIdx] = useState(0);
  const [activeRefToken, setActiveRefToken] = useState<{ start: number; end: number } | null>(null);
  const formulaInputRef = useRef<HTMLInputElement | null>(null);
  const cellInputRef = useRef<HTMLInputElement | null>(null);
  const lastEditorRef = useRef<"formula" | "cell">("cell");
  const suppressBlurRef = useRef(false);
  const formulaOriginRef = useRef<{ sheetIdx: number; r: number; c: number } | null>(null);
  const formulaPickAnchorRef = useRef<{ r: number; c: number; sheetPrefix: string } | null>(null);
  const formulaRefTokenRef = useRef<{ start: number; end: number } | null>(null);
  const editValueRef = useRef("");
  editValueRef.current = editValue;

  // Row virtualization for silky 60 FPS scrolling on large 500–5,000+ row spreadsheets
  const gridScrollerRef = useRef<HTMLDivElement | null>(null);
  const scrollRafRef = useRef<number | null>(null);
  const [virtWindow, setVirtWindow] = useState<{ scrollTop: number; height: number }>({ scrollTop: 0, height: 720 });

  const handleGridScroll = useCallback(() => {
    if (scrollRafRef.current !== null) return;
    scrollRafRef.current = window.requestAnimationFrame(() => {
      scrollRafRef.current = null;
      const el = gridScrollerRef.current;
      if (!el) return;
      setVirtWindow((prev) =>
        Math.abs(prev.scrollTop - el.scrollTop) > 18 || Math.abs(prev.height - el.clientHeight) > 20
          ? { scrollTop: el.scrollTop, height: el.clientHeight || 720 }
          : prev
      );
    });
  }, []);
  const [filterText, setFilterText] = useState("");
  const [showFilter, setShowFilter] = useState(false);
  const [chartOpen, setChartOpen] = useState(false);
  const [pivotOpen, setPivotOpen] = useState(false);
  const [formulaModalOpen, setFormulaModalOpen] = useState(false);
  const [macroOpen, setMacroOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [dataBars, setDataBars] = useState(false);
  const [undoStack, setUndoStack] = useState<WorkbookData[]>([]);
  const [redoStack, setRedoStack] = useState<WorkbookData[]>([]);
  const [editHistory, setEditHistory] = useState<Array<{ id: string; time: string; label: string; wb: WorkbookData }>>([]);
  const [editMenuOpen, setEditMenuOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [clipGrid, setClipGrid] = useState<Array<Array<{ raw: string; display: string; style: CellStyle }>> | null>(null);
  const [clipOrigin, setClipOrigin] = useState<{ r: number; c: number }>({ r: 0, c: 0 });
  const [clipBounds, setClipBounds] = useState<{ r1: number; r2: number; c1: number; c2: number } | null>(null);
  const [fillDrag, setFillDrag] = useState<{
    srcR1: number; srcR2: number; srcC1: number; srcC2: number;
    curR: number; curC: number; copyOnly: boolean;
  } | null>(null);
  const fillDragRef = useRef(fillDrag);
  fillDragRef.current = fillDrag;
  const [sttMenuOpen, setSttMenuOpen] = useState(false);
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; r: number; c: number } | null>(null);
  const [findOpen, setFindOpen] = useState(false);
  const [replaceOpen, setReplaceOpen] = useState(false);
  const [findQuery, setFindQuery] = useState("");
  const [replaceQuery, setReplaceQuery] = useState("");
  const [findIdx, setFindIdx] = useState(0);
  const [undoSnapshot, setUndoSnapshot] = useState<SheetData | null>(null);
  const [isPrinting, setIsPrinting] = useState(false);
  const [ribbonTab, setRibbonTab] = useState<"home" | "formulas" | "data" | "templates" | "view" | "scripts" | "help">("home");
  const [ribbonCollapsed, setRibbonCollapsed] = useState(false);
  const [fileMenuOpen, setFileMenuOpen] = useState(false);
  const [showFormulas, setShowFormulas] = useState(false);
  const [showGridlines, setShowGridlines] = useState(true);
  const [highlightNegRed, setHighlightNegRed] = useState(true);
  const [highlightDuplicates, setHighlightDuplicates] = useState(false);
  const [sheetZoom, setSheetZoom] = useState(100);
  const [helpOpen, setHelpOpen] = useState(false);
  const [helpTab, setHelpTab] = useState<HelpTab>("guide");
  const [hoveredFn, setHoveredFn] = useState<{ doc: FormulaDoc; x: number; y: number } | null>(null);
  const [uiTypo, setUiTypo] = useState<UiTypography>(() => loadUiTypography());

  const formulaDocByName = useMemo(() => {
    const map = new Map<string, FormulaDoc>();
    for (const f of FORMULA_CATALOG) map.set(f.name.toUpperCase(), f);
    return map;
  }, []);

  const showFnTip = useCallback(
    (fnName: string, el: HTMLElement) => {
      const doc = formulaDocByName.get(fnName.toUpperCase());
      if (!doc) return;
      const rect = el.getBoundingClientRect();
      setHoveredFn({
        doc,
        x: Math.max(10, Math.min(rect.left, window.innerWidth - 350)),
        y: Math.min(rect.bottom + 8, window.innerHeight - 150),
      });
    },
    [formulaDocByName]
  );
  const [statusMsg, setStatusMsg] = useState(() =>
    lang === "en" ? `Ready — ${FORMULA_CATALOG.length} Formula Functions` : `Sẵn sàng — ${FORMULA_CATALOG.length} hàm tính toán`
  );

  const adjustMenuFontSize = useCallback((delta: number) => {
    setUiTypo((prev) => {
      const next: UiTypography = { ...prev, fontSizePx: Math.max(11, Math.min(18, +(prev.fontSizePx + delta).toFixed(1))) };
      saveUiTypography(next);
      return next;
    });
  }, []);

  useEffect(() => {
    const onBefore = () => setIsPrinting(true);
    const onAfter = () => setIsPrinting(false);
    window.addEventListener("beforeprint", onBefore);
    window.addEventListener("afterprint", onAfter);
    return () => {
      window.removeEventListener("beforeprint", onBefore);
      window.removeEventListener("afterprint", onAfter);
    };
  }, []);

  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

  // Crash recovery auto-save in browser idle time (never stutters typing)
  useEffect(() => {
    if (!dirty) return;
    const id = window.setTimeout(() => {
      const saveNow = () => {
        try { localStorage.setItem("mroffice_sheet_autosave_v3", JSON.stringify(wb)); } catch {}
      };
      const ric = (window as unknown as { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback;
      if (ric) ric(saveNow);
      else saveNow();
    }, 3500);
    return () => window.clearTimeout(id);
  }, [wb, dirty]);

  const sheet: SheetData = wb.sheets[sheetIdx] ?? wb.sheets[0];
  const activeKey = cellKey(activePos.r, activePos.c);
  const activeCell = sheet.cells[activeKey];

  const openWorkbookFromPath = useCallback(
    async (filePath: string) => {
      try {
        const loaded = await sheetApi.open(filePath);
        setWb(loaded);
        setSheetIdx(0);
        setDirty(false);
        setUndoStack([]);
        setRedoStack([]);
        onRecordRecent(filePath);
        setStatusMsg(t(`Đã mở: ${loaded.title}`, `Opened: ${loaded.title}`));
      } catch (err) {
        await message(String(err), { title: t("Lỗi mở bảng tính", "Failed to Open Spreadsheet"), kind: "error" });
      }
    },
    [onRecordRecent, t]
  );

  useEffect(() => {
    if (externalFilePath) {
      openWorkbookFromPath(externalFilePath).finally(() => onExternalFileConsumed());
    }
  }, [externalFilePath, openWorkbookFromPath, onExternalFileConsumed]);

  const updateCurrentSheet = useCallback(
    async (mutator: (s: SheetData) => SheetData, recalc = true) => {
      const prevWb: WorkbookData = structuredClone(wb);
      setUndoStack((st) => [...st.slice(-29), prevWb]);
      setRedoStack([]);
      setEditHistory((h) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          time: new Date().toLocaleTimeString(locale),
          label: `${sheet.name} (${activeKey})`,
          wb: prevWb,
        },
        ...h.slice(0, 24),
      ]);

      const nextSheet = mutator({
        ...sheet,
        cells: { ...sheet.cells },
        col_widths: { ...sheet.col_widths },
      });
      let nextWb: WorkbookData = {
        ...wb,
        sheets: wb.sheets.map((s, idx) => (idx === sheetIdx ? nextSheet : s)),
      };
      if (recalc) {
        try {
          nextWb = await sheetApi.recalcWorkbook(nextWb);
        } catch {
          try {
            const single = await sheetApi.recalc(nextSheet);
            nextWb = { ...nextWb, sheets: nextWb.sheets.map((s, idx) => (idx === sheetIdx ? single : s)) };
          } catch {}
        }
      }
      setWb(nextWb);
      setDirty(true);
    },
    [wb, sheet, sheetIdx]
  );

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const last = undoStack[undoStack.length - 1];
    setUndoStack((st) => st.slice(0, -1));
    setRedoStack((r) => [...r.slice(-29), wb]);
    setWb(last);
    setDirty(true);
    setStatusMsg(t("Đã hoàn tác (Ctrl+Z)", "Undid (Ctrl+Z)"));
  }, [undoStack, wb, t]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((st) => st.slice(0, -1));
    setUndoStack((u) => [...u.slice(-29), wb]);
    setWb(next);
    setDirty(true);
    setStatusMsg(t("Đã làm lại (Ctrl+Y)", "Redid (Ctrl+Y)"));
  }, [redoStack, wb, t]);

  const commitCellValueOnSheet = useCallback(
    async (targetSheetIdx: number, r: number, c: number, raw: string) => {
      const k = cellKey(r, c);
      const prevWb: WorkbookData = structuredClone(wb);
      setUndoStack((st) => [...st.slice(-29), prevWb]);
      setRedoStack([]);
      setEditHistory((h) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          time: new Date().toLocaleTimeString(locale),
          label: `${(wb.sheets[targetSheetIdx] ?? wb.sheets[0]).name}!${k} = ${raw.slice(0, 24) || "(trống)"}`,
          wb: prevWb,
        },
        ...h.slice(0, 24),
      ]);

      const targetSheet = wb.sheets[targetSheetIdx] ?? wb.sheets[0];
      const nextCells = { ...targetSheet.cells };
      const prev = nextCells[k] ?? { raw: "", display: "", style: { bold: false, italic: false } };
      if (!raw && !prev.style.bg && !prev.style.bold && !prev.style.italic && !prev.style.num_format) {
        delete nextCells[k];
      } else {
        let nextStyle = prev.style;
        if (!nextStyle.num_format || nextStyle.num_format === "general") {
          const detected = detectDateOrTimeInputFormat(raw);
          if (detected) {
            nextStyle = {
              ...nextStyle,
              num_format: detected,
              align: nextStyle.align ?? (detected === "percent" ? "right" : "center"),
            };
          }
        }
        nextCells[k] = { ...prev, raw, display: raw, style: nextStyle };
      }
      const updatedSheet: SheetData = { ...targetSheet, cells: nextCells };
      let nextWb: WorkbookData = {
        ...wb,
        sheets: wb.sheets.map((s, idx) => (idx === targetSheetIdx ? updatedSheet : s)),
      };
      try {
        nextWb = await sheetApi.recalcWorkbook(nextWb);
      } catch {
        try {
          const single = await sheetApi.recalc(updatedSheet);
          nextWb = { ...nextWb, sheets: nextWb.sheets.map((s, idx) => (idx === targetSheetIdx ? single : s)) };
        } catch {}
      }
      setWb(nextWb);
      setDirty(true);
    },
    [wb]
  );

  const commitCellValue = useCallback(
    async (r: number, c: number, raw: string) => {
      await commitCellValueOnSheet(sheetIdx, r, c, raw);
    },
    [commitCellValueOnSheet, sheetIdx]
  );

  const focusActiveEditor = useCallback((cursorPos?: number) => {
    window.requestAnimationFrame(() => {
      const target =
        lastEditorRef.current === "formula"
          ? formulaInputRef.current ?? cellInputRef.current
          : cellInputRef.current ?? formulaInputRef.current;
      if (!target) return;
      target.focus();
      const pos = cursorPos ?? target.value.length;
      try {
        target.setSelectionRange(pos, pos);
      } catch {}
    });
  }, []);

  const getActiveCursorPos = useCallback(() => {
    const activeEl =
      document.activeElement === formulaInputRef.current
        ? formulaInputRef.current
        : document.activeElement === cellInputRef.current
          ? cellInputRef.current
          : lastEditorRef.current === "formula"
            ? formulaInputRef.current
            : cellInputRef.current;
    if (activeEl && typeof activeEl.selectionStart === "number") {
      return activeEl.selectionStart;
    }
    return editValueRef.current.length;
  }, []);

  const startEditing = useCallback(
    (r: number, c: number, initialVal: string, source: "formula" | "cell") => {
      formulaOriginRef.current = { sheetIdx, r, c };
      formulaPickAnchorRef.current = null;
      formulaRefTokenRef.current = null;
      setActiveRefToken(null);
      lastEditorRef.current = source;
      setActivePos({ r, c });
      setSelEnd({ r, c });
      setEditValue(initialVal);
      setEditing(true);
      focusActiveEditor(initialVal.length);
    },
    [sheetIdx, focusActiveEditor]
  );

  const finishEditing = useCallback(
    (commit: boolean, moveDown = false) => {
      const origin = formulaOriginRef.current ?? { sheetIdx, r: activePos.r, c: activePos.c };
      const rawToCommit = autoCloseFormulaParens(editValueRef.current);
      formulaPickAnchorRef.current = null;
      formulaRefTokenRef.current = null;
      suppressBlurRef.current = false;
      setActiveRefToken(null);
      setEditing(false);
      formulaOriginRef.current = null;

      if (origin.sheetIdx !== sheetIdx) {
        setSheetIdx(origin.sheetIdx);
      }
      if (commit) {
        commitCellValueOnSheet(origin.sheetIdx, origin.r, origin.c, rawToCommit);
      }
      if (moveDown) {
        const originSheet = wb.sheets[origin.sheetIdx] ?? sheet;
        const next = { r: Math.min(originSheet.rows - 1, origin.r + 1), c: origin.c };
        setActivePos(next);
        setSelEnd(next);
      } else {
        setActivePos({ r: origin.r, c: origin.c });
        setSelEnd({ r: origin.r, c: origin.c });
      }
    },
    [sheetIdx, activePos, wb.sheets, sheet, commitCellValueOnSheet]
  );

  const applyStyleToSelection = async (patch: Partial<CellStyle>) => {
    const r1 = Math.min(activePos.r, selEnd.r);
    const r2 = Math.max(activePos.r, selEnd.r);
    const c1 = Math.min(activePos.c, selEnd.c);
    const c2 = Math.max(activePos.c, selEnd.c);
    await updateCurrentSheet((s) => {
      if (r2 - r1 > 100) {
        // Fast whole-column / whole-sheet styling: style all existing cells in range + top working rows
        let maxUsedRow = 0;
        for (const k of Object.keys(s.cells)) {
          const m = k.match(/^([A-Z]+)(\d+)$/);
          if (!m) continue;
          const cc = colLetterToIdx(m[1]);
          const rr = parseInt(m[2], 10) - 1;
          if (rr >= r1 && rr <= r2 && cc >= c1 && cc <= c2) {
            if (rr > maxUsedRow) maxUsedRow = rr;
            const prev = s.cells[k];
            s.cells[k] = { ...prev, style: { ...prev.style, ...patch } };
          }
        }
        const fillLimit = Math.min(r2, Math.max(maxUsedRow + 25, 80));
        for (let r = r1; r <= fillLimit; r++) {
          for (let c = c1; c <= c2; c++) {
            const k = cellKey(r, c);
            const prev: CellData = s.cells[k] ?? { raw: "", display: "", style: { bold: false, italic: false } };
            s.cells[k] = { ...prev, style: { ...prev.style, ...patch } };
          }
        }
      } else {
        for (let r = r1; r <= r2; r++) {
          for (let c = c1; c <= c2; c++) {
            const k = cellKey(r, c);
            const prev: CellData = s.cells[k] ?? { raw: "", display: "", style: { bold: false, italic: false } };
            s.cells[k] = { ...prev, style: { ...prev.style, ...patch } };
          }
        }
      }
      return s;
    });
  };

  const handleCopySelection = useCallback(() => {
    const r1 = Math.min(activePos.r, selEnd.r);
    const r2 = Math.max(activePos.r, selEnd.r);
    const c1 = Math.min(activePos.c, selEnd.c);
    const c2 = Math.max(activePos.c, selEnd.c);
    const grid: Array<Array<{ raw: string; display: string; style: CellStyle }>> = [];
    const tsvLines: string[] = [];
    for (let r = r1; r <= r2; r++) {
      const row: Array<{ raw: string; display: string; style: CellStyle }> = [];
      const tsvRow: string[] = [];
      for (let c = c1; c <= c2; c++) {
        const cell = sheet.cells[cellKey(r, c)];
        row.push({
          raw: cell?.raw ?? "",
          display: cell?.display ?? "",
          style: cell?.style ? { ...cell.style } : { bold: false, italic: false },
        });
        tsvRow.push(cell?.display ?? "");
      }
      grid.push(row);
      tsvLines.push(tsvRow.join("\t"));
    }
    setClipGrid(grid);
    setClipOrigin({ r: r1, c: c1 });
    setClipBounds({ r1, r2, c1, c2 });
    navigator.clipboard?.writeText(tsvLines.join("\n")).catch(() => {});
    setStatusMsg(t(`Đã sao chép ${grid.length}×${grid[0]?.length ?? 1} ô (Ctrl+V để dán công thức)`, `Copied ${grid.length}×${grid[0]?.length ?? 1} cells (Ctrl+V to paste)`));
  }, [activePos, selEnd, sheet.cells, t]);

  const handlePasteSelection = useCallback(async () => {
    const dstR1 = Math.min(activePos.r, selEnd.r);
    const dstR2 = Math.max(activePos.r, selEnd.r);
    const dstC1 = Math.min(activePos.c, selEnd.c);
    const dstC2 = Math.max(activePos.c, selEnd.c);

    if (!clipGrid) {
      // Fallback: paste TSV/text from OS clipboard (from browser or external spreadsheet)
      try {
        const text = await navigator.clipboard?.readText();
        if (!text) return;
        const lines = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
        if (lines.length > 1 && lines[lines.length - 1] === "") lines.pop();
        await updateCurrentSheet((s) => {
          lines.forEach((line, ri) => {
            line.split("\t").forEach((val, ci) => {
              const r = dstR1 + ri;
              const c = dstC1 + ci;
              if (r >= s.rows) s.rows = r + 10;
              if (c >= s.cols) s.cols = c + 4;
              const detected = detectDateOrTimeInputFormat(val);
              const style: CellStyle = detected
                ? { bold: false, italic: false, num_format: detected, align: "center" }
                : { bold: false, italic: false };
              s.cells[cellKey(r, c)] = { raw: val, display: val, style };
            });
          });
          return s;
        }, true);
        setStatusMsg(t(`Đã dán ${lines.length} dòng từ Clipboard hệ thống`, `Pasted ${lines.length} row(s) from system clipboard`));
      } catch {}
      return;
    }

    // Excel behavior: copying 1 single cell and pasting into a multi-cell range fills every cell in the range!
    const isSingleToRange =
      clipGrid.length === 1 && clipGrid[0].length === 1 && (dstR2 > dstR1 || dstC2 > dstC1);

    await updateCurrentSheet((s) => {
      if (isSingleToRange) {
        const srcCell = clipGrid[0][0];
        for (let r = dstR1; r <= dstR2; r++) {
          for (let c = dstC1; c <= dstC2; c++) {
            if (r >= s.rows) s.rows = r + 10;
            if (c >= s.cols) s.cols = c + 4;
            const shifted = shiftFormulaRefs(srcCell.raw, r - clipOrigin.r, c - clipOrigin.c);
            s.cells[cellKey(r, c)] = { raw: shifted, display: shifted, style: { ...srcCell.style } };
          }
        }
      } else {
        const dRow = dstR1 - clipOrigin.r;
        const dCol = dstC1 - clipOrigin.c;
        clipGrid.forEach((row, ri) => {
          row.forEach((cell, ci) => {
            const r = dstR1 + ri;
            const c = dstC1 + ci;
            if (r >= s.rows) s.rows = r + 10;
            if (c >= s.cols) s.cols = c + 4;
            const shifted = shiftFormulaRefs(cell.raw, dRow, dCol);
            s.cells[cellKey(r, c)] = { raw: shifted, display: shifted, style: { ...cell.style } };
          });
        });
      }
      return s;
    }, true);
    setStatusMsg(t("Đã dán & tự động dịch công thức", "Pasted with relative formula shift"));
  }, [clipGrid, clipOrigin, activePos, selEnd, updateCurrentSheet, t]);

  const handlePasteValuesOnly = useCallback(async () => {
    const dstR1 = Math.min(activePos.r, selEnd.r);
    const dstR2 = Math.max(activePos.r, selEnd.r);
    const dstC1 = Math.min(activePos.c, selEnd.c);
    const dstC2 = Math.max(activePos.c, selEnd.c);

    if (!clipGrid) {
      await handlePasteSelection();
      return;
    }
    const isSingleToRange =
      clipGrid.length === 1 && clipGrid[0].length === 1 && (dstR2 > dstR1 || dstC2 > dstC1);

    await updateCurrentSheet((s) => {
      if (isSingleToRange) {
        const val = clipGrid[0][0].display;
        for (let r = dstR1; r <= dstR2; r++) {
          for (let c = dstC1; c <= dstC2; c++) {
            if (r >= s.rows) s.rows = r + 10;
            if (c >= s.cols) s.cols = c + 4;
            const prevStyle = s.cells[cellKey(r, c)]?.style ?? { bold: false, italic: false };
            s.cells[cellKey(r, c)] = { raw: val, display: val, style: { ...prevStyle } };
          }
        }
      } else {
        clipGrid.forEach((row, ri) => {
          row.forEach((cell, ci) => {
            const r = dstR1 + ri;
            const c = dstC1 + ci;
            if (r >= s.rows) s.rows = r + 10;
            if (c >= s.cols) s.cols = c + 4;
            const prevStyle = s.cells[cellKey(r, c)]?.style ?? { bold: false, italic: false };
            s.cells[cellKey(r, c)] = { raw: cell.display, display: cell.display, style: { ...prevStyle } };
          });
        });
      }
      return s;
    }, true);
    setStatusMsg(t("Đã dán chỉ giá trị (Ctrl+Shift+V)", "Pasted values only (Ctrl+Shift+V)"));
  }, [clipGrid, activePos, selEnd, handlePasteSelection, updateCurrentSheet, t]);

  const handleAutoSum = useCallback(async () => {
    const r = activePos.r;
    const c = activePos.c;
    // Scan contiguous numeric cells above first
    let topR = r - 1;
    while (topR >= 0) {
      const cell = sheet.cells[cellKey(topR, c)];
      if (!cell || !Number.isFinite(parseSheetNumber(cell))) break;
      topR--;
    }
    const startR = topR + 1;
    if (startR <= r - 1) {
      const formula = `=SUM(${cellKey(startR, c)}:${cellKey(r - 1, c)})`;
      await commitCellValue(r, c, formula);
      setStatusMsg(t(`AutoSum: ${formula}`, `AutoSum: ${formula}`));
      return;
    }
    // Otherwise scan contiguous numeric cells to the left
    let leftC = c - 1;
    while (leftC >= 0) {
      const cell = sheet.cells[cellKey(r, leftC)];
      if (!cell || !Number.isFinite(parseSheetNumber(cell))) break;
      leftC--;
    }
    const startC = leftC + 1;
    if (startC <= c - 1) {
      const formula = `=SUM(${cellKey(r, startC)}:${cellKey(r, c - 1)})`;
      await commitCellValue(r, c, formula);
      setStatusMsg(t(`AutoSum: ${formula}`, `AutoSum: ${formula}`));
      return;
    }
    startEditing(r, c, "=SUM(", "cell");
  }, [activePos, sheet.cells, commitCellValue, startEditing, t]);

  const handleRemoveDuplicates = useCallback(async () => {
    let lastRow = 0;
    for (const k of Object.keys(sheet.cells)) {
      const m = k.match(/(\d+)$/);
      if (m) lastRow = Math.max(lastRow, Number(m[1]) - 1);
    }
    if (lastRow < 2) {
      setStatusMsg(t("Không có đủ dữ liệu để lọc trùng lặp.", "Not enough rows to remove duplicates."));
      return;
    }
    let removed = 0;
    await updateCurrentSheet((s) => {
      const seen = new Set<string>();
      const keptRows: Array<{ origRow: number; map: Record<number, CellData> }> = [];
      for (let r = 1; r <= lastRow; r++) {
        const rowMap: Record<number, CellData> = {};
        const sigParts: string[] = [];
        let hasAny = false;
        for (let c = 0; c < s.cols; c++) {
          const cell = s.cells[cellKey(r, c)];
          if (cell) {
            rowMap[c] = { ...cell, style: { ...cell.style } };
            const txt = (cell.display || cell.raw || "").trim();
            if (txt) hasAny = true;
            sigParts.push(txt.toLowerCase());
          } else {
            sigParts.push("");
          }
        }
        if (!hasAny) continue;
        const sig = sigParts.join("\u001f");
        if (seen.has(sig)) {
          removed++;
          continue;
        }
        seen.add(sig);
        keptRows.push({ origRow: r, map: rowMap });
      }
      if (removed === 0) return s;
      for (let r = 1; r <= lastRow; r++) {
        for (let c = 0; c < s.cols; c++) delete s.cells[cellKey(r, c)];
      }
      keptRows.forEach((entry, idx) => {
        const targetR = idx + 1;
        const dRow = targetR - entry.origRow;
        for (const [cStr, cell] of Object.entries(entry.map)) {
          const shiftedRaw = dRow !== 0 && cell.raw.startsWith("=") ? shiftFormulaRefs(cell.raw, dRow, 0) : cell.raw;
          s.cells[cellKey(targetR, Number(cStr))] = { ...cell, raw: shiftedRaw };
        }
      });
      return s;
    }, true);
    setStatusMsg(
      removed > 0
        ? t(`Đã xóa ${removed} dòng trùng lặp (giữ nguyên định dạng)`, `Removed ${removed} duplicate row(s)`)
        : t("Không có dòng trùng lặp nào.", "No duplicate rows found.")
    );
  }, [sheet.cells, updateCurrentSheet, t]);

  const handleAdjustDecimals = useCallback(
    async (delta: number) => {
      const curDec = activeCell?.style.decimals ?? (activeCell?.style.num_format === "currency_vnd" || activeCell?.style.num_format === "integer" ? 0 : 2);
      const nextDec = Math.max(0, Math.min(6, curDec + delta));
      const fmt = activeCell?.style.num_format;
      const patch: Partial<CellStyle> =
        !fmt || fmt === "general" ? { num_format: "number", decimals: nextDec } : { decimals: nextDec };
      await applyStyleToSelection(patch);
    },
    [activeCell, applyStyleToSelection]
  );

  const executeSmartFill = useCallback(
    async (srcR1: number, srcR2: number, srcC1: number, srcC2: number, dstR2: number, dstC2: number, copyOnly: boolean) => {
      const fillDown = dstR2 > srcR2 && dstR2 - srcR2 >= dstC2 - srcC2;
      const fillRight = dstC2 > srcC2 && !fillDown;
      if (!fillDown && !fillRight) return;

      await updateCurrentSheet((s) => {
        if (fillDown) {
          const srcLen = srcR2 - srcR1 + 1;
          for (let c = srcC1; c <= srcC2; c++) {
            const series: string[] = [];
            const styles: CellStyle[] = [];
            for (let r = srcR1; r <= srcR2; r++) {
              const cell = s.cells[cellKey(r, c)];
              series.push(cell?.raw ?? "");
              styles.push(cell?.style ? { ...cell.style } : { bold: false, italic: false });
            }
            for (let r = srcR2 + 1; r <= dstR2; r++) {
              if (r >= s.rows) s.rows = r + 10;
              const stepIdx = r - srcR2;
              const baseOffset = (stepIdx - 1) % srcLen;
              const srcRow = srcR1 + baseOffset;
              const nextRaw = computeSmartFillValue(series, stepIdx, r - srcRow, 0, copyOnly);
              s.cells[cellKey(r, c)] = { raw: nextRaw, display: nextRaw, style: { ...styles[baseOffset] } };
            }
          }
        } else if (fillRight) {
          const srcLen = srcC2 - srcC1 + 1;
          for (let r = srcR1; r <= srcR2; r++) {
            const series: string[] = [];
            const styles: CellStyle[] = [];
            for (let c = srcC1; c <= srcC2; c++) {
              const cell = s.cells[cellKey(r, c)];
              series.push(cell?.raw ?? "");
              styles.push(cell?.style ? { ...cell.style } : { bold: false, italic: false });
            }
            for (let c = srcC2 + 1; c <= dstC2; c++) {
              if (c >= s.cols) s.cols = c + 4;
              const stepIdx = c - srcC2;
              const baseOffset = (stepIdx - 1) % srcLen;
              const srcCol = srcC1 + baseOffset;
              const nextRaw = computeSmartFillValue(series, stepIdx, 0, c - srcCol, copyOnly);
              s.cells[cellKey(r, c)] = { raw: nextRaw, display: nextRaw, style: { ...styles[baseOffset] } };
            }
          }
        }
        return s;
      }, true);

      if (fillDown) {
        setActivePos({ r: srcR1, c: srcC1 });
        setSelEnd({ r: dstR2, c: srcC2 });
      } else {
        setActivePos({ r: srcR1, c: srcC1 });
        setSelEnd({ r: srcR2, c: dstC2 });
      }
      setStatusMsg(t("Đã kéo điền tự động công thức / số thứ tự!", "Auto-filled formulas / series!"));
    },
    [updateCurrentSheet, t]
  );

  // Global mouseup so dragging a formula range, fill handle, header, or selection never gets stuck
  useEffect(() => {
    const onWinMouseUp = () => {
      setDraggingSel(false);
      headerDragRef.current = null;
      if (fillDragRef.current) {
        const fd = fillDragRef.current;
        setFillDrag(null);
        executeSmartFill(fd.srcR1, fd.srcR2, fd.srcC1, fd.srcC2, fd.curR, fd.curC, fd.copyOnly);
      }
      if (formulaPickAnchorRef.current) {
        formulaPickAnchorRef.current = null;
        suppressBlurRef.current = false;
        const endPos = formulaRefTokenRef.current?.end;
        focusActiveEditor(endPos);
      }
    };
    window.addEventListener("mouseup", onWinMouseUp);
    return () => window.removeEventListener("mouseup", onWinMouseUp);
  }, [focusActiveEditor, executeSmartFill]);

  const findAdjacentLastDataRow = useCallback(
    (startRow: number, col: number): number => {
      let lastRow = startRow;
      const checkCols = [col - 1, col + 1].filter((c) => c >= 0 && c < sheet.cols);
      for (const cc of checkCols) {
        for (let r = startRow; r < sheet.rows; r++) {
          if ((sheet.cells[cellKey(r, cc)]?.raw ?? "").trim() !== "") {
            lastRow = Math.max(lastRow, r);
          }
        }
      }
      return lastRow;
    },
    [sheet.cells, sheet.cols, sheet.rows]
  );

  const handleFlashFillDown = useCallback(async () => {
    const r1 = Math.min(activePos.r, selEnd.r);
    const r2 = Math.max(activePos.r, selEnd.r);
    const c1 = Math.min(activePos.c, selEnd.c);
    const c2 = Math.max(activePos.c, selEnd.c);
    const targetEnd = findAdjacentLastDataRow(r2, c1);
    if (targetEnd <= r2) {
      setStatusMsg(t("Giữ chấm vuông góc dưới-phải kéo xuống để điền công thức / STT.", "Drag the bottom-right fill handle down to fill formulas or STT."));
      return;
    }
    await executeSmartFill(r1, r2, c1, c2, targetEnd, c2, false);
  }, [activePos, selEnd, findAdjacentLastDataRow, executeSmartFill, t]);

  const handleInsertStt = useCallback(
    async (mode: "plain" | "row" | "counta" | "subtotal") => {
      setSttMenuOpen(false);
      const r1 = Math.min(activePos.r, selEnd.r);
      let r2 = Math.max(activePos.r, selEnd.r);
      const col = Math.min(activePos.c, selEnd.c);
      if (r2 === r1) {
        const adjLast = findAdjacentLastDataRow(r1, col);
        r2 = adjLast > r1 ? adjLast : Math.min(sheet.rows - 1, r1 + 9);
      }
      const refColLetter = colToLetter(col + 1 < sheet.cols ? col + 1 : Math.max(0, col - 1));
      const startRowNum = r1 + 1;

      await updateCurrentSheet((s) => {
        for (let r = r1; r <= r2; r++) {
          const rowNum = r + 1;
          let raw: string;
          if (mode === "plain") {
            raw = String(r - r1 + 1);
          } else if (mode === "row") {
            raw = r1 === 0 ? "=ROW()" : `=ROW()-${r1}`;
          } else if (mode === "counta") {
            raw = `=IF(${refColLetter}${rowNum}<>"", COUNTA($${refColLetter}$${startRowNum}:${refColLetter}${rowNum}), "")`;
          } else {
            raw = `=SUBTOTAL(3, $${refColLetter}$${startRowNum}:${refColLetter}${rowNum})`;
          }
          const prevStyle = s.cells[cellKey(r, col)]?.style ?? { bold: false, italic: false };
          s.cells[cellKey(r, col)] = { raw, display: raw, style: { ...prevStyle, align: "center" } };
        }
        return s;
      }, true);
      setActivePos({ r: r1, c: col });
      setSelEnd({ r: r2, c: col });
      setStatusMsg(t(`Đã đánh số thứ tự (${r2 - r1 + 1} dòng)!`, `Inserted serial numbers (${r2 - r1 + 1} rows)!`));
    },
    [activePos, selEnd, findAdjacentLastDataRow, sheet.cols, sheet.rows, updateCurrentSheet, t]
  );

  const handleAutoFillDown = useCallback(async () => {
    const r1 = Math.min(activePos.r, selEnd.r);
    const r2 = Math.max(activePos.r, selEnd.r);
    const c1 = Math.min(activePos.c, selEnd.c);
    const c2 = Math.max(activePos.c, selEnd.c);
    if (r2 <= r1 && c2 <= c1) {
      await handleFlashFillDown();
      return;
    }
    await executeSmartFill(r1, r1, c1, c2, r2, c2, false);
  }, [activePos, selEnd, executeSmartFill, handleFlashFillDown]);

  const handleFillRight = useCallback(async () => {
    const r1 = Math.min(activePos.r, selEnd.r);
    const r2 = Math.max(activePos.r, selEnd.r);
    const c1 = Math.min(activePos.c, selEnd.c);
    const c2 = Math.max(activePos.c, selEnd.c);
    if (c2 <= c1) return;
    await executeSmartFill(r1, r2, c1, c1, r2, c2, false);
  }, [activePos, selEnd, executeSmartFill]);

  const handleSortCol = async (asc: boolean) => {
    const col = activePos.c;
    if ((sheet.merges ?? []).some((ref) => {
      const m = ref.match(/^([A-Z]+)(\d+):([A-Z]+)(\d+)$/i);
      return m && Math.max(parseInt(m[2], 10), parseInt(m[4], 10)) > 1;
    })) {
      setStatusMsg(t("Không thể sắp xếp khi vùng dữ liệu có ô đang gộp (Merge). Hãy bỏ gộp ô trước.", "Cannot sort rows containing merged cells. Unmerge first."));
      return;
    }
    let lastRow = 0;
    for (const k of Object.keys(sheet.cells)) {
      const m = k.match(/(\d+)$/);
      if (m) lastRow = Math.max(lastRow, Number(m[1]) - 1);
    }
    // Exclude trailing summary rows (e.g. "Tổng...", "Total", "Trung bình", "=SUM(...)")
    while (lastRow >= 2) {
      let isSummary = false;
      for (let c = 0; c < sheet.cols; c++) {
        const cd = sheet.cells[cellKey(lastRow, c)];
        if (!cd) continue;
        const low = (cd.display || "").trim().toLowerCase();
        const rawUp = (cd.raw || "").trim().toUpperCase();
        if (low.startsWith("tổng") || low.startsWith("total") || low.startsWith("trung bình") || rawUp.startsWith("=SUM(") || rawUp.startsWith("=AVERAGE(")) {
          isSummary = true;
          break;
        }
      }
      if (isSummary) lastRow--;
      else break;
    }
    if (lastRow < 2) return;
    await updateCurrentSheet((s) => {
      const rowObjs: Array<{ origRow: number; map: Record<number, CellData> }> = [];
      for (let r = 1; r <= lastRow; r++) {
        const rowMap: Record<number, CellData> = {};
        for (let c = 0; c < s.cols; c++) {
          const cell = s.cells[cellKey(r, c)];
          if (cell) rowMap[c] = cell;
        }
        rowObjs.push({ origRow: r, map: rowMap });
      }
      rowObjs.sort((a, b) => {
        const ca = a.map[col];
        const cb = b.map[col];
        const va = ca?.display ?? "";
        const vb = cb?.display ?? "";
        const da = parseVnDateStr(va);
        const db = parseVnDateStr(vb);
        if (da && db) {
          const cmp = da.getTime() - db.getTime();
          return asc ? cmp : -cmp;
        }
        const na = parseSheetNumber(ca);
        const nb = parseSheetNumber(cb);
        const cmp = Number.isFinite(na) && Number.isFinite(nb) ? na - nb : va.localeCompare(vb, "vi");
        return asc ? cmp : -cmp;
      });
      for (let r = 1; r <= lastRow; r++) {
        for (let c = 0; c < s.cols; c++) delete s.cells[cellKey(r, c)];
        const entry = rowObjs[r - 1];
        const dRow = r - entry.origRow;
        for (const [cStr, cell] of Object.entries(entry.map)) {
          const shiftedRaw = dRow !== 0 && cell.raw.startsWith("=") ? shiftFormulaRefs(cell.raw, dRow, 0) : cell.raw;
          s.cells[cellKey(r, Number(cStr))] = { ...cell, raw: shiftedRaw };
        }
      }
      return s;
    });
    setStatusMsg(t(`Đã sắp xếp cột ${colToLetter(col)} (${asc ? "A → Z" : "Z → A"})`, `Sorted col ${colToLetter(col)} (${asc ? "A → Z" : "Z → A"})`));
  };

  const handleNew = async () => {
    if (dirty) {
      const ok = await ask(t("Bảng tính hiện tại chưa lưu. Tạo bảng mới?", "Unsaved changes. Create new sheet?"), {
        title: t("Xác nhận", "Confirm"),
        kind: "warning",
      });
      if (!ok) return;
    }
    setWb({
      path: null,
      title: t("Bảng tính mới", "Untitled Spreadsheet"),
      format: "rosheet",
      sheets: [{ name: "Sheet1", rows: 50, cols: 20, cells: {}, col_widths: {}, freeze_header: true }],
    });
    setSheetIdx(0);
    setDirty(false);
    setStatusMsg(t("Đã tạo bảng tính mới", "Created new spreadsheet"));
  };

  const handleOpen = async () => {
    const selected = await open({
      multiple: false,
      filters: [{ name: t("Bảng tính", "Spreadsheets"), extensions: ["xlsx", "xls", "ods", "csv", "rosheet"] }],
    });
    if (typeof selected === "string") await openWorkbookFromPath(selected);
  };

  const handleSaveAs = async (preferred = "xlsx") => {
    const target = await save({
      defaultPath: `${wb.title}.${preferred}`,
      filters: [
        { name: t("Bảng tính chuẩn (.xlsx)", "Spreadsheet (.xlsx)"), extensions: ["xlsx"] },
        { name: "MrOffice Sheet (.rosheet)", extensions: ["rosheet"] },
        { name: "CSV (.csv)", extensions: ["csv"] },
      ],
    });
    if (!target) return;
    const ext = target.split(".").pop()?.toLowerCase() || preferred;
    try {
      await sheetApi.save(target, wb, ext);
      const newTitle = target.split(/[\\/]/).pop()?.replace(/\.[^.]+$/, "") || wb.title;
      setWb((prev) => ({ ...prev, path: target, title: newTitle, format: ext }));
      onRecordRecent(target);
      setDirty(false);
      setStatusMsg(t(`Đã lưu: ${target}`, `Saved: ${target}`));
    } catch (err) {
      await message(String(err), { title: t("Lỗi lưu bảng tính", "Save Error"), kind: "error" });
    }
  };

  const handleSave = useCallback(async () => {
    if (!wb.path) {
      await handleSaveAs("xlsx");
      return;
    }
    try {
      await sheetApi.save(wb.path, wb, wb.format);
      setDirty(false);
      setStatusMsg(t(`Đã lưu lúc ${new Date().toLocaleTimeString(locale)}`, `Saved at ${new Date().toLocaleTimeString(locale)}`));
    } catch (err) {
      await message(String(err), { title: t("Lỗi lưu bảng tính", "Save Error"), kind: "error" });
    }
  }, [wb, locale, t]);

  const handleClearSelection = useCallback(async () => {
    const r1 = Math.min(activePos.r, selEnd.r);
    const r2 = Math.max(activePos.r, selEnd.r);
    const c1 = Math.min(activePos.c, selEnd.c);
    const c2 = Math.max(activePos.c, selEnd.c);
    const totalCells = (r2 - r1 + 1) * (c2 - c1 + 1);
    let clearedCount = 0;
    await updateCurrentSheet((s) => {
      if (totalCells > 500) {
        for (const k of Object.keys(s.cells)) {
          const m = k.match(/^([A-Z]+)(\d+)$/);
          if (!m) continue;
          const c = colLetterToIdx(m[1]);
          const r = parseInt(m[2], 10) - 1;
          if (r < r1 || r > r2 || c < c1 || c > c2) continue;
          const prev = s.cells[k];
          clearedCount++;
          if (!prev.style.bg && !prev.style.bold && !prev.style.italic && !prev.style.num_format) {
            delete s.cells[k];
          } else {
            s.cells[k] = { ...prev, raw: "", display: "" };
          }
        }
      } else {
        for (let r = r1; r <= r2; r++) {
          for (let c = c1; c <= c2; c++) {
            const k = cellKey(r, c);
            const prev = s.cells[k];
            if (!prev) continue;
            clearedCount++;
            if (!prev.style.bg && !prev.style.bold && !prev.style.italic && !prev.style.num_format) {
              delete s.cells[k];
            } else {
              s.cells[k] = { ...prev, raw: "", display: "" };
            }
          }
        }
      }
      return s;
    }, true);
    if (clearedCount > 1) setStatusMsg(t(`Đã xóa nội dung ${clearedCount} ô`, `Cleared ${clearedCount} cells`));
  }, [activePos, selEnd, updateCurrentSheet, t]);

  const handleCutSelection = useCallback(async () => {
    handleCopySelection();
    await handleClearSelection();
    setStatusMsg(t("Đã cắt vùng chọn (Ctrl+V để dán)", "Cut selection (Ctrl+V to paste)"));
  }, [handleCopySelection, handleClearSelection, t]);

  const handleToggleMerge = useCallback(async () => {
    const r1 = Math.min(activePos.r, selEnd.r);
    const r2 = Math.max(activePos.r, selEnd.r);
    const c1 = Math.min(activePos.c, selEnd.c);
    const c2 = Math.max(activePos.c, selEnd.c);
    const existing = sheet.merges ?? [];
    const overlaps = existing.filter((ref) => {
      const m = ref.match(/^([A-Z]+)(\d+):([A-Z]+)(\d+)$/i);
      if (!m) return false;
      const mc1 = colLetterToIdx(m[1]), mr1 = parseInt(m[2], 10) - 1;
      const mc2 = colLetterToIdx(m[3]), mr2 = parseInt(m[4], 10) - 1;
      return !(mr2 < r1 || mr1 > r2 || mc2 < c1 || mc1 > c2);
    });
    if (overlaps.length > 0) {
      await updateCurrentSheet((s) => ({
        ...s,
        merges: (s.merges ?? []).filter((ref) => !overlaps.includes(ref)),
      }), false);
      setStatusMsg(t("Đã bỏ gộp ô", "Unmerged cells"));
      return;
    }
    if (r1 === r2 && c1 === c2) {
      setStatusMsg(t("Hãy bôi đen ít nhất 2 ô để gộp.", "Select at least 2 cells to merge."));
      return;
    }
    const newRef = `${cellKey(r1, c1)}:${cellKey(r2, c2)}`;
    await updateCurrentSheet((s) => {
      const anchorKey = cellKey(r1, c1);
      const anchor = s.cells[anchorKey] ?? { raw: "", display: "", style: { bold: false, italic: false } };
      s.cells[anchorKey] = { ...anchor, style: { ...anchor.style, align: "center" } };
      for (let r = r1; r <= r2; r++) {
        for (let c = c1; c <= c2; c++) {
          if (r !== r1 || c !== c1) delete s.cells[cellKey(r, c)];
        }
      }
      return { ...s, merges: [...(s.merges ?? []), newRef] };
    }, true);
    setStatusMsg(t(`Đã gộp & căn giữa vùng ${newRef}`, `Merged & centered ${newRef}`));
  }, [activePos, selEnd, sheet.merges, updateCurrentSheet, t]);

  const handleInsertRow = useCallback(async (atRow: number) => {
    await updateCurrentSheet((s) => {
      const nextCells: Record<string, CellData> = {};
      for (const [k, cell] of Object.entries(s.cells)) {
        const m = k.match(/^([A-Z]+)(\d+)$/);
        if (!m) continue;
        const c = colLetterToIdx(m[1]);
        const r = parseInt(m[2], 10) - 1;
        const shifted = { ...cell, raw: shiftFormulaRefsAt(cell.raw, "row", atRow, 1) };
        nextCells[r >= atRow ? cellKey(r + 1, c) : k] = shifted;
      }
      return { ...s, rows: s.rows + 1, cells: nextCells, merges: shiftMergesAt(s.merges, "row", atRow, 1) };
    }, true);
    setStatusMsg(t(`Đã chèn dòng mới tại dòng ${atRow + 1}`, `Inserted row at ${atRow + 1}`));
  }, [updateCurrentSheet, t]);

  const handleDeleteRow = useCallback(async (atRow: number) => {
    if (sheet.rows <= 2) return;
    await updateCurrentSheet((s) => {
      const nextCells: Record<string, CellData> = {};
      for (const [k, cell] of Object.entries(s.cells)) {
        const m = k.match(/^([A-Z]+)(\d+)$/);
        if (!m) continue;
        const c = colLetterToIdx(m[1]);
        const r = parseInt(m[2], 10) - 1;
        if (r === atRow) continue;
        const shifted = { ...cell, raw: shiftFormulaRefsAt(cell.raw, "row", atRow + 1, -1) };
        nextCells[r > atRow ? cellKey(r - 1, c) : k] = shifted;
      }
      return { ...s, rows: Math.max(10, s.rows - 1), cells: nextCells, merges: shiftMergesAt(s.merges, "row", atRow, -1) };
    }, true);
    setStatusMsg(t(`Đã xóa dòng ${atRow + 1}`, `Deleted row ${atRow + 1}`));
  }, [sheet.rows, updateCurrentSheet, t]);

  const handleInsertCol = useCallback(async (atCol: number) => {
    await updateCurrentSheet((s) => {
      const nextCells: Record<string, CellData> = {};
      for (const [k, cell] of Object.entries(s.cells)) {
        const m = k.match(/^([A-Z]+)(\d+)$/);
        if (!m) continue;
        const c = colLetterToIdx(m[1]);
        const r = parseInt(m[2], 10) - 1;
        const shifted = { ...cell, raw: shiftFormulaRefsAt(cell.raw, "col", atCol, 1) };
        nextCells[c >= atCol ? cellKey(r, c + 1) : k] = shifted;
      }
      const nextWidths: Record<number, number> = {};
      for (const [cStr, w] of Object.entries(s.col_widths)) {
        const ci = Number(cStr);
        nextWidths[ci >= atCol ? ci + 1 : ci] = w;
      }
      return { ...s, cols: s.cols + 1, cells: nextCells, col_widths: nextWidths, merges: shiftMergesAt(s.merges, "col", atCol, 1) };
    }, true);
    setStatusMsg(t(`Đã chèn cột mới tại cột ${colToLetter(atCol)}`, `Inserted column ${colToLetter(atCol)}`));
  }, [updateCurrentSheet, t]);

  const handleDeleteCol = useCallback(async (atCol: number) => {
    if (sheet.cols <= 2) return;
    await updateCurrentSheet((s) => {
      const nextCells: Record<string, CellData> = {};
      for (const [k, cell] of Object.entries(s.cells)) {
        const m = k.match(/^([A-Z]+)(\d+)$/);
        if (!m) continue;
        const c = colLetterToIdx(m[1]);
        const r = parseInt(m[2], 10) - 1;
        if (c === atCol) continue;
        const shifted = { ...cell, raw: shiftFormulaRefsAt(cell.raw, "col", atCol + 1, -1) };
        nextCells[c > atCol ? cellKey(r, c - 1) : k] = shifted;
      }
      const nextWidths: Record<number, number> = {};
      for (const [cStr, w] of Object.entries(s.col_widths)) {
        const ci = Number(cStr);
        if (ci === atCol) continue;
        nextWidths[ci > atCol ? ci - 1 : ci] = w;
      }
      return { ...s, cols: Math.max(6, s.cols - 1), cells: nextCells, col_widths: nextWidths, merges: shiftMergesAt(s.merges, "col", atCol, -1) };
    }, true);
    setStatusMsg(t(`Đã xóa cột ${colToLetter(atCol)}`, `Deleted column ${colToLetter(atCol)}`));
  }, [sheet.cols, updateCurrentSheet, t]);

  const findMatches = useMemo(() => {
    const q = findQuery.trim().toLowerCase();
    if (!q) return [] as Array<{ r: number; c: number; key: string }>;
    const hits: Array<{ r: number; c: number; key: string }> = [];
    for (const [k, cell] of Object.entries(sheet.cells)) {
      if ((cell.display || "").toLowerCase().includes(q) || (cell.raw || "").toLowerCase().includes(q)) {
        const m = k.match(/^([A-Z]+)(\d+)$/);
        if (m) hits.push({ r: parseInt(m[2], 10) - 1, c: colLetterToIdx(m[1]), key: k });
      }
    }
    hits.sort((a, b) => a.r - b.r || a.c - b.c);
    return hits;
  }, [findQuery, sheet.cells]);

  const jumpToFindMatch = useCallback((nextIdx: number) => {
    if (findMatches.length === 0) return;
    const idx = ((nextIdx % findMatches.length) + findMatches.length) % findMatches.length;
    const hit = findMatches[idx];
    setFindIdx(idx);
    setActivePos({ r: hit.r, c: hit.c });
    setSelEnd({ r: hit.r, c: hit.c });
    if (gridScrollerRef.current) {
      gridScrollerRef.current.scrollTop = Math.max(0, hit.r * 26 - 120);
    }
  }, [findMatches]);

  const handleReplaceCurrent = useCallback(async () => {
    const q = findQuery.trim();
    if (!q || findMatches.length === 0) return;
    const idx = ((findIdx % findMatches.length) + findMatches.length) % findMatches.length;
    const hit = findMatches[idx];
    const esc = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(esc, "gi");
    await updateCurrentSheet((s) => {
      const cell = s.cells[hit.key];
      if (cell) {
        const nextRaw = cell.raw.replace(re, replaceQuery);
        s.cells[hit.key] = { ...cell, raw: nextRaw, display: nextRaw };
      }
      return s;
    }, true);
    setStatusMsg(t(`Đã thay thế tại ô ${hit.key}`, `Replaced in ${hit.key}`));
  }, [findQuery, replaceQuery, findMatches, findIdx, updateCurrentSheet, t]);

  const handleReplaceAll = useCallback(async () => {
    const q = findQuery.trim();
    if (!q || findMatches.length === 0) return;
    const esc = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(esc, "gi");
    let count = 0;
    await updateCurrentSheet((s) => {
      for (const hit of findMatches) {
        const cell = s.cells[hit.key];
        if (!cell) continue;
        const nextRaw = cell.raw.replace(re, replaceQuery);
        if (nextRaw !== cell.raw) {
          s.cells[hit.key] = { ...cell, raw: nextRaw, display: nextRaw };
          count++;
        }
      }
      return s;
    }, true);
    setStatusMsg(t(`Đã thay thế tất cả (${count} ô)`, `Replaced all (${count} cell(s))`));
  }, [findQuery, replaceQuery, findMatches, updateCurrentSheet, t]);

  const handleInsertCurrentDateOrTime = useCallback(
    async (mode: "date" | "time") => {
      const now = new Date();
      const dd = String(now.getDate()).padStart(2, "0");
      const mm = String(now.getMonth() + 1).padStart(2, "0");
      const yyyy = now.getFullYear();
      const hh = String(now.getHours()).padStart(2, "0");
      const mi = String(now.getMinutes()).padStart(2, "0");
      const ss = String(now.getSeconds()).padStart(2, "0");
      const val = mode === "date" ? `${dd}/${mm}/${yyyy}` : `${hh}:${mi}:${ss}`;
      const fmt: CellStyle["num_format"] = mode === "date" ? "date_vn" : "time_vn";
      const k = cellKey(activePos.r, activePos.c);
      await updateCurrentSheet((s) => {
        const prev = s.cells[k] ?? { raw: "", display: "", style: { bold: false, italic: false } };
        s.cells[k] = { raw: val, display: val, style: { ...prev.style, num_format: fmt, align: "center" } };
        return s;
      }, true);
      setStatusMsg(
        mode === "date"
          ? t(`Đã chèn ngày hôm nay (${val}) — Ctrl+;`, `Inserted today's date (${val}) — Ctrl+;`)
          : t(`Đã chèn giờ hiện tại (${val}) — Ctrl+Shift+;`, `Inserted current time (${val}) — Ctrl+Shift+;`)
      );
    },
    [activePos, updateCurrentSheet, t]
  );

  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key.toLowerCase() === "s") { e.preventDefault(); handleSave(); return; }
      if (e.ctrlKey && e.key.toLowerCase() === "f") { e.preventDefault(); setFindOpen(true); setReplaceOpen(false); return; }
      if (e.ctrlKey && e.key.toLowerCase() === "h") { e.preventDefault(); setFindOpen(true); setReplaceOpen(true); return; }
      if (e.altKey && e.key === "=" && !editing) { e.preventDefault(); handleAutoSum(); return; }
      if (e.ctrlKey && !editing && (e.key === ";" || e.key === ":" || e.code === "Semicolon")) {
        e.preventDefault();
        handleInsertCurrentDateOrTime(e.shiftKey || e.key === ":" ? "time" : "date");
        return;
      }
      if (e.ctrlKey && e.key.toLowerCase() === "z" && !editing) { e.preventDefault(); handleUndo(); return; }
      if (e.ctrlKey && e.key.toLowerCase() === "y" && !editing) { e.preventDefault(); handleRedo(); return; }
      if (e.ctrlKey && e.key.toLowerCase() === "c" && !editing) { e.preventDefault(); handleCopySelection(); return; }
      if (e.ctrlKey && e.key.toLowerCase() === "x" && !editing) { e.preventDefault(); handleCutSelection(); return; }
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "v" && !editing) { e.preventDefault(); handlePasteValuesOnly(); return; }
      if (e.ctrlKey && e.key.toLowerCase() === "v" && !editing) { e.preventDefault(); handlePasteSelection(); return; }
      if (e.ctrlKey && e.key.toLowerCase() === "b" && !editing) { e.preventDefault(); applyStyleToSelection({ bold: !activeCell?.style.bold }); return; }
      if (e.ctrlKey && e.key.toLowerCase() === "i" && !editing) { e.preventDefault(); applyStyleToSelection({ italic: !activeCell?.style.italic }); return; }
      if (e.ctrlKey && e.key.toLowerCase() === "u" && !editing) { e.preventDefault(); applyStyleToSelection({ underline: !activeCell?.style.underline }); return; }
      if (e.ctrlKey && e.key.toLowerCase() === "d" && !editing) { e.preventDefault(); handleAutoFillDown(); return; }
      if (e.ctrlKey && e.key.toLowerCase() === "r" && !editing) { e.preventDefault(); handleFillRight(); return; }
      if (e.ctrlKey && (e.key === "`" || e.key === "~" || e.code === "Backquote") && !editing) {
        e.preventDefault();
        setShowFormulas((v) => !v);
        return;
      }
      if (e.ctrlKey && e.key.toLowerCase() === "a" && !editing && document.activeElement?.tagName !== "INPUT" && document.activeElement?.tagName !== "TEXTAREA") {
        e.preventDefault();
        setActivePos({ r: 0, c: 0 });
        setSelEnd({ r: sheet.rows - 1, c: sheet.cols - 1 });
        return;
      }
      if (e.key === "Escape" && !editing) { setClipBounds(null); setSttMenuOpen(false); setFileMenuOpen(false); setEditMenuOpen(false); setHistoryOpen(false); setCtxMenu(null); setFindOpen(false); setReplaceOpen(false); return; }
      if (editing) return;
      if (document.activeElement?.tagName === "INPUT" || document.activeElement?.tagName === "TEXTAREA") return;
      const moveFocus = (nextR: number, nextC: number, extend: boolean) => {
        const clamped = {
          r: Math.max(0, Math.min(sheet.rows - 1, nextR)),
          c: Math.max(0, Math.min(sheet.cols - 1, nextC)),
        };
        if (extend) {
          setSelEnd(clamped);
        } else {
          setActivePos(clamped);
          setSelEnd(clamped);
        }
        window.requestAnimationFrame(() => {
          const td = gridScrollerRef.current?.querySelector(`td[data-rc="${clamped.r}:${clamped.c}"]`);
          if (td) (td as HTMLElement).scrollIntoView({ block: "nearest", inline: "nearest" });
        });
      };
      const jumpEdge = (dr: number, dc: number, fromR: number, fromC: number) => {
        let r = fromR + dr;
        let c = fromC + dc;
        const startHas = Boolean((sheet.cells[cellKey(fromR, fromC)]?.raw ?? "").trim());
        const nextHas = r >= 0 && r < sheet.rows && c >= 0 && c < sheet.cols && Boolean((sheet.cells[cellKey(r, c)]?.raw ?? "").trim());
        if (startHas && nextHas) {
          while (r + dr >= 0 && r + dr < sheet.rows && c + dc >= 0 && c + dc < sheet.cols && (sheet.cells[cellKey(r + dr, c + dc)]?.raw ?? "").trim()) {
            r += dr; c += dc;
          }
        } else {
          while (r >= 0 && r < sheet.rows && c >= 0 && c < sheet.cols && !(sheet.cells[cellKey(r, c)]?.raw ?? "").trim()) {
            r += dr; c += dc;
          }
          if (r < 0 || r >= sheet.rows || c < 0 || c >= sheet.cols) {
            r = Math.max(0, Math.min(sheet.rows - 1, r));
            c = Math.max(0, Math.min(sheet.cols - 1, c));
          }
        }
        return { r, c };
      };
      const base = e.shiftKey ? selEnd : activePos;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        const dest = e.ctrlKey ? jumpEdge(1, 0, base.r, base.c) : { r: base.r + 1, c: base.c };
        moveFocus(dest.r, dest.c, e.shiftKey);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        const dest = e.ctrlKey ? jumpEdge(-1, 0, base.r, base.c) : { r: base.r - 1, c: base.c };
        moveFocus(dest.r, dest.c, e.shiftKey);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        const dest = e.ctrlKey ? jumpEdge(0, 1, base.r, base.c) : { r: base.r, c: base.c + 1 };
        moveFocus(dest.r, dest.c, e.shiftKey);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        const dest = e.ctrlKey ? jumpEdge(0, -1, base.r, base.c) : { r: base.r, c: base.c - 1 };
        moveFocus(dest.r, dest.c, e.shiftKey);
      } else if (e.key === "Tab") {
        e.preventDefault();
        moveFocus(activePos.r, activePos.c + (e.shiftKey ? -1 : 1), false);
      } else if (e.key === "Home") {
        e.preventDefault();
        moveFocus(e.ctrlKey ? 0 : activePos.r, 0, e.shiftKey);
      } else if (e.key === "End") {
        e.preventDefault();
        let lastC = 0;
        for (let cc = sheet.cols - 1; cc >= 0; cc--) {
          if ((sheet.cells[cellKey(activePos.r, cc)]?.raw ?? "").trim()) { lastC = cc; break; }
        }
        moveFocus(activePos.r, lastC, e.shiftKey);
      } else if (e.key === "PageDown") {
        e.preventDefault();
        moveFocus(base.r + 15, base.c, e.shiftKey);
      } else if (e.key === "PageUp") {
        e.preventDefault();
        moveFocus(base.r - 15, base.c, e.shiftKey);
      } else if (e.key === "Enter" || e.key === "F2") { e.preventDefault(); startEditing(activePos.r, activePos.c, activeCell?.raw ?? "", "cell"); }
      else if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); handleClearSelection(); }
      else if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) { e.preventDefault(); startEditing(activePos.r, activePos.c, e.key, "cell"); }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active, editing, sheet.rows, sheet.cols, sheet.cells, activePos, selEnd, activeCell, handleSave, handleUndo, handleRedo, handleCopySelection, handleCutSelection, handlePasteSelection, handlePasteValuesOnly, handleAutoSum, handleAutoFillDown, handleFillRight, applyStyleToSelection, handleClearSelection, handleInsertCurrentDateOrTime, startEditing]);

  const selStats = useMemo(() => {
    const r1 = Math.min(activePos.r, selEnd.r);
    const r2 = Math.max(activePos.r, selEnd.r);
    const c1 = Math.min(activePos.c, selEnd.c);
    const c2 = Math.max(activePos.c, selEnd.c);
    let sum = 0, numCount = 0, count = 0;
    const processCell = (cell?: CellData) => {
      const d = cell?.display?.trim();
      if (!d) return;
      count++;
      const n = parseSheetNumber(cell);
      if (Number.isFinite(n)) { sum += n; numCount++; }
    };
    if ((r2 - r1 + 1) * (c2 - c1 + 1) > 500) {
      for (const [k, cell] of Object.entries(sheet.cells)) {
        const m = k.match(/^([A-Z]+)(\d+)$/);
        if (!m) continue;
        const c = colLetterToIdx(m[1]);
        const r = parseInt(m[2], 10) - 1;
        if (r >= r1 && r <= r2 && c >= c1 && c <= c2) processCell(cell);
      }
    } else {
      for (let r = r1; r <= r2; r++) {
        for (let c = c1; c <= c2; c++) processCell(sheet.cells[cellKey(r, c)]);
      }
    }
    return { sum, avg: numCount > 0 ? sum / numCount : 0, count, numCount };
  }, [activePos, selEnd, sheet.cells]);

  const startColResize = (col: number) => (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const startX = e.clientX;
    const startW = sheet.col_widths[col] ?? 110;
    let rafId: number | null = null;
    let latestW = startW;
    document.body.style.cursor = "col-resize";
    const onMove = (mv: MouseEvent) => {
      latestW = Math.max(50, Math.min(420, Math.round(startW + (mv.clientX - startX))));
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        const w = latestW;
        setWb((prev) => ({
          ...prev,
          sheets: prev.sheets.map((s, i) => (i === sheetIdx ? { ...s, col_widths: { ...s.col_widths, [col]: w } } : s)),
        }));
      });
    };
    const onUp = () => {
      if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
      document.body.style.cursor = "";
      setDirty(true);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const autoFitColumn = useCallback(
    (col: number) => {
      let maxLen = 6;
      for (const [k, cell] of Object.entries(sheet.cells)) {
        const m = k.match(/^([A-Z]+)(\d+)$/);
        if (!m || colLetterToIdx(m[1]) !== col) continue;
        const len = (cell.display || cell.raw || "").length;
        if (len > maxLen) maxLen = len;
      }
      const nextW = Math.max(65, Math.min(360, maxLen * 8 + 26));
      setWb((prev) => ({
        ...prev,
        sheets: prev.sheets.map((s, i) => (i === sheetIdx ? { ...s, col_widths: { ...s.col_widths, [col]: nextW } } : s)),
      }));
      setDirty(true);
      setStatusMsg(t(`Đã tự động vừa độ rộng cột ${colToLetter(col)} (${nextW}px)`, `Auto-fitted column ${colToLetter(col)} (${nextW}px)`));
    },
    [sheet.cells, sheetIdx, t]
  );

  const startRowResize = (row: number) => (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const startY = e.clientY;
    const startH = sheet.row_heights?.[row] ?? 26;
    let rafId: number | null = null;
    let latestH = startH;
    document.body.style.cursor = "row-resize";
    const onMove = (mv: MouseEvent) => {
      latestH = Math.max(20, Math.min(240, Math.round(startH + (mv.clientY - startY))));
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        const h = latestH;
        setWb((prev) => ({
          ...prev,
          sheets: prev.sheets.map((s, i) =>
            i === sheetIdx ? { ...s, row_heights: { ...(s.row_heights ?? {}), [row]: h } } : s
          ),
        }));
      });
    };
    const onUp = () => {
      if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
      document.body.style.cursor = "";
      setDirty(true);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const resetRowHeight = useCallback(
    (row: number) => {
      setWb((prev) => ({
        ...prev,
        sheets: prev.sheets.map((s, i) => {
          if (i !== sheetIdx) return s;
          const next = { ...(s.row_heights ?? {}) };
          delete next[row];
          return { ...s, row_heights: next };
        }),
      }));
      setDirty(true);
      setStatusMsg(t(`Đã đặt lại chiều cao mặc định dòng ${row + 1}`, `Reset height of row ${row + 1}`));
    },
    [sheetIdx, t]
  );

  const handleRunMacroCode = useCallback(
    (code: string) => {
      const snapshot: SheetData = {
        ...sheet,
        cells: Object.fromEntries(Object.entries(sheet.cells).map(([k, v]) => [k, { ...v, style: { ...v.style } }])),
        col_widths: { ...sheet.col_widths },
      };
      const res = runSheetMacro(
        sheet,
        {
          activeRow: activePos.r,
          activeCol: activePos.c,
          r1: Math.min(activePos.r, selEnd.r),
          r2: Math.max(activePos.r, selEnd.r),
          c1: Math.min(activePos.c, selEnd.c),
          c2: Math.max(activePos.c, selEnd.c),
        },
        code
      );
      if (!res.error) {
        setUndoSnapshot(snapshot);
        updateCurrentSheet(() => res.sheet, true);
        setStatusMsg(res.logs[res.logs.length - 1] || t("Đã chạy Macro", "Macro executed"));
      }
      return { logs: res.logs, error: res.error };
    },
    [sheet, activePos, selEnd, updateCurrentSheet, t]
  );

  const handleFillAiTable = useCallback(
    (rows: string[][]) => {
      const snapshot: SheetData = {
        ...sheet,
        cells: Object.fromEntries(Object.entries(sheet.cells).map(([k, v]) => [k, { ...v, style: { ...v.style } }])),
        col_widths: { ...sheet.col_widths },
      };
      setUndoSnapshot(snapshot);
      updateCurrentSheet((s) => {
        const startR = activePos.r;
        const startC = activePos.c;
        rows.forEach((row, ri) => {
          row.forEach((val, ci) => {
            const r = startR + ri;
            const c = startC + ci;
            if (r >= s.rows) s.rows = r + 10;
            if (c >= s.cols) s.cols = c + 4;
            s.cells[cellKey(r, c)] = {
              raw: val,
              display: val,
              style: ri === 0 ? { bold: true, italic: false, align: "center", bg: "#dcfce7", color: "#14532d" } : { bold: false, italic: false },
            };
          });
        });
        return s;
      }, true);
      setStatusMsg(t(`Đã điền bảng AI (${rows.length} dòng)`, `Filled AI table (${rows.length} rows)`));
    },
    [sheet, activePos, updateCurrentSheet, t]
  );

  const extractSelectedMatrix = useCallback(() => {
    let r1 = Math.min(activePos.r, selEnd.r);
    let r2 = Math.max(activePos.r, selEnd.r);
    let c1 = Math.min(activePos.c, selEnd.c);
    let c2 = Math.max(activePos.c, selEnd.c);
    if (r1 === r2 && c1 === c2) {
      r1 = 0; c1 = 0; r2 = 0; c2 = 0;
      for (const k of Object.keys(sheet.cells)) {
        const m = k.match(/^([A-Z]+)(\d+)$/);
        if (m && sheet.cells[k].display.trim()) {
          c2 = Math.max(c2, colLetterToIdx(m[1]));
          r2 = Math.max(r2, parseInt(m[2], 10) - 1);
        }
      }
    }
    const matrix: string[][] = [];
    for (let r = r1; r <= Math.min(r2, r1 + 25); r++) {
      const row: string[] = [];
      for (let c = c1; c <= Math.min(c2, c1 + 10); c++) {
        row.push(sheet.cells[cellKey(r, c)]?.display ?? "");
      }
      matrix.push(row);
    }
    return matrix;
  }, [activePos, selEnd, sheet.cells]);

  const handleSendToWord = () => {
    if (!onSendTableToWord) return;
    const matrix = extractSelectedMatrix();
    const rowsHtml = matrix
      .map((row, ri) => {
        const tag = ri === 0 ? "th" : "td";
        return `<tr>${row.map((v) => `<${tag}>${v.replace(/</g, "&lt;")}</${tag}>`).join("")}</tr>`;
      })
      .join("");
    onSendTableToWord(`<table><tbody>${rowsHtml}</tbody></table><p></p>`);
  };

  const handleSendToSlide = () => {
    if (!onSendTableToSlide) return;
    onSendTableToSlide(`${wb.title} — ${sheet.name}`, extractSelectedMatrix());
  };

  const isSelected = (r: number, c: number) =>
    r >= Math.min(activePos.r, selEnd.r) &&
    r <= Math.max(activePos.r, selEnd.r) &&
    c >= Math.min(activePos.c, selEnd.c) &&
    c <= Math.max(activePos.c, selEnd.c);

  const filterLower = filterText.trim().toLowerCase();

  // Live Excel-style Formula Assist (non-blocking docked bar + active parameter index)
  const formulaAssist = useMemo(() => {
    if (!editing || !editValue.startsWith("=")) {
      return { suggestions: [] as FormulaDoc[], prefix: "", activeFn: null as FormulaDoc | null, activeArgIdx: 0 };
    }
    // Find the innermost unclosed function call: e.g. =SUMIF(B2:B10, "Sinh hoạt",
    let depth = 0;
    let openParenPos = -1;
    let inQuotes = false;
    for (let i = editValue.length - 1; i >= 0; i--) {
      const ch = editValue[i];
      if (ch === '"') inQuotes = !inQuotes;
      if (inQuotes) continue;
      if (ch === ")") depth++;
      else if (ch === "(") {
        if (depth === 0) { openParenPos = i; break; }
        depth--;
      }
    }
    let activeFn: FormulaDoc | null = null;
    let activeArgIdx = 0;
    if (openParenPos > 0) {
      const fnMatch = editValue.slice(0, openParenPos).match(/([A-Za-z]+)$/);
      if (fnMatch) {
        activeFn = FORMULA_CATALOG.find((f) => f.name.toUpperCase() === fnMatch[1].toUpperCase()) ?? null;
      }
      // Count commas inside this function call at depth 0
      let innerDepth = 0;
      let q = false;
      for (let i = openParenPos + 1; i < editValue.length; i++) {
        const ch = editValue[i];
        if (ch === '"') q = !q;
        if (q) continue;
        if (ch === "(") innerDepth++;
        else if (ch === ")") innerDepth--;
        else if ((ch === "," || ch === ";") && innerDepth === 0) activeArgIdx++;
      }
    }

    // Match function prefix right after =, (, ,, +, -, *, /, &
    const m = editValue.match(/(?:^=|[=(,+\-*/&]\s*)([A-Za-z]*)$/);
    if (!m || (activeFn && !m[1])) {
      return { suggestions: [] as FormulaDoc[], prefix: "", activeFn, activeArgIdx };
    }
    const prefix = m[1].toUpperCase();
    let list: FormulaDoc[];
    if (!prefix) {
      const popular = ["SUM", "AVERAGE", "IF", "ROW", "SUBTOTAL", "COUNTA", "SEQUENCE", "VLOOKUP", "XLOOKUP", "SUMIF", "COUNTIF", "ROUND", "MAX", "MIN", "IFERROR"];
      list = popular
        .map((n) => FORMULA_CATALOG.find((f) => f.name === n))
        .filter((x): x is FormulaDoc => Boolean(x));
    } else if (prefix === "STT" || prefix === "SO") {
      const sttNames = ["ROW", "COUNTA", "SUBTOTAL", "SEQUENCE", "COLUMN"];
      list = sttNames
        .map((n) => FORMULA_CATALOG.find((f) => f.name === n))
        .filter((x): x is FormulaDoc => Boolean(x));
    } else {
      const starts = FORMULA_CATALOG.filter((f) => f.name.startsWith(prefix));
      const contains = FORMULA_CATALOG.filter((f) => !f.name.startsWith(prefix) && f.name.includes(prefix));
      list = [...starts, ...contains].slice(0, 12);
    }
    return { suggestions: list, prefix, activeFn, activeArgIdx };
  }, [editing, editValue]);

  useEffect(() => {
    setAcIdx(0);
  }, [formulaAssist.prefix, formulaAssist.suggestions.length]);

  const applyFormulaSuggestion = useCallback(
    (fnName: string) => {
      formulaRefTokenRef.current = null;
      setActiveRefToken(null);
      const prev = editValueRef.current;
      const m = prev.match(/([A-Za-z]*)$/);
      const prefixLen = m ? m[1].length : 0;
      const next = `${prev.slice(0, prev.length - prefixLen)}${fnName}(`;
      setEditValue(next);
      focusActiveEditor(next.length);
    },
    [focusActiveEditor]
  );

  const insertFormulaSnippet = useCallback(
    (snippet: string) => {
      formulaRefTokenRef.current = null;
      setActiveRefToken(null);
      const prev = editValueRef.current;
      const pos = getActiveCursorPos();
      const next = `${prev.slice(0, pos)}${snippet}${prev.slice(pos)}`;
      setEditValue(next);
      focusActiveEditor(pos + snippet.length);
    },
    [getActiveCursorPos, focusActiveEditor]
  );

  const handleFormulaKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>, moveDownOnEnter: boolean) => {
      if (e.key === "F4" && editValueRef.current.startsWith("=")) {
        e.preventDefault();
        const cur = e.currentTarget.selectionStart ?? editValueRef.current.length;
        const toggled = toggleF4AbsoluteAtCursor(editValueRef.current, cur);
        if (toggled) {
          setEditValue(toggled.nextValue);
          if (formulaRefTokenRef.current) {
            const delta = toggled.nextValue.length - editValueRef.current.length;
            const nextTok = { start: formulaRefTokenRef.current.start, end: formulaRefTokenRef.current.end + delta };
            formulaRefTokenRef.current = nextTok;
            setActiveRefToken(nextTok);
          }
          focusActiveEditor(toggled.nextCursor);
        }
        return;
      }
      if (formulaAssist.suggestions.length > 0) {
        if (e.key === "ArrowDown") { e.preventDefault(); setAcIdx((i) => (i + 1) % formulaAssist.suggestions.length); return; }
        if (e.key === "ArrowUp") { e.preventDefault(); setAcIdx((i) => (i - 1 + formulaAssist.suggestions.length) % formulaAssist.suggestions.length); return; }
        if (e.key === "Tab") { e.preventDefault(); applyFormulaSuggestion(formulaAssist.suggestions[acIdx]?.name ?? formulaAssist.suggestions[0].name); return; }
      }
      if (e.key === "Tab") {
        e.preventDefault();
        const origin = formulaOriginRef.current ?? { sheetIdx, r: activePos.r, c: activePos.c };
        finishEditing(true, false);
        const nextC = Math.max(0, Math.min(sheet.cols - 1, origin.c + (e.shiftKey ? -1 : 1)));
        setActivePos({ r: origin.r, c: nextC });
        setSelEnd({ r: origin.r, c: nextC });
      } else if (e.key === "Enter") {
        e.preventDefault();
        finishEditing(true, moveDownOnEnter);
      } else if (e.key === "Escape") {
        e.preventDefault();
        finishEditing(false, false);
      }
    },
    [formulaAssist.suggestions, acIdx, applyFormulaSuggestion, finishEditing, focusActiveEditor, sheetIdx, activePos.r, activePos.c, sheet.cols]
  );

  const isFormulaPickMode = editing && editValue.startsWith("=");
  const isViewingOriginSheet = !formulaOriginRef.current || formulaOriginRef.current.sheetIdx === sheetIdx;

  const mergeLookup = useMemo(() => {
    const spans = new Map<string, { rowSpan: number; colSpan: number }>();
    const covered = new Set<string>();
    for (const ref of sheet.merges ?? []) {
      const m = ref.match(/^([A-Z]+)(\d+):([A-Z]+)(\d+)$/i);
      if (!m) continue;
      const c1 = colLetterToIdx(m[1]);
      const r1 = parseInt(m[2], 10) - 1;
      const c2 = colLetterToIdx(m[3]);
      const r2 = parseInt(m[4], 10) - 1;
      const minR = Math.min(r1, r2), maxR = Math.max(r1, r2);
      const minC = Math.min(c1, c2), maxC = Math.max(c1, c2);
      spans.set(`${minR}:${minC}`, { rowSpan: maxR - minR + 1, colSpan: maxC - minC + 1 });
      for (let rr = minR; rr <= maxR; rr++) {
        for (let cc = minC; cc <= maxC; cc++) {
          if (rr !== minR || cc !== minC) covered.add(`${rr}:${cc}`);
        }
      }
    }
    return { spans, covered };
  }, [sheet.merges]);

  const formulaHighlights = useMemo(() => {
    if (!isFormulaPickMode) return [] as FormulaHighlight[];
    return parseFormulaHighlights(editValue, sheet.name, isViewingOriginSheet, activeRefToken);
  }, [isFormulaPickMode, editValue, sheet.name, isViewingOriginSheet, activeRefToken]);

  const originCellLabel = useMemo(() => {
    if (!editing || !formulaOriginRef.current) return activeKey;
    const orig = formulaOriginRef.current;
    const origSheet = wb.sheets[orig.sheetIdx];
    const key = cellKey(orig.r, orig.c);
    return orig.sheetIdx !== sheetIdx && origSheet ? `${origSheet.name}!${key}` : key;
  }, [editing, activeKey, wb.sheets, sheetIdx]);

  const handleFormulaCellPickDown = useCallback(
    (r: number, c: number): boolean => {
      if (!editing || !editValueRef.current.startsWith("=")) return false;
      const origin = formulaOriginRef.current ?? { sheetIdx, r: activePos.r, c: activePos.c };
      if (origin.sheetIdx === sheetIdx && origin.r === r && origin.c === c) return false;

      const curVal = editValueRef.current;
      const existingTok = formulaRefTokenRef.current;
      const cursor = getActiveCursorPos();
      const beforeCursor = curVal.slice(0, cursor);
      const canInsertAtCursor = /[=(,;+\-*/&<>^:]\s*$/.test(beforeCursor);
      if (!existingTok && !canInsertAtCursor) return false;

      suppressBlurRef.current = true;
      const needsQuote = /[^A-Za-z0-9_]/.test(sheet.name);
      const sheetPrefix = origin.sheetIdx !== sheetIdx ? `${needsQuote ? `'${sheet.name.replace(/'/g, "''")}'` : sheet.name}!` : "";
      const refText = `${sheetPrefix}${cellKey(r, c)}`;
      formulaPickAnchorRef.current = { r, c, sheetPrefix };

      let nextVal: string;
      let nextTok: { start: number; end: number };
      if (existingTok && existingTok.start <= curVal.length && existingTok.end <= curVal.length) {
        nextVal = `${curVal.slice(0, existingTok.start)}${refText}${curVal.slice(existingTok.end)}`;
        nextTok = { start: existingTok.start, end: existingTok.start + refText.length };
      } else {
        nextVal = `${curVal.slice(0, cursor)}${refText}${curVal.slice(cursor)}`;
        nextTok = { start: cursor, end: cursor + refText.length };
      }
      formulaRefTokenRef.current = nextTok;
      setActiveRefToken(nextTok);
      setEditValue(nextVal);
      return true;
    },
    [editing, sheetIdx, activePos, sheet.name, getActiveCursorPos]
  );

  const handleFormulaCellPickDrag = useCallback((r: number, c: number) => {
    const anchor = formulaPickAnchorRef.current;
    const tok = formulaRefTokenRef.current;
    if (!anchor || !tok) return;
    const r1 = Math.min(anchor.r, r);
    const r2 = Math.max(anchor.r, r);
    const c1 = Math.min(anchor.c, c);
    const c2 = Math.max(anchor.c, c);
    const refText =
      r1 === r2 && c1 === c2
        ? `${anchor.sheetPrefix}${cellKey(r1, c1)}`
        : `${anchor.sheetPrefix}${cellKey(r1, c1)}:${cellKey(r2, c2)}`;
    const curVal = editValueRef.current;
    if (tok.start > curVal.length || tok.end > curVal.length) return;
    const nextVal = `${curVal.slice(0, tok.start)}${refText}${curVal.slice(tok.end)}`;
    const nextTok = { start: tok.start, end: tok.start + refText.length };
    formulaRefTokenRef.current = nextTok;
    setActiveRefToken(nextTok);
    setEditValue(nextVal);
  }, []);

  const handleApplySheetTemplate = useCallback(
    async (tpl: SheetTemplateItem) => {
      const built = tpl.build();
      const prevWb = structuredClone(wb);
      setUndoStack((st) => [...st.slice(-29), prevWb]);
      setRedoStack([]);
      const existingNames = new Set(wb.sheets.map((s) => s.name));
      let uniqueName = built.name;
      let suffix = 2;
      while (existingNames.has(uniqueName)) {
        uniqueName = `${built.name} (${suffix++})`;
      }
      built.name = uniqueName;
      let nextWb: WorkbookData = { ...wb, sheets: [...wb.sheets, built] };
      try {
        nextWb = await sheetApi.recalcWorkbook(nextWb);
      } catch {}
      setWb(nextWb);
      setSheetIdx(nextWb.sheets.length - 1);
      setActivePos({ r: 0, c: 0 });
      setSelEnd({ r: 0, c: 0 });
      setDirty(true);
      setStatusMsg(t(`Đã tạo mẫu "${lang === "en" ? tpl.nameEn : tpl.nameVi}"`, `Created template "${lang === "en" ? tpl.nameEn : tpl.nameVi}"`));
    },
    [wb, t, lang]
  );

  const handleRunQuickMacro = useCallback(
    (kind: "accounting" | "zebra" | "dedup" | "total_vnd") => {
      if (kind === "dedup") {
        handleRemoveDuplicates();
        return;
      }
      if (kind === "accounting") {
        const r1 = Math.min(activePos.r, selEnd.r);
        const r2 = Math.max(activePos.r, selEnd.r);
        const c1 = Math.min(activePos.c, selEnd.c);
        const c2 = Math.max(activePos.c, selEnd.c);
        updateCurrentSheet((s) => {
          for (let r = r1; r <= r2; r++) {
            for (let c = c1; c <= c2; c++) {
              const k = cellKey(r, c);
              const existing = s.cells[k];
              if (!existing) continue;
              s.cells[k] = {
                ...existing,
                style: { ...existing.style, num_format: "accounting_vnd", align: "right", border: existing.style.border ?? "all" },
              };
            }
          }
          return s;
        }, true);
        setStatusMsg(t("Đã định dạng vùng chọn theo chuẩn Kế toán VNĐ", "Formatted selection as Accounting VND"));
        return;
      }
      if (kind === "zebra") {
        updateCurrentSheet((s) => {
          let maxR = 0, maxC = 0;
          for (const k of Object.keys(s.cells)) {
            const m = k.match(/^([A-Z]+)(\d+)$/);
            if (!m) continue;
            maxC = Math.max(maxC, colLetterToIdx(m[1]));
            maxR = Math.max(maxR, parseInt(m[2], 10) - 1);
          }
          for (let r = 1; r <= maxR; r++) {
            for (let c = 0; c <= maxC; c++) {
              const k = cellKey(r, c);
              const existing = s.cells[k] ?? { raw: "", display: "", style: { bold: false, italic: false } };
              s.cells[k] = {
                ...existing,
                style: { ...existing.style, bg: r % 2 === 0 ? "#f8fafc" : undefined },
              };
            }
          }
          return s;
        }, false);
        setStatusMsg(t("Đã tô màu dòng xen kẽ (Zebra)", "Applied alternating row shading"));
        return;
      }
      if (kind === "total_vnd") {
        let maxR = 0;
        for (const k of Object.keys(sheet.cells)) {
          const m = k.match(/^([A-Z]+)(\d+)$/);
          if (m) maxR = Math.max(maxR, parseInt(m[2], 10) - 1);
        }
        const totR = maxR + 1;
        const colL = colToLetter(activePos.c);
        updateCurrentSheet((s) => {
          if (totR + 2 >= s.rows) s.rows = totR + 10;
          s.cells[cellKey(totR, 0)] = {
            raw: t("TỔNG CỘNG", "TOTAL"),
            display: t("TỔNG CỘNG", "TOTAL"),
            style: { bold: true, italic: false, bg: "#fef9c3", border: "bottom_double" },
          };
          s.cells[cellKey(totR, activePos.c)] = {
            raw: `=SUM(${colL}2:${colL}${totR})`,
            display: "",
            style: { bold: true, italic: false, align: "right", num_format: "accounting_vnd", bg: "#fef9c3", border: "bottom_double" },
          };
          s.cells[cellKey(totR + 1, 0)] = {
            raw: t("Bằng chữ:", "In words:"),
            display: t("Bằng chữ:", "In words:"),
            style: { bold: true, italic: true },
          };
          s.cells[cellKey(totR + 1, 1)] = {
            raw: `=VND(${colL}${totR + 1})`,
            display: "",
            style: { bold: false, italic: true, color: "#1d4ed8" },
          };
          return s;
        }, true);
        setStatusMsg(t(`Đã chèn dòng Tổng + Đọc chữ VND tại dòng ${totR + 1}`, `Inserted Total + VND Words at row ${totR + 1}`));
      }
    },
    [activePos, selEnd, sheet.cells, handleRemoveDuplicates, updateCurrentSheet, t]
  );

  const dupValSet = useMemo(() => {
    if (!highlightDuplicates) return new Set<string>();
    const counts = new Map<string, number>();
    for (const c of Object.values(sheet.cells)) {
      const v = (c?.display ?? "").trim().toLowerCase();
      if (!v) continue;
      counts.set(v, (counts.get(v) ?? 0) + 1);
    }
    const dups = new Set<string>();
    for (const [k, n] of counts.entries()) {
      if (n > 1) dups.add(k);
    }
    return dups;
  }, [highlightDuplicates, sheet.cells]);

  return (
    <div className="office-module-root" onMouseUp={() => setDraggingSel(false)}>
      <div className="ribbon-shell no-print">
        {/* ROW 1: Unified Ribbon Tab Bar */}
        <div className="ribbon-tabbar">
          <div className="ribbon-tabs-left">
          {/* File Dropdown */}
          <div style={{ position: "relative" }}>
            <button
              type="button"
              className="ribbon-file-btn"
              onClick={() => { setFileMenuOpen((v) => !v); setEditMenuOpen(false); setHistoryOpen(false); }}
            >
              <Menu size={13} /> {t("Tệp", "File")}
            </button>
            {fileMenuOpen && (
              <div
                style={{
                  position: "absolute", top: "100%", left: 0, zIndex: 90, marginTop: 4, minWidth: 215,
                  background: "var(--bg-surface)", border: "1px solid var(--border)", borderRadius: 8,
                  padding: 5, display: "flex", flexDirection: "column", gap: 2, boxShadow: "0 12px 28px rgba(0,0,0,0.22)",
                }}
                onMouseLeave={() => setFileMenuOpen(false)}
              >
                <button type="button" className="btn" style={{ justifyContent: "flex-start", fontSize: 12 }} onClick={() => { setFileMenuOpen(false); handleNew(); }}><FilePlus2 size={13} /> {t("Bảng tính mới", "New Workbook")}</button>
                <button type="button" className="btn" style={{ justifyContent: "flex-start", fontSize: 12 }} onClick={() => { setFileMenuOpen(false); handleOpen(); }}><FolderOpen size={13} /> {t("Mở tệp (.xlsx / .csv)...", "Open (.xlsx / .csv)...")}</button>
                <button type="button" className="btn" style={{ justifyContent: "space-between", fontSize: 12 }} onClick={() => { setFileMenuOpen(false); handleSave(); }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Save size={13} /> {t("Lưu", "Save")}</span>
                  <span style={{ opacity: 0.6, fontSize: 11 }}>Ctrl+S</span>
                </button>
                <div style={{ height: 1, background: "var(--border)", margin: "3px 0" }} />
                <button type="button" className="btn" style={{ justifyContent: "flex-start", fontSize: 12 }} onClick={() => { setFileMenuOpen(false); handleSaveAs("xlsx"); }}><FileDown size={13} /> {t("Xuất sang .xlsx", "Export .xlsx")}</button>
                <button type="button" className="btn" style={{ justifyContent: "flex-start", fontSize: 12 }} onClick={() => { setFileMenuOpen(false); handleSaveAs("csv"); }}><FileDown size={13} /> {t("Xuất sang CSV", "Export CSV")}</button>
                <div style={{ height: 1, background: "var(--border)", margin: "3px 0" }} />
                <button type="button" className="btn" style={{ justifyContent: "flex-start", fontSize: 12 }} onClick={() => { setFileMenuOpen(false); window.print(); }}><Printer size={13} /> {t("In bảng tính", "Print Sheet")}</button>
              </div>
            )}
          </div>

          {/* Edit Dropdown */}
          <div style={{ position: "relative" }}>
            <button
              type="button"
              className={`ribbon-tab-btn ${editMenuOpen ? "active" : ""}`}
              onClick={() => { setEditMenuOpen((v) => !v); setFileMenuOpen(false); setHistoryOpen(false); }}
              title={t("Menu Chỉnh sửa (Hoàn tác, Phục hồi, Lịch sử, Tab...)", "Edit menu (Undo, Redo, History, Tab...)")}
            >
              {t("Chỉnh sửa ▾", "Edit ▾")}
            </button>
            {editMenuOpen && (
              <div
                style={{
                  position: "absolute", top: "100%", left: 0, zIndex: 90, marginTop: 4, minWidth: 235,
                  background: "var(--bg-surface)", border: "1px solid var(--border)", borderRadius: 8,
                  padding: 5, display: "flex", flexDirection: "column", gap: 2, boxShadow: "0 12px 28px rgba(0,0,0,0.22)",
                }}
                onMouseLeave={() => setEditMenuOpen(false)}
              >
                <button type="button" className="btn" disabled={undoStack.length === 0} style={{ justifyContent: "space-between", fontSize: 12 }} onClick={() => { setEditMenuOpen(false); handleUndo(); }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Undo2 size={13} /> {t("Hoàn tác", "Undo")}</span>
                  <span style={{ opacity: 0.6, fontSize: 11 }}>Ctrl+Z</span>
                </button>
                <button type="button" className="btn" disabled={redoStack.length === 0} style={{ justifyContent: "space-between", fontSize: 12 }} onClick={() => { setEditMenuOpen(false); handleRedo(); }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Redo2 size={13} /> {t("Phục hồi / Làm lại", "Redo")}</span>
                  <span style={{ opacity: 0.6, fontSize: 11 }}>Ctrl+Y</span>
                </button>
                <button type="button" className="btn" style={{ justifyContent: "space-between", fontSize: 12 }} onClick={() => { setEditMenuOpen(false); setHistoryOpen((v) => !v); }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><History size={13} /> {t("Lịch sử chỉnh sửa", "Edit History")} ({editHistory.length})</span>
                </button>
                <div style={{ height: 1, background: "var(--border)", margin: "3px 0" }} />
                <button type="button" className="btn" style={{ justifyContent: "space-between", fontSize: 12 }} onClick={() => { setEditMenuOpen(false); handleCutSelection(); }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Scissors size={13} /> {t("Cắt", "Cut")}</span>
                  <span style={{ opacity: 0.6, fontSize: 11 }}>Ctrl+X</span>
                </button>
                <button type="button" className="btn" style={{ justifyContent: "space-between", fontSize: 12 }} onClick={() => { setEditMenuOpen(false); handleCopySelection(); }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Copy size={13} /> {t("Sao chép", "Copy")}</span>
                  <span style={{ opacity: 0.6, fontSize: 11 }}>Ctrl+C</span>
                </button>
                <button type="button" className="btn" style={{ justifyContent: "space-between", fontSize: 12 }} onClick={() => { setEditMenuOpen(false); handlePasteSelection(); }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><ClipboardPaste size={13} /> {t("Dán", "Paste")}</span>
                  <span style={{ opacity: 0.6, fontSize: 11 }}>Ctrl+V</span>
                </button>
                <button type="button" className="btn" style={{ justifyContent: "space-between", fontSize: 12 }} onClick={() => { setEditMenuOpen(false); handlePasteValuesOnly(); }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><ClipboardPaste size={13} /> {t("Dán chỉ giá trị", "Paste Values")}</span>
                  <span style={{ opacity: 0.6, fontSize: 11 }}>Ctrl+Shift+V</span>
                </button>
                <div style={{ height: 1, background: "var(--border)", margin: "3px 0" }} />
                <button type="button" className="btn" style={{ justifyContent: "space-between", fontSize: 12 }} onClick={() => { setEditMenuOpen(false); const nextC = Math.min(sheet.cols - 1, activePos.c + 1); setActivePos({ r: activePos.r, c: nextC }); setSelEnd({ r: activePos.r, c: nextC }); }}>
                  <span>⇥ {t("Ô tiếp theo (Tab)", "Next Cell (Tab)")}</span>
                  <span style={{ opacity: 0.6, fontSize: 11 }}>Tab</span>
                </button>
                <button type="button" className="btn" style={{ justifyContent: "space-between", fontSize: 12 }} onClick={() => { setEditMenuOpen(false); setFindOpen(true); setReplaceOpen(true); }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Search size={13} /> {t("Tìm & Thay thế", "Find & Replace")}</span>
                  <span style={{ opacity: 0.6, fontSize: 11 }}>Ctrl+H</span>
                </button>
                <button type="button" className="btn" style={{ justifyContent: "space-between", fontSize: 12 }} onClick={() => { setEditMenuOpen(false); setActivePos({ r: 0, c: 0 }); setSelEnd({ r: sheet.rows - 1, c: sheet.cols - 1 }); }}>
                  <span>{t("Chọn tất cả", "Select All")}</span>
                  <span style={{ opacity: 0.6, fontSize: 11 }}>Ctrl+A</span>
                </button>
                <button type="button" className="btn" style={{ justifyContent: "space-between", fontSize: 12, color: "var(--danger)" }} onClick={() => { setEditMenuOpen(false); handleClearSelection(); }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Trash2 size={13} /> {t("Xóa nội dung", "Clear Contents")}</span>
                  <span style={{ opacity: 0.6, fontSize: 11 }}>Del</span>
                </button>
              </div>
            )}
          </div>

          {/* 7 Ribbon Tabs */}
          {(
            [
              ["home", t("Trang chủ", "Home")],
              ["formulas", t("Công thức", "Formulas")],
              ["data", t("Dữ liệu", "Data")],
              ["templates", t("Mẫu KT", "Templates")],
              ["view", t("Xem", "View")],
              ["scripts", t("Script & AI", "Scripts & AI")],
              ["help", t("Trợ giúp", "Help")],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`ribbon-tab-btn ${ribbonTab === id && !ribbonCollapsed ? "active" : ""}`}
              onClick={() => { setRibbonTab(id); setRibbonCollapsed(false); }}
            >
              {label}
            </button>
          ))}
          </div>

          {/* Quick Access Right */}
          <div className="ribbon-quick-right">
            <button type="button" className="btn btn-icon" disabled={undoStack.length === 0} onClick={handleUndo} title="Undo (Ctrl+Z)"><Undo2 size={13} /></button>
            <button type="button" className="btn btn-icon" disabled={redoStack.length === 0} onClick={handleRedo} title="Redo (Ctrl+Y)"><Redo2 size={13} /></button>
            <div style={{ position: "relative" }}>
              <button
                type="button"
                className={`btn btn-icon ${historyOpen ? "active" : ""}`}
                onClick={() => { setHistoryOpen((v) => !v); setEditMenuOpen(false); setFileMenuOpen(false); }}
                title={t(`Lịch sử chỉnh sửa (${editHistory.length} mốc)`, `Edit History (${editHistory.length} snapshots)`)}
              >
                <History size={13} />
              </button>
              {historyOpen && (
                <div
                  style={{
                    position: "absolute", top: "100%", right: 0, zIndex: 90, marginTop: 4, width: 280, maxHeight: 320,
                    overflowY: "auto", background: "var(--bg-surface)", border: "1px solid var(--border)", borderRadius: 8,
                    padding: 8, display: "flex", flexDirection: "column", gap: 6, boxShadow: "0 14px 32px rgba(0,0,0,0.24)",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12, fontWeight: 700 }}>
                    <span>{t("Lịch sử chỉnh sửa", "Edit History")} ({editHistory.length})</span>
                    <button type="button" className="btn btn-icon" style={{ width: 22, height: 22 }} onClick={() => setHistoryOpen(false)}><X size={12} /></button>
                  </div>
                  {editHistory.length === 0 ? (
                    <div style={{ fontSize: 11.5, color: "var(--text-muted)", padding: "8px 4px" }}>
                      {t("Chưa có thay đổi nào. Mọi thao tác sửa ô, dán, sắp xếp sẽ tự lưu mốc tại đây.", "No edits yet. Every edit automatically records a restore point here.")}
                    </div>
                  ) : (
                    editHistory.map((item) => (
                      <div key={item.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, padding: "5px 6px", borderRadius: 6, background: "var(--bg-surface-2)", fontSize: 11.5 }}>
                        <div style={{ overflow: "hidden" }}>
                          <div style={{ fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.label}</div>
                          <div style={{ fontSize: 10.5, color: "var(--text-muted)" }}>{item.time}</div>
                        </div>
                        <button
                          type="button"
                          className="btn btn-primary"
                          style={{ fontSize: 10.5, padding: "2px 7px", flexShrink: 0 }}
                          onClick={() => {
                            setUndoStack((st) => [...st.slice(-29), structuredClone(wb)]);
                            setRedoStack([]);
                            setWb(structuredClone(item.wb));
                            setDirty(true);
                            setHistoryOpen(false);
                            setStatusMsg(t(`Đã khôi phục mốc lịch sử lúc ${item.time}`, `Restored snapshot from ${item.time}`));
                          }}
                        >
                          {t("Khôi phục", "Restore")}
                        </button>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
            <button type="button" className="btn btn-primary" style={{ height: 24, fontSize: 11.5, padding: "0 8px" }} onClick={handleSave}><Save size={12} /> {t("Lưu", "Save")}</button>
            <button
              type="button"
              className="btn btn-icon"
              onClick={() => setRibbonCollapsed((v) => !v)}
              title={ribbonCollapsed ? t("Mở rộng thanh công cụ", "Expand Ribbon") : t("Thu gọn thanh công cụ", "Collapse Ribbon")}
            >
              {ribbonCollapsed ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
            </button>
          </div>
        </div>

        {/* ROW 2: Ribbon Tab Body */}
        {!ribbonCollapsed && (
          <div className="ribbon-body">
            {ribbonTab === "home" && (
              <>
                <div className="ribbon-group">
                  <div className="ribbon-group-content">
                    <div className="ribbon-row">
                      <button type="button" className="btn btn-icon" onClick={handleCutSelection} title={t("Cắt (Ctrl+X)", "Cut (Ctrl+X)")}><Scissors size={14} /></button>
                      <button type="button" className="btn btn-icon" onClick={handleCopySelection} title={t("Sao chép (Ctrl+C)", "Copy (Ctrl+C)")}><Copy size={14} /></button>
                      <button type="button" className="btn btn-icon" onClick={handlePasteSelection} title={t("Dán công thức (Ctrl+V)", "Paste (Ctrl+V)")}><ClipboardPaste size={14} /></button>
                    </div>
                    <div className="ribbon-row">
                      <button type="button" className="ribbon-btn-sm" onClick={handlePasteValuesOnly} title={t("Dán chỉ giá trị (Ctrl+Shift+V)", "Paste values only")}>{t("Dán GT", "Val")}</button>
                      <button type="button" className={`ribbon-btn-sm ${findOpen ? "active" : ""}`} onClick={() => setFindOpen((v) => !v)} title="Ctrl+F / Ctrl+H"><Search size={12} /> {t("Tìm", "Find")}</button>
                    </div>
                  </div>
                  <div className="ribbon-group-label">{t("Khay nhớ", "Clipboard")}</div>
                </div>

                <div className="ribbon-group">
                  <div className="ribbon-group-content">
                    <div className="ribbon-row">
                      <button type="button" className={`btn btn-icon ${activeCell?.style.bold ? "active" : ""}`} onClick={() => applyStyleToSelection({ bold: !activeCell?.style.bold })} title="Ctrl+B"><Bold size={14} /></button>
                      <button type="button" className={`btn btn-icon ${activeCell?.style.italic ? "active" : ""}`} onClick={() => applyStyleToSelection({ italic: !activeCell?.style.italic })} title="Ctrl+I"><Italic size={14} /></button>
                      <button type="button" className={`btn btn-icon ${activeCell?.style.underline ? "active" : ""}`} onClick={() => applyStyleToSelection({ underline: !activeCell?.style.underline })} title="Ctrl+U"><Underline size={14} /></button>
                      <select
                        className="input-field"
                        style={{ width: 52, height: 24, padding: "0 4px", fontSize: 12 }}
                        title={t("Cỡ chữ ô", "Font Size")}
                        value={activeCell?.style.font_size ?? 13}
                        onChange={(e) => applyStyleToSelection({ font_size: Number(e.target.value) })}
                      >
                        {[10, 11, 12, 13, 14, 16, 18, 20, 24].map((sz) => <option key={sz} value={sz}>{sz}</option>)}
                      </select>
                    </div>
                    <div className="ribbon-row">
                      <input type="color" title={t("Màu nền ô", "Fill")} defaultValue="#fef9c3" onChange={(e) => applyStyleToSelection({ bg: e.target.value })} style={{ width: 22, height: 22, padding: 1, border: "1px solid var(--border)", borderRadius: 4 }} />
                      <input type="color" title={t("Màu chữ", "Color")} defaultValue="#111827" onChange={(e) => applyStyleToSelection({ color: e.target.value })} style={{ width: 22, height: 22, padding: 1, border: "1px solid var(--border)", borderRadius: 4 }} />
                      <button type="button" className="btn btn-icon" onClick={() => applyStyleToSelection({ bg: undefined, color: undefined })} title={t("Xóa màu ô", "Clear fill & text color")}><X size={12} /></button>
                      <select
                        className="input-field"
                        style={{ width: 88, height: 24, padding: "0 4px", fontSize: 11.5 }}
                        title={t("Kẻ viền ô", "Cell Borders")}
                        value={activeCell?.style.border ?? "none"}
                        onChange={(e) => applyStyleToSelection({ border: e.target.value === "none" ? undefined : (e.target.value as CellStyle["border"]) })}
                      >
                        <option value="none">{t("Không viền", "No Border")}</option>
                        <option value="all">{t("Kẻ tất cả", "All Borders")}</option>
                        <option value="bottom">{t("Gạch đáy", "Bottom")}</option>
                        <option value="bottom_double">{t("Gạch đôi KT", "Double")}</option>
                      </select>
                    </div>
                  </div>
                  <div className="ribbon-group-label">{t("Phông & Viền", "Font & Border")}</div>
                </div>

                <div className="ribbon-group">
                  <div className="ribbon-group-content">
                    <div className="ribbon-row">
                      <button type="button" className="btn btn-icon" onClick={() => applyStyleToSelection({ align: "left" })} title={t("Căn trái", "Align Left")}><AlignLeft size={14} /></button>
                      <button type="button" className="btn btn-icon" onClick={() => applyStyleToSelection({ align: "center" })} title={t("Căn giữa", "Align Center")}><AlignCenter size={14} /></button>
                      <button type="button" className="btn btn-icon" onClick={() => applyStyleToSelection({ align: "right" })} title={t("Căn phải", "Align Right")}><AlignRight size={14} /></button>
                      <button type="button" className={`btn btn-icon ${activeCell?.style.wrap_text ? "active" : ""}`} onClick={() => applyStyleToSelection({ wrap_text: !activeCell?.style.wrap_text })} title={t("Xuống dòng (Wrap Text)", "Wrap Text")}><WrapText size={14} /></button>
                    </div>
                    <div className="ribbon-row">
                      <button type="button" className="ribbon-btn-sm" onClick={handleToggleMerge}>{t("Gộp ô", "Merge")}</button>
                      <button type="button" className="ribbon-btn-sm" onClick={() => handleInsertRow(activePos.r)} title={t("Chèn dòng mới phía trên", "Insert row above")}>+ {t("Dòng", "Row")}</button>
                      <button type="button" className="ribbon-btn-sm" onClick={() => handleInsertCol(activePos.c)} title={t("Chèn cột mới bên trái", "Insert column left")}>+ {t("Cột", "Col")}</button>
                    </div>
                  </div>
                  <div className="ribbon-group-label">{t("Căn lề & Ô", "Alignment & Cells")}</div>
                </div>

                <div className="ribbon-group">
                  <div className="ribbon-group-content">
                    <div className="ribbon-row">
                      <select
                        className="input-field"
                        style={{ maxWidth: 138, height: 24, fontSize: 11.5, padding: "0 4px" }}
                        value={activeCell?.style.num_format ?? "general"}
                        onChange={(e) => {
                          const fmt = e.target.value as CellStyle["num_format"];
                          const nextAlign =
                            fmt === "general"
                              ? undefined
                              : fmt === "date_vn" || fmt === "datetime_vn" || fmt === "time_vn"
                                ? "center"
                                : "right";
                          applyStyleToSelection({ num_format: fmt, align: nextAlign });
                        }}
                      >
                        <option value="general">{t("Chung", "General")}</option>
                        <option value="accounting_vnd">{t("Kế toán (đỏ)", "Accounting (Red)")}</option>
                        <option value="currency_vnd">{t("Tiền tệ (₫)", "Currency (₫)")}</option>
                        <option value="currency_usd">{t("Đô la ($)", "Currency ($)")}</option>
                        <option value="integer">{t("Số nguyên (#,##0)", "Integer (#,##0)")}</option>
                        <option value="number">{t("Số thập phân", "Decimal")}</option>
                        <option value="percent">{t("Phần trăm (%)", "Percent (%)")}</option>
                        <option value="date_vn">{t("Ngày (dd/mm/yyyy)", "Date (dd/mm/yyyy)")}</option>
                        <option value="datetime_vn">{t("Ngày giờ (dd/mm/yyyy HH:mm)", "DateTime")}</option>
                        <option value="time_vn">{t("Giờ (HH:mm:ss)", "Time (HH:mm:ss)")}</option>
                      </select>
                      <button type="button" className="ribbon-btn-sm" onClick={() => handleAdjustDecimals(-1)} title={t("Giảm số lẻ", "Decrease decimals")}>.0</button>
                      <button type="button" className="ribbon-btn-sm" onClick={() => handleAdjustDecimals(1)} title={t("Tăng số lẻ", "Increase decimals")}>.00</button>
                    </div>
                    <div className="ribbon-row">
                      <button type="button" className="ribbon-btn-sm" onClick={() => applyStyleToSelection({ num_format: "accounting_vnd", align: "right" })} title={t("Định dạng Kế toán VNĐ nhanh", "Quick Accounting VND")}>₫ {t("Kế toán", "Acct")}</button>
                      <button type="button" className="ribbon-btn-sm" onClick={() => applyStyleToSelection({ num_format: "percent", align: "right" })} title={t("Định dạng phần trăm", "Percent")}>%</button>
                      <button
                        type="button"
                        className="ribbon-btn-sm"
                        onMouseEnter={(e) => showFnTip("VND", e.currentTarget)}
                        onMouseLeave={() => setHoveredFn(null)}
                        onClick={() => { setHoveredFn(null); startEditing(activePos.r, activePos.c, "=VND(", "formula"); }}
                      >
                        123→VND
                      </button>
                    </div>
                  </div>
                  <div className="ribbon-group-label">{t("Định dạng số", "Number Format")}</div>
                </div>

                <div className="ribbon-group">
                  <div className="ribbon-group-content">
                    <div className="ribbon-row">
                      <button type="button" className="ribbon-btn-sm" style={{ fontWeight: 700 }} onClick={handleAutoSum} title="Alt+=">Σ AutoSum</button>
                      <button type="button" className="ribbon-btn-sm" onClick={handleAutoFillDown} title="Ctrl+D">Auto-Fill</button>
                      <div style={{ position: "relative" }}>
                        <button type="button" className={`ribbon-btn-sm ${sttMenuOpen ? "active" : ""}`} onClick={() => setSttMenuOpen((v) => !v)}>
                          <Hash size={12} /> STT ▾
                        </button>
                        {sttMenuOpen && (
                          <div
                            style={{
                              position: "absolute", top: "100%", right: 0, zIndex: 80, marginTop: 4, minWidth: 265,
                              background: "var(--bg-surface)", border: "1px solid var(--border)", borderRadius: 8,
                              padding: 6, display: "flex", flexDirection: "column", gap: 4, boxShadow: "0 12px 28px rgba(0,0,0,0.2)",
                            }}
                          >
                            <button type="button" className="btn" style={{ justifyContent: "flex-start", fontSize: 12 }} onClick={() => handleInsertStt("plain")}>1, 2, 3... — {t("Điền số thứ tự nhanh", "Fill plain 1, 2, 3...")}</button>
                            <button type="button" className="btn" style={{ justifyContent: "flex-start", fontSize: 12 }} onClick={() => handleInsertStt("row")}><code>=ROW()-1</code> — {t("Hàm STT tự động theo dòng", "Auto row serial")}</button>
                            <button type="button" className="btn" style={{ justifyContent: "flex-start", fontSize: 12 }} onClick={() => handleInsertStt("counta")}><code>=IF(...COUNTA)</code> — {t("STT bỏ qua dòng trống", "Skip blank rows")}</button>
                            <button type="button" className="btn" style={{ justifyContent: "flex-start", fontSize: 12 }} onClick={() => handleInsertStt("subtotal")}><code>=SUBTOTAL(3,...)</code> — {t("STT tự cập nhật khi lọc", "Filter-aware STT")}</button>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="ribbon-row">
                      <button type="button" className="ribbon-btn-sm" onClick={() => handleSortCol(true)} title="A → Z"><ArrowDownAZ size={12} /> A→Z</button>
                      <button type="button" className={`ribbon-btn-sm ${showFilter ? "active" : ""}`} onClick={() => { setShowFilter((v) => !v); if (showFilter) setFilterText(""); }}><Filter size={12} /> {t("Lọc", "Filter")}</button>
                      <button type="button" className="ribbon-btn-sm" onClick={() => setFormulaModalOpen(true)}><FunctionSquare size={12} /> fx</button>
                    </div>
                  </div>
                  <div className="ribbon-group-label">{t("Tính nhanh", "Quick Calc")}</div>
                </div>
              </>
            )}

            {ribbonTab === "formulas" && (
              <>
                <div className="ribbon-group">
                  <div className="ribbon-group-content">
                    <div className="ribbon-row">
                      <button type="button" className="btn btn-primary" style={{ height: 27, fontSize: 12 }} onClick={() => setFormulaModalOpen(true)}>
                        <FunctionSquare size={13} /> {t(`Thư viện ${FORMULA_CATALOG.length} hàm`, `${FORMULA_CATALOG.length} Functions`)}
                      </button>
                      <button type="button" className="ribbon-btn-sm" style={{ fontWeight: 700 }} onClick={handleAutoSum} title="Alt+=">Σ AutoSum</button>
                    </div>
                    <div className="ribbon-row">
                      <button type="button" className={`ribbon-btn-sm ${showFormulas ? "active" : ""}`} onClick={() => setShowFormulas((v) => !v)} title="Ctrl+~">
                        <Eye size={12} /> {t("Hiện công thức", "Show Formulas")}
                      </button>
                      <button
                        type="button"
                        className="ribbon-btn-sm"
                        onMouseEnter={(e) => showFnTip("VND", e.currentTarget)}
                        onMouseLeave={() => setHoveredFn(null)}
                        onClick={() => { setHoveredFn(null); startEditing(activePos.r, activePos.c, "=VND(", "formula"); }}
                      >
                        123→VND
                      </button>
                    </div>
                  </div>
                  <div className="ribbon-group-label">{t("Thư viện & Kiểm toán", "Library & Audit")}</div>
                </div>

                <div className="ribbon-group">
                  <div className="ribbon-group-content">
                    <div className="ribbon-row">
                      {["SUM", "AVERAGE", "COUNT", "COUNTA", "MAX", "MIN", "ROUND", "SUBTOTAL"].map((fn) => (
                        <button
                          key={fn}
                          type="button"
                          className="ribbon-btn-sm"
                          style={{ fontFamily: "Consolas, monospace", fontWeight: 700 }}
                          onMouseEnter={(e) => showFnTip(fn, e.currentTarget)}
                          onMouseLeave={() => setHoveredFn(null)}
                          onClick={() => { setHoveredFn(null); startEditing(activePos.r, activePos.c, `=${fn}(`, "formula"); }}
                        >
                          {fn}
                        </button>
                      ))}
                    </div>
                    <div className="ribbon-row">
                      {["IF", "IFS", "IFERROR", "SUMIF", "SUMIFS", "COUNTIF", "VLOOKUP", "XLOOKUP"].map((fn) => (
                        <button
                          key={fn}
                          type="button"
                          className="ribbon-btn-sm"
                          style={{ fontFamily: "Consolas, monospace" }}
                          onMouseEnter={(e) => showFnTip(fn, e.currentTarget)}
                          onMouseLeave={() => setHoveredFn(null)}
                          onClick={() => { setHoveredFn(null); startEditing(activePos.r, activePos.c, `=${fn}(`, "formula"); }}
                        >
                          {fn}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="ribbon-group-label">{t("Hàm Văn phòng & Tính toán", "Office & Calculation")}</div>
                </div>

                <div className="ribbon-group">
                  <div className="ribbon-group-content">
                    <div className="ribbon-row">
                      {["PMT", "IPMT", "PPMT", "NPV", "IRR", "RATE"].map((fn) => (
                        <button
                          key={fn}
                          type="button"
                          className="ribbon-btn-sm"
                          style={{ fontFamily: "Consolas, monospace", fontWeight: 700 }}
                          onMouseEnter={(e) => showFnTip(fn, e.currentTarget)}
                          onMouseLeave={() => setHoveredFn(null)}
                          onClick={() => { setHoveredFn(null); startEditing(activePos.r, activePos.c, `=${fn}(`, "formula"); }}
                        >
                          {fn}
                        </button>
                      ))}
                    </div>
                    <div className="ribbon-row">
                      {["SLN", "DB", "DDB", "AGGREGATE", "CEILING", "FLOOR"].map((fn) => (
                        <button
                          key={fn}
                          type="button"
                          className="ribbon-btn-sm"
                          style={{ fontFamily: "Consolas, monospace" }}
                          onMouseEnter={(e) => showFnTip(fn, e.currentTarget)}
                          onMouseLeave={() => setHoveredFn(null)}
                          onClick={() => { setHoveredFn(null); startEditing(activePos.r, activePos.c, `=${fn}(`, "formula"); }}
                        >
                          {fn}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="ribbon-group-label">{t("Tài chính & Kế toán", "Finance & Accounting")}</div>
                </div>

                <div className="ribbon-group">
                  <div className="ribbon-group-content">
                    <div className="ribbon-row">
                      {["CONCAT", "TEXTJOIN", "LEFT", "RIGHT", "TRIM", "TEXT"].map((fn) => (
                        <button
                          key={fn}
                          type="button"
                          className="ribbon-btn-sm"
                          style={{ fontFamily: "Consolas, monospace" }}
                          onMouseEnter={(e) => showFnTip(fn, e.currentTarget)}
                          onMouseLeave={() => setHoveredFn(null)}
                          onClick={() => { setHoveredFn(null); startEditing(activePos.r, activePos.c, `=${fn}(`, "formula"); }}
                        >
                          {fn}
                        </button>
                      ))}
                    </div>
                    <div className="ribbon-row">
                      {["TODAY", "DATEDIF", "DAYS360", "YEARFRAC", "ROW", "SEQUENCE"].map((fn) => (
                        <button
                          key={fn}
                          type="button"
                          className="ribbon-btn-sm"
                          style={{ fontFamily: "Consolas, monospace" }}
                          onMouseEnter={(e) => showFnTip(fn, e.currentTarget)}
                          onMouseLeave={() => setHoveredFn(null)}
                          onClick={() => { setHoveredFn(null); startEditing(activePos.r, activePos.c, `=${fn}(`, "formula"); }}
                        >
                          {fn}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="ribbon-group-label">{t("Văn bản & Ngày giờ", "Text & Date/Time")}</div>
                </div>
              </>
            )}

            {ribbonTab === "data" && (
              <>
                <div className="ribbon-group">
                  <div className="ribbon-group-content">
                    <div className="ribbon-row">
                      <button type="button" className="ribbon-btn-sm" onClick={() => handleSortCol(true)}><ArrowDownAZ size={13} /> A → Z</button>
                      <button type="button" className="ribbon-btn-sm" onClick={() => handleSortCol(false)}><ArrowUpZA size={13} /> Z → A</button>
                      <button type="button" className={`ribbon-btn-sm ${showFilter ? "active" : ""}`} onClick={() => { setShowFilter((v) => !v); if (showFilter) setFilterText(""); }}><Filter size={12} /> {t("Lọc dòng", "Filter")}</button>
                    </div>
                    <div className="ribbon-row">
                      <button type="button" className="ribbon-btn-sm" onClick={handleRemoveDuplicates}>{t("Xóa dòng trùng", "Remove Duplicates")}</button>
                      <button type="button" className={`ribbon-btn-sm ${highlightDuplicates ? "active" : ""}`} onClick={() => setHighlightDuplicates((v) => !v)}>
                        {t("Tô vàng ô trùng", "Highlight Duplicates")}
                      </button>
                    </div>
                  </div>
                  <div className="ribbon-group-label">{t("Sắp xếp & Làm sạch", "Sort & Clean")}</div>
                </div>

                <div className="ribbon-group">
                  <div className="ribbon-group-content">
                    <div className="ribbon-row">
                      <button type="button" className="ribbon-btn-sm" onClick={() => setPivotOpen(true)}><Table2 size={13} /> Pivot Table</button>
                      <button type="button" className="ribbon-btn-sm" onClick={() => setChartOpen(true)}><BarChart3 size={13} /> {t("Biểu đồ", "Chart")}</button>
                      <button type="button" className={`ribbon-btn-sm ${dataBars ? "active" : ""}`} onClick={() => setDataBars((v) => !v)}>{t("Thanh dữ liệu", "Data Bars")}</button>
                    </div>
                    <div className="ribbon-row">
                      {onSendTableToWord && (
                        <button type="button" className="ribbon-btn-sm" onClick={handleSendToWord}><FileText size={12} /> → {t("Văn bản", "Docs")}</button>
                      )}
                      {onSendTableToSlide && (
                        <button type="button" className="ribbon-btn-sm" onClick={handleSendToSlide}><Presentation size={12} /> → Slide</button>
                      )}
                    </div>
                  </div>
                  <div className="ribbon-group-label">{t("Phân tích & Liên thông", "Analytics & Export")}</div>
                </div>
              </>
            )}

            {ribbonTab === "templates" && (
              <div className="ribbon-group" style={{ flex: 1 }}>
                <div className="ribbon-group-content">
                  <div className="ribbon-row" style={{ flexWrap: "wrap", gap: 6 }}>
                    {SHEET_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        className="btn"
                        style={{ height: 30, fontSize: 12, gap: 6, padding: "0 10px" }}
                        onClick={() => handleApplySheetTemplate(tpl)}
                        title={`${tpl.badge} — ${lang === "en" ? tpl.nameEn : tpl.nameVi}`}
                      >
                        <LayoutTemplate size={13} />
                        <span>{lang === "en" ? tpl.nameEn : tpl.nameVi}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="ribbon-group-label">{t("6 Mẫu Kế toán — Ngân hàng — Nhân sự có sẵn công thức sống (Chèn thành Sheet mới)", "6 Ready-to-Use Accounting, Banking & HR Templates with Live Formulas")}</div>
              </div>
            )}

            {ribbonTab === "view" && (
              <>
                <div className="ribbon-group">
                  <div className="ribbon-group-content">
                    <div className="ribbon-row">
                      <button
                        type="button"
                        className={`ribbon-btn-sm ${sheet.freeze_header ? "active" : ""}`}
                        onClick={() => updateCurrentSheet((s) => ({ ...s, freeze_header: !s.freeze_header }), false)}
                      >
                        <Pin size={12} /> {t("Cố định dòng 1", "Freeze Row 1")}
                      </button>
                      <button
                        type="button"
                        className={`ribbon-btn-sm ${sheet.freeze_col ? "active" : ""}`}
                        onClick={() => updateCurrentSheet((s) => ({ ...s, freeze_col: !s.freeze_col }), false)}
                      >
                        <Pin size={12} /> {t("Cố định cột A", "Freeze Col A")}
                      </button>
                    </div>
                    <div className="ribbon-row">
                      <button
                        type="button"
                        className={`ribbon-btn-sm ${sheet.freeze_header && sheet.freeze_col ? "active" : ""}`}
                        onClick={() => updateCurrentSheet((s) => {
                          const both = !(s.freeze_header && s.freeze_col);
                          return { ...s, freeze_header: both, freeze_col: both };
                        }, false)}
                      >
                        {t("Cố định cả Dòng 1 + Cột A", "Freeze Row 1 + Col A")}
                      </button>
                    </div>
                  </div>
                  <div className="ribbon-group-label">{t("Cố định khung", "Freeze Panes")}</div>
                </div>

                <div className="ribbon-group">
                  <div className="ribbon-group-content">
                    <div className="ribbon-row">
                      <button type="button" className={`ribbon-btn-sm ${showGridlines ? "active" : ""}`} onClick={() => setShowGridlines((v) => !v)}>{t("Đường lưới", "Gridlines")}</button>
                      <button type="button" className={`ribbon-btn-sm ${showFormulas ? "active" : ""}`} onClick={() => setShowFormulas((v) => !v)}>{t("Hiện công thức", "Show Formulas")}</button>
                    </div>
                    <div className="ribbon-row">
                      <button type="button" className={`ribbon-btn-sm ${highlightNegRed ? "active" : ""}`} onClick={() => setHighlightNegRed((v) => !v)}>{t("Số âm màu đỏ", "Red Negatives")}</button>
                      <button type="button" className={`ribbon-btn-sm ${highlightDuplicates ? "active" : ""}`} onClick={() => setHighlightDuplicates((v) => !v)}>{t("Tô ô trùng", "Highlight Dups")}</button>
                    </div>
                  </div>
                  <div className="ribbon-group-label">{t("Hiển thị & Kiểm tra", "Display & Audit")}</div>
                </div>

                <div className="ribbon-group">
                  <div className="ribbon-group-content">
                    <div className="ribbon-row">
                      <button type="button" className="ribbon-btn-sm" onClick={() => setSheetZoom((z) => Math.max(70, z - 10))}>−</button>
                      <button type="button" className="ribbon-btn-sm" onClick={() => setSheetZoom(100)}>{sheetZoom}%</button>
                      <button type="button" className="ribbon-btn-sm" onClick={() => setSheetZoom((z) => Math.min(150, z + 10))}>+</button>
                    </div>
                    <div className="ribbon-row">
                      <button type="button" className="ribbon-btn-sm" onClick={() => adjustMenuFontSize(-1)} title={t("Giảm cỡ chữ Menu", "Smaller Menu Font")}>A−</button>
                      <span style={{ fontSize: 11, color: "var(--text-muted)", minWidth: 32, textAlign: "center" }}>{uiTypo.fontSizePx}px</span>
                      <button type="button" className="ribbon-btn-sm" onClick={() => adjustMenuFontSize(1)} title={t("Tăng cỡ chữ Menu", "Larger Menu Font")}>A+</button>
                    </div>
                  </div>
                  <div className="ribbon-group-label">{t("Thu phóng & Cỡ Menu", "Zoom & Menu Font")}</div>
                </div>
              </>
            )}

            {ribbonTab === "scripts" && (
              <>
                <div className="ribbon-group">
                  <div className="ribbon-group-content">
                    <div className="ribbon-row">
                      <button type="button" className={`btn ${macroOpen ? "btn-primary" : ""}`} style={{ height: 28, fontSize: 12 }} onClick={() => { setMacroOpen((v) => !v); setAiOpen(false); }}>
                        <Code2 size={14} /> {t("Trình Macro / Script", "Macro Runner")}
                      </button>
                      <button type="button" className={`btn ${aiOpen ? "btn-primary" : ""}`} style={{ height: 28, fontSize: 12 }} onClick={() => { setAiOpen((v) => !v); setMacroOpen(false); }}>
                        <Sparkles size={14} /> {t("Trợ lý AI Bảng tính", "Sheet AI Assistant")}
                      </button>
                    </div>
                  </div>
                  <div className="ribbon-group-label">{t("Tự động hóa & AI", "Automation & AI")}</div>
                </div>

                <div className="ribbon-group">
                  <div className="ribbon-group-content">
                    <div className="ribbon-row">
                      <button type="button" className="ribbon-btn-sm" onClick={() => handleRunQuickMacro("accounting")}>₫ {t("Định dạng Kế toán", "Format Accounting")}</button>
                      <button type="button" className="ribbon-btn-sm" onClick={() => handleRunQuickMacro("zebra")}>{t("Tô màu xen kẽ", "Zebra Rows")}</button>
                    </div>
                    <div className="ribbon-row">
                      <button type="button" className="ribbon-btn-sm" onClick={() => handleRunQuickMacro("dedup")}>{t("Lọc trùng nhanh", "Quick Dedup")}</button>
                      <button type="button" className="ribbon-btn-sm" onClick={() => handleRunQuickMacro("total_vnd")}>Σ {t("Tổng + Đọc chữ VND", "Total + VND Words")}</button>
                    </div>
                  </div>
                  <div className="ribbon-group-label">{t("Macro Kế toán 1-chạm", "1-Click Accounting Macros")}</div>
                </div>
              </>
            )}

            {ribbonTab === "help" && (
              <>
                <div className="ribbon-group">
                  <div className="ribbon-group-content">
                    <div className="ribbon-row">
                      <button type="button" className="btn" style={{ height: 28, fontSize: 12 }} onClick={() => { setHelpTab("guide"); setHelpOpen(true); }}><BookOpen size={14} /> {t("Hướng dẫn sử dụng", "User Guide")}</button>
                      <button type="button" className="btn" style={{ height: 28, fontSize: 12 }} onClick={() => { setHelpTab("shortcuts"); setHelpOpen(true); }}><HelpCircle size={14} /> {t("Phím tắt", "Shortcuts")}</button>
                      <button type="button" className="btn" style={{ height: 28, fontSize: 12 }} onClick={() => { setHelpTab("about"); setHelpOpen(true); }}>{t("Giới thiệu & Cập nhật", "About & Updates")}</button>
                    </div>
                  </div>
                  <div className="ribbon-group-label">{t("Hỗ trợ MrOffice Pro", "MrOffice Pro Help")}</div>
                </div>

                <div className="ribbon-group">
                  <div className="ribbon-group-content">
                    <div className="ribbon-row">
                      <button type="button" className="ribbon-btn-sm" onClick={() => setFormulaModalOpen(true)}><FunctionSquare size={12} /> {t(`Tra cứu ${FORMULA_CATALOG.length} hàm`, `Browse ${FORMULA_CATALOG.length} Functions`)}</button>
                      <button type="button" className="ribbon-btn-sm" onClick={() => window.print()}><Printer size={12} /> {t("In bảng tính", "Print")}</button>
                    </div>
                  </div>
                  <div className="ribbon-group-label">{t("Tra cứu nhanh", "Quick Reference")}</div>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      <div className="formula-bar no-print">
        <div className="cell-ref-box" title={t("Ô đang chọn / đang sửa công thức", "Active / editing cell")}>{originCellLabel}</div>
        <button
          type="button"
          className="btn btn-icon"
          disabled={!editing}
          style={{ height: 26, minWidth: 26, color: editing ? "var(--danger)" : "var(--text-muted)" }}
          onMouseDown={(e) => { e.preventDefault(); if (editing) finishEditing(false, false); }}
          title={t("Hủy nhập công thức (Esc)", "Cancel formula (Esc)")}
        >
          <X size={14} />
        </button>
        <button
          type="button"
          className="btn btn-icon"
          disabled={!editing}
          style={{ height: 26, minWidth: 26, color: editing ? "#16a34a" : "var(--text-muted)" }}
          onMouseDown={(e) => { e.preventDefault(); if (editing) finishEditing(true, false); }}
          title={t("Xác nhận công thức (Enter)", "Confirm formula (Enter)")}
        >
          <Check size={14} />
        </button>
        <button
          type="button"
          className="btn btn-icon"
          style={{ fontStyle: "italic", fontWeight: 800, color: "var(--accent)", height: 26, minWidth: 28 }}
          onMouseDown={(e) => { e.preventDefault(); setFormulaModalOpen(true); }}
          title={t(`Thư viện ${FORMULA_CATALOG.length} Hàm tính toán`, `${FORMULA_CATALOG.length} Spreadsheet Functions`)}
        >
          fx
        </button>
        <input
          ref={formulaInputRef}
          className="input-field"
          style={{ flex: 1, fontFamily: "Consolas, monospace" }}
          value={editing ? editValue : activeCell?.raw ?? ""}
          placeholder={t(`Nhập giá trị hoặc gõ dấu = để hiện ${FORMULA_CATALOG.length} hàm tính toán • Ctrl+; chèn ngày hôm nay • Ctrl+Shift+; chèn giờ`, `Enter value or type = for ${FORMULA_CATALOG.length} functions • Ctrl+; today • Ctrl+Shift+; time`)}
          onFocus={() => {
            lastEditorRef.current = "formula";
            if (!editing) {
              startEditing(activePos.r, activePos.c, activeCell?.raw ?? "", "formula");
            }
          }}
          onChange={(e) => {
            formulaRefTokenRef.current = null;
            setActiveRefToken(null);
            setEditValue(e.target.value);
          }}
          onKeyDown={(e) => handleFormulaKeyDown(e, false)}
        />
        {showFilter && (
          <input className="input-field" style={{ width: 170 }} placeholder={t("Lọc dòng...", "Filter rows...")} value={filterText} onChange={(e) => setFilterText(e.target.value)} />
        )}
        {findOpen && (
          <div style={{ display: "inline-flex", alignItems: "center", gap: 4, flexWrap: "wrap" }}>
            <input
              autoFocus
              className="input-field"
              style={{ width: 150, height: 26, fontSize: 12 }}
              placeholder={t("Tìm ô (Enter)...", "Find cell (Enter)...")}
              value={findQuery}
              onChange={(e) => { setFindQuery(e.target.value); setFindIdx(0); }}
              onKeyDown={(e) => {
                if (e.key === "Enter") { e.preventDefault(); jumpToFindMatch(e.shiftKey ? findIdx - 1 : findIdx + 1); }
                else if (e.key === "Escape") { setFindOpen(false); setReplaceOpen(false); }
              }}
            />
            <span style={{ fontSize: 11, color: "var(--text-muted)", minWidth: 34, textAlign: "center" }}>
              {findMatches.length > 0 ? `${(findIdx % findMatches.length) + 1}/${findMatches.length}` : "0/0"}
            </span>
            <button type="button" className="btn btn-icon" style={{ height: 24, width: 24 }} onClick={() => jumpToFindMatch(findIdx - 1)}>▲</button>
            <button type="button" className="btn btn-icon" style={{ height: 24, width: 24 }} onClick={() => jumpToFindMatch(findIdx + 1)}>▼</button>
            <button
              type="button"
              className={`btn ${replaceOpen ? "active" : ""}`}
              style={{ height: 24, fontSize: 11, padding: "0 6px" }}
              onClick={() => setReplaceOpen((v) => !v)}
              title="Ctrl+H"
            >
              {t("Thay", "Repl")}
            </button>
            {replaceOpen && (
              <>
                <input
                  className="input-field"
                  style={{ width: 130, height: 26, fontSize: 12 }}
                  placeholder={t("Thay bằng...", "Replace with...")}
                  value={replaceQuery}
                  onChange={(e) => setReplaceQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") { e.preventDefault(); handleReplaceCurrent(); }
                    else if (e.key === "Escape") { setFindOpen(false); setReplaceOpen(false); }
                  }}
                />
                <button type="button" className="btn" style={{ height: 24, fontSize: 11, padding: "0 6px" }} onClick={handleReplaceCurrent}>{t("1 ô", "1")}</button>
                <button type="button" className="btn btn-primary" style={{ height: 24, fontSize: 11, padding: "0 6px" }} onClick={handleReplaceAll}>{t("Tất cả", "All")}</button>
              </>
            )}
            <button type="button" className="btn btn-icon" style={{ height: 24, width: 24 }} onClick={() => { setFindOpen(false); setReplaceOpen(false); }}><X size={12} /></button>
          </div>
        )}
      </div>

      {/* Non-blocking Docked Formula & Parameter Guide Bar (NEVER covers any spreadsheet cell!) */}
      {editing && (formulaAssist.activeFn || formulaAssist.suggestions.length > 0) && (
        <div
          className="no-print"
          style={{
            background: "var(--bg-surface)",
            borderBottom: "2px solid var(--accent)",
            padding: "6px 12px",
            display: "flex",
            flexDirection: "column",
            gap: 5,
            flexShrink: 0,
          }}
        >
          {/* Active Function Parameter Guide with live highlighted argument */}
          {formulaAssist.activeFn && (() => {
            const fn = formulaAssist.activeFn;
            const params = getFormulaParams(fn, lang);
            const activeParam = params[Math.min(formulaAssist.activeArgIdx, Math.max(0, params.length - 1))];
            return (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8, fontSize: 12.5 }}>
                <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 4 }}>
                  <span style={{ fontStyle: "italic", fontWeight: 800, color: "var(--accent)" }}>fx</span>
                  <strong style={{ color: "var(--accent)", fontFamily: "Consolas, monospace" }}>{fn.name}(</strong>
                  {params.map((p, i) => {
                    const isCur = i === Math.min(formulaAssist.activeArgIdx, params.length - 1);
                    return (
                      <span key={i} style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
                        <span
                          style={{
                            padding: isCur ? "2px 7px" : "1px 3px",
                            borderRadius: 5,
                            background: isCur ? "#fde047" : "transparent",
                            color: isCur ? "#111827" : "var(--text-secondary)",
                            fontWeight: isCur ? 800 : 500,
                            fontFamily: "Consolas, monospace",
                            border: isCur ? "1px solid #eab308" : "none",
                          }}
                        >
                          {p}
                        </span>
                        {i < params.length - 1 && <span style={{ color: "var(--text-muted)" }}>,</span>}
                      </span>
                    );
                  })}
                  <strong style={{ color: "var(--accent)", fontFamily: "Consolas, monospace" }}>)</strong>
                  <span style={{ color: "var(--text-muted)", marginLeft: 6, fontSize: 11.5 }}>
                    — {lang === "en" ? fn.descEn : fn.descVi}
                  </span>
                </div>
                <div style={{ fontSize: 11.5, color: "var(--text-muted)", display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                  {activeParam && (
                    <span>
                      {t("Đang nhập:", "Current arg:")} <strong style={{ color: "var(--accent)" }}>{activeParam}</strong>
                    </span>
                  )}
                  <button
                    type="button"
                    className="btn"
                    style={{ padding: "1px 7px", fontSize: 11.5, fontFamily: "Consolas, monospace", fontWeight: 700 }}
                    onMouseDown={(e) => { e.preventDefault(); insertFormulaSnippet(", "); }}
                    title={t("Chèn dấu phẩy sang tham số tiếp theo", "Insert comma for next argument")}
                  >
                    , {t("Tham số kế", "Next arg")}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    style={{ padding: "1px 7px", fontSize: 11.5, fontFamily: "Consolas, monospace", fontWeight: 700 }}
                    onMouseDown={(e) => { e.preventDefault(); insertFormulaSnippet(")"); }}
                    title={t("Đóng ngoặc hàm", "Close parenthesis")}
                  >
                    )
                  </button>
                  <span style={{ color: "var(--accent)" }}>
                    • {t("Bấm hoặc kéo chuột trên bảng để chọn vùng • F4 cố định $ • Enter hoàn tất", "Click/drag cells to pick range • F4 lock $ • Enter to apply")}
                  </span>
                </div>
              </div>
            );
          })()}

          {/* Horizontal Non-Blocking Function Suggestions Strip (before "(") */}
          {formulaAssist.suggestions.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 5, overflowX: "auto", paddingBottom: 2 }}>
                <span style={{ fontSize: 11, color: "var(--text-muted)", whiteSpace: "nowrap" }}>
                  {t("Chọn hàm (Tab):", "Functions (Tab):")}
                </span>
                {formulaAssist.suggestions.map((fn, idx) => (
                  <button
                    key={fn.name}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      applyFormulaSuggestion(fn.name);
                    }}
                    onMouseEnter={() => setAcIdx(idx)}
                    className={`btn ${idx === acIdx ? "btn-primary" : ""}`}
                    style={{ padding: "2px 8px", fontSize: 11.5, fontFamily: "Consolas, monospace", fontWeight: 700, whiteSpace: "nowrap" }}
                  >
                    {fn.name}
                  </button>
                ))}
              </div>
              {formulaAssist.suggestions[acIdx] && (
                <div style={{ fontSize: 11.5, color: "var(--text-secondary)", display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <strong style={{ color: "var(--accent)" }}>{formulaAssist.suggestions[acIdx].name}</strong>
                  <span>{lang === "en" ? formulaAssist.suggestions[acIdx].descEn : formulaAssist.suggestions[acIdx].descVi}</span>
                  <code style={{ color: "var(--text-muted)", fontFamily: "Consolas, monospace" }}>{formulaAssist.suggestions[acIdx].syntax}</code>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <div className="sheet-main-split">
        <div
          className={`grid-scroller ${fillDrag ? "is-fill-dragging" : ""} ${draggingSel ? "is-sel-dragging" : ""}`}
          ref={gridScrollerRef}
          onScroll={handleGridScroll}
        >
          <table
            className={`sheet-table ${showGridlines ? "" : "hide-gridlines"}`}
            style={sheetZoom !== 100 ? { fontSize: `${Math.round((13 * sheetZoom) / 100)}px` } : undefined}
          >
            <thead>
              <tr>
                <th
                  className="corner-cell"
                  title={t("Chọn toàn bộ bảng tính", "Select all cells")}
                  onClick={() => {
                    setCtxMenu(null);
                    if (editing) finishEditing(true, false);
                    setActivePos({ r: 0, c: 0 });
                    setSelEnd({ r: sheet.rows - 1, c: sheet.cols - 1 });
                    setStatusMsg(t("Đã chọn toàn bộ bảng tính", "Selected entire sheet"));
                  }}
                />
                {Array.from({ length: sheet.cols }, (_, c) => {
                  const hdrC1 = Math.min(activePos.c, selEnd.c);
                  const hdrC2 = Math.max(activePos.c, selEnd.c);
                  const colHighlighted = !isFormulaPickMode && c >= hdrC1 && c <= hdrC2;
                  return (
                    <th
                      key={c}
                      className={`${colHighlighted ? "hdr-selected" : ""} ${sheet.freeze_col && c === 0 ? "frozen-col" : ""}`.trim() || undefined}
                      style={{ width: sheet.col_widths[c] ?? 110 }}
                      title={t(`Nhấp để chọn cả cột ${colToLetter(c)} • Chuột phải để thêm/xóa/Auto-Fit`, `Click to select column ${colToLetter(c)} • Right-click for options`)}
                      onMouseDown={(e) => {
                        setCtxMenu(null);
                        if (e.button === 2) return;
                        if (editing) finishEditing(true, false);
                        if (e.shiftKey) {
                          setActivePos((p) => ({ r: 0, c: p.c }));
                          setSelEnd({ r: sheet.rows - 1, c });
                        } else {
                          headerDragRef.current = { kind: "col", start: c };
                          setActivePos({ r: 0, c });
                          setSelEnd({ r: sheet.rows - 1, c });
                        }
                      }}
                      onMouseEnter={() => {
                        if (headerDragRef.current?.kind === "col") {
                          setActivePos({ r: 0, c: headerDragRef.current.start });
                          setSelEnd({ r: sheet.rows - 1, c });
                        }
                      }}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        const alreadyWholeCol =
                          Math.min(activePos.r, selEnd.r) === 0 &&
                          Math.max(activePos.r, selEnd.r) === sheet.rows - 1 &&
                          c >= hdrC1 &&
                          c <= hdrC2;
                        if (!alreadyWholeCol) {
                          setActivePos({ r: 0, c });
                          setSelEnd({ r: sheet.rows - 1, c });
                        }
                        setCtxMenu({ x: Math.min(e.clientX, window.innerWidth - 220), y: Math.min(e.clientY, window.innerHeight - 320), r: 0, c });
                      }}
                    >
                      {colToLetter(c)}
                      <div
                        className="col-resizer"
                        title={t("Kéo để đổi độ rộng • Nhấp đúp để tự động vừa chữ (Auto-Fit)", "Drag to resize • Double-click to Auto-Fit")}
                        onMouseDown={startColResize(c)}
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          autoFitColumn(c);
                        }}
                      />
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {(() => {
                const ROW_H = 26;
                const hasCustomRowHeights = Object.keys(sheet.row_heights ?? {}).length > 0;
                const useVirt = !isPrinting && !filterLower && !hasCustomRowHeights && sheet.rows > 80;
                const firstBodyRow = sheet.freeze_header ? 1 : 0;
                const startR = useVirt
                  ? Math.max(firstBodyRow, Math.floor(virtWindow.scrollTop / ROW_H) - 12)
                  : firstBodyRow;
                const endR = useVirt
                  ? Math.min(sheet.rows - 1, Math.ceil((virtWindow.scrollTop + virtWindow.height) / ROW_H) + 14)
                  : sheet.rows - 1;
                const topSpacerH = useVirt ? Math.max(0, (startR - firstBodyRow) * ROW_H) : 0;
                const bottomSpacerH = useVirt ? Math.max(0, (sheet.rows - 1 - endR) * ROW_H) : 0;

                const rowIndices: number[] = [];
                if (sheet.freeze_header && sheet.rows > 0) rowIndices.push(0);
                for (let r = startR; r <= endR; r++) rowIndices.push(r);

                const renderRow = (r: number) => {
                  if (filterLower && r > 0) {
                    let match = false;
                    for (let c = 0; c < sheet.cols; c++) {
                      if ((sheet.cells[cellKey(r, c)]?.display?.toLowerCase() ?? "").includes(filterLower)) { match = true; break; }
                    }
                    if (!match) return null;
                  }
                  const rowHdrSelected =
                    !isFormulaPickMode &&
                    r >= Math.min(activePos.r, selEnd.r) &&
                    r <= Math.max(activePos.r, selEnd.r);
                  const rowHeight = sheet.row_heights?.[r] ?? 26;
                  return (
                    <tr
                      key={r}
                      className={sheet.freeze_header && r === 0 ? "frozen-row" : undefined}
                      style={rowHeight !== 26 ? { height: rowHeight } : undefined}
                    >
                      <th
                        className={`row-hdr ${rowHdrSelected ? "hdr-selected" : ""}`}
                        style={{ position: "sticky", left: 0 }}
                        title={t(`Nhấp để chọn cả dòng ${r + 1} • Kéo mép dưới để đổi chiều cao • Chuột phải để chèn/xóa dòng`, `Click to select row ${r + 1} • Drag bottom edge to resize • Right-click for options`)}
                        onMouseDown={(e) => {
                          setCtxMenu(null);
                          if (e.button === 2) return;
                          if (editing) finishEditing(true, false);
                          if (e.shiftKey) {
                            setActivePos((p) => ({ r: p.r, c: 0 }));
                            setSelEnd({ r, c: sheet.cols - 1 });
                          } else {
                            headerDragRef.current = { kind: "row", start: r };
                            setActivePos({ r, c: 0 });
                            setSelEnd({ r, c: sheet.cols - 1 });
                          }
                        }}
                        onMouseEnter={() => {
                          if (headerDragRef.current?.kind === "row") {
                            setActivePos({ r: headerDragRef.current.start, c: 0 });
                            setSelEnd({ r, c: sheet.cols - 1 });
                          }
                        }}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          const alreadyWholeRow =
                            Math.min(activePos.c, selEnd.c) === 0 &&
                            Math.max(activePos.c, selEnd.c) === sheet.cols - 1 &&
                            rowHdrSelected;
                          if (!alreadyWholeRow) {
                            setActivePos({ r, c: 0 });
                            setSelEnd({ r, c: sheet.cols - 1 });
                          }
                          setCtxMenu({ x: Math.min(e.clientX, window.innerWidth - 220), y: Math.min(e.clientY, window.innerHeight - 320), r, c: 0 });
                        }}
                      >
                        {r + 1}
                        <div
                          className="row-resizer"
                          title={t("Kéo để đổi chiều cao dòng • Nhấp đúp để đặt lại mặc định", "Drag to resize row • Double-click to reset")}
                          onMouseDown={startRowResize(r)}
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            resetRowHeight(r);
                          }}
                        />
                      </th>
                      {Array.from({ length: sheet.cols }, (_, c) => {
                        const rcKey = `${r}:${c}`;
                        if (!filterLower && mergeLookup.covered.has(rcKey)) return null;
                        const mSpan = !filterLower ? mergeLookup.spans.get(rcKey) : undefined;
                        const k = cellKey(r, c);
                        const cell = sheet.cells[k];
                        const isOriginCell =
                          editing &&
                          formulaOriginRef.current &&
                          formulaOriginRef.current.sheetIdx === sheetIdx &&
                          formulaOriginRef.current.r === r &&
                          formulaOriginRef.current.c === c;
                        const isAct = isViewingOriginSheet && activePos.r === r && activePos.c === c;
                        const sel = !isFormulaPickMode && isSelected(r, c);
                        const selR1 = Math.min(activePos.r, selEnd.r);
                        const selR2 = Math.max(activePos.r, selEnd.r);
                        const selC1 = Math.min(activePos.c, selEnd.c);
                        const selC2 = Math.max(activePos.c, selEnd.c);
                        const isFillCorner = !editing && isViewingOriginSheet && (
                          (r === selR2 && c === selC2) ||
                          (Boolean(mSpan) && r + mSpan!.rowSpan - 1 === selR2 && c + mSpan!.colSpan - 1 === selC2)
                        );
                        const inFillPreview = Boolean(
                          fillDrag &&
                            ((fillDrag.curR > fillDrag.srcR2 &&
                              fillDrag.curR - fillDrag.srcR2 >= fillDrag.curC - fillDrag.srcC2 &&
                              r > fillDrag.srcR2 && r <= fillDrag.curR && c >= fillDrag.srcC1 && c <= fillDrag.srcC2) ||
                             (fillDrag.curC > fillDrag.srcC2 &&
                              fillDrag.curC - fillDrag.srcC2 > fillDrag.curR - fillDrag.srcR2 &&
                              c > fillDrag.srcC2 && c <= fillDrag.curC && r >= fillDrag.srcR1 && r <= fillDrag.srcR2))
                        );
                        const inClipRange = Boolean(
                          clipBounds &&
                            r >= clipBounds.r1 && r <= clipBounds.r2 && c >= clipBounds.c1 && c <= clipBounds.c2
                        );
                        const justify = cell?.style.align === "center" ? "center" : cell?.style.align === "right" ? "flex-end" : "flex-start";
                        const numVal = parseSheetNumber(cell);
                        const matchedHi = isFormulaPickMode
                          ? formulaHighlights.find((h) => r >= h.r1 && r <= h.r2 && c >= h.c1 && c <= h.c2)
                          : undefined;
                        const hasMultiSel = sel && (selR2 > selR1 || selC2 > selC1);
                        const selOnTop = hasMultiSel && r === selR1;
                        const selOnBottom = hasMultiSel && (r === selR2 || (Boolean(mSpan) && r + mSpan!.rowSpan - 1 === selR2));
                        const selOnLeft = hasMultiSel && c === selC1;
                        const selOnRight = hasMultiSel && (c === selC2 || (Boolean(mSpan) && c + mSpan!.colSpan - 1 === selC2));
                        const bdrClass =
                          cell?.style.border === "all"
                            ? "bdr-all"
                            : cell?.style.border === "bottom"
                              ? "bdr-bottom"
                              : cell?.style.border === "bottom_double"
                                ? "bdr-bottom-double"
                                : undefined;
                        const isNegRed =
                          (highlightNegRed || cell?.style.num_format === "accounting_vnd") &&
                          Number.isFinite(numVal) &&
                          numVal < 0;
                        const isDup =
                          highlightDuplicates &&
                          Boolean((cell?.display ?? "").trim()) &&
                          dupValSet.has((cell?.display ?? "").trim().toLowerCase());
                        const tdClass = [
                          bdrClass,
                          sheet.freeze_col && c === 0 ? "frozen-col" : undefined,
                          isDup ? "dup-highlight" : undefined,
                        ].filter(Boolean).join(" ") || undefined;
                        return (
                          <td
                            key={c}
                            data-rc={`${r}:${c}`}
                            className={tdClass}
                            rowSpan={mSpan?.rowSpan}
                            colSpan={mSpan?.colSpan}
                            style={{ width: sheet.col_widths[c] ?? 110, background: cell?.style.bg || undefined }}
                            onContextMenu={(e) => {
                              e.preventDefault();
                              if (!isSelected(r, c)) {
                                setActivePos({ r, c });
                                setSelEnd({ r, c });
                              }
                              setCtxMenu({ x: Math.min(e.clientX, window.innerWidth - 210), y: Math.min(e.clientY, window.innerHeight - 290), r, c });
                            }}
                            onMouseDown={(e) => {
                              setCtxMenu(null);
                              if (e.button === 2) return;
                              // Click or drag cells to pick/replace formula parameter
                              if (handleFormulaCellPickDown(r, c)) {
                                e.preventDefault();
                                return;
                              }
                              if (editing) {
                                if (isOriginCell) return;
                                finishEditing(true, false);
                              }
                              setActivePos({ r, c }); setSelEnd({ r, c }); setDraggingSel(true);
                            }}
                            onMouseEnter={() => {
                              if (!fillDragRef.current && !formulaPickAnchorRef.current && !draggingSel) return;
                              pendingHoverPosRef.current = { r, c };
                              if (hoverRafRef.current !== null) return;
                              hoverRafRef.current = window.requestAnimationFrame(() => {
                                hoverRafRef.current = null;
                                const pos = pendingHoverPosRef.current;
                                if (!pos) return;
                                if (fillDragRef.current) {
                                  setFillDrag((prev) => (prev ? { ...prev, curR: pos.r, curC: pos.c } : null));
                                } else if (formulaPickAnchorRef.current) {
                                  handleFormulaCellPickDrag(pos.r, pos.c);
                                } else if (draggingSel) {
                                  setSelEnd(pos);
                                }
                              });
                            }}
                            onDoubleClick={() => { startEditing(r, c, cell?.raw ?? "", "cell"); }}
                          >
                            {isOriginCell ? (
                              <input
                                ref={cellInputRef}
                                autoFocus={lastEditorRef.current === "cell"}
                                className="cell-input"
                                value={editValue}
                                onFocus={() => { lastEditorRef.current = "cell"; }}
                                onChange={(e) => {
                                  formulaRefTokenRef.current = null;
                                  setActiveRefToken(null);
                                  setEditValue(e.target.value);
                                }}
                                onBlur={(e) => {
                                  if (suppressBlurRef.current) return;
                                  if (e.relatedTarget === formulaInputRef.current) return;
                                  finishEditing(true, false);
                                }}
                                onKeyDown={(e) => handleFormulaKeyDown(e, true)}
                              />
                            ) : (
                              <div
                                className={`cell-box ${cell?.style.wrap_text ? "wrap-text" : ""} ${sel ? "selected" : ""} ${isAct && !editing ? "active-cell" : ""} ${isNegRed ? "neg-red" : ""}`}
                                style={{
                                  justifyContent: justify,
                                  fontWeight: cell?.style.bold ? 700 : 400,
                                  fontStyle: cell?.style.italic ? "italic" : "normal",
                                  textDecoration: cell?.style.underline ? "underline" : undefined,
                                  fontSize: cell?.style.font_size ? `${cell.style.font_size}px` : undefined,
                                  color: isNegRed ? undefined : (cell?.style.color || autoContrastForBg(cell?.style.bg) || undefined),
                                  backgroundImage:
                                    dataBars && Number.isFinite(numVal) && numVal > 0
                                      ? `linear-gradient(90deg, rgba(22,163,74,0.22) ${Math.min(100, Math.max(8, Math.log10(numVal + 1) * 14))}%, transparent 0%)`
                                      : undefined,
                                }}
                              >
                                {showFormulas && cell?.raw.startsWith("=") ? cell.raw : (cell?.display ?? "")}
                              </div>
                            )}
                            {(selOnTop || selOnBottom || selOnLeft || selOnRight) && (
                              <div
                                className="sel-border-overlay"
                                style={{
                                  borderTop: selOnTop ? "2px solid var(--accent)" : "none",
                                  borderBottom: selOnBottom ? "2px solid var(--accent)" : "none",
                                  borderLeft: selOnLeft ? "2px solid var(--accent)" : "none",
                                  borderRight: selOnRight ? "2px solid var(--accent)" : "none",
                                }}
                              />
                            )}
                            {inFillPreview && (
                              <div
                                className="formula-ref-overlay"
                                style={{
                                  backgroundColor: "rgba(22, 163, 74, 0.14)",
                                  border: "1.5px dashed #16a34a",
                                }}
                              />
                            )}
                            {inClipRange && clipBounds && (
                              <div
                                className="formula-ref-overlay"
                                style={{
                                  borderTop: r === clipBounds.r1 ? "2px dashed #16a34a" : "none",
                                  borderBottom: r === clipBounds.r2 ? "2px dashed #16a34a" : "none",
                                  borderLeft: c === clipBounds.c1 ? "2px dashed #16a34a" : "none",
                                  borderRight: c === clipBounds.c2 ? "2px dashed #16a34a" : "none",
                                }}
                              />
                            )}
                            {isFillCorner && (
                              <div
                                className="cell-fill-handle"
                                title={t("Kéo xuống/sang phải để điền công thức hoặc số thứ tự (Nhấp đúp để điền nhanh xuống cuối bảng • Giữ Ctrl để sao chép nguyên)", "Drag to fill formulas/series (Double-click to flash-fill • Hold Ctrl to copy)")}
                                onMouseDown={(e) => {
                                  e.stopPropagation();
                                  e.preventDefault();
                                  setFillDrag({
                                    srcR1: selR1, srcR2: selR2, srcC1: selC1, srcC2: selC2,
                                    curR: selR2, curC: selC2, copyOnly: e.ctrlKey,
                                  });
                                }}
                                onDoubleClick={(e) => {
                                  e.stopPropagation();
                                  e.preventDefault();
                                  handleFlashFillDown();
                                }}
                              />
                            )}
                            {matchedHi && (
                              <div
                                className={matchedHi.isActivePick ? "formula-ref-overlay picking" : "formula-ref-overlay"}
                                style={{
                                  backgroundColor: `${matchedHi.color}1c`,
                                  borderTop: r === matchedHi.r1 ? `2px ${matchedHi.isActivePick ? "dashed" : "solid"} ${matchedHi.color}` : "none",
                                  borderBottom: r === matchedHi.r2 ? `2px ${matchedHi.isActivePick ? "dashed" : "solid"} ${matchedHi.color}` : "none",
                                  borderLeft: c === matchedHi.c1 ? `2px ${matchedHi.isActivePick ? "dashed" : "solid"} ${matchedHi.color}` : "none",
                                  borderRight: c === matchedHi.c2 ? `2px ${matchedHi.isActivePick ? "dashed" : "solid"} ${matchedHi.color}` : "none",
                                }}
                              />
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                };

                return (
                  <>
                    {sheet.freeze_header && sheet.rows > 0 && renderRow(0)}
                    {topSpacerH > 0 && <tr style={{ height: topSpacerH }} aria-hidden="true"><td colSpan={sheet.cols + 1} style={{ border: "none", padding: 0 }} /></tr>}
                    {rowIndices.filter((r) => !(sheet.freeze_header && r === 0)).map(renderRow)}
                    {bottomSpacerH > 0 && <tr style={{ height: bottomSpacerH }} aria-hidden="true"><td colSpan={sheet.cols + 1} style={{ border: "none", padding: 0 }} /></tr>}
                  </>
                );
              })()}
            </tbody>
          </table>
        </div>

        <SheetMacroPanel
          open={macroOpen}
          canUndo={Boolean(undoSnapshot)}
          onRunCode={handleRunMacroCode}
          onUndo={() => { if (!undoSnapshot) return; const p = undoSnapshot; setUndoSnapshot(null); updateCurrentSheet(() => p, true); }}
          onClose={() => setMacroOpen(false)}
        />

        <SheetAiPanel
          open={aiOpen}
          sheet={sheet}
          activeCellKey={activeKey}
          onInsertFormula={(formula) => commitCellValue(activePos.r, activePos.c, formula)}
          onRunMacro={handleRunMacroCode}
          onFillTable={handleFillAiTable}
          onClose={() => setAiOpen(false)}
        />
      </div>

      <footer className="sheet-tabs-bar no-print">
        <div className="sheet-tabs-list">
          {wb.sheets.map((s, idx) => (
            <div
              key={`${s.name}-${idx}`}
              className={`sheet-tab ${idx === sheetIdx ? "active" : ""}`}
              onMouseDown={(e) => {
                if (editing && editValueRef.current.startsWith("=")) {
                  e.preventDefault();
                  suppressBlurRef.current = true;
                }
              }}
              onClick={() => {
                setSheetIdx(idx);
                if (editing && editValueRef.current.startsWith("=")) {
                  lastEditorRef.current = "formula";
                  suppressBlurRef.current = false;
                  focusActiveEditor(getActiveCursorPos());
                }
              }}
              onDoubleClick={() => {
                const name = window.prompt(t("Đổi tên Sheet:", "Rename Sheet:"), s.name);
                if (name?.trim() && name.trim() !== s.name) {
                  setUndoStack((st) => [...st.slice(-29), structuredClone(wb)]);
                  setRedoStack([]);
                  setWb((prev) => ({ ...prev, sheets: prev.sheets.map((it, i) => (i === idx ? { ...it, name: name.trim() } : it)) }));
                  setDirty(true);
                }
              }}
            >
              <span>{s.name}</span>
              {wb.sheets.length > 1 && idx === sheetIdx && (
                <button
                  type="button"
                  onClick={async (e) => {
                    e.stopPropagation();
                    const ok = await ask(
                      t(`Bạn có chắc chắn muốn xóa trang tính "${s.name}"? (Có thể hoàn tác bằng Ctrl+Z)`, `Delete sheet "${s.name}"? (You can Undo with Ctrl+Z)`),
                      { title: t("Xác nhận xóa trang tính", "Confirm Delete Sheet"), kind: "warning" }
                    );
                    if (!ok) return;
                    setUndoStack((st) => [...st.slice(-29), structuredClone(wb)]);
                    setRedoStack([]);
                    setWb((prev) => ({ ...prev, sheets: prev.sheets.filter((_, i) => i !== idx) }));
                    setSheetIdx(Math.max(0, idx - 1));
                    setDirty(true);
                    setStatusMsg(t(`Đã xóa trang tính "${s.name}" (Ctrl+Z để hoàn tác)`, `Deleted sheet "${s.name}" (Ctrl+Z to undo)`));
                  }}
                  style={{ border: "none", background: "transparent", cursor: "pointer", padding: 0, display: "inline-flex", color: "var(--danger)" }}
                >
                  <Trash2 size={12} />
                </button>
              )}
            </div>
          ))}
          <button
            type="button"
            className="btn btn-icon"
            onClick={() => {
              setUndoStack((st) => [...st.slice(-29), structuredClone(wb)]);
              setRedoStack([]);
              setWb((prev) => ({ ...prev, sheets: [...prev.sheets, { name: `Sheet${prev.sheets.length + 1}`, rows: 50, cols: 20, cells: {}, col_widths: {}, freeze_header: true }] }));
              setSheetIdx(wb.sheets.length);
              setDirty(true);
            }}
          >
            <Plus size={14} />
          </button>
        </div>

        <div className="status-stats">
          <span>{wb.title} • {statusMsg}</span>
          {selStats.count > 0 && (
            <span>
              {t("Đếm", "Count")}: <strong>{selStats.count}</strong>
              {selStats.numCount > 0 && (
                <> • {t("Tổng", "Sum")}: <strong>{selStats.sum.toLocaleString(locale)}</strong> • {t("TB", "Avg")}: <strong>{selStats.avg.toLocaleString(locale, { maximumFractionDigits: 2 })}</strong></>
              )}
            </span>
          )}
        </div>
      </footer>

      <ChartModal open={chartOpen} sheet={sheet} onClose={() => setChartOpen(false)} />
      <PivotModal
        open={pivotOpen}
        sheet={sheet}
        onInsertPivotSheet={(name, rows, valueHeader) => {
          const cells: Record<string, CellData> = {
            A1: { raw: t("Nhóm", "Group"), display: t("Nhóm", "Group"), style: { bold: true, italic: false, align: "center", bg: "#dbeafe" } },
            B1: { raw: t("Số dòng", "Count"), display: t("Số dòng", "Count"), style: { bold: true, italic: false, align: "center", bg: "#dbeafe" } },
            C1: { raw: valueHeader, display: valueHeader, style: { bold: true, italic: false, align: "center", bg: "#dbeafe" } },
          };
          rows.forEach((r, idx) => {
            const rowNum = idx + 2;
            cells[`A${rowNum}`] = { raw: r.group, display: r.group, style: { bold: false, italic: false } };
            cells[`B${rowNum}`] = { raw: String(r.count), display: String(r.count), style: { bold: false, italic: false, align: "right" } };
            cells[`C${rowNum}`] = { raw: String(r.value), display: r.value.toLocaleString(locale), style: { bold: true, italic: false, align: "right", num_format: "number" } };
          });
          setWb((prev) => ({
            ...prev,
            sheets: [...prev.sheets, { name, rows: Math.max(30, rows.length + 10), cols: 12, cells, col_widths: { 0: 180, 1: 90, 2: 140 }, freeze_header: true }],
          }));
          setSheetIdx(wb.sheets.length);
          setDirty(true);
          setStatusMsg(t(`Đã tạo Pivot Sheet: ${name}`, `Created Pivot Sheet: ${name}`));
        }}
        onClose={() => setPivotOpen(false)}
      />
      <FormulaPickerModal open={formulaModalOpen} activeCellKey={activeKey} onInsert={(f) => commitCellValue(activePos.r, activePos.c, f)} onClose={() => setFormulaModalOpen(false)} />
      <HelpModal open={helpOpen} initialTab={helpTab} onClose={() => setHelpOpen(false)} />

      {/* Instant Hover Formula Guide Tooltip */}
      {hoveredFn && (() => {
        const { doc, x, y } = hoveredFn;
        const cat = FORMULA_CATEGORIES.find((c) => c.id === doc.category);
        const params = getFormulaParams(doc, lang);
        return (
          <div
            className="no-print"
            style={{
              position: "fixed",
              left: x,
              top: y,
              zIndex: 1400,
              width: 336,
              pointerEvents: "none",
              background: "var(--bg-surface)",
              border: "1px solid var(--border)",
              borderRadius: 12,
              padding: "10px 12px",
              boxShadow: "0 14px 32px rgba(0, 0, 0, 0.22)",
              display: "flex",
              flexDirection: "column",
              gap: 6,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <strong style={{ fontSize: 13.5, fontFamily: "Consolas, monospace", color: "var(--accent)" }}>
                ={doc.name}({params.join(", ")})
              </strong>
              {cat && (
                <span style={{ fontSize: 10.5, padding: "2px 7px", borderRadius: 99, background: "var(--bg-active)", color: "var(--accent)", fontWeight: 600, whiteSpace: "nowrap" }}>
                  {lang === "en" ? cat.en : cat.vi}
                </span>
              )}
            </div>
            <div style={{ fontSize: 12.5, color: "var(--text-primary)", lineHeight: 1.45 }}>
              {lang === "en" ? doc.descEn : doc.descVi}
            </div>
            <div style={{ fontSize: 11.5, color: "var(--text-muted)", fontFamily: "Consolas, monospace", background: "var(--bg-surface-2)", padding: "4px 7px", borderRadius: 6 }}>
              {t("Ví dụ:", "Ex:")} {doc.syntax}
            </div>
            <div style={{ fontSize: 10.5, color: "var(--text-muted)" }}>
              {t("Nhấp để chèn hàm vào ô hiện tại", "Click to insert into active cell")} ({activeKey})
            </div>
          </div>
        );
      })()}

      {/* Right-Click Context Menu */}
      {ctxMenu && (
        <div
          className="no-print"
          style={{
            position: "fixed",
            left: ctxMenu.x,
            top: ctxMenu.y,
            zIndex: 1200,
            minWidth: 195,
            background: "var(--bg-surface)",
            border: "1px solid var(--border)",
            borderRadius: 8,
            padding: 5,
            display: "flex",
            flexDirection: "column",
            gap: 2,
            boxShadow: "0 14px 32px rgba(0,0,0,0.22)",
          }}
          onMouseLeave={() => setCtxMenu(null)}
        >
          <button type="button" className="btn" style={{ justifyContent: "flex-start", fontSize: 12 }} onClick={() => { setCtxMenu(null); handleCutSelection(); }}><Scissors size={12} /> {t("Cắt (Ctrl+X)", "Cut (Ctrl+X)")}</button>
          <button type="button" className="btn" style={{ justifyContent: "flex-start", fontSize: 12 }} onClick={() => { setCtxMenu(null); handleCopySelection(); }}><Copy size={12} /> {t("Sao chép (Ctrl+C)", "Copy (Ctrl+C)")}</button>
          <button type="button" className="btn" style={{ justifyContent: "flex-start", fontSize: 12 }} onClick={() => { setCtxMenu(null); handlePasteSelection(); }}><ClipboardPaste size={12} /> {t("Dán công thức (Ctrl+V)", "Paste (Ctrl+V)")}</button>
          <button type="button" className="btn" style={{ justifyContent: "flex-start", fontSize: 12 }} onClick={() => { setCtxMenu(null); handlePasteValuesOnly(); }}><ClipboardPaste size={12} /> {t("Dán chỉ giá trị (Ctrl+Shift+V)", "Paste Values (Ctrl+Shift+V)")}</button>
          <button type="button" className="btn" style={{ justifyContent: "flex-start", fontSize: 12 }} onClick={() => { setCtxMenu(null); handleClearSelection(); }}><Trash2 size={12} /> {t("Xóa nội dung (Del)", "Clear Contents (Del)")}</button>
          <div style={{ height: 1, background: "var(--border)", margin: "3px 0" }} />
          <button type="button" className="btn" style={{ justifyContent: "flex-start", fontSize: 12 }} onClick={() => { setCtxMenu(null); handleToggleMerge(); }}>{t("Gộp / Bỏ gộp ô", "Merge / Unmerge")}</button>
          <div style={{ height: 1, background: "var(--border)", margin: "3px 0" }} />
          <button type="button" className="btn" style={{ justifyContent: "flex-start", fontSize: 12 }} onClick={() => { setCtxMenu(null); handleInsertRow(ctxMenu.r); }}>+ {t("Chèn dòng phía trên", "Insert Row Above")}</button>
          <button type="button" className="btn" style={{ justifyContent: "flex-start", fontSize: 12, color: "var(--danger)" }} onClick={() => { setCtxMenu(null); handleDeleteRow(ctxMenu.r); }}>− {t("Xóa dòng hiện tại", "Delete Row")}</button>
          <button type="button" className="btn" style={{ justifyContent: "flex-start", fontSize: 12 }} onClick={() => { setCtxMenu(null); autoFitColumn(ctxMenu.c); }}>↔ {t(`Tự động vừa độ rộng cột ${colToLetter(ctxMenu.c)}`, `Auto-Fit Column ${colToLetter(ctxMenu.c)}`)}</button>
          <button type="button" className="btn" style={{ justifyContent: "flex-start", fontSize: 12 }} onClick={() => { setCtxMenu(null); handleInsertCol(ctxMenu.c); }}>+ {t("Chèn cột bên trái", "Insert Column Left")}</button>
          <button type="button" className="btn" style={{ justifyContent: "flex-start", fontSize: 12, color: "var(--danger)" }} onClick={() => { setCtxMenu(null); handleDeleteCol(ctxMenu.c); }}>− {t("Xóa cột hiện tại", "Delete Column")}</button>
        </div>
      )}
    </div>
  );
}
