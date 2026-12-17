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
  Filter,
  FolderOpen,
  FunctionSquare,
  Italic,
  Pin,
  Plus,
  Printer,
  Save,
  Sparkles,
  Trash2,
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
import { FormulaPickerModal } from "./FormulaPickerModal";
import { SheetAiPanel } from "./SheetAiPanel";
import { SheetMacroPanel } from "./SheetMacroPanel";
import { runSheetMacro } from "./sheetMacros";

interface SheetModuleProps {
  active: boolean;
  externalFilePath: string | null;
  onExternalFileConsumed: () => void;
  onDirtyChange: (dirty: boolean) => void;
  onRecordRecent: (path: string) => void;
}

export function SheetModule({
  active,
  externalFilePath,
  onExternalFileConsumed,
  onDirtyChange,
  onRecordRecent,
}: SheetModuleProps) {
  const [lang] = useAppLang();
  const t = useT();
  const locale = lang === "en" ? "en-US" : "vi-VN";

  const [wb, setWb] = useState<WorkbookData>(() => createSampleWorkbook());
  const [sheetIdx, setSheetIdx] = useState(0);
  const [dirty, setDirty] = useState(false);

  const [activePos, setActivePos] = useState<{ r: number; c: number }>({ r: 0, c: 0 });
  const [selEnd, setSelEnd] = useState<{ r: number; c: number }>({ r: 0, c: 0 });
  const [draggingSel, setDraggingSel] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editValue, setEditValue] = useState("");
  const [filterText, setFilterText] = useState("");
  const [showFilter, setShowFilter] = useState(false);
  const [chartOpen, setChartOpen] = useState(false);
  const [formulaModalOpen, setFormulaModalOpen] = useState(false);
  const [macroOpen, setMacroOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [undoSnapshot, setUndoSnapshot] = useState<SheetData | null>(null);
  const [statusMsg, setStatusMsg] = useState(() =>
    lang === "en" ? "Ready (Rust Formula Engine â€” 58 functions)" : "Sáºµn sÃ ng (Engine cÃ´ng thá»©c Rust â€” 58 hÃ m)"
  );

  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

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
        onRecordRecent(filePath);
        setStatusMsg(t(`ÄÃ£ má»Ÿ: ${loaded.title}`, `Opened: ${loaded.title}`));
      } catch (err) {
        await message(String(err), { title: t("Lá»—i má»Ÿ báº£ng tÃ­nh", "Failed to Open Spreadsheet"), kind: "error" });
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
      const nextSheet = mutator({
        ...sheet,
        cells: { ...sheet.cells },
        col_widths: { ...sheet.col_widths },
      });
      let finalSheet = nextSheet;
      if (recalc) {
        try {
          finalSheet = await sheetApi.recalc(nextSheet);
        } catch {}
      }
      setWb((prev) => ({
        ...prev,
        sheets: prev.sheets.map((s, idx) => (idx === sheetIdx ? finalSheet : s)),
      }));
      setDirty(true);
    },
    [sheet, sheetIdx]
  );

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
    setStatusMsg(t(`ÄÃ£ sáº¯p xáº¿p cá»™t ${colToLetter(col)} (${asc ? "A â†’ Z" : "Z â†’ A"})`, `Sorted col ${colToLetter(col)}`));
  };

  const handleNew = async () => {
    if (dirty) {
      const ok = await ask(t("Báº£ng tÃ­nh hiá»‡n táº¡i chÆ°a lÆ°u. Táº¡o báº£ng má»›i?", "Unsaved changes. Create new sheet?"), {
        title: t("XÃ¡c nháº­n", "Confirm"),
        kind: "warning",
      });
      if (!ok) return;
    }
    setWb({
      path: null,
      title: t("Báº£ng tÃ­nh má»›i", "Untitled Spreadsheet"),
      format: "rosheet",
      sheets: [{ name: "Sheet1", rows: 50, cols: 20, cells: {}, col_widths: {}, freeze_header: true }],
    });
    setSheetIdx(0);
    setDirty(false);
    setStatusMsg(t("ÄÃ£ táº¡o báº£ng tÃ­nh má»›i", "Created new spreadsheet"));
  };

  const handleOpen = async () => {
    const selected = await open({
      multiple: false,
      filters: [{ name: t("Báº£ng tÃ­nh", "Spreadsheets"), extensions: ["xlsx", "xls", "ods", "csv", "rosheet"] }],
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
      setStatusMsg(t(`ÄÃ£ lÆ°u: ${target}`, `Saved: ${target}`));
    } catch (err) {
      await message(String(err), { title: t("Lá»—i lÆ°u báº£ng tÃ­nh", "Save Error"), kind: "error" });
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
      setStatusMsg(t(`ÄÃ£ lÆ°u lÃºc ${new Date().toLocaleTimeString(locale)}`, `Saved at ${new Date().toLocaleTimeString(locale)}`));
    } catch (err) {
      await message(String(err), { title: t("Lá»—i lÆ°u báº£ng tÃ­nh", "Save Error"), kind: "error" });
    }
  }, [wb, locale, t]);

  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key.toLowerCase() === "s") {
        e.preventDefault();
        handleSave();
        return;
      }
      if (editing) return;
      if (document.activeElement?.tagName === "INPUT" || document.activeElement?.tagName === "TEXTAREA") return;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActivePos((p) => { const n = { r: Math.min(sheet.rows - 1, p.r + 1), c: p.c }; setSelEnd(n); return n; });
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActivePos((p) => { const n = { r: Math.max(0, p.r - 1), c: p.c }; setSelEnd(n); return n; });
      } else if (e.key === "ArrowRight" || e.key === "Tab") {
        e.preventDefault();
        setActivePos((p) => { const n = { r: p.r, c: Math.min(sheet.cols - 1, p.c + 1) }; setSelEnd(n); return n; });
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setActivePos((p) => { const n = { r: p.r, c: Math.max(0, p.c - 1) }; setSelEnd(n); return n; });
      } else if (e.key === "Enter" || e.key === "F2") {
        e.preventDefault();
        setEditValue(activeCell?.raw ?? "");
        setEditing(true);
      } else if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        commitCellValue(activePos.r, activePos.c, "");
      } else if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
        setEditValue(e.key);
        setEditing(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active, editing, sheet.rows, sheet.cols, activePos, activeCell, handleSave, commitCellValue]);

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
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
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
        setStatusMsg(res.logs[res.logs.length - 1] || t("ÄÃ£ cháº¡y Macro", "Macro executed"));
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
      setStatusMsg(t(`ÄÃ£ Ä‘iá»n báº£ng AI (${rows.length} dÃ²ng)`, `Filled AI table (${rows.length} rows)`));
    },
    [sheet, activePos, updateCurrentSheet, t]
  );

  const isSelected = (r: number, c: number) =>
    r >= Math.min(activePos.r, selEnd.r) &&
    r <= Math.max(activePos.r, selEnd.r) &&
    c >= Math.min(activePos.c, selEnd.c) &&
    c <= Math.max(activePos.c, selEnd.c);

  const filterLower = filterText.trim().toLowerCase();

  return (
    <div className="office-module-root" onMouseUp={() => setDraggingSel(false)}>
      <div className="office-toolbar no-print">
        <button type="button" className="btn" onClick={handleNew}><FilePlus2 size={14} /> {t("Má»›i", "New")}</button>
        <button type="button" className="btn" onClick={handleOpen}><FolderOpen size={14} /> {t("Má»Ÿ", "Open")}</button>
        <button type="button" className="btn btn-primary" onClick={handleSave}><Save size={14} /> {t("LÆ°u", "Save")}</button>
        <button type="button" className="btn" onClick={() => handleSaveAs("xlsx")}><FileDown size={14} /> .xlsx</button>
        <button type="button" className="btn" onClick={() => handleSaveAs("csv")}>CSV</button>
        <button type="button" className="btn" onClick={() => window.print()}><Printer size={14} /></button>

        <span className="office-sep" />

        <button type="button" className={`btn btn-icon ${activeCell?.style.bold ? "active" : ""}`} onClick={() => applyStyleToSelection({ bold: !activeCell?.style.bold })} title={t("In Ä‘áº­m", "Bold")}><Bold size={14} /></button>
        <button type="button" className={`btn btn-icon ${activeCell?.style.italic ? "active" : ""}`} onClick={() => applyStyleToSelection({ italic: !activeCell?.style.italic })} title={t("In nghiÃªng", "Italic")}><Italic size={14} /></button>
        <button type="button" className="btn btn-icon" onClick={() => applyStyleToSelection({ align: "left" })}><AlignLeft size={14} /></button>
        <button type="button" className="btn btn-icon" onClick={() => applyStyleToSelection({ align: "center" })}><AlignCenter size={14} /></button>
        <button type="button" className="btn btn-icon" onClick={() => applyStyleToSelection({ align: "right" })}><AlignRight size={14} /></button>

        <select
          className="input-field"
          value={activeCell?.style.num_format ?? "general"}
          onChange={(e) => applyStyleToSelection({ num_format: e.target.value as CellStyle["num_format"], align: e.target.value === "general" ? undefined : "right" })}
        >
          <option value="general">{t("Chung", "General")}</option>
          <option value="currency_vnd">{t("Tiá»n tá»‡ (â‚«)", "Currency (â‚«)")}</option>
          <option value="percent">{t("Pháº§n trÄƒm (%)", "Percent (%)")}</option>
          <option value="number">{t("Sá»‘ (1,234.00)", "Number")}</option>
        </select>

        <input type="color" title={t("MÃ u ná»n Ã´", "Fill")} defaultValue="#fef9c3" onChange={(e) => applyStyleToSelection({ bg: e.target.value })} style={{ width: 24, height: 24, padding: 1, border: "1px solid var(--border)", borderRadius: 4 }} />
        <input type="color" title={t("MÃ u chá»¯", "Color")} defaultValue="#111827" onChange={(e) => applyStyleToSelection({ color: e.target.value })} style={{ width: 24, height: 24, padding: 1, border: "1px solid var(--border)", borderRadius: 4 }} />

        <span className="office-sep" />

        <button type="button" className="btn btn-icon" onClick={() => handleSortCol(true)} title="A â†’ Z"><ArrowDownAZ size={14} /></button>
        <button type="button" className="btn btn-icon" onClick={() => handleSortCol(false)} title="Z â†’ A"><ArrowUpZA size={14} /></button>
        <button type="button" className={`btn ${showFilter ? "active" : ""}`} onClick={() => { setShowFilter((v) => !v); if (showFilter) setFilterText(""); }}><Filter size={13} /> {t("Lá»c", "Filter")}</button>
        <button type="button" className={`btn ${sheet.freeze_header ? "active" : ""}`} onClick={() => updateCurrentSheet((s) => ({ ...s, freeze_header: !s.freeze_header }), false)}><Pin size={13} /> {t("Cá»‘ Ä‘á»‹nh 1", "Freeze 1")}</button>

        <span className="office-sep" />

        <button type="button" className="btn" onClick={() => setFormulaModalOpen(true)}><FunctionSquare size={14} /> {t("HÃ m (58)", "Functions (58)")}</button>
        <button type="button" className={`btn ${macroOpen ? "btn-primary" : ""}`} onClick={() => { setMacroOpen((v) => !v); setAiOpen(false); }}><Code2 size={14} /> {t("Macro (30)", "Macros (30)")}</button>
        <button type="button" className="btn" onClick={() => setChartOpen(true)}><BarChart3 size={14} /> {t("Biá»ƒu Ä‘á»“", "Chart")}</button>
        <button type="button" className={`btn ${aiOpen ? "btn-primary" : ""}`} onClick={() => { setAiOpen((v) => !v); setMacroOpen(false); }}><Sparkles size={14} /> {t("AI Excel", "AI Sheet")}</button>
      </div>

      <div className="formula-bar no-print">
        <div className="cell-ref-box">{activeKey}</div>
        <button type="button" className="btn btn-icon" style={{ fontStyle: "italic", fontWeight: 800, color: "var(--accent)", height: 26, minWidth: 28 }} onClick={() => setFormulaModalOpen(true)} title={t("ThÆ° viá»‡n 58 HÃ m Excel", "58 Excel Functions")}>fx</button>
        <input
          className="input-field"
          style={{ flex: 1, fontFamily: "Consolas, monospace" }}
          value={editing ? editValue : activeCell?.raw ?? ""}
          placeholder={t("Nháº­p giÃ¡ trá»‹ hoáº·c cÃ´ng thá»©c (=SUM, =VLOOKUP, =XLOOKUP, =IF, =PMT...)", "Enter value or formula (=SUM, =VLOOKUP, =XLOOKUP, =IF, =PMT...)")}
          onFocus={() => { if (!editing) { setEditValue(activeCell?.raw ?? ""); setEditing(true); } }}
          onChange={(e) => setEditValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") { e.preventDefault(); setEditing(false); commitCellValue(activePos.r, activePos.c, editValue); }
            else if (e.key === "Escape") setEditing(false);
          }}
        />
        {showFilter && (
          <input className="input-field" style={{ width: 190 }} placeholder={t("Lá»c dÃ²ng...", "Filter rows...")} value={filterText} onChange={(e) => setFilterText(e.target.value)} />
        )}
      </div>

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
                      return (
                        <td
                          key={c}
                          style={{ width: sheet.col_widths[c] ?? 110, background: cell?.style.bg || undefined }}
                          onMouseDown={() => {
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
                              style={{ justifyContent: justify, fontWeight: cell?.style.bold ? 700 : 400, fontStyle: cell?.style.italic ? "italic" : "normal", color: cell?.style.color || undefined }}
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
                const name = window.prompt(t("Äá»•i tÃªn Sheet:", "Rename Sheet:"), s.name);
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
          <span>{wb.title} â€¢ {statusMsg}</span>
          {selStats.count > 0 && (
            <span>
              {t("Äáº¿m", "Count")}: <strong>{selStats.count}</strong>
              {selStats.numCount > 0 && (
                <> â€¢ {t("Tá»•ng", "Sum")}: <strong>{selStats.sum.toLocaleString(locale)}</strong> â€¢ {t("TB", "Avg")}: <strong>{selStats.avg.toLocaleString(locale, { maximumFractionDigits: 2 })}</strong></>
              )}
            </span>
          )}
        </div>
      </footer>

      <ChartModal open={chartOpen} sheet={sheet} onClose={() => setChartOpen(false)} />
      <FormulaPickerModal open={formulaModalOpen} activeCellKey={activeKey} onInsert={(f) => commitCellValue(activePos.r, activePos.c, f)} onClose={() => setFormulaModalOpen(false)} />
    </div>
  );
}

