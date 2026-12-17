import { useState } from "react";
import { message, open } from "@tauri-apps/plugin-dialog";
import { FileSpreadsheet, FolderOutput, Play, X } from "lucide-react";
import { PageSetup, tauriApi } from "../../lib/tauriApi";
import { useT } from "../../lib/i18n";

interface MailMergeModalProps {
  open: boolean;
  templateHtml: string;
  pageSetup: PageSetup;
  onClose: () => void;
}

export function MailMergeModal({
  open: isOpen,
  templateHtml,
  pageSetup,
  onClose,
}: MailMergeModalProps) {
  const t = useT();
  const [csvPath, setCsvPath] = useState("");
  const [outDir, setOutDir] = useState("");
  const [prefix, setPrefix] = useState("van-ban-tron");
  const [busy, setBusy] = useState(false);

  if (!isOpen) return null;

  const pickCsv = async () => {
    const p = await open({
      multiple: false,
      filters: [{ name: "Dữ liệu CSV", extensions: ["csv"] }],
    });
    if (typeof p === "string") setCsvPath(p);
  };

  const pickOutDir = async () => {
    const p = await open({ directory: true, multiple: false });
    if (typeof p === "string") setOutDir(p);
  };

  const runMerge = async () => {
    if (!csvPath || !outDir) {
      await message("Vui lòng chọn cả file CSV nguồn và thư mục lưu kết quả.", {
        title: "Thiếu thông tin",
        kind: "warning",
      });
      return;
    }
    setBusy(true);
    try {
      const files = await tauriApi.docMailMerge(
        templateHtml,
        csvPath,
        outDir,
        prefix,
        pageSetup
      );
      await message(
        `Trộn thư thành công! Đã tạo ${files.length} file Word (.docx) trong:\n${outDir}`,
        { title: "Mail Merge hoàn tất" }
      );
      onClose();
    } catch (err) {
      await message(String(err), { title: "Lỗi Trộn thư", kind: "error" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop no-print" onClick={onClose}>
      <div className="modal-card" style={{ width: 520 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>{t("Trộn thư tự động (Mail Merge → Word .docx)", "Automated Mail Merge (CSV → Word .docx)")}</span>
          <button type="button" className="btn btn-icon" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ fontSize: 12.5, color: "var(--text-secondary)", lineHeight: 1.5 }}>
            {t(
              "Đặt các biến dạng {{HoTen}}, {{ChucVu}} trong văn bản hiện tại (trùng với tên cột dòng đầu tiên của file CSV), sau đó chọn file CSV để lõi Rust tự xuất hàng loạt file .docx.",
              "Place placeholders like {{FullName}}, {{Title}} in your document matching your CSV header columns, then select a CSV file to batch-generate .docx files."
            )}
          </div>

          <div style={{ display: "flex", gap: 6 }}>
            <input
              className="input-field"
              style={{ flex: 1 }}
              readOnly
              value={csvPath}
              placeholder={t("Chưa chọn file dữ liệu .csv...", "No .csv data file selected...")}
            />
            <button type="button" className="btn" onClick={pickCsv}>
              <FileSpreadsheet size={14} /> {t("Chọn CSV", "Pick CSV")}
            </button>
          </div>

          <div style={{ display: "flex", gap: 6 }}>
            <input
              className="input-field"
              style={{ flex: 1 }}
              readOnly
              value={outDir}
              placeholder="Chưa chọn thư mục xuất kết quả..."
            />
            <button type="button" className="btn" onClick={pickOutDir}>
              <FolderOutput size={14} /> Thư mục xuất
            </button>
          </div>

          <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
            <span style={{ fontSize: 13 }}>Tiền tố tên file xuất:</span>
            <input
              className="input-field"
              style={{ width: 240 }}
              value={prefix}
              onChange={(e) => setPrefix(e.target.value)}
            />
          </label>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 4 }}>
            <button type="button" className="btn" onClick={onClose}>
              Hủy
            </button>
            <button type="button" className="btn btn-primary" disabled={busy} onClick={runMerge}>
              <Play size={14} /> {busy ? "Đang trộn thư..." : "Bắt đầu Trộn thư"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
