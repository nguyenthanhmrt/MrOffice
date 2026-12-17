import { useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import {
  ArrowRight,
  FilePlus2,
  FileText,
  FileType2,
  FolderOpen,
  Home,
  Image as ImageIcon,
  LayoutTemplate,
  Loader2,
  Moon,
  Search,
  Settings,
  Sparkles,
  Sun,
  Trash2,
} from "lucide-react";
import { RecentFile, ThemeMode } from "../lib/storage";
import { tauriApi } from "../lib/tauriApi";
import {
  AI_PROVIDERS,
  AiProviderId,
  getActiveAiCredentials,
  loadAiConfig,
  saveAiConfig,
  UnifiedAiConfig,
} from "../lib/aiConfig";
import { VIETNAMESE_TEMPLATES, DocTemplate } from "../modules/document/templates";

export interface AppSettings {
  showStartScreen: boolean;
  defaultIme: "off" | "telex" | "vni";
  autoSaveDraft: boolean;
}

const SETTINGS_KEY = "doc_studio_app_settings_v1";

export function loadAppSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        showStartScreen: parsed.showStartScreen ?? true,
        defaultIme: parsed.defaultIme ?? "off",
        autoSaveDraft: parsed.autoSaveDraft ?? true,
      };
    }
  } catch {}
  return { showStartScreen: true, defaultIme: "off", autoSaveDraft: true };
}

export function saveAppSettings(s: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {}
}

interface StartScreenProps {
  recentFiles: RecentFile[];
  theme: ThemeMode;
  settings: AppSettings;
  hasActiveWork: boolean;
  onUpdateSettings: (next: AppSettings) => void;
  onToggleTheme: () => void;
  onCreateBlankDoc: () => void;
  onCreateFromTemplate: (tpl: DocTemplate) => void;
  onOpenFilePath: (path: string) => void;
  onOpenMode: (mode: "document" | "pdf" | "image") => void;
  onClearRecent: () => void;
  onResumeWorkspace: () => void;
}

export function StartScreen({
  recentFiles,
  theme,
  settings,
  hasActiveWork,
  onUpdateSettings,
  onToggleTheme,
  onCreateBlankDoc,
  onCreateFromTemplate,
  onOpenFilePath,
  onOpenMode,
  onClearRecent,
  onResumeWorkspace,
}: StartScreenProps) {
  const [nav, setNav] = useState<"home" | "new" | "settings">("home");
  const [query, setQuery] = useState("");
  const [aiCfg, setAiCfg] = useState<UnifiedAiConfig>(() => loadAiConfig());
  const [aiTestMsg, setAiTestMsg] = useState("");
  const [aiTesting, setAiTesting] = useState(false);

  const updateAiCfg = (next: UnifiedAiConfig) => {
    setAiCfg(next);
    saveAiConfig(next);
  };

  const handleTestAi = async () => {
    setAiTesting(true);
    setAiTestMsg("");
    const creds = getActiveAiCredentials(aiCfg);
    try {
      const reply = await tauriApi.aiChat({
        provider: creds.provider,
        base_url: creds.baseUrl,
        api_key: creds.apiKey,
        model: creds.model,
        system_prompt: "Trả lời ngắn gọn 1 câu bằng tiếng Việt.",
        user_prompt: "Xin chào, hãy xác nhận kết nối thành công.",
      });
      setAiTestMsg(`✅ Kết nối thành công (${AI_PROVIDERS[creds.provider].label}): ${reply.slice(0, 120)}`);
    } catch (err) {
      setAiTestMsg(`❌ ${String(err)}`);
    } finally {
      setAiTesting(false);
    }
  };

  const handleBrowseOpen = async () => {
    const selected = await open({
      multiple: false,
      filters: [
        {
          name: "Tất cả tệp hỗ trợ",
          extensions: ["rodoc", "docx", "md", "txt", "html", "pdf", "png", "jpg", "jpeg", "webp", "bmp", "gif"],
        },
        { name: "Văn bản", extensions: ["rodoc", "docx", "md", "txt", "html"] },
        { name: "PDF", extensions: ["pdf"] },
        { name: "Hình ảnh", extensions: ["png", "jpg", "jpeg", "webp", "bmp", "gif"] },
      ],
    });
    if (typeof selected === "string") {
      onOpenFilePath(selected);
    }
  };

  const filteredRecent = recentFiles.filter(
    (f) =>
      !query.trim() ||
      f.name.toLowerCase().includes(query.toLowerCase()) ||
      f.path.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div style={{ display: "flex", flex: 1, minHeight: 0, background: "var(--bg-app)" }}>
      {/* Left Navigation Sidebar */}
      <aside
        style={{
          width: 220,
          background: "var(--bg-surface)",
          borderRight: "1px solid var(--border)",
          padding: "18px 12px",
          display: "flex",
          flexDirection: "column",
          gap: 6,
          flexShrink: 0,
        }}
      >
        <div style={{ padding: "0 8px 14px", borderBottom: "1px solid var(--border)", marginBottom: 6 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 800, fontSize: 16 }}>
            <span className="brand-badge">D</span>
            <span>Doc Studio</span>
          </div>
          <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 4 }}>
            Rust Office • Văn bản, PDF &amp; Ảnh
          </div>
        </div>

        <button
          type="button"
          className={`btn ${nav === "home" ? "btn-primary" : ""}`}
          style={{ justifyContent: "flex-start", padding: "9px 12px" }}
          onClick={() => setNav("home")}
        >
          <Home size={15} /> Trang chủ
        </button>

        <button
          type="button"
          className={`btn ${nav === "new" ? "btn-primary" : ""}`}
          style={{ justifyContent: "flex-start", padding: "9px 12px" }}
          onClick={() => setNav("new")}
        >
          <FilePlus2 size={15} /> Tạo mới &amp; Mẫu
        </button>

        <button
          type="button"
          className="btn"
          style={{ justifyContent: "flex-start", padding: "9px 12px" }}
          onClick={handleBrowseOpen}
        >
          <FolderOpen size={15} /> Mở tệp từ máy...
        </button>

        <button
          type="button"
          className={`btn ${nav === "settings" ? "btn-primary" : ""}`}
          style={{ justifyContent: "flex-start", padding: "9px 12px" }}
          onClick={() => setNav("settings")}
        >
          <Settings size={15} /> Cài đặt
        </button>

        {hasActiveWork && (
          <button
            type="button"
            className="btn"
            style={{ justifyContent: "space-between", padding: "9px 12px", marginTop: "auto" }}
            onClick={onResumeWorkspace}
          >
            <span>Quay lại làm việc</span>
            <ArrowRight size={14} />
          </button>
        )}
      </aside>

      {/* Main Right Panel */}
      <main style={{ flex: 1, overflowY: "auto", padding: "28px 34px" }}>
        {nav === "home" && (
          <div style={{ maxWidth: 960, margin: "0 auto", display: "flex", flexDirection: "column", gap: 26 }}>
            <div>
              <h2 style={{ margin: "0 0 14px", fontSize: 19 }}>Bắt đầu nhanh</h2>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(175px, 1fr))", gap: 12 }}>
                <button
                  type="button"
                  onClick={onCreateBlankDoc}
                  style={{
                    textAlign: "left",
                    padding: 16,
                    borderRadius: 10,
                    border: "1px solid var(--accent)",
                    background: "var(--bg-surface)",
                    color: "var(--text-primary)",
                    cursor: "pointer",
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                  }}
                >
                  <FilePlus2 size={24} color="var(--accent)" />
                  <div style={{ fontWeight: 700, fontSize: 14 }}>Văn bản trống</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Tạo tài liệu mới chuẩn Word</div>
                </button>

                <button
                  type="button"
                  onClick={handleBrowseOpen}
                  style={{
                    textAlign: "left",
                    padding: 16,
                    borderRadius: 10,
                    border: "1px solid var(--border)",
                    background: "var(--bg-surface)",
                    color: "var(--text-primary)",
                    cursor: "pointer",
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                  }}
                >
                  <FolderOpen size={24} color="#0284c7" />
                  <div style={{ fontWeight: 700, fontSize: 14 }}>Mở tệp có sẵn</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>.rodoc, .docx, .pdf, ảnh...</div>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenMode("pdf")}
                  style={{
                    textAlign: "left",
                    padding: 16,
                    borderRadius: 10,
                    border: "1px solid var(--border)",
                    background: "var(--bg-surface)",
                    color: "var(--text-primary)",
                    cursor: "pointer",
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                  }}
                >
                  <FileType2 size={24} color="#dc2626" />
                  <div style={{ fontWeight: 700, fontSize: 14 }}>Trình PDF</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Đọc, ghép, tách, ảnh → PDF</div>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenMode("image")}
                  style={{
                    textAlign: "left",
                    padding: 16,
                    borderRadius: 10,
                    border: "1px solid var(--border)",
                    background: "var(--bg-surface)",
                    color: "var(--text-primary)",
                    cursor: "pointer",
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                  }}
                >
                  <ImageIcon size={24} color="#7c3aed" />
                  <div style={{ fontWeight: 700, fontSize: 14 }}>Trình Hình ảnh</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Xem, cắt, chú thích &amp; chèn</div>
                </button>
              </div>
            </div>

            {/* Recent files section */}
            <div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12, gap: 10, flexWrap: "wrap" }}>
                <h2 style={{ margin: 0, fontSize: 18 }}>Tệp gần đây</h2>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ position: "relative", display: "inline-flex", alignItems: "center" }}>
                    <Search size={14} style={{ position: "absolute", left: 8, color: "var(--text-muted)" }} />
                    <input
                      className="input-field"
                      style={{ paddingLeft: 28, width: 220 }}
                      placeholder="Tìm trong tệp gần đây..."
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </div>
                  {recentFiles.length > 0 && (
                    <button type="button" className="btn" onClick={onClearRecent}>
                      <Trash2 size={13} /> Xóa danh sách
                    </button>
                  )}
                </div>
              </div>

              <div
                style={{
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border)",
                  borderRadius: 10,
                  overflow: "hidden",
                }}
              >
                {filteredRecent.length === 0 ? (
                  <div style={{ padding: 32, textAlign: "center", color: "var(--text-muted)" }}>
                    {recentFiles.length === 0
                      ? "Chưa có tệp nào được mở gần đây. Hãy tạo văn bản mới hoặc mở tệp từ máy."
                      : "Không tìm thấy tệp phù hợp với từ khóa."}
                  </div>
                ) : (
                  filteredRecent.map((f, idx) => (
                    <div
                      key={f.path}
                      className="recent-item"
                      style={{
                        padding: "11px 14px",
                        borderRadius: 0,
                        borderBottom: idx < filteredRecent.length - 1 ? "1px solid var(--border)" : "none",
                      }}
                      onClick={() => onOpenFilePath(f.path)}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                        {f.mode === "document" && <FileText size={17} color="var(--accent)" />}
                        {f.mode === "pdf" && <FileType2 size={17} color="#dc2626" />}
                        {f.mode === "image" && <ImageIcon size={17} color="#7c3aed" />}
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {f.name}
                          </div>
                          <div style={{ fontSize: 11.5, color: "var(--text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {f.path}
                          </div>
                        </div>
                      </div>
                      <span style={{ fontSize: 11.5, color: "var(--text-muted)", whiteSpace: "nowrap" }}>
                        {new Date(f.openedAt).toLocaleDateString("vi-VN")}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {nav === "new" && (
          <div style={{ maxWidth: 960, margin: "0 auto", display: "flex", flexDirection: "column", gap: 18 }}>
            <h2 style={{ margin: 0, fontSize: 19 }}>Tạo tài liệu mới từ mẫu</h2>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 14 }}>
              <button
                type="button"
                onClick={onCreateBlankDoc}
                style={{
                  textAlign: "left",
                  padding: 16,
                  borderRadius: 10,
                  border: "1px solid var(--accent)",
                  background: "var(--bg-surface)",
                  color: "var(--text-primary)",
                  cursor: "pointer",
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                }}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 700 }}>
                  <FilePlus2 size={17} color="var(--accent)" /> Tài liệu trống
                </span>
                <span style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
                  Trang giấy A4 trắng tinh để bắt đầu viết ngay.
                </span>
              </button>

              {VIETNAMESE_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => onCreateFromTemplate(tpl)}
                  style={{
                    textAlign: "left",
                    padding: 16,
                    borderRadius: 10,
                    border: "1px solid var(--border)",
                    background: "var(--bg-surface)",
                    color: "var(--text-primary)",
                    cursor: "pointer",
                    display: "flex",
                    flexDirection: "column",
                    gap: 6,
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 700 }}>
                      <LayoutTemplate size={16} color="var(--accent)" /> {tpl.name}
                    </span>
                    <span style={{ fontSize: 11, padding: "2px 7px", borderRadius: 99, background: "var(--bg-active)", color: "var(--accent)", fontWeight: 600 }}>
                      {tpl.category}
                    </span>
                  </div>
                  <span style={{ fontSize: 12.5, color: "var(--text-secondary)", lineHeight: 1.45 }}>
                    {tpl.description}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {nav === "settings" && (
          <div style={{ maxWidth: 640, margin: "0 auto", display: "flex", flexDirection: "column", gap: 16 }}>
            <h2 style={{ margin: 0, fontSize: 19 }}>Cài đặt Doc Studio</h2>

            <div
              style={{
                background: "var(--bg-surface)",
                border: "1px solid var(--border)",
                borderRadius: 10,
                padding: 18,
                display: "flex",
                flexDirection: "column",
                gap: 16,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontWeight: 600 }}>Giao diện Sáng / Tối</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    Chuyển nhanh giao diện làm việc phù hợp ánh sáng.
                  </div>
                </div>
                <button type="button" className="btn" onClick={onToggleTheme}>
                  {theme === "light" ? <Moon size={14} /> : <Sun size={14} />}
                  {theme === "light" ? "Đang dùng: Sáng" : "Đang dùng: Tối"}
                </button>
              </div>

              <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                <div>
                  <div style={{ fontWeight: 600 }}>Hiện Màn hình Khởi động khi mở ứng dụng</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    Tắt nếu muốn vào thẳng trình soạn thảo văn bản ngay khi mở app.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.showStartScreen}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, showStartScreen: e.target.checked })
                  }
                />
              </label>

              <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                <div>
                  <div style={{ fontWeight: 600 }}>Bộ gõ Tiếng Việt tích hợp mặc định</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    Chọn Tắt nếu bạn đã mở sẵn UniKey / EVKey trên Windows.
                  </div>
                </div>
                <select
                  className="input-field"
                  value={settings.defaultIme}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      defaultIme: e.target.value as AppSettings["defaultIme"],
                    })
                  }
                >
                  <option value="off">Tắt (dùng UniKey máy)</option>
                  <option value="telex">VN: Telex</option>
                  <option value="vni">VN: VNI</option>
                </select>
              </label>

              <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                <div>
                  <div style={{ fontWeight: 600 }}>Tự động lưu nháp (Auto-save)</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    Lưu bản nháp dự phòng cục bộ sau mỗi 3 giây gõ.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.autoSaveDraft}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, autoSaveDraft: e.target.checked })
                  }
                />
              </label>
            </div>

            {/* Dedicated AI API Keys Card (Gemini, Claude, OpenAI, Groq, Kira, Ollama) */}
            <div
              style={{
                background: "var(--bg-surface)",
                border: "1px solid var(--accent)",
                borderRadius: 10,
                padding: 18,
                display: "flex",
                flexDirection: "column",
                gap: 12,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700, fontSize: 15 }}>
                <Sparkles size={17} color="var(--accent)" />
                <span>Cấu hình API AI &amp; Giọng nói (Gemini, Claude, OpenAI, Groq, Ollama)</span>
              </div>
              <div style={{ fontSize: 12, color: "var(--text-muted)", lineHeight: 1.5 }}>
                Nhập API Key cho các hãng bạn dùng (lưu an toàn cục bộ trên máy). Nhập <strong>Gemini</strong>, <strong>OpenAI</strong> hoặc <strong>Groq</strong> để dùng cả Trợ lý viết AI lẫn <strong>Nhập giọng nói Tiếng Việt</strong>.
              </div>

              <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                <span style={{ fontWeight: 600, fontSize: 13 }}>Nhà cung cấp AI đang dùng:</span>
                <select
                  className="input-field"
                  style={{ width: 260 }}
                  value={aiCfg.provider}
                  onChange={(e) => updateAiCfg({ ...aiCfg, provider: e.target.value as AiProviderId })}
                >
                  {Object.values(AI_PROVIDERS).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </label>

              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12.5 }}>
                <strong>Google Gemini API Key</strong> (hỗ trợ cả AI viết bài &amp; Giọng nói Tiếng Việt):
                <input
                  type="password"
                  className="input-field"
                  value={aiCfg.keys.gemini || ""}
                  onChange={(e) =>
                    updateAiCfg({ ...aiCfg, keys: { ...aiCfg.keys, gemini: e.target.value } })
                  }
                  placeholder="AIzaSy..."
                />
              </label>

              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12.5 }}>
                <strong>Anthropic Claude API Key:</strong>
                <input
                  type="password"
                  className="input-field"
                  value={aiCfg.keys.claude || ""}
                  onChange={(e) =>
                    updateAiCfg({ ...aiCfg, keys: { ...aiCfg.keys, claude: e.target.value } })
                  }
                  placeholder="sk-ant-api03-..."
                />
              </label>

              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12.5 }}>
                <strong>OpenAI (ChatGPT / Whisper) API Key:</strong>
                <input
                  type="password"
                  className="input-field"
                  value={aiCfg.keys.openai || ""}
                  onChange={(e) =>
                    updateAiCfg({ ...aiCfg, keys: { ...aiCfg.keys, openai: e.target.value } })
                  }
                  placeholder="sk-proj-..."
                />
              </label>

              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12.5 }}>
                <strong>Groq API Key</strong> (siêu nhanh + Whisper giọng nói):
                <input
                  type="password"
                  className="input-field"
                  value={aiCfg.keys.groq || ""}
                  onChange={(e) =>
                    updateAiCfg({ ...aiCfg, keys: { ...aiCfg.keys, groq: e.target.value } })
                  }
                  placeholder="gsk_..."
                />
              </label>

              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12.5 }}>
                <strong>Model cho {AI_PROVIDERS[aiCfg.provider].label}:</strong>
                <input
                  className="input-field"
                  value={aiCfg.models[aiCfg.provider] ?? AI_PROVIDERS[aiCfg.provider].defaultModel}
                  onChange={(e) =>
                    updateAiCfg({
                      ...aiCfg,
                      models: { ...aiCfg.models, [aiCfg.provider]: e.target.value },
                    })
                  }
                  placeholder={AI_PROVIDERS[aiCfg.provider].defaultModel}
                />
              </label>

              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <button type="button" className="btn btn-primary" disabled={aiTesting} onClick={handleTestAi}>
                  {aiTesting ? <Loader2 size={14} /> : <Sparkles size={14} />}
                  {aiTesting ? "Đang kiểm tra..." : "Kiểm tra kết nối AI"}
                </button>
              </div>
              {aiTestMsg && (
                <div style={{ fontSize: 12.5, padding: 8, borderRadius: 6, background: "var(--bg-surface-2)", border: "1px solid var(--border)" }}>
                  {aiTestMsg}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
