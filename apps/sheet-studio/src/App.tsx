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
  FileDown,
  FilePlus2,
  Filter,
  FolderOpen,
  Home,
  Italic,
  Moon,
  Pin,
  Plus,
  Printer,
  Save,
  Sparkles,
  Sun,
  Trash2,
} from "lucide-react";
import "./styles/sheet.css";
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
import { SheetAiPanel } from "./components/SheetAiPanel";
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

  const [theme, setTheme] = useState<"light" | "dark">(() =>
    localStorage.getItem("sheet_studio_theme") === "dark" ? "dark" : "light"
  );
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("sheet_studio_theme", theme);
  }, [theme]);

  const [activePos, setActivePos] = useState<{ r: number; c: number }>({ r: 0, c: 0 });
  const [selEnd, setSelEnd] = useState<{ r: number; c: number }>({ r: 0, c: 0 });
  const [draggingSel, setDraggingSel] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editValue, setEditValue] = useState("");
  const [filterText, setFilterText] = useState("");
  const [showFilter, setShowFilter] = useState(false);
  const [chartOpen, setChartOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [statusMsg, setStatusMsg] = useState("Sẵn sàng (Engine công thức Rust)");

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
      setStatusMsg(`Đã mở: ${loaded.title}`);
    } catch (err) {
      await message(String(err), { title: "Lỗi mở bảng tính", kind: "error" });
    }
  }, []);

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
              "Bảng tính hiện tại có thay đổi chưa lưu. Bạn có chắc muốn đóng Sheet Studio?",
              { title: "Xác nhận đóng", kind: "warning" }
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
    setStatusMsg(`Đã sắp xếp cột ${colToLetter(col)} (${asc ? "A → Z" : "Z → A"})`);
  };

  const handleNew = async () => {
    if (dirty) {
      const ok = await ask("Bảng tính hiện tại chưa lưu. Tạo bảng mới?", { title: "Xác nhận", kind: "warning" });
      if (!ok) return;
    }
    setWb({
      path: null,
      title: "Bảng tính mới",
      format: "rosheet",
      sheets: [{ name: "Sheet1", rows: 50, cols: 20, cells: {}, col_widths: {}, freeze_header: true }],
    });
    setSheetIdx(0);
    setDirty(false);
    setStatusMsg("Đã tạo bảng tính mới");
  };

  const handleOpen = async () => {
    if (dirty) {
      const ok = await ask("Bảng tính hiện tại chưa lưu. Mở file khác?", { title: "Xác nhận", kind: "warning" });
      if (!ok) return;
    }
    const selected = await open({
      multiple: false,
      filters: [{ name: "Bảng tính", extensions: ["xlsx", "xls", "ods", "csv", "rosheet"] }],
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
        { name: "Sheet Studio (.rosheet)", extensions: ["rosheet"] },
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
      setStatusMsg(`Đã lưu: ${target}`);
    } catch (err) {
      await message(String(err), { title: "Lỗi lưu bảng tính", kind: "error" });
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
      setStatusMsg(`Đã lưu lúc ${new Date().toLocaleTimeString("vi-VN")}`);
    } catch (err) {
      await message(String(err), { title: "Lỗi lưu bảng tính", kind: "error" });
    }
  }, [wb]);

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
            title="Màn hình Khởi động (Trang chủ / Tạo mới / Tệp gần đây / Cài đặt)"
          >
            <Home size={15} />
          </button>
          <span className="brand-badge">S</span>
          <span>Sheet Studio</span>
          {!showStartScreen && (
            <span style={{ fontSize: 12.5, fontWeight: 400, color: "var(--text-muted)" }}>
              — {wb.title} {dirty ? "• Chưa lưu" : ""}
            </span>
          )}
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          {!showStartScreen && (
            <>
              <button type="button" className="btn" onClick={() => setChartOpen(true)}>
                <BarChart3 size={14} /> Biểu đồ
              </button>
              <button type="button" className={`btn ${aiOpen ? "btn-primary" : ""}`} onClick={() => setAiOpen((v) => !v)}>
                <Sparkles size={14} /> Trợ lý AI
              </button>
            </>
          )}
          <button
            type="button"
            className="btn btn-icon"
            onClick={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
            title="Chế độ Sáng / Tối"
          >
            {theme === "light" ? <Moon size={15} /> : <Sun size={15} />}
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
          onToggleTheme={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
          onCreateBlank={() => {
            setWb({
              path: null,
              title: "Bảng tính mới",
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
          <FilePlus2 size={14} /> Mới
        </button>
        <button type="button" className="btn" onClick={handleOpen}>
          <FolderOpen size={14} /> Mở
        </button>
        <button type="button" className="btn btn-primary" onClick={handleSave}>
          <Save size={14} /> Lưu
        </button>
        <button type="button" className="btn" onClick={() => handleSaveAs("xlsx")}>
          <FileDown size={14} /> Xuất Excel (.xlsx)
        </button>
        <button type="button" className="btn" onClick={() => handleSaveAs("csv")}>
          Xuất CSV
        </button>
        <button type="button" className="btn" onClick={() => window.print()}>
          <Printer size={14} /> In / PDF
        </button>

        <span className="sep" />

        <button
          type="button"
          className={`btn btn-icon ${activeCell?.style.bold ? "active" : ""}`}
          onClick={() => applyStyleToSelection({ bold: !activeCell?.style.bold })}
          title="In đậm"
        >
          <Bold size={14} />
        </button>
        <button
          type="button"
          className={`btn btn-icon ${activeCell?.style.italic ? "active" : ""}`}
          onClick={() => applyStyleToSelection({ italic: !activeCell?.style.italic })}
          title="In nghiêng"
        >
          <Italic size={14} />
        </button>
        <button type="button" className="btn btn-icon" onClick={() => applyStyleToSelection({ align: "left" })} title="Căn trái">
          <AlignLeft size={14} />
        </button>
        <button type="button" className="btn btn-icon" onClick={() => applyStyleToSelection({ align: "center" })} title="Căn giữa">
          <AlignCenter size={14} />
        </button>
        <button type="button" className="btn btn-icon" onClick={() => applyStyleToSelection({ align: "right" })} title="Căn phải">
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
          title="Định dạng số"
        >
          <option value="general">Chung</option>
          <option value="currency_vnd">Tiền tệ (₫)</option>
          <option value="percent">Phần trăm (%)</option>
          <option value="number">Số (1,234.00)</option>
        </select>

        <input
          type="color"
          title="Màu nền ô"
          defaultValue="#fef9c3"
          onChange={(e) => applyStyleToSelection({ bg: e.target.value })}
          style={{ width: 26, height: 26, padding: 1, border: "1px solid var(--border)", borderRadius: 4, cursor: "pointer" }}
        />
        <input
          type="color"
          title="Màu chữ"
          defaultValue="#111827"
          onChange={(e) => applyStyleToSelection({ color: e.target.value })}
          style={{ width: 26, height: 26, padding: 1, border: "1px solid var(--border)", borderRadius: 4, cursor: "pointer" }}
        />

        <span className="sep" />

        <button type="button" className="btn btn-icon" onClick={() => handleSortCol(true)} title="Sắp xếp cột đang chọn tăng dần (A → Z)">
          <ArrowDownAZ size={14} />
        </button>
        <button type="button" className="btn btn-icon" onClick={() => handleSortCol(false)} title="Sắp xếp cột đang chọn giảm dần (Z → A)">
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
          <Filter size={13} /> Lọc
        </button>
        <button
          type="button"
          className={`btn ${sheet.freeze_header ? "active" : ""}`}
          onClick={() => updateCurrentSheet((s) => ({ ...s, freeze_header: !s.freeze_header }), false)}
          title="Cố định dòng 1 khi cuộn"
        >
          <Pin size={13} /> Cố định dòng 1
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => updateCurrentSheet((s) => ({ ...s, rows: s.rows + 20 }), false)}
        >
          +20 dòng
        </button>
      </div>

      {/* Formula bar + optional Filter bar */}
      <div className="formula-bar no-print">
        <div className="cell-ref-box">{activeKey}</div>
        <span style={{ fontStyle: "italic", fontWeight: 700, color: "var(--accent)" }}>fx</span>
        <input
          className="input-field"
          style={{ flex: 1, fontFamily: "Consolas, monospace" }}
          value={editing ? editValue : activeCell?.raw ?? ""}
          placeholder="Nhập giá trị hoặc công thức (vd: =SUM(C2:C4), =AVERAGE(...), =IF(...), =VLOOKUP(...))"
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
            placeholder="Lọc dòng chứa từ khóa..."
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

        <SheetAiPanel
          open={aiOpen}
          sheet={sheet}
          activeCellKey={activeKey}
          onInsertFormula={(formula) => commitCellValue(activePos.r, activePos.c, formula)}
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
                const name = window.prompt("Đổi tên Sheet:", s.name);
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
              title="Nhấp đúp để đổi tên Sheet"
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
            title="Thêm Sheet mới"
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
              Đếm: <strong>{selStats.count}</strong>
              {selStats.numCount > 0 && (
                <>
                  {" "}• Tổng: <strong>{selStats.sum.toLocaleString("vi-VN")}</strong> • TB:{" "}
                  <strong>{selStats.avg.toLocaleString("vi-VN", { maximumFractionDigits: 2 })}</strong>
                </>
              )}
            </span>
          )}
        </div>
      </footer>

      <ChartModal open={chartOpen} sheet={sheet} onClose={() => setChartOpen(false)} />
      </>
      )}
    </div>
  );
}
