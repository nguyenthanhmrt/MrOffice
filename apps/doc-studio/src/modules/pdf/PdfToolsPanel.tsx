import { useState } from "react";
import { message, open, save } from "@tauri-apps/plugin-dialog";
import {
  ArrowUpDown,
  Combine,
  FileArchive,
  Hash,
  Images,
  LockOpen,
  RotateCw,
  Scissors,
  Stamp,
  Tag,
  Trash2,
} from "lucide-react";
import { tauriApi } from "../../lib/tauriApi";
import { formatBytes } from "../../lib/storage";
import { useT } from "../../lib/i18n";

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
  const t = useT();
  const [splitRange, setSplitRange] = useState("1");
  const [rotateRange, setRotateRange] = useState("all");
  const [rotateAngle, setRotateAngle] = useState(90);
  const [deleteRange, setDeleteRange] = useState("1");
  const [reorderSpec, setReorderSpec] = useState("reverse");
  const [watermarkText, setWatermarkText] = useState("BAN NHAP");
  const [unlockPassword, setUnlockPassword] = useState("");
  const [metaTitle, setMetaTitle] = useState("");
  const [metaAuthor, setMetaAuthor] = useState("");
  const [busy, setBusy] = useState(false);

  const pickSourcePdf = async (): Promise<string | null> => {
    if (currentPdfPath) return currentPdfPath;
    const picked = await open({
      multiple: false,
      filters: [{ name: "File PDF", extensions: ["pdf"] }],
    });
    return typeof picked === "string" ? picked : null;
  };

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
    const source = await pickSourcePdf();
    if (!source) return;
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

  const handleRotatePdf = async () => {
    const source = await pickSourcePdf();
    if (!source) return;
    const out = await save({
      defaultPath: "xoay-pdf.pdf",
      filters: [{ name: "PDF", extensions: ["pdf"] }],
    });
    if (!out) return;

    setBusy(true);
    try {
      const info = await tauriApi.pdfRotate(source, rotateRange, rotateAngle, out);
      await message(`Đã xoay PDF (${rotateAngle}°) và lưu tại:\n${info.path}`, {
        title: "Xoay trang PDF thành công",
      });
      onPdfCreated(info.path);
    } catch (err) {
      await message(String(err), { title: "Lỗi xoay trang PDF", kind: "error" });
    } finally {
      setBusy(false);
    }
  };

  const handleDeletePages = async () => {
    const source = await pickSourcePdf();
    if (!source) return;
    const out = await save({
      defaultPath: "xoa-trang-pdf.pdf",
      filters: [{ name: "PDF", extensions: ["pdf"] }],
    });
    if (!out) return;

    setBusy(true);
    try {
      const info = await tauriApi.pdfDeletePages(source, deleteRange, out);
      await message(`Đã xóa trang [${deleteRange}]. File mới còn ${info.page_count} trang:\n${info.path}`, {
        title: "Xóa trang PDF thành công",
      });
      onPdfCreated(info.path);
    } catch (err) {
      await message(String(err), { title: "Lỗi xóa trang PDF", kind: "error" });
    } finally {
      setBusy(false);
    }
  };

  const handleReorderPages = async (specOverride?: string) => {
    const source = await pickSourcePdf();
    if (!source) return;
    const out = await save({
      defaultPath: "sap-xep-pdf.pdf",
      filters: [{ name: "PDF", extensions: ["pdf"] }],
    });
    if (!out) return;

    setBusy(true);
    try {
      const info = await tauriApi.pdfReorder(source, specOverride ?? reorderSpec, out);
      await message(`Đã sắp xếp lại ${info.page_count} trang:\n${info.path}`, {
        title: "Sắp xếp trang PDF thành công",
      });
      onPdfCreated(info.path);
    } catch (err) {
      await message(String(err), { title: "Lỗi sắp xếp trang PDF", kind: "error" });
    } finally {
      setBusy(false);
    }
  };

  const handleWatermark = async () => {
    const source = await pickSourcePdf();
    if (!source) return;
    const out = await save({
      defaultPath: "watermark-pdf.pdf",
      filters: [{ name: "PDF", extensions: ["pdf"] }],
    });
    if (!out) return;

    setBusy(true);
    try {
      const info = await tauriApi.pdfAddWatermark(source, watermarkText, out);
      await message(`Đã đóng dấu Watermark "${watermarkText}" lên ${info.page_count} trang:\n${info.path}`, {
        title: "Đóng dấu Watermark thành công",
      });
      onPdfCreated(info.path);
    } catch (err) {
      await message(String(err), { title: "Lỗi đóng dấu Watermark", kind: "error" });
    } finally {
      setBusy(false);
    }
  };

  const handleAddPageNumbers = async () => {
    const source = await pickSourcePdf();
    if (!source) return;
    const out = await save({
      defaultPath: "danh-so-trang.pdf",
      filters: [{ name: "PDF", extensions: ["pdf"] }],
    });
    if (!out) return;

    setBusy(true);
    try {
      const info = await tauriApi.pdfAddPageNumbers(source, out);
      await message(`Đã đánh số trang (1 / ${info.page_count}) tại:\n${info.path}`, {
        title: "Đánh số trang PDF thành công",
      });
      onPdfCreated(info.path);
    } catch (err) {
      await message(String(err), { title: "Lỗi đánh số trang PDF", kind: "error" });
    } finally {
      setBusy(false);
    }
  };

  const handleCompressPdf = async () => {
    const source = await pickSourcePdf();
    if (!source) return;
    const out = await save({
      defaultPath: "nen-pdf.pdf",
      filters: [{ name: "PDF", extensions: ["pdf"] }],
    });
    if (!out) return;

    setBusy(true);
    try {
      const res = await tauriApi.pdfCompress(source, out);
      const savedPct =
        res.original_bytes > 0
          ? Math.max(0, Math.round(((res.original_bytes - res.compressed_bytes) / res.original_bytes) * 100))
          : 0;
      await message(
        `Đã tối ưu nén PDF (${res.page_count} trang):\nGốc: ${formatBytes(res.original_bytes)} → Mới: ${formatBytes(res.compressed_bytes)} (giảm ${savedPct}%)\n${res.path}`,
        { title: "Nén PDF thành công" }
      );
      onPdfCreated(res.path);
    } catch (err) {
      await message(String(err), { title: "Lỗi nén PDF", kind: "error" });
    } finally {
      setBusy(false);
    }
  };

  const handleUnlockPdf = async () => {
    const picked = await open({
      multiple: false,
      defaultPath: currentPdfPath ?? undefined,
      filters: [{ name: "File PDF bị khóa / hạn chế quyền", extensions: ["pdf"] }],
    });
    if (typeof picked !== "string") return;
    const source = picked;
    const out = await save({
      defaultPath: "pdf-da-mo-khoa.pdf",
      filters: [{ name: "PDF", extensions: ["pdf"] }],
    });
    if (!out) return;

    setBusy(true);
    try {
      const info = await tauriApi.pdfUnlock(source, unlockPassword, out);
      await message(`Đã gỡ mật khẩu / hạn chế quyền PDF (${info.page_count} trang) tại:\n${info.path}`, {
        title: "Mở khóa PDF thành công",
      });
      onPdfCreated(info.path);
    } catch (err) {
      await message(String(err), { title: "Không mở khóa được PDF", kind: "error" });
    } finally {
      setBusy(false);
    }
  };

  const handleEditMetadata = async () => {
    const source = await pickSourcePdf();
    if (!source) return;
    const out = await save({
      defaultPath: "pdf-metadata.pdf",
      filters: [{ name: "PDF", extensions: ["pdf"] }],
    });
    if (!out) return;

    setBusy(true);
    try {
      const info = await tauriApi.pdfEditMetadata(source, metaTitle, metaAuthor, "", "", out);
      await message(`Đã cập nhật thông tin (Metadata) PDF tại:\n${info.path}`, {
        title: "Cập nhật Metadata thành công",
      });
      onPdfCreated(info.path);
    } catch (err) {
      await message(String(err), { title: "Lỗi cập nhật Metadata", kind: "error" });
    } finally {
      setBusy(false);
    }
  };

  const cardStyle: React.CSSProperties = {
    border: "1px solid var(--border)",
    borderRadius: 8,
    padding: 10,
    background: "var(--bg-surface-2)",
    display: "flex",
    flexDirection: "column",
    gap: 6,
  };

  return (
    <aside
      style={{
        width: 290,
        borderLeft: "1px solid var(--border)",
        background: "var(--bg-surface)",
        padding: 12,
        display: "flex",
        flexDirection: "column",
        gap: 10,
        overflowY: "auto",
      }}
    >
      <div style={{ fontWeight: 700, fontSize: 13.5 }}>{t("Công cụ PDF Pro (Ngoại tuyến)", "PDF Pro Tools (Offline)")}</div>

      {/* 1. Tạo & Ghép */}
      <div style={cardStyle}>
        <div style={{ fontSize: 12, fontWeight: 600 }}>{t("Tạo & Ghép PDF", "Create & Merge PDF")}</div>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={handleImagesToPdf}>
          <Images size={13} /> {t("Ảnh → PDF (nhiều ảnh)", "Images → PDF")}
        </button>
        <button type="button" className="btn" disabled={busy} onClick={handleMergePdfs}>
          <Combine size={13} /> {t("Ghép nhiều file PDF", "Merge PDFs")}
        </button>
      </div>

      {/* 2. Tách trang */}
      <div style={cardStyle}>
        <div style={{ fontSize: 12, fontWeight: 600 }}>{t("Tách khoảng trang", "Split Page Range")}</div>
        <input
          className="input-field"
          style={{ fontSize: 12 }}
          value={splitRange}
          onChange={(e) => setSplitRange(e.target.value)}
          placeholder={pageCount > 0 ? `1-2, ${pageCount}` : "1-3, 5"}
        />
        <button type="button" className="btn" disabled={busy} onClick={handleSplitPdf}>
          <Scissors size={13} /> {t("Tách thành PDF mới", "Split to New PDF")}
        </button>
      </div>

      {/* 3. Xoay trang */}
      <div style={cardStyle}>
        <div style={{ fontSize: 12, fontWeight: 600 }}>{t("Xoay trang PDF", "Rotate PDF Pages")}</div>
        <div style={{ display: "flex", gap: 6 }}>
          <input
            className="input-field"
            style={{ flex: 1, fontSize: 12 }}
            value={rotateRange}
            onChange={(e) => setRotateRange(e.target.value)}
            placeholder="all / 1,3-5"
          />
          <select
            className="input-field"
            style={{ width: 76, fontSize: 12 }}
            value={rotateAngle}
            onChange={(e) => setRotateAngle(Number(e.target.value))}
          >
            <option value={90}>90°</option>
            <option value={180}>180°</option>
            <option value={270}>270°</option>
          </select>
        </div>
        <button type="button" className="btn" disabled={busy} onClick={handleRotatePdf}>
          <RotateCw size={13} /> {t("Xoay & Lưu PDF", "Rotate & Save PDF")}
        </button>
      </div>

      {/* 4. Xóa trang & Sắp xếp */}
      <div style={cardStyle}>
        <div style={{ fontSize: 12, fontWeight: 600 }}>{t("Xóa & Sắp xếp trang", "Delete & Reorder Pages")}</div>
        <div style={{ display: "flex", gap: 6 }}>
          <input
            className="input-field"
            style={{ flex: 1, fontSize: 12 }}
            value={deleteRange}
            onChange={(e) => setDeleteRange(e.target.value)}
            placeholder={t("Trang xóa: 2, 4-5", "Pages: 2, 4-5")}
          />
          <button type="button" className="btn" disabled={busy} onClick={handleDeletePages}>
            <Trash2 size={13} /> {t("Xóa", "Delete")}
          </button>
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          <input
            className="input-field"
            style={{ flex: 1, fontSize: 12 }}
            value={reorderSpec}
            onChange={(e) => setReorderSpec(e.target.value)}
            placeholder="reverse / 3,1,2"
          />
          <button type="button" className="btn" disabled={busy} onClick={() => handleReorderPages()}>
            <ArrowUpDown size={13} /> {t("Đổi", "Apply")}
          </button>
        </div>
      </div>

      {/* 5. Watermark & Số trang & Nén */}
      <div style={cardStyle}>
        <div style={{ fontSize: 12, fontWeight: 600 }}>{t("Đóng dấu, Số trang & Nén PDF", "Watermark, Page # & Compress")}</div>
        <div style={{ display: "flex", gap: 6 }}>
          <input
            className="input-field"
            style={{ flex: 1, fontSize: 12 }}
            value={watermarkText}
            onChange={(e) => setWatermarkText(e.target.value)}
            placeholder={t("Chữ Watermark...", "Watermark text...")}
          />
          <button type="button" className="btn" disabled={busy} onClick={handleWatermark}>
            <Stamp size={13} /> {t("Đóng dấu", "Stamp")}
          </button>
        </div>
        <button type="button" className="btn" disabled={busy} onClick={handleAddPageNumbers}>
          <Hash size={13} /> {t("Đánh số trang (1 / N)", "Add Page Numbers (1 / N)")}
        </button>
        <button type="button" className="btn" disabled={busy} onClick={handleCompressPdf}>
          <FileArchive size={13} /> {t("Nén & Tối ưu dung lượng PDF", "Compress & Optimize PDF")}
        </button>
      </div>

      {/* 6. Mở khóa PDF (Gỡ hạn chế quyền / Mật khẩu) */}
      <div style={cardStyle}>
        <div style={{ fontSize: 12, fontWeight: 600 }}>{t("Mở khóa PDF (Gỡ hạn chế in/copy/sửa)", "Unlock PDF (Remove Restrictions)")}</div>
        <input
          type="password"
          className="input-field"
          style={{ fontSize: 12 }}
          value={unlockPassword}
          onChange={(e) => setUnlockPassword(e.target.value)}
          placeholder={t("Mật khẩu (để trống nếu chỉ khóa quyền)...", "Password (blank if owner-locked)...")}
        />
        <button type="button" className="btn btn-primary" disabled={busy} onClick={handleUnlockPdf}>
          <LockOpen size={13} /> {t("Chọn PDF & Mở khóa", "Pick PDF & Unlock")}
        </button>
      </div>

      {/* 7. Sửa / Xóa Metadata PDF */}
      <div style={cardStyle}>
        <div style={{ fontSize: 12, fontWeight: 600 }}>{t("Sửa / Xóa Metadata PDF", "Edit / Strip PDF Metadata")}</div>
        <input
          className="input-field"
          style={{ fontSize: 12 }}
          value={metaTitle}
          onChange={(e) => setMetaTitle(e.target.value)}
          placeholder={t("Tiêu đề (để trống = xóa)...", "Title (blank to clear)...")}
        />
        <input
          className="input-field"
          style={{ fontSize: 12 }}
          value={metaAuthor}
          onChange={(e) => setMetaAuthor(e.target.value)}
          placeholder={t("Tác giả (để trống = xóa)...", "Author (blank to clear)...")}
        />
        <button type="button" className="btn" disabled={busy} onClick={handleEditMetadata}>
          <Tag size={13} /> {t("Lưu Metadata mới", "Save Metadata")}
        </button>
      </div>
    </aside>
  );
}
