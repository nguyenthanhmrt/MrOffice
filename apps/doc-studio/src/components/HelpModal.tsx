import { useEffect, useState } from "react";
import { BookOpen, CheckCircle2, ExternalLink, HelpCircle, Info, Keyboard, RefreshCw, Sparkles, X } from "lucide-react";
import { useAppLang, useT } from "../lib/i18n";
import { tauriApi } from "../lib/tauriApi";

export type HelpTab = "guide" | "shortcuts" | "nd30" | "about";

interface HelpModalProps {
  open: boolean;
  initialTab?: HelpTab;
  onClose: () => void;
}

const SHORTCUTS: Array<{ keys: string; vi: string; en: string; scope: string }> = [
  { keys: "Ctrl + S", vi: "Lưu tệp hiện tại", en: "Save current file", scope: "Chung" },
  { keys: "Ctrl + Z / Ctrl + Y", vi: "Hoàn tác / Phục hồi (Làm lại)", en: "Undo / Redo", scope: "Chung" },
  { keys: "Ctrl + C / X / V", vi: "Sao chép / Cắt / Dán", en: "Copy / Cut / Paste", scope: "Chung" },
  { keys: "Ctrl + Shift + V", vi: "Dán chỉ giá trị (bỏ công thức / định dạng)", en: "Paste values / plain text", scope: "Chung" },
  { keys: "Ctrl + F / Ctrl + H", vi: "Tìm kiếm / Tìm & Thay thế", en: "Find / Find & Replace", scope: "Chung" },
  { keys: "Ctrl + K", vi: "Bảng lệnh nhanh (Command Palette)", en: "Command Palette", scope: "Chung" },
  { keys: "Ctrl + B / I / U", vi: "In đậm / In nghiêng / Gạch chân", en: "Bold / Italic / Underline", scope: "Văn bản & Bảng" },
  { keys: "Tab / Shift + Tab", vi: "Chèn Tab / Thụt đầu dòng / Giảm thụt lề", en: "Insert Tab / Indent / Outdent", scope: "Văn bản" },
  { keys: "Ctrl + Alt + H", vi: "Mở Lịch sử chỉnh sửa & Phiên bản", en: "Open Edit History & Versions", scope: "Văn bản" },
  { keys: "Ctrl + Shift + S", vi: "Bật / Tắt Nhập liệu giọng nói AI", en: "Toggle Voice Dictation", scope: "Văn bản" },
  { keys: "F11 / Esc", vi: "Chế độ Tập trung toàn màn hình / Thoát", en: "Focus Mode / Exit", scope: "Văn bản" },
  { keys: "Alt + =", vi: "AutoSum tính tổng nhanh cột / dòng", en: "AutoSum above/left cells", scope: "Bảng tính" },
  { keys: "Ctrl + ; / Ctrl + Shift + ;", vi: "Chèn ngày hôm nay / giờ hiện tại", en: "Insert today / current time", scope: "Bảng tính" },
  { keys: "F4 (khi gõ công thức)", vi: "Khóa địa chỉ tuyệt đối ($A$1)", en: "Toggle absolute reference ($A$1)", scope: "Bảng tính" },
  { keys: "Ctrl + D / Ctrl + R", vi: "Điền công thức xuống dưới / sang phải", en: "Fill Down / Fill Right", scope: "Bảng tính" },
  { keys: "Ctrl + ~", vi: "Hiện / Ẩn toàn bộ công thức trên bảng tính", en: "Show / Hide all formulas", scope: "Bảng tính" },
  { keys: "F5 / Shift + F5", vi: "Trình chiếu từ đầu / từ trang hiện tại", en: "Present from start / current slide", scope: "Trình chiếu" },
  { keys: "L / P / C (khi chiếu)", vi: "Bật Laser đỏ / Bút vẽ giảng bài / Xóa nét vẽ", en: "Red Laser / Drawing Pen / Clear ink", scope: "Trình chiếu" },
];

export function HelpModal({ open, initialTab = "guide", onClose }: HelpModalProps) {
  const [lang] = useAppLang();
  const t = useT();
  const [tab, setTab] = useState<HelpTab>(initialTab);
  const [updateStatus, setUpdateStatus] = useState<string>("");
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setUpdateStatus("");
    }
  }, [open, initialTab]);

  if (!open) return null;

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    setUpdateStatus("");
    try {
      const res = await tauriApi.appCheckUpdate();
      if (res.has_update) {
        setUpdateStatus(
          t(
            `Có bản mới ${res.latest_version} (hiện tại: ${res.current_version})! Tải tại: ${res.html_url}`,
            `New version ${res.latest_version} available (current: ${res.current_version})! Download: ${res.html_url}`
          )
        );
      } else {
        setUpdateStatus(
          t(
            `Bạn đang sử dụng phiên bản mới nhất (${res.current_version}).`,
            `You are running the latest version (${res.current_version}).`
          )
        );
      }
    } catch (err) {
      setUpdateStatus(t(`Không kiểm tra được cập nhật: ${String(err)}`, `Update check failed: ${String(err)}`));
    } finally {
      setCheckingUpdate(false);
    }
  };

  return (
    <div className="modal-backdrop no-print" onClick={onClose}>
      <div
        className="modal-card"
        style={{ width: "min(760px, 95vw)", maxHeight: "88vh", display: "flex", flexDirection: "column" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <HelpCircle size={16} color="var(--accent)" />
            {t("Trung tâm Trợ giúp & Hướng dẫn — MrOffice Pro", "Help & User Guide — MrOffice Pro")}
          </span>
          <button type="button" className="btn btn-icon" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div style={{ display: "flex", gap: 6, padding: "10px 14px", borderBottom: "1px solid var(--border)", flexWrap: "wrap", background: "var(--bg-surface-2)" }}>
          {(
            [
              ["guide", <BookOpen size={13} key="g" />, t("Hướng dẫn nhanh", "Quick Guide")],
              ["nd30", <CheckCircle2 size={13} key="n" />, t("Cẩm nang NĐ 30/2020", "VN Decree 30 Guide")],
              ["shortcuts", <Keyboard size={13} key="k" />, t("Bảng phím tắt", "Shortcuts")],
              ["about", <Info size={13} key="a" />, t("Giới thiệu & Cập nhật", "About & Updates")],
            ] as const
          ).map(([id, icon, label]) => (
            <button
              key={id}
              type="button"
              className={`btn ${tab === id ? "btn-primary" : ""}`}
              style={{ fontSize: 12, padding: "4px 10px" }}
              onClick={() => setTab(id)}
            >
              {icon} {label}
            </button>
          ))}
        </div>

        <div className="modal-body" style={{ overflowY: "auto", display: "flex", flexDirection: "column", gap: 12, fontSize: 13, lineHeight: 1.55 }}>
          {tab === "guide" && (
            <>
              <div style={{ padding: 12, borderRadius: 8, background: "var(--bg-surface-2)", border: "1px solid var(--border)" }}>
                <div style={{ fontWeight: 700, marginBottom: 4, color: "var(--accent)" }}>
                  1. {t("Soạn thảo Văn bản (Docs) — 48 Mẫu & Chuẩn .docx", "Documents — 48 Templates & .docx")}
                </div>
                <ul style={{ margin: "4px 0 0 18px", padding: 0 }}>
                  <li>{t("Mở nhanh 48 mẫu (gồm 8 mẫu Công chức & Nhà nước chuẩn NĐ30) tại Tệp → Tạo từ mẫu.", "Open 48 templates (including VN civil-service templates) via File → Templates.")}</li>
                  <li>{t("Chèn ảnh hoặc chữ ký: tự chọn kích thước (px) và vị trí (Nổi trên chữ để kéo thả tự do) ngay khi chèn.", "Insert images & signatures: choose exact width (px) and free-drag placement before inserting.")}</li>
                  <li>{t("Dùng menu Chỉnh sửa ▾ hoặc Thanh truy cập nhanh trên cùng để Hoàn tác (Ctrl+Z), Phục hồi (Ctrl+Y) và xem Lịch sử chỉnh sửa.", "Use Edit ▾ menu or Quick Access bar for Undo, Redo, and Edit History.")}</li>
                </ul>
              </div>

              <div style={{ padding: 12, borderRadius: 8, background: "var(--bg-surface-2)", border: "1px solid var(--border)" }}>
                <div style={{ fontWeight: 700, marginBottom: 4, color: "#16a34a" }}>
                  2. {t("Bảng tính (Sheets) — 97 Hàm Kế toán & Chuẩn .xlsx", "Spreadsheets — 97 Accounting Functions & .xlsx")}
                </div>
                <ul style={{ margin: "4px 0 0 18px", padding: 0 }}>
                  <li>{t("Gõ dấu = để hiện gợi ý 97 hàm (SUMIFS, COUNTIFS, VLOOKUP, XLOOKUP, NETWORKDAYS, TEXT, MROUND...) kèm hướng dẫn tham số.", "Type = for live autocomplete across 97 functions with parameter guides.")}</li>
                  <li>{t("Hỗ trợ số kiểu Việt (4.500.000 ₫), phần trăm (15%), kẻ viền gạch đôi kế toán, AutoSum (Alt+=), Dán chỉ giá trị (Ctrl+Shift+V) và Lọc trùng.", "Supports VND numbers, %, double-bottom accounting borders, AutoSum (Alt+=), Paste Values, and Dedup.")}</li>
                </ul>
              </div>

              <div style={{ padding: 12, borderRadius: 8, background: "var(--bg-surface-2)", border: "1px solid var(--border)" }}>
                <div style={{ fontWeight: 700, marginBottom: 4, color: "#9333ea" }}>
                  <Sparkles size={13} style={{ verticalAlign: -2, marginRight: 4 }} />
                  3. {t("Trợ lý AI, Tiện ích mở rộng (Add-ons) & PDF / Trình chiếu", "AI Assistant, Add-ons, PDF & Slides")}
                </div>
                <ul style={{ margin: "4px 0 0 18px", padding: 0 }}>
                  <li>{t("Vào tab Tiện ích (Add-ons) để mở Trợ lý AI (Gemini, Claude, OpenAI, Ollama), 126 Script/Macro tự động, Trộn thư CSV → hàng loạt .docx, và Khóa mật khẩu AES-256.", "Open Add-ons tab for AI Assistant, 126 Scripts/Macros, Mail Merge, and AES-256 encryption.")}</li>
                  <li>{t("Chuyển đổi tức thì giữa Văn bản, Bảng tính, Trình chiếu (100 mẫu), PDF Pro và Hình ảnh trên thanh trên cùng.", "Switch instantly between Docs, Sheets, Slides (100 templates), PDF Pro, and Image Studio from the top bar.")}</li>
                </ul>
              </div>
            </>
          )}

          {tab === "nd30" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ padding: 12, borderRadius: 8, background: "rgba(37,99,235,0.08)", border: "1px solid rgba(37,99,235,0.25)" }}>
                <strong>🇻🇳 Quy chuẩn soạn thảo theo Nghị định 30/2020/NĐ-CP trong MrOffice Pro</strong>
                <p style={{ margin: "6px 0 0" }}>
                  Chỉ cần bấm <strong>NĐ30</strong> hoặc <strong>✓ Rà NĐ30</strong> trên tab <em>Trang chủ</em> để tự động kiểm tra và chuẩn hóa toàn bộ văn bản trong 1 giây!
                </p>
              </div>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
                <thead>
                  <tr style={{ background: "var(--bg-surface-2)" }}>
                    <th style={{ border: "1px solid var(--border)", padding: "6px 8px", textAlign: "left" }}>Thành phần</th>
                    <th style={{ border: "1px solid var(--border)", padding: "6px 8px", textAlign: "left" }}>Quy chuẩn NĐ 30/2020</th>
                    <th style={{ border: "1px solid var(--border)", padding: "6px 8px", textAlign: "left" }}>Thao tác trong MrOffice</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td style={{ border: "1px solid var(--border)", padding: "6px 8px" }}><strong>Khổ giấy & Lề</strong></td>
                    <td style={{ border: "1px solid var(--border)", padding: "6px 8px" }}>A4 dọc • Trên/Dưới 20–25mm, Trái 30–35mm, Phải 15–20mm</td>
                    <td style={{ border: "1px solid var(--border)", padding: "6px 8px" }}>Tab <em>Bố cục</em> → Chuẩn NĐ30 hoặc nhập 4 ô mm</td>
                  </tr>
                  <tr>
                    <td style={{ border: "1px solid var(--border)", padding: "6px 8px" }}><strong>Phông & Cỡ chữ</strong></td>
                    <td style={{ border: "1px solid var(--border)", padding: "6px 8px" }}>Times New Roman, 13–14pt, giãn dòng 1.3–1.5, thụt dòng 1.27cm</td>
                    <td style={{ border: "1px solid var(--border)", padding: "6px 8px" }}>Tab <em>Trang chủ</em> → Nút <code>NĐ30</code> & <code>1.27cm</code></td>
                  </tr>
                  <tr>
                    <td style={{ border: "1px solid var(--border)", padding: "6px 8px" }}><strong>Số trang</strong></td>
                    <td style={{ border: "1px solid var(--border)", padding: "6px 8px" }}>Canh giữa lề trên, 13–14pt, ẩn ở trang thứ nhất</td>
                    <td style={{ border: "1px solid var(--border)", padding: "6px 8px" }}>Tab <em>Bố cục</em> → Giữa lề trên (NĐ30) + ✓ Ẩn trang 1</td>
                  </tr>
                  <tr>
                    <td style={{ border: "1px solid var(--border)", padding: "6px 8px" }}><strong>Quốc hiệu & Ký tên</strong></td>
                    <td style={{ border: "1px solid var(--border)", padding: "6px 8px" }}>Bảng 2 cột <strong>không viền</strong>, Nơi nhận 11pt, KT./TM./TL.</td>
                    <td style={{ border: "1px solid var(--border)", padding: "6px 8px" }}>Tab <em>Chèn</em> → <code>Quốc hiệu NĐ30</code> & <code>Nơi nhận + KT.</code></td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          {tab === "shortcuts" && (
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
              <thead>
                <tr style={{ background: "var(--bg-surface-2)" }}>
                  <th style={{ border: "1px solid var(--border)", padding: "6px 8px", textAlign: "left", width: 170 }}>{t("Phím tắt", "Shortcut")}</th>
                  <th style={{ border: "1px solid var(--border)", padding: "6px 8px", textAlign: "left" }}>{t("Chức năng", "Action")}</th>
                  <th style={{ border: "1px solid var(--border)", padding: "6px 8px", textAlign: "left", width: 110 }}>{t("Phạm vi", "Scope")}</th>
                </tr>
              </thead>
              <tbody>
                {SHORTCUTS.map((s) => (
                  <tr key={s.keys}>
                    <td style={{ border: "1px solid var(--border)", padding: "5px 8px" }}>
                      <code style={{ fontWeight: 700, color: "var(--accent)" }}>{s.keys}</code>
                    </td>
                    <td style={{ border: "1px solid var(--border)", padding: "5px 8px" }}>{lang === "en" ? s.en : s.vi}</td>
                    <td style={{ border: "1px solid var(--border)", padding: "5px 8px", color: "var(--text-muted)" }}>{s.scope}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === "about" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 12, padding: 8 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10, padding: 14, borderRadius: 10, background: "var(--bg-surface-2)", border: "1px solid var(--border)" }}>
                <div>
                  <div style={{ fontSize: 18, fontWeight: 800 }}>MrOffice Pro</div>
                  <div style={{ fontSize: 12.5, color: "var(--text-secondary)", marginTop: 2 }}>
                    {t("Bộ ứng dụng Văn phòng Toàn diện (Văn bản • Bảng tính • Trình chiếu • PDF • Hình ảnh)", "All-in-One Desktop Office Suite (Docs • Sheets • Slides • PDF • Images)")}
                  </div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>
                    {t("Phát triển bởi:", "Developed by:")} <strong>Nguyễn Thanh</strong> • GitHub:{" "}
                    <a href="https://github.com/nguyenthanhmrt/MrOffice" target="_blank" rel="noreferrer" style={{ color: "var(--accent)" }}>
                      nguyenthanhmrt/MrOffice <ExternalLink size={11} style={{ verticalAlign: -1 }} />
                    </a>
                  </div>
                </div>
                <button type="button" className="btn btn-primary" disabled={checkingUpdate} onClick={handleCheckUpdate}>
                  <RefreshCw size={13} /> {checkingUpdate ? t("Đang kiểm tra...", "Checking...") : t("Kiểm tra cập nhật", "Check Updates")}
                </button>
              </div>
              {updateStatus && (
                <div style={{ padding: "8px 12px", borderRadius: 8, background: "rgba(37,99,235,0.08)", border: "1px solid rgba(37,99,235,0.25)", fontSize: 12.5 }}>
                  {updateStatus}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
