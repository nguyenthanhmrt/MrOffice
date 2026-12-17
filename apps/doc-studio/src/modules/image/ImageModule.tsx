import { useCallback, useEffect, useState } from "react";
import { ask, message, open, save } from "@tauri-apps/plugin-dialog";
import { CropRect, ImageInfo, ImageTransformOps, tauriApi } from "../../lib/tauriApi";
import { formatBytes } from "../../lib/storage";
import { ImageCanvas, ImageTool } from "./ImageCanvas";
import { ImageToolbar } from "./ImageToolbar";
import { ImageStudioModal } from "../../components/ImageStudioModal";
import { useT } from "../../lib/i18n";

interface ImageModuleProps {
  externalFilePath: string | null;
  onExternalFileConsumed: () => void;
  onDirtyChange: (dirty: boolean) => void;
  onRecordRecent: (path: string) => void;
  onInsertImageToDoc: (dataUrl: string) => void;
  onOpenPdfPath: (path: string) => void;
}

const DEFAULT_OPS: ImageTransformOps = {
  crop: null,
  rotate_deg: null,
  flip_h: false,
  flip_v: false,
  resize_width: null,
  resize_height: null,
  brightness: null,
  contrast: null,
  grayscale: false,
};

export function ImageModule({
  externalFilePath,
  onExternalFileConsumed,
  onDirtyChange,
  onRecordRecent,
  onInsertImageToDoc,
  onOpenPdfPath,
}: ImageModuleProps) {
  const t = useT();
  const [history, setHistory] = useState<ImageInfo[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [dirty, setDirty] = useState(false);

  const [tool, setTool] = useState<ImageTool>("view");
  const [strokeColor, setStrokeColor] = useState("#dc2626");
  const [cropRect, setCropRect] = useState<CropRect | null>(null);
  const [zoom, setZoom] = useState(1);

  const [showAdjust, setShowAdjust] = useState(false);
  const [brightness, setBrightness] = useState(0);
  const [contrast, setContrast] = useState(0);

  const [resizeOpen, setResizeOpen] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);
  const [resizeW, setResizeW] = useState(800);
  const [resizeH, setResizeH] = useState(600);
  const [lockRatio, setLockRatio] = useState(true);

  const current = historyIndex >= 0 ? history[historyIndex] : null;

  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

  const pushHistory = (next: ImageInfo, markDirty = true) => {
    setHistory((prev) => {
      const sliced = prev.slice(0, historyIndex + 1);
      return [...sliced, next];
    });
    setHistoryIndex((i) => i + 1);
    setCropRect(null);
    if (markDirty) setDirty(true);
  };

  const loadImageFromPath = useCallback(
    async (path: string) => {
      try {
        const info = await tauriApi.imageInspect(path);
        setHistory([info]);
        setHistoryIndex(0);
        setDirty(false);
        setTool("view");
        setCropRect(null);
        setZoom(info.width > 1000 ? +(900 / info.width).toFixed(2) : 1);
        onRecordRecent(path);
      } catch (err) {
        await message(String(err), { title: "Lỗi mở hình ảnh", kind: "error" });
      }
    },
    [onRecordRecent]
  );

  useEffect(() => {
    if (!externalFilePath) return;
    const pathToOpen = externalFilePath;
    onExternalFileConsumed();
    (async () => {
      if (dirty) {
        const ok = await ask(
          "Hình ảnh hiện tại có chỉnh sửa chưa lưu. Bạn có chắc muốn mở ảnh khác?",
          { title: "Xác nhận", kind: "warning" }
        );
        if (!ok) return;
      }
      await loadImageFromPath(pathToOpen);
    })();
  }, [externalFilePath, dirty, loadImageFromPath, onExternalFileConsumed]);

  const handleOpen = async () => {
    if (dirty) {
      const ok = await ask(
        "Hình ảnh hiện tại có chỉnh sửa chưa lưu. Bạn có chắc muốn mở ảnh khác?",
        { title: "Xác nhận", kind: "warning" }
      );
      if (!ok) return;
    }
    const selected = await open({
      multiple: false,
      filters: [{ name: "Hình ảnh", extensions: ["png", "jpg", "jpeg", "webp", "bmp", "gif"] }],
    });
    if (typeof selected === "string") {
      await loadImageFromPath(selected);
    }
  };

  const applyRustTransform = async (partial: Partial<ImageTransformOps>) => {
    if (!current) return;
    try {
      const updated = await tauriApi.imageTransform(current.data_url, {
        ...DEFAULT_OPS,
        ...partial,
      });
      pushHistory({ ...updated, path: current.path });
    } catch (err) {
      await message(String(err), { title: "Lỗi xử lý ảnh", kind: "error" });
    }
  };

  const handleSave = async () => {
    if (!current) return;
    const out = await save({
      defaultPath: "hinh-anh.png",
      filters: [
        { name: "PNG", extensions: ["png"] },
        { name: "JPEG", extensions: ["jpg", "jpeg"] },
        { name: "WebP", extensions: ["webp"] },
      ],
    });
    if (!out) return;
    const ext = out.split(".").pop()?.toLowerCase() || "png";
    try {
      const saved = await tauriApi.imageSave(current.data_url, out, ext, 90);
      pushHistory(saved, false);
      setDirty(false);
      onRecordRecent(out);
      await message(`Đã lưu ảnh tại:\n${out}`, { title: "Lưu ảnh thành công" });
    } catch (err) {
      await message(String(err), { title: "Lỗi lưu ảnh", kind: "error" });
    }
  };

  const handleExportPdf = async () => {
    if (!current) return;
    const out = await save({
      defaultPath: "anh-xuat.pdf",
      filters: [{ name: "PDF", extensions: ["pdf"] }],
    });
    if (!out) return;
    try {
      await tauriApi.imageDataUrlToPdf(current.data_url, out);
      onOpenPdfPath(out);
    } catch (err) {
      await message(String(err), { title: "Lỗi xuất PDF", kind: "error" });
    }
  };

  return (
    <div className="module-pane" style={{ height: "100%" }}>
      <ImageToolbar
        hasImage={!!current}
        canUndo={historyIndex > 0}
        canRedo={historyIndex >= 0 && historyIndex < history.length - 1}
        tool={tool}
        hasCrop={!!cropRect}
        strokeColor={strokeColor}
        zoom={zoom}
        showAdjust={showAdjust}
        onOpen={handleOpen}
        onSave={handleSave}
        onInsertToDoc={() => current && onInsertImageToDoc(current.data_url)}
        onExportPdf={handleExportPdf}
        onUndo={() => setHistoryIndex((i) => Math.max(0, i - 1))}
        onRedo={() => setHistoryIndex((i) => Math.min(history.length - 1, i + 1))}
        onToolChange={(t) => {
          setTool(t);
          if (t !== "crop") setCropRect(null);
        }}
        onApplyCrop={() => cropRect && applyRustTransform({ crop: cropRect })}
        onStrokeColorChange={setStrokeColor}
        onRotate={(deg) => applyRustTransform({ rotate_deg: deg })}
        onFlipH={() => applyRustTransform({ flip_h: true })}
        onFlipV={() => applyRustTransform({ flip_v: true })}
        onOpenResize={() => {
          if (!current) return;
          setResizeW(current.width);
          setResizeH(current.height);
          setResizeOpen(true);
        }}
        onGrayscale={() => applyRustTransform({ grayscale: true })}
        onToggleAdjust={() => setShowAdjust((v) => !v)}
        onZoomChange={setZoom}
      />

      {showAdjust && current && (
        <div className="find-bar">
          <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5 }}>
            Độ sáng ({brightness}):
            <input
              type="range"
              min={-80}
              max={80}
              value={brightness}
              onChange={(e) => setBrightness(Number(e.target.value))}
            />
          </label>
          <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5 }}>
            Tương phản ({contrast}):
            <input
              type="range"
              min={-50}
              max={50}
              value={contrast}
              onChange={(e) => setContrast(Number(e.target.value))}
            />
          </label>
          <button
            type="button"
            className="btn btn-primary"
            onClick={async () => {
              await applyRustTransform({ brightness, contrast });
              setBrightness(0);
              setContrast(0);
              setShowAdjust(false);
            }}
          >
            Áp dụng
          </button>
        </div>
      )}

      {current && (
        <div
          style={{
            padding: "5px 12px",
            borderBottom: "1px solid var(--border)",
            background: "var(--bg-surface-2)",
            display: "flex",
            alignItems: "center",
            gap: 8,
            fontSize: 12,
          }}
        >
          <button
            type="button"
            className="btn btn-primary"
            style={{ fontSize: 12, padding: "3px 10px" }}
            onClick={() => setStudioOpen(true)}
          >
            ✂ {t("Cắt tỷ lệ / Ảnh thẻ / Hình tròn / Tách nền trắng / Che mờ Mosaic", "Aspect Crop / ID Photo / Circle / Remove White BG / Mosaic Blur")}
          </button>
          <span style={{ color: "var(--text-muted)" }}>
            ({current.width} × {current.height} px)
          </span>
        </div>
      )}

      <ImageCanvas
        dataUrl={current?.data_url ?? null}
        width={current?.width ?? 0}
        height={current?.height ?? 0}
        zoom={zoom}
        tool={tool}
        strokeColor={strokeColor}
        cropRect={cropRect}
        onCropChange={setCropRect}
        onCommitAnnotatedDataUrl={(url) => {
          if (!current) return;
          pushHistory({ ...current, data_url: url });
        }}
      />

      {current && (
        <ImageStudioModal
          open={studioOpen}
          imageSrc={current.data_url}
          title="Cắt tỷ lệ, Tách nền trắng & Che mờ Mosaic"
          onClose={() => setStudioOpen(false)}
          onApply={(nextUrl) => {
            const img = new Image();
            img.onload = () => {
              pushHistory({
                ...current,
                width: img.naturalWidth || current.width,
                height: img.naturalHeight || current.height,
                data_url: nextUrl,
              });
            };
            img.src = nextUrl;
          }}
        />
      )}

      {resizeOpen && current && (
        <div className="modal-backdrop" onClick={() => setResizeOpen(false)}>
          <div className="modal-card" style={{ width: 340 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">Đổi kích thước ảnh</div>
            <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                Chiều rộng (px):
                <input
                  type="number"
                  className="input-field"
                  style={{ width: 120 }}
                  value={resizeW}
                  onChange={(e) => {
                    const w = Math.max(1, Number(e.target.value) || 1);
                    setResizeW(w);
                    if (lockRatio && current.width > 0) {
                      setResizeH(Math.max(1, Math.round((w * current.height) / current.width)));
                    }
                  }}
                />
              </label>
              <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                Chiều cao (px):
                <input
                  type="number"
                  className="input-field"
                  style={{ width: 120 }}
                  value={resizeH}
                  onChange={(e) => {
                    const h = Math.max(1, Number(e.target.value) || 1);
                    setResizeH(h);
                    if (lockRatio && current.height > 0) {
                      setResizeW(Math.max(1, Math.round((h * current.width) / current.height)));
                    }
                  }}
                />
              </label>
              <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={lockRatio}
                  onChange={(e) => setLockRatio(e.target.checked)}
                />
                Giữ đúng tỷ lệ khung hình
              </label>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 6 }}>
                <button type="button" className="btn" onClick={() => setResizeOpen(false)}>
                  Hủy
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={async () => {
                    setResizeOpen(false);
                    await applyRustTransform({ resize_width: resizeW, resize_height: resizeH });
                  }}
                >
                  Áp dụng
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <footer className="status-bar">
        <span>{current?.path ?? "Chưa mở ảnh"} {dirty ? "• Đã chỉnh sửa" : ""}</span>
        <span>
          {current
            ? `${current.width} × ${current.height} px • ${current.format} • ${formatBytes(current.file_size_bytes)}`
            : ""}
        </span>
      </footer>
    </div>
  );
}
