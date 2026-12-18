import { useCallback, useEffect, useMemo, useState } from "react";
import { ask, message, open, save } from "@tauri-apps/plugin-dialog";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDownAZ,
  ArrowUpZA,
  BarChart3,
  Bold,
  Code2,
  FileDown,
  FilePlus2,
  FileText,
  Filter,
  FolderOpen,
  FunctionSquare,
  Italic,
  Pin,
  Plus,
  Presentation,
  Printer,
  Redo2,
  Save,
  Sparkles,
  Table2,
  Trash2,
  Undo2,
} from "lucide-react";
import { useAppLang, useT } from "../../lib/i18n";
import {
  CellData,
  CellStyle,
  cellKey,
  colToLetter,
  createSampleWorkbook,
  sheetApi,
  SheetData,
  WorkbookData,
} from "./sheetApi";
import { ChartModal } from "./ChartModal";
import { FORMULA_CATALOG, FormulaDoc, getFormulaParams } from "./formulaCatalog";
import { FormulaPickerModal } from "./FormulaPickerModal";
import { PivotModal } from "./PivotModal";
import { SheetAiPanel } from "./SheetAiPanel";
import { SheetMacroPanel } from "./SheetMacroPanel";
import { runSheetMacro } from "./sheetMacros";

function colLetterToIdx(letters: string): number {
  let n = 0;
  for (const ch of letters.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

function shiftFormulaRefs(formula: string, dRow: number, dCol: number): string {
  if (!formula.startsWith("=")) return formula;
  return formula.replace(/(\$?)([A-Z]+)(\$?)(\d+)/g, (_m, cAbs, colStr, rAbs, rowStr) => {
    const c = colLetterToIdx(colStr);
    const r = parseInt(rowStr, 10) - 1;
    const nextC = cAbs ? c : Math.max(0, c + dCol);
    const nextR = rAbs ? r : Math.max(0, r + dRow);
    return `${cAbs}${colToLetter(nextC)}${rAbs}${nextR + 1}`;
  });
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
  const [editing, setEditing] = useState(false);
  const [editValue, setEditValue] = useState("");
  const [acIdx, setAcIdx] = useState(0);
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
  const [clipGrid, setClipGrid] = useState<Array<Array<{ raw: string; style: CellStyle }>> | null>(null);
  const [clipOrigin, setClipOrigin] = useState<{ r: number; c: number }>({ r: 0, c: 0 });
  const [undoSnapshot, setUndoSnapshot] = useState<SheetData | null>(null);
  const [statusMsg, setStatusMsg] = useState(() =>
    lang === "en" ? "Ready (Rust Formula Engine — 58 functions)" : "Sẵn sàng (Engine công thức Rust — 58 hàm)"
  );

  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

  // Crash recovery auto-save
  useEffect(() => {
    if (!dirty) return;
    const id = window.setTimeout(() => {
      try { localStorage.setItem("mroffice_sheet_autosave_v3", JSON.stringify(wb)); } catch {}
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
      const prevWb: WorkbookData = JSON.parse(JSON.stringify(wb));
      setUndoStack((st) => [...st.slice(-29), prevWb]);
      setRedoStack([]);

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
    setUndoStack((st) => {
      if (st.length === 0) return st;
      const last = st[st.length - 1];
      setRedoStack((r) => [...r.slice(-29), wb]);
      setWb(last);
      setStatusMsg(t("Đã hoàn tác (Ctrl+Z)", "Undid (Ctrl+Z)"));
      return st.slice(0, -1);
    });
  }, [wb, t]);

  const handleRedo = useCallback(() => {
    setRedoStack((st) => {
      if (st.length === 0) return st;
      const next = st[st.length - 1];
      setUndoStack((u) => [...u.slice(-29), wb]);
      setWb(next);
      setStatusMsg(t("Đã làm lại (Ctrl+Y)", "Redid (Ctrl+Y)"));
      return st.slice(0, -1);
    });
  }, [wb, t]);

  const commitCellValue = useCallback(
    async (r: number, c: number, raw: string) => {
      const k = cellKey(r, c);
      await updateCurrentSheet((s) => {
        const prev = s.cells[k] ?? { raw: "", display: "", style: { bold: false, italic: false } };
        if (!raw && !prev.style.bg && !prev.style.bold && !prev.style.italic) {
          delete s.cells[k];
        } else {
          s.cells[k] = { ...prev, raw, display: raw };
        }
        return s;
      });
    },
    [updateCurrentSheet]
  );

  const applyStyleToSelection = async (patch: Partial<CellStyle>) => {
    const r1 = Math.min(activePos.r, selEnd.r);
    const r2 = Math.max(activePos.r, selEnd.r);
    const c1 = Math.min(activePos.c, selEnd.c);
    const c2 = Math.max(activePos.c, selEnd.c);
    await updateCurrentSheet((s) => {
      for (let r = r1; r <= r2; r++) {
        for (let c = c1; c <= c2; c++) {
          const k = cellKey(r, c);
          const prev: CellData = s.cells[k] ?? { raw: "", display: "", style: { bold: false, italic: false } };
          s.cells[k] = { ...prev, style: { ...prev.style, ...patch } };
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
    const grid: Array<Array<{ raw: string; style: CellStyle }>> = [];
    const tsvLines: string[] = [];
    for (let r = r1; r <= r2; r++) {
      const row: Array<{ raw: string; style: CellStyle }> = [];
      const tsvRow: string[] = [];
      for (let c = c1; c <= c2; c++) {
        const cell = sheet.cells[cellKey(r, c)];
        row.push({ raw: cell?.raw ?? "", style: cell?.style ? { ...cell.style } : { bold: false, italic: false } });
        tsvRow.push(cell?.display ?? "");
      }
      grid.push(row);
      tsvLines.push(tsvRow.join("\t"));
    }
    setClipGrid(grid);
    setClipOrigin({ r: r1, c: c1 });
    navigator.clipboard?.writeText(tsvLines.join("\n")).catch(() => {});
    setStatusMsg(t(`Đã sao chép ${grid.length}×${grid[0]?.length ?? 1} ô`, `Copied ${grid.length}×${grid[0]?.length ?? 1} cells`));
  }, [activePos, selEnd, sheet.cells, t]);

  const handlePasteSelection = useCallback(async () => {
    if (!clipGrid) return;
    const dRow = activePos.r - clipOrigin.r;
    const dCol = activePos.c - clipOrigin.c;
    await updateCurrentSheet((s) => {
      clipGrid.forEach((row, ri) => {
        row.forEach((cell, ci) => {
          const r = activePos.r + ri;
          const c = activePos.c + ci;
          if (r >= s.rows) s.rows = r + 10;
          if (c >= s.cols) s.cols = c + 4;
          const shifted = shiftFormulaRefs(cell.raw, dRow, dCol);
          s.cells[cellKey(r, c)] = { raw: shifted, display: shifted, style: { ...cell.style } };
        });
      });
      return s;
    }, true);
    setStatusMsg(t("Đã dán & tự động dịch công thức", "Pasted with relative formula shift"));
  }, [clipGrid, clipOrigin, activePos, updateCurrentSheet, t]);

  const handleAutoFillDown = useCallback(async () => {
    const r1 = Math.min(activePos.r, selEnd.r);
    const r2 = Math.max(activePos.r, selEnd.r);
    const c1 = Math.min(activePos.c, selEnd.c);
    const c2 = Math.max(activePos.c, selEnd.c);
    if (r2 <= r1) {
      setStatusMsg(t("Bôi đen từ ô nguồn kéo xuống các ô cần điền rồi bấm Auto-Fill.", "Select source cell downwards then click Auto-Fill."));
      return;
    }
    await updateCurrentSheet((s) => {
      for (let c = c1; c <= c2; c++) {
        const src = s.cells[cellKey(r1, c)];
        if (!src) continue;
        const num = parseFloat(src.raw);
        for (let r = r1 + 1; r <= r2; r++) {
          const delta = r - r1;
          let nextRaw = src.raw;
          if (src.raw.startsWith("=")) nextRaw = shiftFormulaRefs(src.raw, delta, 0);
          else if (Number.isFinite(num) && String(num) === src.raw.trim()) nextRaw = String(num + delta);
          s.cells[cellKey(r, c)] = { raw: nextRaw, display: nextRaw, style: { ...src.style } };
        }
      }
      return s;
    }, true);
    setStatusMsg(t("Đã điền tự động (Auto-Fill) vùng chọn!", "Auto-Filled selection!"));
  }, [activePos, selEnd, updateCurrentSheet, t]);

  const handleSortCol = async (asc: boolean) => {
    const col = activePos.c;
    let lastRow = 0;
    for (const k of Object.keys(sheet.cells)) {
      const m = k.match(/(\d+)$/);
      if (m) lastRow = Math.max(lastRow, Number(m[1]) - 1);
    }
    if (lastRow < 2) return;
    await updateCurrentSheet((s) => {
      const rowObjs: Array<Record<number, CellData>> = [];
      for (let r = 1; r <= lastRow; r++) {
        const rowMap: Record<number, CellData> = {};
        for (let c = 0; c < s.cols; c++) {
          const cell = s.cells[cellKey(r, c)];
          if (cell) rowMap[c] = cell;
        }
        rowObjs.push(rowMap);
      }
      rowObjs.sort((a, b) => {
        const va = a[col]?.display ?? "";
        const vb = b[col]?.display ?? "";
        const na = parseFloat(va.replace(/[^\d.-]/g, ""));
        const nb = parseFloat(vb.replace(/[^\d.-]/g, ""));
        const cmp = Number.isFinite(na) && Number.isFinite(nb) ? na - nb : va.localeCompare(vb, "vi");
        return asc ? cmp : -cmp;
      });
      for (let r = 1; r <= lastRow; r++) {
        for (let c = 0; c < s.cols; c++) delete s.cells[cellKey(r, c)];
        const rowMap = rowObjs[r - 1];
        for (const [cStr, cell] of Object.entries(rowMap)) {
          s.cells[cellKey(r, Number(cStr))] = cell;
        }
      }
      return s;
    });
    setStatusMsg(t(`Đã sắp xếp cột ${colToLetter(col)} (${asc ? "A → Z" : "Z → A"})`, `Sorted col ${colToLetter(col)}`));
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
        { name: "Excel (.xlsx)", extensions: ["xlsx"] },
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

  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key.toLowerCase() === "s") { e.preventDefault(); handleSave(); return; }
      if (e.ctrlKey && e.key.toLowerCase() === "z" && !editing) { e.preventDefault(); handleUndo(); return; }
      if (e.ctrlKey && e.key.toLowerCase() === "y" && !editing) { e.preventDefault(); handleRedo(); return; }
      if (e.ctrlKey && e.key.toLowerCase() === "c" && !editing) { e.preventDefault(); handleCopySelection(); return; }
      if (e.ctrlKey && e.key.toLowerCase() === "v" && !editing) { e.preventDefault(); handlePasteSelection(); return; }
      if (editing) return;
      if (document.activeElement?.tagName === "INPUT" || document.activeElement?.tagName === "TEXTAREA") return;
      if (e.key === "ArrowDown") { e.preventDefault(); setActivePos((p) => { const n = { r: Math.min(sheet.rows - 1, p.r + 1), c: p.c }; setSelEnd(n); return n; }); }
      else if (e.key === "ArrowUp") { e.preventDefault(); setActivePos((p) => { const n = { r: Math.max(0, p.r - 1), c: p.c }; setSelEnd(n); return n; }); }
      else if (e.key === "ArrowRight" || e.key === "Tab") { e.preventDefault(); setActivePos((p) => { const n = { r: p.r, c: Math.min(sheet.cols - 1, p.c + 1) }; setSelEnd(n); return n; }); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); setActivePos((p) => { const n = { r: p.r, c: Math.max(0, p.c - 1) }; setSelEnd(n); return n; }); }
      else if (e.key === "Enter" || e.key === "F2") { e.preventDefault(); setEditValue(activeCell?.raw ?? ""); setEditing(true); }
      else if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); commitCellValue(activePos.r, activePos.c, ""); }
      else if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) { setEditValue(e.key); setEditing(true); }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active, editing, sheet.rows, sheet.cols, activePos, activeCell, handleSave, handleUndo, handleRedo, handleCopySelection, handlePasteSelection, commitCellValue]);

  const selStats = useMemo(() => {
    const r1 = Math.min(activePos.r, selEnd.r);
    const r2 = Math.max(activePos.r, selEnd.r);
    const c1 = Math.min(activePos.c, selEnd.c);
    const c2 = Math.max(activePos.c, selEnd.c);
    let sum = 0, numCount = 0, count = 0;
    for (let r = r1; r <= r2; r++) {
      for (let c = c1; c <= c2; c++) {
        const d = sheet.cells[cellKey(r, c)]?.display?.trim();
        if (d) {
          count++;
          const n = parseFloat(d.replace(/[^\d.-]/g, ""));
          if (Number.isFinite(n)) { sum += n; numCount++; }
        }
      }
    }
    return { sum, avg: numCount > 0 ? sum / numCount : 0, count, numCount };
  }, [activePos, selEnd, sheet.cells]);

  const startColResize = (col: number) => (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = sheet.col_widths[col] ?? 110;
    const onMove = (mv: MouseEvent) => {
      const nextW = Math.max(50, Math.min(420, startW + (mv.clientX - startX)));
      setWb((prev) => ({
        ...prev,
        sheets: prev.sheets.map((s, i) => (i === sheetIdx ? { ...s, col_widths: { ...s.col_widths, [col]: nextW } } : s)),
      }));
    };
    const onUp = () => { window.removeEventListener("mousemove", onMove); window.removeEventListener("mouseup", onUp); };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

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
      const popular = ["SUM", "AVERAGE", "IF", "VLOOKUP", "XLOOKUP", "SUMIF", "COUNTIF", "ROUND", "MAX", "MIN", "IFERROR", "PMT", "TODAY", "CONCAT", "PROPER"];
      list = popular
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
      setEditValue((prev) => {
        const m = prev.match(/([A-Za-z]*)$/);
        const prefixLen = m ? m[1].length : 0;
        return `${prev.slice(0, prev.length - prefixLen)}${fnName}(`;
      });
    },
    []
  );

  return (
    <div className="office-module-root" onMouseUp={() => setDraggingSel(false)}>
      <div className="office-toolbar no-print">
        <button type="button" className="btn" onClick={handleNew}><FilePlus2 size={14} /> {t("Mới", "New")}</button>
        <button type="button" className="btn" onClick={handleOpen}><FolderOpen size={14} /> {t("Mở", "Open")}</button>
        <button type="button" className="btn btn-primary" onClick={handleSave}><Save size={14} /> {t("Lưu", "Save")}</button>
        <button type="button" className="btn" onClick={() => handleSaveAs("xlsx")}><FileDown size={14} /> .xlsx</button>
        <button type="button" className="btn" onClick={() => handleSaveAs("csv")}>CSV</button>
        <button type="button" className="btn btn-icon" onClick={() => window.print()} title={t("In", "Print")}><Printer size={14} /></button>
        <button type="button" className="btn btn-icon" disabled={undoStack.length === 0} onClick={handleUndo} title="Undo (Ctrl+Z)"><Undo2 size={14} /></button>
        <button type="button" className="btn btn-icon" disabled={redoStack.length === 0} onClick={handleRedo} title="Redo (Ctrl+Y)"><Redo2 size={14} /></button>
        <button type="button" className="btn" onClick={handleAutoFillDown} title={t("Điền tự động công thức/số xuống vùng bôi đen", "Auto-Fill formulas/series down selection")}>Auto-Fill</button>

        <span className="office-sep" />

        <button type="button" className={`btn btn-icon ${activeCell?.style.bold ? "active" : ""}`} onClick={() => applyStyleToSelection({ bold: !activeCell?.style.bold })}><Bold size={14} /></button>
        <button type="button" className={`btn btn-icon ${activeCell?.style.italic ? "active" : ""}`} onClick={() => applyStyleToSelection({ italic: !activeCell?.style.italic })}><Italic size={14} /></button>
        <button type="button" className="btn btn-icon" onClick={() => applyStyleToSelection({ align: "left" })}><AlignLeft size={14} /></button>
        <button type="button" className="btn btn-icon" onClick={() => applyStyleToSelection({ align: "center" })}><AlignCenter size={14} /></button>
        <button type="button" className="btn btn-icon" onClick={() => applyStyleToSelection({ align: "right" })}><AlignRight size={14} /></button>

        <select className="input-field" value={activeCell?.style.num_format ?? "general"} onChange={(e) => applyStyleToSelection({ num_format: e.target.value as CellStyle["num_format"], align: e.target.value === "general" ? undefined : "right" })}>
          <option value="general">{t("Chung", "General")}</option>
          <option value="currency_vnd">{t("Tiền tệ (₫)", "Currency (₫)")}</option>
          <option value="percent">{t("Phần trăm (%)", "Percent (%)")}</option>
          <option value="number">{t("Số", "Number")}</option>
        </select>

        <input type="color" title={t("Màu nền ô", "Fill")} defaultValue="#fef9c3" onChange={(e) => applyStyleToSelection({ bg: e.target.value })} style={{ width: 24, height: 24, padding: 1, border: "1px solid var(--border)", borderRadius: 4 }} />
        <input type="color" title={t("Màu chữ", "Color")} defaultValue="#111827" onChange={(e) => applyStyleToSelection({ color: e.target.value })} style={{ width: 24, height: 24, padding: 1, border: "1px solid var(--border)", borderRadius: 4 }} />

        <span className="office-sep" />

        <button type="button" className="btn btn-icon" onClick={() => handleSortCol(true)} title="A → Z"><ArrowDownAZ size={14} /></button>
        <button type="button" className="btn btn-icon" onClick={() => handleSortCol(false)} title="Z → A"><ArrowUpZA size={14} /></button>
        <button type="button" className={`btn ${showFilter ? "active" : ""}`} onClick={() => { setShowFilter((v) => !v); if (showFilter) setFilterText(""); }}><Filter size={13} /> {t("Lọc", "Filter")}</button>
        <button type="button" className={`btn ${sheet.freeze_header ? "active" : ""}`} onClick={() => updateCurrentSheet((s) => ({ ...s, freeze_header: !s.freeze_header }), false)}><Pin size={13} /> {t("Cố định 1", "Freeze 1")}</button>

        <span className="office-sep" />

        <button type="button" className="btn" onClick={() => setFormulaModalOpen(true)}><FunctionSquare size={14} /> {t("Hàm (58)", "Fn (58)")}</button>
        <button type="button" className={`btn ${macroOpen ? "btn-primary" : ""}`} onClick={() => { setMacroOpen((v) => !v); setAiOpen(false); }}><Code2 size={14} /> Macro</button>
        <button type="button" className="btn" onClick={() => setPivotOpen(true)}><Table2 size={14} /> Pivot</button>
        <button type="button" className="btn" onClick={() => setChartOpen(true)}><BarChart3 size={14} /> {t("Biểu đồ", "Chart")}</button>
        <button type="button" className={`btn ${dataBars ? "active" : ""}`} onClick={() => setDataBars((v) => !v)} title={t("Thanh dữ liệu trực quan", "Conditional Data Bars")}>Bars</button>
        <button type="button" className={`btn ${aiOpen ? "btn-primary" : ""}`} onClick={() => { setAiOpen((v) => !v); setMacroOpen(false); }}><Sparkles size={14} /> AI</button>
        {onSendTableToWord && (
          <button type="button" className="btn" onClick={handleSendToWord} title={t("Chèn bảng đang chọn sang Word", "Send table to Word")}><FileText size={13} /> → Word</button>
        )}
        {onSendTableToSlide && (
          <button type="button" className="btn" onClick={handleSendToSlide} title={t("Gửi bảng sang Slide PowerPoint", "Send table to PowerPoint Slide")}><Presentation size={13} /> → Slide</button>
        )}
      </div>

      <div className="formula-bar no-print">
        <div className="cell-ref-box">{activeKey}</div>
        <button type="button" className="btn btn-icon" style={{ fontStyle: "italic", fontWeight: 800, color: "var(--accent)", height: 26, minWidth: 28 }} onClick={() => setFormulaModalOpen(true)} title={t("Thư viện 58 Hàm Excel", "58 Excel Functions")}>fx</button>
        <input
          className="input-field"
          style={{ flex: 1, fontFamily: "Consolas, monospace" }}
          value={editing ? editValue : activeCell?.raw ?? ""}
          placeholder={t("Nhập giá trị hoặc gõ dấu = để hiện 58 hàm Excel & hướng dẫn tham số...", "Enter value or type = for 58 Excel functions & parameter guide...")}
          onFocus={() => { if (!editing) { setEditValue(activeCell?.raw ?? ""); setEditing(true); } }}
          onChange={(e) => setEditValue(e.target.value)}
          onKeyDown={(e) => {
            if (formulaAssist.suggestions.length > 0) {
              if (e.key === "ArrowDown" || e.key === "ArrowRight") { e.preventDefault(); setAcIdx((i) => (i + 1) % formulaAssist.suggestions.length); return; }
              if (e.key === "ArrowUp" || e.key === "ArrowLeft") { e.preventDefault(); setAcIdx((i) => (i - 1 + formulaAssist.suggestions.length) % formulaAssist.suggestions.length); return; }
              if (e.key === "Tab") { e.preventDefault(); applyFormulaSuggestion(formulaAssist.suggestions[acIdx]?.name ?? formulaAssist.suggestions[0].name); return; }
            }
            if (e.key === "Enter") { e.preventDefault(); setEditing(false); commitCellValue(activePos.r, activePos.c, editValue); }
            else if (e.key === "Escape") setEditing(false);
          }}
        />
        {showFilter && (
          <input className="input-field" style={{ width: 190 }} placeholder={t("Lọc dòng...", "Filter rows...")} value={filterText} onChange={(e) => setFilterText(e.target.value)} />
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
                <div style={{ fontSize: 11.5, color: "var(--text-muted)", display: "flex", alignItems: "center", gap: 8 }}>
                  {activeParam && (
                    <span>
                      {t("Đang nhập:", "Current arg:")} <strong style={{ color: "var(--accent)" }}>{activeParam}</strong>
                    </span>
                  )}
                  <span>• {t("VD:", "Ex:")} <code>{fn.syntax}</code></span>
                  <span style={{ color: "var(--accent)" }}>• {t("Bấm ô trên bảng để chèn địa chỉ", "Click any cell to insert ref")}</span>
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
        <div className="grid-scroller">
          <table className="sheet-table">
            <thead>
              <tr>
                <th className="corner-cell" />
                {Array.from({ length: sheet.cols }, (_, c) => (
                  <th key={c} style={{ width: sheet.col_widths[c] ?? 110 }}>
                    {colToLetter(c)}
                    <div className="col-resizer" onMouseDown={startColResize(c)} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: sheet.rows }, (_, r) => {
                if (filterLower && r > 0) {
                  let match = false;
                  for (let c = 0; c < sheet.cols; c++) {
                    if ((sheet.cells[cellKey(r, c)]?.display?.toLowerCase() ?? "").includes(filterLower)) { match = true; break; }
                  }
                  if (!match) return null;
                }
                return (
                  <tr key={r} className={sheet.freeze_header && r === 0 ? "frozen-row" : undefined}>
                    <th className="row-hdr">{r + 1}</th>
                    {Array.from({ length: sheet.cols }, (_, c) => {
                      const k = cellKey(r, c);
                      const cell = sheet.cells[k];
                      const isAct = activePos.r === r && activePos.c === c;
                      const sel = isSelected(r, c);
                      const justify = cell?.style.align === "center" ? "center" : cell?.style.align === "right" ? "flex-end" : "flex-start";
                      const numVal = cell?.display ? parseFloat(cell.display.replace(/[^\d.-]/g, "")) : NaN;
                      return (
                        <td
                          key={c}
                          style={{ width: sheet.col_widths[c] ?? 110, background: cell?.style.bg || undefined }}
                          onMouseDown={(e) => {
                            // Click-a-cell-to-insert-reference while typing a formula (like real Excel!)
                            if (editing && editValue.startsWith("=") && /[=(,;+\-*/&<>:]\s*$/.test(editValue) && !(r === activePos.r && c === activePos.c)) {
                              e.preventDefault();
                              setEditValue((prev) => `${prev}${cellKey(r, c)}`);
                              return;
                            }
                            if (editing) { setEditing(false); commitCellValue(activePos.r, activePos.c, editValue); }
                            setActivePos({ r, c }); setSelEnd({ r, c }); setDraggingSel(true);
                          }}
                          onMouseEnter={() => { if (draggingSel) setSelEnd({ r, c }); }}
                          onDoubleClick={() => { setActivePos({ r, c }); setEditValue(cell?.raw ?? ""); setEditing(true); }}
                        >
                          {isAct && editing ? (
                            <input
                              autoFocus
                              className="cell-input"
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              onBlur={() => { setEditing(false); commitCellValue(r, c, editValue); }}
                              onKeyDown={(e) => {
                                if (formulaAssist.suggestions.length > 0) {
                                  if (e.key === "ArrowDown") { e.preventDefault(); setAcIdx((i) => (i + 1) % formulaAssist.suggestions.length); return; }
                                  if (e.key === "ArrowUp") { e.preventDefault(); setAcIdx((i) => (i - 1 + formulaAssist.suggestions.length) % formulaAssist.suggestions.length); return; }
                                  if (e.key === "Tab") { e.preventDefault(); applyFormulaSuggestion(formulaAssist.suggestions[acIdx]?.name ?? formulaAssist.suggestions[0].name); return; }
                                }
                                if (e.key === "Enter") {
                                  e.preventDefault(); setEditing(false); commitCellValue(r, c, editValue);
                                  const next = { r: Math.min(sheet.rows - 1, r + 1), c };
                                  setActivePos(next); setSelEnd(next);
                                } else if (e.key === "Escape") setEditing(false);
                              }}
                            />
                          ) : (
                            <div
                              className={`cell-box ${sel ? "selected" : ""} ${isAct ? "active-cell" : ""}`}
                              style={{
                                justifyContent: justify,
                                fontWeight: cell?.style.bold ? 700 : 400,
                                fontStyle: cell?.style.italic ? "italic" : "normal",
                                color: cell?.style.color || undefined,
                                backgroundImage:
                                  dataBars && Number.isFinite(numVal) && numVal > 0
                                    ? `linear-gradient(90deg, rgba(22,163,74,0.22) ${Math.min(100, Math.max(8, Math.log10(numVal + 1) * 14))}%, transparent 0%)`
                                    : undefined,
                              }}
                            >
                              {cell?.display ?? ""}
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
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
              onClick={() => setSheetIdx(idx)}
              onDoubleClick={() => {
                const name = window.prompt(t("Đổi tên Sheet:", "Rename Sheet:"), s.name);
                if (name?.trim()) {
                  setWb((prev) => ({ ...prev, sheets: prev.sheets.map((it, i) => (i === idx ? { ...it, name: name.trim() } : it)) }));
                  setDirty(true);
                }
              }}
            >
              <span>{s.name}</span>
              {wb.sheets.length > 1 && idx === sheetIdx && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setWb((prev) => ({ ...prev, sheets: prev.sheets.filter((_, i) => i !== idx) }));
                    setSheetIdx(Math.max(0, idx - 1));
                    setDirty(true);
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
    </div>
  );
}
