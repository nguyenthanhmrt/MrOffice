import { useEffect, useRef, useState } from "react";
import { Eraser, PenTool, Save, X } from "lucide-react";

const SAVED_SIG_KEY = "doc_studio_saved_signature_v1";

interface SignatureModalProps {
  open: boolean;
  onClose: () => void;
  onInsert: (dataUrl: string) => void;
}

export function SignatureModal({ open, onClose, onInsert }: SignatureModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [color, setColor] = useState("#1e3a8a");
  const [savedSig, setSavedSig] = useState<string | null>(() => {
    try {
      return localStorage.getItem(SAVED_SIG_KEY);
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }
  }, [open]);

  if (!open) return null;

  const getPt = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvasRef.current!.width,
      y: ((e.clientY - rect.top) / rect.height) * canvasRef.current!.height,
    };
  };

  const handleDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const pt = getPt(e);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    setDrawing(true);
  };

  const handleMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!drawing) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const pt = getPt(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const handleUp = () => setDrawing(false);

  const handleClear = () => {
    const c = canvasRef.current;
    if (!c) return;
    c.getContext("2d")?.clearRect(0, 0, c.width, c.height);
  };

  const getSignatureUrl = () => canvasRef.current?.toDataURL("image/png") ?? "";

  const handleSaveReusable = () => {
    const url = getSignatureUrl();
    if (!url) return;
    setSavedSig(url);
    try {
      localStorage.setItem(SAVED_SIG_KEY, url);
    } catch {
      // ignore
    }
  };

  return (
    <div className="modal-backdrop no-print" onClick={onClose}>
      <div className="modal-card" style={{ width: 520 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <PenTool size={15} color="var(--accent)" /> Chữ ký tay cá nhân
          </span>
          <button type="button" className="btn btn-icon" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {savedSig && (
            <div
              style={{
                padding: 10,
                borderRadius: 8,
                border: "1px solid var(--border)",
                background: "var(--bg-surface-2)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
              }}
            >
              <img src={savedSig} alt="Chữ ký đã lưu" style={{ height: 48, background: "#fff", borderRadius: 4, padding: 2 }} />
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  onInsert(savedSig);
                  onClose();
                }}
              >
                Chèn chữ ký đã lưu
              </button>
            </div>
          )}

          <div style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>
            Ký trực tiếp bằng chuột vào khung bên dưới:
          </div>
          <canvas
            ref={canvasRef}
            width={460}
            height={170}
            onMouseDown={handleDown}
            onMouseMove={handleMove}
            onMouseUp={handleUp}
            onMouseLeave={handleUp}
            style={{
              width: "100%",
              height: 170,
              background: "#ffffff",
              border: "1px dashed var(--accent)",
              borderRadius: 8,
              cursor: "crosshair",
            }}
          />

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <label style={{ fontSize: 12.5 }}>Màu mực:</label>
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                style={{ width: 28, height: 26, border: "1px solid var(--border)", borderRadius: 4 }}
              />
              <button type="button" className="btn" onClick={handleClear}>
                <Eraser size={13} /> Xóa vẽ lại
              </button>
            </div>

            <div style={{ display: "flex", gap: 6 }}>
              <button type="button" className="btn" onClick={handleSaveReusable}>
                <Save size={13} /> Lưu mẫu chữ ký
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  const url = getSignatureUrl();
                  if (url) onInsert(url);
                  onClose();
                }}
              >
                Chèn vào văn bản
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
