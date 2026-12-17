import {
  ArrowUpRight,
  Check,
  Crop,
  FileInput,
  FileType2,
  FlipHorizontal2,
  FlipVertical2,
  FolderOpen,
  Maximize2,
  MousePointer,
  Pencil,
  Redo2,
  RotateCcw,
  RotateCw,
  Save,
  SlidersHorizontal,
  Square,
  Type,
  Undo2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { ImageTool } from "./ImageCanvas";
import { useT } from "../../lib/i18n";

interface ImageToolbarProps {
  hasImage: boolean;
  canUndo: boolean;
  canRedo: boolean;
  tool: ImageTool;
  hasCrop: boolean;
  strokeColor: string;
  zoom: number;
  showAdjust: boolean;
  onOpen: () => void;
  onSave: () => void;
  onInsertToDoc: () => void;
  onExportPdf: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onToolChange: (t: ImageTool) => void;
  onApplyCrop: () => void;
  onStrokeColorChange: (c: string) => void;
  onRotate: (deg: number) => void;
  onFlipH: () => void;
  onFlipV: () => void;
  onOpenResize: () => void;
  onGrayscale: () => void;
  onToggleAdjust: () => void;
  onZoomChange: (z: number) => void;
}

export function ImageToolbar({
  hasImage,
  canUndo,
  canRedo,
  tool,
  hasCrop,
  strokeColor,
  zoom,
  showAdjust,
  onOpen,
  onSave,
  onInsertToDoc,
  onExportPdf,
  onUndo,
  onRedo,
  onToolChange,
  onApplyCrop,
  onStrokeColorChange,
  onRotate,
  onFlipH,
  onFlipV,
  onOpenResize,
  onGrayscale,
  onToggleAdjust,
  onZoomChange,
}: ImageToolbarProps) {
  const t = useT();
  return (
    <div className="sub-toolbar">
      <button type="button" className="btn btn-primary" onClick={onOpen}>
        <FolderOpen size={14} /> {t("Mở ảnh", "Open Image")}
      </button>
      <button type="button" className="btn" disabled={!hasImage} onClick={onSave}>
        <Save size={14} /> {t("Lưu ảnh", "Save Image")}
      </button>
      <button type="button" className="btn" disabled={!hasImage} onClick={onInsertToDoc}>
        <FileInput size={14} /> {t("Chèn vào văn bản", "Insert to Doc")}
      </button>
      <button type="button" className="btn" disabled={!hasImage} onClick={onExportPdf}>
        <FileType2 size={14} /> {t("Xuất PDF", "Export PDF")}
      </button>

      <span className="toolbar-sep" />

      <button type="button" className="btn btn-icon" disabled={!canUndo} onClick={onUndo} title="Hoàn tác">
        <Undo2 size={15} />
      </button>
      <button type="button" className="btn btn-icon" disabled={!canRedo} onClick={onRedo} title="Làm lại">
        <Redo2 size={15} />
      </button>

      <span className="toolbar-sep" />

      <button
        type="button"
        className={`btn btn-icon ${tool === "view" ? "active" : ""}`}
        disabled={!hasImage}
        onClick={() => onToolChange("view")}
        title="Chế độ xem"
      >
        <MousePointer size={15} />
      </button>
      <button
        type="button"
        className={`btn btn-icon ${tool === "crop" ? "active" : ""}`}
        disabled={!hasImage}
        onClick={() => onToolChange("crop")}
        title="Cắt ảnh (kéo chọn vùng)"
      >
        <Crop size={15} />
      </button>
      {tool === "crop" && hasCrop && (
        <button type="button" className="btn btn-primary" onClick={onApplyCrop}>
          <Check size={14} /> Áp dụng cắt
        </button>
      )}
      <button
        type="button"
        className={`btn btn-icon ${tool === "pen" ? "active" : ""}`}
        disabled={!hasImage}
        onClick={() => onToolChange("pen")}
        title="Vẽ bút tự do"
      >
        <Pencil size={15} />
      </button>
      <button
        type="button"
        className={`btn btn-icon ${tool === "rect" ? "active" : ""}`}
        disabled={!hasImage}
        onClick={() => onToolChange("rect")}
        title="Vẽ khung chữ nhật"
      >
        <Square size={15} />
      </button>
      <button
        type="button"
        className={`btn btn-icon ${tool === "arrow" ? "active" : ""}`}
        disabled={!hasImage}
        onClick={() => onToolChange("arrow")}
        title="Vẽ mũi tên"
      >
        <ArrowUpRight size={15} />
      </button>
      <button
        type="button"
        className={`btn btn-icon ${tool === "text" ? "active" : ""}`}
        disabled={!hasImage}
        onClick={() => onToolChange("text")}
        title="Thêm chữ chú thích"
      >
        <Type size={15} />
      </button>
      <input
        type="color"
        value={strokeColor}
        onChange={(e) => onStrokeColorChange(e.target.value)}
        title="Màu vẽ chú thích"
        style={{ width: 28, height: 28, padding: 2, border: "1px solid var(--border)", borderRadius: 6, background: "var(--bg-surface)", cursor: "pointer" }}
      />

      <span className="toolbar-sep" />

      <button type="button" className="btn btn-icon" disabled={!hasImage} onClick={() => onRotate(270)} title="Xoay trái 90°">
        <RotateCcw size={15} />
      </button>
      <button type="button" className="btn btn-icon" disabled={!hasImage} onClick={() => onRotate(90)} title="Xoay phải 90°">
        <RotateCw size={15} />
      </button>
      <button type="button" className="btn btn-icon" disabled={!hasImage} onClick={onFlipH} title="Lật ngang">
        <FlipHorizontal2 size={15} />
      </button>
      <button type="button" className="btn btn-icon" disabled={!hasImage} onClick={onFlipV} title="Lật dọc">
        <FlipVertical2 size={15} />
      </button>
      <button type="button" className="btn" disabled={!hasImage} onClick={onOpenResize} title="Đổi kích thước">
        <Maximize2 size={14} /> Đổi cỡ
      </button>
      <button type="button" className="btn" disabled={!hasImage} onClick={onGrayscale} title="Chuyển đen trắng">
        Đen trắng
      </button>
      <button
        type="button"
        className={`btn btn-icon ${showAdjust ? "active" : ""}`}
        disabled={!hasImage}
        onClick={onToggleAdjust}
        title="Chỉnh độ sáng & tương phản"
      >
        <SlidersHorizontal size={15} />
      </button>

      <span className="toolbar-sep" />

      <button
        type="button"
        className="btn btn-icon"
        disabled={!hasImage}
        onClick={() => onZoomChange(Math.max(0.25, +(zoom - 0.15).toFixed(2)))}
        title="Thu nhỏ"
      >
        <ZoomOut size={15} />
      </button>
      <span style={{ fontSize: 12, minWidth: 42, textAlign: "center" }}>
        {Math.round(zoom * 100)}%
      </span>
      <button
        type="button"
        className="btn btn-icon"
        disabled={!hasImage}
        onClick={() => onZoomChange(Math.min(3, +(zoom + 0.15).toFixed(2)))}
        title="Phóng to"
      >
        <ZoomIn size={15} />
      </button>
    </div>
  );
}
