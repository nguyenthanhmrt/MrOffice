import React, { useEffect, useRef, useState } from "react";
import { Eraser, PenTool, Save, Stamp, Trash2, Type, Undo2, Upload, X } from "lucide-react";
import { removeWhiteBackground, trimTransparentCanvas } from "../../components/ImageStudioModal";
import { useT } from "../../lib/i18n";

const SAVED_SIG_LIST_KEY = "doc_studio_saved_signatures_v2";
const LEGACY_SIG_KEY = "doc_studio_saved_signature_v1";

interface SavedSignatureItem {
  id: string;
  label: string;
  dataUrl: string;
}

function loadSavedSignatures(): SavedSignatureItem[] {
  try {
    const raw = localStorage.getItem(SAVED_SIG_LIST_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
    const legacy = localStorage.getItem(LEGACY_SIG_KEY);
    if (legacy) {
      return [{ id: "legacy-1", label: "Chữ ký đã lưu", dataUrl: legacy }];
    }
  } catch {}
  return [];
}

interface Stroke {
  color: string;
  width: number;
  points: { x: number; y: number }[];
}

interface SignatureModalProps {
  open: boolean;
  onClose: () => void;
  onInsert: (dataUrl: string, blockHtml?: string, widthPx?: number) => void;
}

const CALLIGRAPHY_FONTS = [
  { label: "Thư pháp mềm", css: "'Segoe Script', 'Brush Script MT', cursive" },
  { label: "Bút máy nghiêng", css: "'Lucida Handwriting', 'Apple Chancery', cursive" },
  { label: "Cổ điển thanh lịch", css: "italic 'Georgia', 'Times New Roman', serif" },
  { label: "Ký nhanh hiện đại", css: "italic 'Comic Sans MS', 'Segoe Print', cursive" },
];

export function SignatureModal({ open, onClose, onInsert }: SignatureModalProps) {
  const t = useT();
  const [tab, setTab] = useState<"draw" | "type" | "upload" | "stamp">("draw");
  const [savedList, setSavedList] = useState<SavedSignatureItem[]>(() => loadSavedSignatures());
  const [saveLabel, setSaveLabel] = useState("Chữ ký chính");

  // Draw state
  const drawCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const activeStrokeRef = useRef<Stroke | null>(null);
  const [inkColor, setInkColor] = useState("#1e3a8a");
  const [inkWidth, setInkWidth] = useState(3);

  // Type state
  const typeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [typedName, setTypedName] = useState("Nguyễn Văn An");
  const [typedFontIdx, setTypedFontIdx] = useState(0);

  // Upload photo state
  const uploadCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [uploadedImg, setUploadedImg] = useState<HTMLImageElement | null>(null);
  const [bgThreshold, setBgThreshold] = useState(215);

  // Stamp state
  const stampCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [stampKind, setStampKind] = useState<"rect" | "round">("rect");
  const [stampTop, setStampTop] = useState("GIÁM ĐỐC");
  const [stampBottom, setStampBottom] = useState("Nguyễn Văn An");
  const [stampCenter, setStampCenter] = useState("ĐÃ DUYỆT");

  // Signature block metadata option
  const [includeMeta, setIncludeMeta] = useState(false);
  const [signerRole, setSignerRole] = useState("NGƯỜI LẬP BIỂU");
  const [signerName, setSignerName] = useState("");
  const [includeDate, setIncludeDate] = useState(true);
  const [insertWidth, setInsertWidth] = useState(180);

  const persistSaved = (next: SavedSignatureItem[]) => {
    setSavedList(next);
    try {
      localStorage.setItem(SAVED_SIG_LIST_KEY, JSON.stringify(next));
    } catch {}
  };

  // Redraw smooth strokes on draw canvas
  const redrawStrokes = (list: Stroke[], live?: Stroke | null) => {
    const c = drawCanvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    const all = live ? [...list, live] : list;
    for (const s of all) {
      if (s.points.length === 0) continue;
      ctx.save();
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.width;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(s.points[0].x, s.points[0].y);
      if (s.points.length === 1) {
        ctx.lineTo(s.points[0].x + 0.5, s.points[0].y + 0.5);
      } else {
        for (let i = 1; i < s.points.length - 1; i++) {
          const midX = (s.points[i].x + s.points[i + 1].x) / 2;
          const midY = (s.points[i].y + s.points[i + 1].y) / 2;
          ctx.quadraticCurveTo(s.points[i].x, s.points[i].y, midX, midY);
        }
        const last = s.points[s.points.length - 1];
        ctx.lineTo(last.x, last.y);
      }
      ctx.stroke();
      ctx.restore();
    }
  };

  useEffect(() => {
    if (open && tab === "draw") {
      redrawStrokes(strokes);
    }
  }, [open, tab, strokes]);

  // Render typed signature preview
  useEffect(() => {
    if (!open || tab !== "type" || !typeCanvasRef.current) return;
    const c = typeCanvasRef.current;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.save();
    ctx.fillStyle = inkColor;
    ctx.font = `44px ${CALLIGRAPHY_FONTS[typedFontIdx].css}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(typedName || "Chữ ký", c.width / 2, c.height / 2);
    ctx.restore();
  }, [open, tab, typedName, typedFontIdx, inkColor]);

  // Render uploaded image with white background removal
  useEffect(() => {
    if (!open || tab !== "upload" || !uploadedImg || !uploadCanvasRef.current) return;
    const c = uploadCanvasRef.current;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    const scale = Math.min(c.width / uploadedImg.width, c.height / uploadedImg.height);
    const dw = uploadedImg.width * scale;
    const dh = uploadedImg.height * scale;
    ctx.drawImage(uploadedImg, (c.width - dw) / 2, (c.height - dh) / 2, dw, dh);
    const imgData = ctx.getImageData(0, 0, c.width, c.height);
    removeWhiteBackground(imgData, bgThreshold);
    ctx.putImageData(imgData, 0, 0);
  }, [open, tab, uploadedImg, bgThreshold]);

  // Render red stamp preview
  useEffect(() => {
    if (!open || tab !== "stamp" || !stampCanvasRef.current) return;
    const c = stampCanvasRef.current;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.save();
    const red = "#dc2626";
    ctx.strokeStyle = red;
    ctx.fillStyle = red;

    if (stampKind === "rect") {
      const w = 290;
      const h = 92;
      const x = (c.width - w) / 2;
      const y = (c.height - h) / 2;
      ctx.lineWidth = 3.5;
      ctx.strokeRect(x, y, w, h);
      ctx.lineWidth = 1.2;
      ctx.strokeRect(x + 5, y + 5, w - 10, h - 10);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "bold 17px 'Times New Roman', serif";
      ctx.fillText(stampTop.toUpperCase(), c.width / 2, y + 31);
      ctx.font = "bold 20px 'Times New Roman', serif";
      ctx.fillText(stampBottom, c.width / 2, y + 63);
    } else {
      const cx = c.width / 2;
      const cy = c.height / 2;
      const r = 74;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, r - 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, r - 24, 0, Math.PI * 2);
      ctx.stroke();

      // Top arc text
      const drawArcText = (text: string, radius: number, startAngle: number, endAngle: number, flip: boolean) => {
        const chars = text.toUpperCase().split("");
        if (chars.length === 0) return;
        const step = chars.length > 1 ? (endAngle - startAngle) / (chars.length - 1) : 0;
        ctx.font = "bold 11px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        chars.forEach((ch, idx) => {
          const ang = startAngle + idx * step;
          ctx.save();
          ctx.translate(cx + Math.cos(ang) * radius, cy + Math.sin(ang) * radius);
          ctx.rotate(ang + (flip ? -Math.PI / 2 : Math.PI / 2));
          ctx.fillText(ch, 0, 0);
          ctx.restore();
        });
      };

      drawArcText(stampTop, r - 15, -Math.PI * 0.88, -Math.PI * 0.12, false);
      drawArcText(stampBottom, r - 15, Math.PI * 0.85, Math.PI * 0.15, true);

      ctx.font = "bold 14px 'Times New Roman', serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(stampCenter.toUpperCase(), cx, cy);
    }
    ctx.restore();
  }, [open, tab, stampKind, stampTop, stampBottom, stampCenter]);

  if (!open) return null;

  const getPt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = drawCanvasRef.current!;
    const rect = c.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * c.width,
      y: ((e.clientY - rect.top) / rect.height) * c.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getPt(e);
    activeStrokeRef.current = { color: inkColor, width: inkWidth, points: [pt] };
    redrawStrokes(strokes, activeStrokeRef.current);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activeStrokeRef.current) return;
    activeStrokeRef.current.points.push(getPt(e));
    redrawStrokes(strokes, activeStrokeRef.current);
  };

  const handlePointerUp = () => {
    if (!activeStrokeRef.current) return;
    const finished = activeStrokeRef.current;
    activeStrokeRef.current = null;
    setStrokes((prev) => [...prev, finished]);
  };

  const getActiveCanvas = (): HTMLCanvasElement | null => {
    if (tab === "draw") return drawCanvasRef.current;
    if (tab === "type") return typeCanvasRef.current;
    if (tab === "upload") return uploadCanvasRef.current;
    return stampCanvasRef.current;
  };

  const exportTrimmedPng = (): string => {
    const c = getActiveCanvas();
    if (!c) return "";
    return trimTransparentCanvas(c, 6);
  };

  const buildInsertPayload = (dataUrl: string): { url: string; html?: string } => {
    if (!includeMeta) return { url: dataUrl };
    const d = new Date();
    const dateLine = includeDate
      ? `<p style="text-align: center"><em>Ngày ${d.getDate()} tháng ${d.getMonth() + 1} năm ${d.getFullYear()}</em></p>`
      : "";
    const roleLine = signerRole.trim()
      ? `<p style="text-align: center"><strong>${signerRole.trim()}</strong></p>`
      : "";
    const nameLine = signerName.trim()
      ? `<p style="text-align: center"><strong>${signerName.trim()}</strong></p>`
      : "";
    const html = `${dateLine}${roleLine}<img src="${dataUrl}" data-align="center" style="width: ${insertWidth}px" />${nameLine}`;
    return { url: dataUrl, html };
  };

  const handleInsertCurrent = () => {
    const url = exportTrimmedPng();
    if (!url) return;
    const payload = buildInsertPayload(url);
    onInsert(payload.url, payload.html, insertWidth);
    onClose();
  };

  const handleSaveToVault = () => {
    const url = exportTrimmedPng();
    if (!url) return;
    const item: SavedSignatureItem = {
      id: `sig-${Date.now()}`,
      label: saveLabel.trim() || `Mẫu ${savedList.length + 1}`,
      dataUrl: url,
    };
    persistSaved([item, ...savedList]);
  };

  const handleUploadPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => setUploadedImg(img);
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="modal-backdrop no-print" onClick={onClose}>
      <div
        className="modal-card"
        style={{ width: "min(680px, 95vw)", maxHeight: "92vh", display: "flex", flexDirection: "column" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <PenTool size={15} color="var(--accent)" /> {t("Signature & Stamp Studio — Chữ ký & Con dấu", "Signature & Stamp Studio")}
          </span>
          <button type="button" className="btn btn-icon" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: 12, overflowY: "auto" }}>
          {/* Saved vault */}
          {savedList.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ fontSize: 11.5, fontWeight: 700, color: "var(--text-muted)" }}>
                Kho chữ ký &amp; con dấu đã lưu ({savedList.length}) — bấm để chèn nhanh:
              </div>
              <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 4 }}>
                {savedList.map((item) => (
                  <div
                    key={item.id}
                    style={{
                      flexShrink: 0,
                      border: "1px solid var(--border)",
                      borderRadius: 8,
                      padding: 6,
                      background: "var(--bg-surface-2)",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 4,
                      minWidth: 118,
                    }}
                  >
                    <img
                      src={item.dataUrl}
                      alt={item.label}
                      style={{ height: 42, maxWidth: 110, objectFit: "contain", background: "#fff", borderRadius: 4, padding: 2 }}
                    />
                    <div style={{ fontSize: 11, fontWeight: 600, maxWidth: 110, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {item.label}
                    </div>
                    <div style={{ display: "flex", gap: 4 }}>
                      <button
                        type="button"
                        className="btn btn-primary"
                        style={{ fontSize: 10.5, padding: "2px 7px" }}
                        onClick={() => {
                          const p = buildInsertPayload(item.dataUrl);
                          onInsert(p.url, p.html, insertWidth);
                          onClose();
                        }}
                      >
                        Chèn
                      </button>
                      <button
                        type="button"
                        className="btn btn-icon"
                        style={{ padding: 2 }}
                        title="Xóa mẫu này"
                        onClick={() => persistSaved(savedList.filter((x) => x.id !== item.id))}
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Mode tabs */}
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <button type="button" className={`btn ${tab === "draw" ? "btn-primary" : ""}`} style={{ fontSize: 12 }} onClick={() => setTab("draw")}>
              <PenTool size={13} /> {t("Vẽ tay mượt", "Smooth Draw")}
            </button>
            <button type="button" className={`btn ${tab === "type" ? "btn-primary" : ""}`} style={{ fontSize: 12 }} onClick={() => setTab("type")}>
              <Type size={13} /> {t("Gõ tên thư pháp", "Calligraphy")}
            </button>
            <button type="button" className={`btn ${tab === "upload" ? "btn-primary" : ""}`} style={{ fontSize: 12 }} onClick={() => setTab("upload")}>
              <Upload size={13} /> {t("Ảnh chụp tách nền", "Photo Remove BG")}
            </button>
            <button type="button" className={`btn ${tab === "stamp" ? "btn-primary" : ""}`} style={{ fontSize: 12 }} onClick={() => setTab("stamp")}>
              <Stamp size={13} /> {t("Tạo Con dấu đỏ", "Red Stamp")}
            </button>
          </div>

          {/* Tab 1: Smooth Draw */}
          {tab === "draw" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", fontSize: 12 }}>
                <span>Màu mực:</span>
                {["#1e3a8a", "#111827", "#b91c1c", "#0f766e"].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setInkColor(c)}
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: "50%",
                      background: c,
                      border: inkColor === c ? "2px solid var(--accent)" : "1px solid #cbd5e1",
                      cursor: "pointer",
                    }}
                  />
                ))}
                <span style={{ marginLeft: 6 }}>Độ dày ({inkWidth}px):</span>
                <input type="range" min={1.5} max={6} step={0.5} value={inkWidth} onChange={(e) => setInkWidth(Number(e.target.value))} style={{ width: 80 }} />
                <button
                  type="button"
                  className="btn"
                  style={{ fontSize: 11.5, marginLeft: "auto" }}
                  onClick={() => setStrokes((prev) => prev.slice(0, -1))}
                  disabled={strokes.length === 0}
                >
                  <Undo2 size={12} /> Hoàn tác nét
                </button>
                <button type="button" className="btn" style={{ fontSize: 11.5 }} onClick={() => setStrokes([])}>
                  <Eraser size={12} /> Xóa
                </button>
              </div>
              <canvas
                ref={drawCanvasRef}
                width={620}
                height={180}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                style={{
                  width: "100%",
                  height: 170,
                  background: "#ffffff",
                  border: "1px dashed #94a3b8",
                  borderRadius: 8,
                  cursor: "crosshair",
                  touchAction: "none",
                }}
              />
            </div>
          )}

          {/* Tab 2: Calligraphy Type */}
          {tab === "type" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <input
                  className="input-field"
                  style={{ flex: 1, minWidth: 180 }}
                  placeholder="Nhập họ tên để tạo chữ ký..."
                  value={typedName}
                  onChange={(e) => setTypedName(e.target.value)}
                />
                {["#1e3a8a", "#111827", "#b91c1c"].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setInkColor(c)}
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: "50%",
                      background: c,
                      border: inkColor === c ? "2px solid var(--accent)" : "1px solid #cbd5e1",
                      cursor: "pointer",
                    }}
                  />
                ))}
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {CALLIGRAPHY_FONTS.map((f, idx) => (
                  <button
                    key={f.label}
                    type="button"
                    className={`btn ${typedFontIdx === idx ? "btn-primary" : ""}`}
                    style={{ fontSize: 11.5, padding: "3px 8px" }}
                    onClick={() => setTypedFontIdx(idx)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <canvas
                ref={typeCanvasRef}
                width={620}
                height={140}
                style={{
                  width: "100%",
                  height: 130,
                  background: "#ffffff",
                  border: "1px dashed #94a3b8",
                  borderRadius: 8,
                }}
              />
            </div>
          )}

          {/* Tab 3: Upload Photo + Auto Remove White BG */}
          {tab === "upload" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", fontSize: 12 }}>
                <input type="file" accept="image/*" onChange={handleUploadPhoto} />
                <span>Độ lọc nền trắng ({bgThreshold}):</span>
                <input
                  type="range"
                  min={150}
                  max={250}
                  value={bgThreshold}
                  onChange={(e) => setBgThreshold(Number(e.target.value))}
                  style={{ width: 100 }}
                />
              </div>
              <canvas
                ref={uploadCanvasRef}
                width={620}
                height={170}
                style={{
                  width: "100%",
                  height: 160,
                  background: "repeating-conic-gradient(#e2e8f0 0% 25%, #ffffff 0% 50%) 50% / 14px 14px",
                  border: "1px dashed #94a3b8",
                  borderRadius: 8,
                }}
              />
            </div>
          )}

          {/* Tab 4: Red Stamp Generator */}
          {tab === "stamp" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <button type="button" className={`btn ${stampKind === "rect" ? "btn-primary" : ""}`} style={{ fontSize: 12 }} onClick={() => setStampKind("rect")}>
                  Dấu vuông chức danh / Duyệt
                </button>
                <button type="button" className={`btn ${stampKind === "round" ? "btn-primary" : ""}`} style={{ fontSize: 12 }} onClick={() => setStampKind("round")}>
                  Dấu tròn công ty / đơn vị
                </button>
                <button
                  type="button"
                  className="btn"
                  style={{ fontSize: 11.5 }}
                  onClick={() => {
                    setStampKind("rect");
                    setStampTop("ĐÃ PHÊ DUYỆT");
                    setStampBottom(new Date().toLocaleDateString("vi-VN"));
                  }}
                >
                  Mẫu Đã duyệt
                </button>
                <button
                  type="button"
                  className="btn"
                  style={{ fontSize: 11.5 }}
                  onClick={() => {
                    setStampKind("rect");
                    setStampTop("SAO Y BẢN CHÍNH");
                    setStampBottom("Văn phòng Công ty");
                  }}
                >
                  Mẫu Sao y
                </button>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: stampKind === "round" ? "1fr 1fr 1fr" : "1fr 1fr", gap: 6 }}>
                <input className="input-field" style={{ fontSize: 12 }} value={stampTop} onChange={(e) => setStampTop(e.target.value)} placeholder="Dòng trên / Tên công ty" />
                <input className="input-field" style={{ fontSize: 12 }} value={stampBottom} onChange={(e) => setStampBottom(e.target.value)} placeholder="Dòng dưới / Họ tên / MST" />
                {stampKind === "round" && (
                  <input className="input-field" style={{ fontSize: 12 }} value={stampCenter} onChange={(e) => setStampCenter(e.target.value)} placeholder="Chữ giữa dấu" />
                )}
              </div>
              <canvas
                ref={stampCanvasRef}
                width={620}
                height={180}
                style={{
                  width: "100%",
                  height: 165,
                  background: "repeating-conic-gradient(#f1f5f9 0% 25%, #ffffff 0% 50%) 50% / 14px 14px",
                  border: "1px dashed #94a3b8",
                  borderRadius: 8,
                }}
              />
            </div>
          )}

          {/* Insert size selector */}
          <div style={{ border: "1px solid var(--border)", borderRadius: 8, padding: "8px 10px", background: "var(--bg-surface-2)", fontSize: 12, display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <strong style={{ whiteSpace: "nowrap" }}>{t("Kích thước khi chèn:", "Insert width:")}</strong>
            <input
              type="range"
              min={60}
              max={420}
              step={5}
              value={insertWidth}
              onChange={(e) => setInsertWidth(Number(e.target.value))}
              style={{ flex: 1, minWidth: 110 }}
            />
            <input
              type="number"
              className="input-field"
              min={48}
              max={600}
              value={insertWidth}
              onChange={(e) => setInsertWidth(Math.max(48, Math.min(600, Number(e.target.value) || 180)))}
              style={{ width: 64, height: 26, fontSize: 12, textAlign: "center", padding: "0 4px" }}
            />
            <span style={{ color: "var(--text-muted)" }}>px</span>
            <button type="button" className={`btn ${insertWidth === 120 ? "btn-primary" : ""}`} style={{ padding: "2px 7px", fontSize: 11 }} onClick={() => setInsertWidth(120)}>{t("Nhỏ", "Small")}</button>
            <button type="button" className={`btn ${insertWidth === 180 ? "btn-primary" : ""}`} style={{ padding: "2px 7px", fontSize: 11 }} onClick={() => setInsertWidth(180)}>{t("Vừa", "Medium")}</button>
            <button type="button" className={`btn ${insertWidth === 260 ? "btn-primary" : ""}`} style={{ padding: "2px 7px", fontSize: 11 }} onClick={() => setInsertWidth(260)}>{t("Lớn", "Large")}</button>
          </div>

          {/* Optional Signature Metadata Block */}
          <div style={{ border: "1px solid var(--border)", borderRadius: 8, padding: 8, background: "var(--bg-surface-2)", fontSize: 12 }}>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 600, cursor: "pointer" }}>
              <input type="checkbox" checked={includeMeta} onChange={(e) => setIncludeMeta(e.target.checked)} />
              Chèn trọn bộ Khối chữ ký (Chức danh + Ảnh chữ ký + Họ tên + Ngày ký)
            </label>
            {includeMeta && (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr auto", gap: 6, marginTop: 8, alignItems: "center" }}>
                <input className="input-field" style={{ fontSize: 12 }} value={signerRole} onChange={(e) => setSignerRole(e.target.value)} placeholder="Chức danh (vd: GIÁM ĐỐC)" />
                <input className="input-field" style={{ fontSize: 12 }} value={signerName} onChange={(e) => setSignerName(e.target.value)} placeholder="Họ và tên người ký..." />
                <label style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                  <input type="checkbox" checked={includeDate} onChange={(e) => setIncludeDate(e.target.checked)} />
                  Kèm ngày ký
                </label>
              </div>
            )}
          </div>

          {/* Footer actions */}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <input
              className="input-field"
              style={{ width: 170, fontSize: 12 }}
              value={saveLabel}
              onChange={(e) => setSaveLabel(e.target.value)}
              placeholder="Tên lưu vào kho..."
            />
            <button type="button" className="btn" onClick={handleSaveToVault}>
              <Save size={13} /> {t("Lưu vào kho", "Save to Vault")}
            </button>
            <button type="button" className="btn btn-primary" style={{ marginLeft: "auto" }} onClick={handleInsertCurrent}>
              {t("Chèn vào văn bản (tự cắt sát viền)", "Insert into Document (Auto-trim)")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
