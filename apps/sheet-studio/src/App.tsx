import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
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
  Globe,
  Home,
  Italic,
  Palette,
  Pin,
  Plus,
  Printer,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import "./styles/sheet.css";
import {
  AppTheme,
  loadSheetTheme,
  saveSheetTheme,
  SHEET_THEMES,
  useAppLang,
  useT,
} from "./lib/i18n";
import {
  CellData,
  CellStyle,
  cellKey,
  colToLetter,
  createSampleWorkbook,
  sheetApi,
  SheetData,
  WorkbookData,
} from "./lib/sheetApi";
import { ChartModal } from "./components/ChartModal";
import { FormulaPickerModal } from "./components/FormulaPickerModal";
import { SheetAiPanel } from "./components/SheetAiPanel";
import { SheetMacroPanel } from "./components/SheetMacroPanel";
import { runSheetMacro } from "./lib/sheetMacros";
import {
  clearSheetRecent,
  loadSheetRecent,
  loadSheetSettings,
  recordSheetRecent,
  saveSheetSettings,
  SheetRecentFile,
  SheetSettings,
  SheetStartScreen,
} from "./components/SheetStartScreen";

function createTasksWorkbook(freeze: boolean): WorkbookData {
  const hdr: CellStyle = { bold: true, italic: false, align: "center", bg: "#dbeafe", color: "#1e3a8a" };
  return {
    path: null,
    title: "Theo dõi công việc",
    format: "rosheet",
    sheets: [
      {
        name: "Công việc",
        rows: 50,
        cols: 16,
        freeze_header: freeze,
        col_widths: { 0: 220, 1: 140, 2: 120, 3: 130 },
        cells: {
          A1: { raw: "Đầu việc", display: "Đầu việc", style: hdr },
          B1: { raw: "Người phụ trách", display: "Người phụ trách", style: hdr },
          C1: { raw: "Hạn chót", display: "Hạn chót", style: hdr },
          D1: { raw: "Trạng thái", display: "Trạng thái", style: hdr },
          A2: { raw: "Hoàn thiện báo cáo tháng", display: "Hoàn thiện báo cáo tháng", style: { bold: false, italic: false } },
          B2: { raw: "Cá nhân", display: "Cá nhân", style: { bold: false, italic: false } },
          C2: { raw: "20/12/2026", display: "20/12/2026", style: { bold: false, italic: false, align: "center" } },
          D2: { raw: "Xong", display: "Xong", style: { bold: true, italic: false, align: "center", bg: "#dcfce7", color: "#166534" } },
          A3: { raw: "Tổng hợp chi phí quý 4", display: "Tổng hợp chi phí quý 4", style: { bold: false, italic: false } },
          B3: { raw: "Cá nhân", display: "Cá nhân", style: { bold: false, italic: false } },
          C3: { raw: "25/12/2026", display: "25/12/2026", style: { bold: false, italic: false, align: "center" } },
          D3: { raw: "Đang làm", display: "Đang làm", style: { bold: false, italic: false, align: "center", bg: "#fef9c3" } },
          A5: { raw: "Số việc đã Xong", display: "Số việc đã Xong", style: { bold: true, italic: false } },
          B5: { raw: '=COUNTIF(D2:D4,"Xong")', display: "1", style: { bold: true, italic: false, align: "right" } },
        },
      },
    ],
  };
}

export default function App() {
  const [lang, setLang] = useAppLang();
  const t = useT();
  const locale = lang === "en" ? "en-US" : "vi-VN";
  const [settings, setSettings] = useState<SheetSettings>(() => loadSheetSettings());
  const [showStartScreen, setShowStartScreen] = useState<boolean>(() => loadSheetSettings().showStartScreen);
  const [hasEntered, setHasEntered] = useState(false);
  const [recentFiles, setRecentFiles] = useState<SheetRecentFile[]>(() => loadSheetRecent());

  const [wb, setWb] = useState<WorkbookData>(() => createSampleWorkbook());
  const [sheetIdx, setSheetIdx] = useState(0);
  const [dirty, setDirty] = useState(false);
  const dirtyRef = useRef(false);
  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);

  const [theme, setTheme] = useState<AppTheme>(() => loadSheetTheme());
  useEffect(() => {
    saveSheetTheme(theme);
  }, [theme]);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = lang === "en" ? "MrOffice Sheet — Spreadsheet" : "MrOffice Sheet — Bảng tính";
  }, [lang]);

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
    lang === "en" ? "Ready (Rust Formula Engine — 58 functions)" : "Sẵn sàng (Engine công thức Rust — 58 hàm)"
  );

  const sheet: SheetData = wb.sheets[sheetIdx] ?? wb.sheets[0];
  const activeKey = cellKey(activePos.r, activePos.c);
  const activeCell = sheet.cells[activeKey];

  const openWorkbookFromPath = useCallback(async (filePath: string) => {
    try {
      const loaded = await sheetApi.open(filePath);
      setWb(loaded);
      setSheetIdx(0);
      setDirty(false);
      setShowStartScreen(false);
      setHasEntered(true);
      setRecentFiles(recordSheetRecent(filePath));
      setStatusMsg(t(`Đã mở: ${loaded.title}`, `Opened: ${loaded.title}`));
    } catch (err) {
      await message(String(err), { title: t("Lỗi mở bảng tính", "Failed to Open Spreadsheet"), kind: "error" });
    }
  }, [lang]);

  // Recalculate initial sample workbook via Rust on startup & handle CLI file arg
  useEffect(() => {
    sheetApi
      .getInitialFile()
      .then((filePath) => {
        if (filePath) {
          openWorkbookFromPath(filePath);
        }
      })
      .catch(() => {});
  }, [openWorkbookFromPath]);

  // Close guard
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    try {
      const win = getCurrentWindow();
      win
        .onCloseRequested(async (ev) => {
          if (dirtyRef.current) {
            ev.preventDefault();
            const ok = await ask(
              lang === "en"
                ? "The current spreadsheet has unsaved changes. Are you sure you want to close MrOffice Sheet?"
                : "Bảng tính hiện tại có thay đổi chưa lưu. Bạn có chắc muốn đóng MrOffice Sheet?",
              { title: lang === "en" ? "Confirm Close" : "Xác nhận đóng", kind: "warning" }
            );
            if (ok) await win.destroy();
          }
        })
        .then((fn) => (unlisten = fn))
        .catch(() => {});
    } catch {}
    return () => {
      if (unlisten) unlisten();
    };
  }, []);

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
        } catch {
          // fallback if outside Tauri
        }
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
          const prev: CellData = s.cells[k] ?? {
            raw: "",
            display: "",
            style: { bold: false, italic: false },
          };
          s.cells[k] = { ...prev, style: { ...prev.style, ...patch } };
        }
      }
      return s;
    });
  };

  const handleSortCol = async (asc: boolean) => {
    const col = activePos.c;
    // Sort rows 1..lastNonEmptyRow (preserving row 0 as header)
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
        const cmp =
          Number.isFinite(na) && Number.isFinite(nb)
            ? na - nb
            : va.localeCompare(vb, "vi");
        return asc ? cmp : -cmp;
      });
      for (let r = 1; r <= lastRow; r++) {
        for (let c = 0; c < s.cols; c++) {
          delete s.cells[cellKey(r, c)];
        }
        const rowMap = rowObjs[r - 1];
        for (const [cStr, cell] of Object.entries(rowMap)) {
          s.cells[cellKey(r, Number(cStr))] = cell;
        }
      }
      return s;
    });
    setStatusMsg(t(`Đã sắp xếp cột ${colToLetter(col)} (${asc ? "A → Z" : "Z → A"})`, `Sorted column ${colToLetter(col)} (${asc ? "A → Z" : "Z → A"})`));
  };

  const handleNew = async () => {
    if (dirty) {
      const ok = await ask(
        t("Bảng tính hiện tại chưa lưu. Tạo bảng mới?", "Current spreadsheet has unsaved changes. Create a new one?"),
        { title: t("Xác nhận", "Confirm"), kind: "warning" }
      );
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
    if (dirty) {
      const ok = await ask(
        t("Bảng tính hiện tại chưa lưu. Mở file khác?", "Current spreadsheet has unsaved changes. Open another file?"),
        { title: t("Xác nhận", "Confirm"), kind: "warning" }
      );
      if (!ok) return;
    }
    const selected = await open({
      multiple: false,
      filters: [{ name: t("Bảng tính", "Spreadsheets"), extensions: ["xlsx", "xls", "ods", "csv", "rosheet"] }],
    });
    if (typeof selected === "string") {
      await openWorkbookFromPath(selected);
    }
  };

  const handleSaveAs = async (preferred?: string) => {
    const extDef = preferred || "xlsx";
    const target = await save({
      defaultPath: `${wb.title}.${extDef}`,
      filters: [
        { name: "Excel (.xlsx)", extensions: ["xlsx"] },
        { name: "MrOffice Sheet (.rosheet)", extensions: ["rosheet"] },
        { name: "CSV (.csv)", extensions: ["csv"] },
      ],
    });
    if (!target) return;
    const ext = target.split(".").pop()?.toLowerCase() || extDef;
    try {
      await sheetApi.save(target, wb, ext);
      const newTitle = target.split(/[\\/]/).pop()?.replace(/\.[^.]+$/, "") || wb.title;
      setWb((prev) => ({ ...prev, path: target, title: newTitle, format: ext }));
      setRecentFiles(recordSheetRecent(target));
      setDirty(false);
      setStatusMsg(t(`Đã lưu: ${target}`, `Saved: ${target}`));
    } catch (err) {
      await message(String(err), { title: t("Lỗi lưu bảng tính", "Failed to Save Spreadsheet"), kind: "error" });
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
      setStatusMsg(
        t(
          `Đã lưu lúc ${new Date().toLocaleTimeString("vi-VN")}`,
          `Saved at ${new Date().toLocaleTimeString("en-US")}`
        )
      );
    } catch (err) {
      await message(String(err), { title: t("Lỗi lưu bảng tính", "Failed to Save Spreadsheet"), kind: "error" });
    }
  }, [wb, lang]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key.toLowerCase() === "s") {
        e.preventDefault();
        handleSave();
        return;
      }
      if (editing) return;
      if (document.activeElement?.tagName === "INPUT" || document.activeElement?.tagName === "TEXTAREA") {
        return;
      }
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
  }, [editing, sheet.rows, sheet.cols, activePos, activeCell, handleSave, commitCellValue]);

  // Selection summary stats (SUM / AVG / COUNT)
  const selStats = useMemo(() => {
    const r1 = Math.min(activePos.r, selEnd.r);
    const r2 = Math.max(activePos.r, selEnd.r);
    const c1 = Math.min(activePos.c, selEnd.c);
    const c2 = Math.max(activePos.c, selEnd.c);
    let sum = 0;
    let numCount = 0;
    let count = 0;
    for (let r = r1; r <= r2; r++) {
      for (let c = c1; c <= c2; c++) {
        const d = sheet.cells[cellKey(r, c)]?.display?.trim();
        if (d) {
          count++;
          const n = parseFloat(d.replace(/[^\d.-]/g, ""));
          if (Number.isFinite(n)) {
            sum += n;
            numCount++;
          }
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
        sheets: prev.sheets.map((s, i) =>
          i === sheetIdx ? { ...s, col_widths: { ...s.col_widths, [col]: nextW } } : s
        ),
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
        cells: Object.fromEntries(
          Object.entries(sheet.cells).map(([k, v]) => [k, { ...v, style: { ...v.style } }])
        ),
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

  const handleUndoMacro = useCallback(() => {
    if (!undoSnapshot) return;
    const prev = undoSnapshot;
    setUndoSnapshot(null);
    updateCurrentSheet(() => prev, true);
    setStatusMsg(t("Đã hoàn tác Macro vừa chạy", "Undid last Macro"));
  }, [undoSnapshot, updateCurrentSheet, t]);

  const handleFillAiTable = useCallback(
    (rows: string[][]) => {
      const snapshot: SheetData = {
        ...sheet,
        cells: Object.fromEntries(
          Object.entries(sheet.cells).map(([k, v]) => [k, { ...v, style: { ...v.style } }])
        ),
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
            const isHdr = ri === 0;
            s.cells[cellKey(r, c)] = {
              raw: val,
              display: val,
              style: isHdr
                ? { bold: true, italic: false, align: "center", bg: "#dcfce7", color: "#14532d" }
                : { bold: false, italic: false },
            };
          });
        });
        return s;
      }, true);
      setStatusMsg(t(`Đã điền bảng AI (${rows.length} dòng)`, `Filled AI table (${rows.length} rows)`));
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
    <div className="app-root" onMouseUp={() => setDraggingSel(false)}>
      <header className="topbar no-print">
        <div className="brand">
          <button
            type="button"
            className={`btn btn-icon ${showStartScreen ? "active" : ""}`}
            onClick={() => setShowStartScreen((v) => !v)}
            title={t("Màn hình Khởi động (Trang chủ / Tạo mới / Tệp gần đây / Cài đặt)", "Start Screen (Home / New / Recent / Settings)")}
          >
            <Home size={15} />
          </button>
          <span className="brand-badge">M</span>
          <span>MrOffice Sheet</span>
          {!showStartScreen && (
            <span style={{ fontSize: 12.5, fontWeight: 400, color: "var(--text-muted)" }}>
              — {wb.title} {dirty ? t("• Chưa lưu", "• Unsaved") : ""}
            </span>
          )}
        </div>
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          {!showStartScreen && (
            <>
              <button type="button" className="btn" onClick={() => setFormulaModalOpen(true)}>
                <FunctionSquare size={14} /> {t("Hàm (58)", "Functions (58)")}
              </button>
              <button type="button" className={`btn ${macroOpen ? "btn-primary" : ""}`} onClick={() => { setMacroOpen((v) => !v); setAiOpen(false); }}>
                <Code2 size={14} /> {t("Macro (30)", "Macros (30)")}
              </button>
              <button type="button" className="btn" onClick={() => setChartOpen(true)}>
                <BarChart3 size={14} /> {t("Biểu đồ", "Chart")}
              </button>
              <button type="button" className={`btn ${aiOpen ? "btn-primary" : ""}`} onClick={() => { setAiOpen((v) => !v); setMacroOpen(false); }}>
                <Sparkles size={14} /> {t("Trợ lý AI", "AI Assistant")}
              </button>
            </>
          )}
          <button
            type="button"
            className="btn"
            onClick={() => setLang(lang === "vi" ? "en" : "vi")}
            title={t("Chuyển ngôn ngữ (Tiếng Việt / English)", "Switch Language (Vietnamese / English)")}
          >
            <Globe size={14} /> {lang === "vi" ? "VN" : "EN"}
          </button>
          <button
            type="button"
            className="btn btn-icon"
            onClick={() => {
              const idx = SHEET_THEMES.findIndex((x) => x.id === theme);
              setTheme(SHEET_THEMES[(idx + 1) % SHEET_THEMES.length].id);
            }}
            title={t("Đổi chủ đề màu sắc (6 giao diện)", "Cycle Color Theme (6 themes)")}
          >
            <Palette size={15} />
          </button>
        </div>
      </header>

      {showStartScreen ? (
        <SheetStartScreen
          recentFiles={recentFiles}
          theme={theme}
          settings={settings}
          hasActiveWork={hasEntered || dirty}
          onUpdateSettings={(next) => {
            setSettings(next);
            saveSheetSettings(next);
          }}
          onSelectTheme={setTheme}
          onCreateBlank={() => {
            setWb({
              path: null,
              title: t("Bảng tính mới", "Untitled Spreadsheet"),
              format: "rosheet",
              sheets: [
                {
                  name: "Sheet1",
                  rows: 50,
                  cols: 20,
                  cells: {},
                  col_widths: {},
                  freeze_header: settings.defaultFreezeHeader,
                },
              ],
            });
            setSheetIdx(0);
            setDirty(false);
            setShowStartScreen(false);
            setHasEntered(true);
          }}
          onCreateBudgetTemplate={() => {
            setWb(createSampleWorkbook());
            setSheetIdx(0);
            setDirty(false);
            setShowStartScreen(false);
            setHasEntered(true);
          }}
          onCreateTasksTemplate={() => {
            setWb(createTasksWorkbook(settings.defaultFreezeHeader));
            setSheetIdx(0);
            setDirty(false);
            setShowStartScreen(false);
            setHasEntered(true);
          }}
          onOpenFilePath={openWorkbookFromPath}
          onClearRecent={() => setRecentFiles(clearSheetRecent())}
          onResumeWorkspace={() => setShowStartScreen(false)}
        />
      ) : (
      <>

      <div className="toolbar no-print">
        <button type="button" className="btn" onClick={handleNew}>
          <FilePlus2 size={14} /> {t("Mới", "New")}
        </button>
        <button type="button" className="btn" onClick={handleOpen}>
          <FolderOpen size={14} /> {t("Mở", "Open")}
        </button>
        <button type="button" className="btn btn-primary" onClick={handleSave}>
          <Save size={14} /> {t("Lưu", "Save")}
        </button>
        <button type="button" className="btn" onClick={() => handleSaveAs("xlsx")}>
          <FileDown size={14} /> {t("Xuất Excel (.xlsx)", "Export Excel (.xlsx)")}
        </button>
        <button type="button" className="btn" onClick={() => handleSaveAs("csv")}>
          {t("Xuất CSV", "Export CSV")}
        </button>
        <button type="button" className="btn" onClick={() => window.print()}>
          <Printer size={14} /> {t("In / PDF", "Print / PDF")}
        </button>

        <span className="sep" />

        <button
          type="button"
          className={`btn btn-icon ${activeCell?.style.bold ? "active" : ""}`}
          onClick={() => applyStyleToSelection({ bold: !activeCell?.style.bold })}
          title={t("In đậm", "Bold")}
        >
          <Bold size={14} />
        </button>
        <button
          type="button"
          className={`btn btn-icon ${activeCell?.style.italic ? "active" : ""}`}
          onClick={() => applyStyleToSelection({ italic: !activeCell?.style.italic })}
          title={t("In nghiêng", "Italic")}
        >
          <Italic size={14} />
        </button>
        <button type="button" className="btn btn-icon" onClick={() => applyStyleToSelection({ align: "left" })} title={t("Căn trái", "Align Left")}>
          <AlignLeft size={14} />
        </button>
        <button type="button" className="btn btn-icon" onClick={() => applyStyleToSelection({ align: "center" })} title={t("Căn giữa", "Align Center")}>
          <AlignCenter size={14} />
        </button>
        <button type="button" className="btn btn-icon" onClick={() => applyStyleToSelection({ align: "right" })} title={t("Căn phải", "Align Right")}>
          <AlignRight size={14} />
        </button>

        <select
          className="input-field"
          value={activeCell?.style.num_format ?? "general"}
          onChange={(e) =>
            applyStyleToSelection({
              num_format: e.target.value as CellStyle["num_format"],
              align: e.target.value === "general" ? undefined : "right",
            })
          }
          title={t("Định dạng số", "Number Format")}
        >
          <option value="general">{t("Chung", "General")}</option>
          <option value="currency_vnd">{t("Tiền tệ (₫)", "Currency (₫)")}</option>
          <option value="percent">{t("Phần trăm (%)", "Percent (%)")}</option>
          <option value="number">{t("Số (1,234.00)", "Number (1,234.00)")}</option>
        </select>

        <input
          type="color"
          title={t("Màu nền ô", "Cell Fill Color")}
          defaultValue="#fef9c3"
          onChange={(e) => applyStyleToSelection({ bg: e.target.value })}
          style={{ width: 26, height: 26, padding: 1, border: "1px solid var(--border)", borderRadius: 4, cursor: "pointer" }}
        />
        <input
          type="color"
          title={t("Màu chữ", "Text Color")}
          defaultValue="#111827"
          onChange={(e) => applyStyleToSelection({ color: e.target.value })}
          style={{ width: 26, height: 26, padding: 1, border: "1px solid var(--border)", borderRadius: 4, cursor: "pointer" }}
        />

        <span className="sep" />

        <button type="button" className="btn btn-icon" onClick={() => handleSortCol(true)} title={t("Sắp xếp cột đang chọn tăng dần (A → Z)", "Sort selected column ascending (A → Z)")}>
          <ArrowDownAZ size={14} />
        </button>
        <button type="button" className="btn btn-icon" onClick={() => handleSortCol(false)} title={t("Sắp xếp cột đang chọn giảm dần (Z → A)", "Sort selected column descending (Z → A)")}>
          <ArrowUpZA size={14} />
        </button>
        <button
          type="button"
          className={`btn ${showFilter ? "active" : ""}`}
          onClick={() => {
            setShowFilter((v) => !v);
            if (showFilter) setFilterText("");
          }}
        >
          <Filter size={13} /> {t("Lọc", "Filter")}
        </button>
        <button
          type="button"
          className={`btn ${sheet.freeze_header ? "active" : ""}`}
          onClick={() => updateCurrentSheet((s) => ({ ...s, freeze_header: !s.freeze_header }), false)}
          title={t("Cố định dòng 1 khi cuộn", "Freeze row 1 when scrolling")}
        >
          <Pin size={13} /> {t("Cố định dòng 1", "Freeze Row 1")}
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => updateCurrentSheet((s) => ({ ...s, rows: s.rows + 20 }), false)}
        >
          {t("+20 dòng", "+20 Rows")}
        </button>
      </div>

      {/* Formula bar + optional Filter bar */}
      <div className="formula-bar no-print">
        <div className="cell-ref-box">{activeKey}</div>
        <button
          type="button"
          className="btn btn-icon"
          style={{ fontStyle: "italic", fontWeight: 800, color: "var(--accent)", height: 26, minWidth: 28 }}
          onClick={() => setFormulaModalOpen(true)}
          title={t("Mở Thư viện 58 Hàm Excel", "Open 58 Excel Functions Library")}
        >
          fx
        </button>
        <input
          className="input-field"
          style={{ flex: 1, fontFamily: "Consolas, monospace" }}
          value={editing ? editValue : activeCell?.raw ?? ""}
          placeholder={t(
            "Nhập giá trị hoặc công thức (vd: =SUM(C2:C4), =AVERAGE(...), =IF(...), =VLOOKUP(...))",
            "Enter value or formula (e.g. =SUM(C2:C4), =AVERAGE(...), =IF(...), =VLOOKUP(...))"
          )}
          onFocus={() => {
            if (!editing) {
              setEditValue(activeCell?.raw ?? "");
              setEditing(true);
            }
          }}
          onChange={(e) => setEditValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              setEditing(false);
              commitCellValue(activePos.r, activePos.c, editValue);
            } else if (e.key === "Escape") {
              setEditing(false);
            }
          }}
        />
        {showFilter && (
          <input
            className="input-field"
            style={{ width: 200 }}
            placeholder={t("Lọc dòng chứa từ khóa...", "Filter rows containing...")}
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
          />
        )}
      </div>

      {/* Main Spreadsheet Grid + optional AI Sidebar */}
      <div className="main-split">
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
                    const txt = sheet.cells[cellKey(r, c)]?.display?.toLowerCase() ?? "";
                    if (txt.includes(filterLower)) {
                      match = true;
                      break;
                    }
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
                      const justify =
                        cell?.style.align === "center"
                          ? "center"
                          : cell?.style.align === "right"
                          ? "flex-end"
                          : "flex-start";

                      return (
                        <td
                          key={c}
                          style={{
                            width: sheet.col_widths[c] ?? 110,
                            background: cell?.style.bg || undefined,
                          }}
                          onMouseDown={() => {
                            if (editing) {
                              setEditing(false);
                              commitCellValue(activePos.r, activePos.c, editValue);
                            }
                            setActivePos({ r, c });
                            setSelEnd({ r, c });
                            setDraggingSel(true);
                          }}
                          onMouseEnter={() => {
                            if (draggingSel) setSelEnd({ r, c });
                          }}
                          onDoubleClick={() => {
                            setActivePos({ r, c });
                            setEditValue(cell?.raw ?? "");
                            setEditing(true);
                          }}
                        >
                          {isAct && editing ? (
                            <input
                              autoFocus
                              className="cell-input"
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              onBlur={() => {
                                setEditing(false);
                                commitCellValue(r, c, editValue);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  setEditing(false);
                                  commitCellValue(r, c, editValue);
                                  const next = { r: Math.min(sheet.rows - 1, r + 1), c };
                                  setActivePos(next);
                                  setSelEnd(next);
                                } else if (e.key === "Escape") {
                                  setEditing(false);
                                }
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
          onUndo={handleUndoMacro}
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

      {/* Bottom Sheet Tabs + Live Status Stats */}
      <footer className="sheet-tabs-bar no-print">
        <div className="sheet-tabs-list">
          {wb.sheets.map((s, idx) => (
            <div
              key={`${s.name}-${idx}`}
              className={`sheet-tab ${idx === sheetIdx ? "active" : ""}`}
              onClick={() => setSheetIdx(idx)}
              onDoubleClick={() => {
                const name = window.prompt(t("Đổi tên Sheet:", "Rename Sheet:"), s.name);
                if (name && name.trim()) {
                  setWb((prev) => ({
                    ...prev,
                    sheets: prev.sheets.map((item, i) =>
                      i === idx ? { ...item, name: name.trim() } : item
                    ),
                  }));
                  setDirty(true);
                }
              }}
              title={t("Nhấp đúp để đổi tên Sheet", "Double-click to rename Sheet")}
            >
              <span>{s.name}</span>
              {wb.sheets.length > 1 && idx === sheetIdx && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setWb((prev) => ({
                      ...prev,
                      sheets: prev.sheets.filter((_, i) => i !== idx),
                    }));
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
            title={t("Thêm Sheet mới", "Add New Sheet")}
            onClick={() => {
              const nextName = `Sheet${wb.sheets.length + 1}`;
              setWb((prev) => ({
                ...prev,
                sheets: [
                  ...prev.sheets,
                  { name: nextName, rows: 50, cols: 20, cells: {}, col_widths: {}, freeze_header: true },
                ],
              }));
              setSheetIdx(wb.sheets.length);
              setDirty(true);
            }}
          >
            <Plus size={14} />
          </button>
        </div>

        <div className="status-stats">
          <span>{statusMsg}</span>
          {selStats.count > 0 && (
            <span>
              {t("Đếm", "Count")}: <strong>{selStats.count}</strong>
              {selStats.numCount > 0 && (
                <>
                  {" "}• {t("Tổng", "Sum")}: <strong>{selStats.sum.toLocaleString(locale)}</strong> • {t("TB", "Avg")}:{" "}
                  <strong>{selStats.avg.toLocaleString(locale, { maximumFractionDigits: 2 })}</strong>
                </>
              )}
            </span>
          )}
          <span style={{ opacity: 0.7 }}>• MrOffice Sheet — Nguyễn Thanh</span>
        </div>
      </footer>

      <ChartModal open={chartOpen} sheet={sheet} onClose={() => setChartOpen(false)} />
      <FormulaPickerModal
        open={formulaModalOpen}
        activeCellKey={activeKey}
        onInsert={(formula) => commitCellValue(activePos.r, activePos.c, formula)}
        onClose={() => setFormulaModalOpen(false)}
      />
      </>
      )}
    </div>
  );
}
