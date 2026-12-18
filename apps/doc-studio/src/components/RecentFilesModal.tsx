import { FileSpreadsheet, FileText, FileType2, Image as ImageIcon, Presentation, Trash2, X } from "lucide-react";
import { RecentFile } from "../lib/storage";
import { useT } from "../lib/i18n";

interface RecentFilesModalProps {
  open: boolean;
  files: RecentFile[];
  onClose: () => void;
  onSelect: (file: RecentFile) => void;
  onClear: () => void;
}

export function RecentFilesModal({
  open,
  files,
  onClose,
  onSelect,
  onClear,
}: RecentFilesModalProps) {
  const t = useT();
  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>{t("Tài liệu mở gần đây", "Recent Files")}</span>
          <div style={{ display: "flex", gap: 6 }}>
            {files.length > 0 && (
              <button type="button" className="btn" onClick={onClear}>
                <Trash2 size={14} /> {t("Xóa danh sách", "Clear list")}
              </button>
            )}
            <button type="button" className="btn btn-icon" onClick={onClose}>
              <X size={16} />
            </button>
          </div>
        </div>
        <div className="modal-body">
          {files.length === 0 ? (
            <p style={{ color: "var(--text-muted)", textAlign: "center", padding: "24px 0" }}>
              {t("Chưa có file nào được mở gần đây.", "No recent files yet.")}
            </p>
          ) : (
            files.map((file) => (
              <div
                key={file.path}
                className="recent-item"
                onClick={() => {
                  onSelect(file);
                  onClose();
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                  {file.mode === "document" && <FileText size={16} />}
                  {file.mode === "sheet" && <FileSpreadsheet size={16} color="#16a34a" />}
                  {file.mode === "slide" && <Presentation size={16} color="#ea580c" />}
                  {file.mode === "pdf" && <FileType2 size={16} />}
                  {file.mode === "image" && <ImageIcon size={16} />}
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {file.name}
                    </div>
                    <div style={{ fontSize: 11.5, color: "var(--text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {file.path}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
