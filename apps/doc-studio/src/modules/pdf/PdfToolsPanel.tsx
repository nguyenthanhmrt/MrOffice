import { useState } from "react";
import { message, open, save } from "@tauri-apps/plugin-dialog";
import { Combine, Images, Scissors } from "lucide-react";
import { tauriApi } from "../../lib/tauriApi";

interface PdfToolsPanelProps {
  currentPdfPath: string | null;
  pageCount: number;
  onPdfCreated: (path: string) => void;
}

export function PdfToolsPanel({
  currentPdfPath,
  pageCount,
  onPdfCreated,
}: PdfToolsPanelProps) {
  const [splitRange, setSplitRange] = useState("1");
  const [busy, setBusy] = useState(false);

  const handleImagesToPdf = async () => {
    const imgs = await open({
      multiple: true,
      filters: [{ name: "Hình ảnh", extensions: ["png", "jpg", "jpeg", "webp", "bmp"] }],
    });
    if (!imgs) return;
    const list = Array.isArray(imgs) ? imgs : [imgs];
    if (list.length === 0) return;

    const out = await save({
      defaultPath: "anh-sang-pdf.pdf",
      filters: [{ name: "PDF", extensions: ["pdf"] }],
    });
    if (!out) return;

    setBusy(true);
    try {
      const info = await tauriApi.imagesToPdf(list, out);
      await message(`Đã tạo PDF (${info.page_count} trang) tại:\n${info.path}`, {
        title: "Ảnh → PDF thành công",
      });
      onPdfCreated(info.path);
    } catch (err) {
      await message(String(err), { title: "Lỗi tạo PDF từ ảnh", kind: "error" });
    } finally {
      setBusy(false);
    }
  };

  const handleMergePdfs = async () => {
    const files = await open({
      multiple: true,
      filters: [{ name: "File PDF", extensions: ["pdf"] }],
    });
    if (!files || !Array.isArray(files) || files.length < 2) {
      if (files) {
        await message("Vui lòng chọn ít nhất 2 file PDF để ghép.", {
          title: "Thiếu file",
          kind: "warning",
        });
      }
      return;
    }

    const out = await save({
      defaultPath: "ghep-pdf.pdf",
      filters: [{ name: "PDF", extensions: ["pdf"] }],
    });
    if (!out) return;

    setBusy(true);
    try {
      const info = await tauriApi.pdfMerge(files, out);
      await message(`Đã ghép ${files.length} file thành ${info.page_count} trang:\n${info.path}`, {
        title: "Ghép PDF thành công",
      });
      onPdfCreated(info.path);
    } catch (err) {
      await message(String(err), { title: "Lỗi ghép PDF", kind: "error" });
    } finally {
      setBusy(false);
    }
  };

  const handleSplitPdf = async () => {
    let source = currentPdfPath;
    if (!source) {
      const picked = await open({
        multiple: false,
        filters: [{ name: "File PDF", extensions: ["pdf"] }],
      });
      if (typeof picked !== "string") return;
      source = picked;
    }

    const out = await save({
      defaultPath: "tach-pdf.pdf",
      filters: [{ name: "PDF", extensions: ["pdf"] }],
    });
    if (!out) return;

    setBusy(true);
    try {
      const info = await tauriApi.pdfSplit(source, splitRange, out);
      await message(`Đã tách ${info.page_count} trang vào:\n${info.path}`, {
        title: "Tách PDF thành công",
      });
      onPdfCreated(info.path);
    } catch (err) {
      await message(String(err), { title: "Lỗi tách PDF", kind: "error" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <aside
      style={{
        width: 270,
        borderLeft: "1px solid var(--border)",
        background: "var(--bg-surface)",
        padding: 14,
        display: "flex",
        flexDirection: "column",
        gap: 14,
        overflowY: "auto",
        flexShrink: 0,
      }}
    >
      <div style={{ fontWeight: 700, fontSize: 14 }}>Công cụ PDF (Rust)</div>

      <div
        style={{
          padding: 12,
          borderRadius: 8,
          border: "1px solid var(--border)",
          background: "var(--bg-surface-2)",
          display: "flex",
          flexDirection: "column",
          gap: 8,
        }}
      >
        <div style={{ fontWeight: 600, fontSize: 13 }}>Ảnh → PDF</div>
        <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
          Chọn 1 hoặc nhiều ảnh (PNG/JPG/WEBP) để gom thành file PDF khổ A4.
        </div>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={handleImagesToPdf}>
          <Images size={14} /> Chọn ảnh & Tạo PDF
        </button>
      </div>

      <div
        style={{
          padding: 12,
          borderRadius: 8,
          border: "1px solid var(--border)",
          background: "var(--bg-surface-2)",
          display: "flex",
          flexDirection: "column",
          gap: 8,
        }}
      >
        <div style={{ fontWeight: 600, fontSize: 13 }}>Ghép nhiều PDF</div>
        <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
          Gộp 2 hay nhiều file PDF thành 1 tài liệu duy nhất.
        </div>
        <button type="button" className="btn" disabled={busy} onClick={handleMergePdfs}>
          <Combine size={14} /> Chọn các file PDF
        </button>
      </div>

      <div
        style={{
          padding: 12,
          borderRadius: 8,
          border: "1px solid var(--border)",
          background: "var(--bg-surface-2)",
          display: "flex",
          flexDirection: "column",
          gap: 8,
        }}
      >
        <div style={{ fontWeight: 600, fontSize: 13 }}>Tách / Trích trang PDF</div>
        <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
          Nhập phạm vi trang {pageCount > 0 ? `(1..${pageCount})` : ""}, ví dụ: <code>1-3, 5</code>
        </div>
        <input
          className="input-field"
          value={splitRange}
          onChange={(e) => setSplitRange(e.target.value)}
          placeholder="1-3, 5"
        />
        <button type="button" className="btn" disabled={busy} onClick={handleSplitPdf}>
          <Scissors size={14} /> Tách thành PDF mới
        </button>
      </div>
    </aside>
  );
}
