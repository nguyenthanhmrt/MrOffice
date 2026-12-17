import { FileText, FileType2, Image as ImageIcon, Trash2, X } from "lucide-react";
import { RecentFile } from "../lib/storage";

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
  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>Tài liệu mở gần đây</span>
          <div style={{ display: "flex", gap: 6 }}>
            {files.length > 0 && (
              <button type="button" className="btn" onClick={onClear}>
                <Trash2 size={14} /> Xóa danh sách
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
              Chưa có file nào được mở gần đây.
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
