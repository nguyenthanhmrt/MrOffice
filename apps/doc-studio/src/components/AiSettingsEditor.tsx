import { useEffect, useState } from "react";
import { Activity, Check, Eye, EyeOff, Loader2, Save, Sparkles } from "lucide-react";
import { AiStatusInfo, tauriApi } from "../lib/tauriApi";
import { useT } from "../lib/i18n";
import {
  AI_PROVIDERS,
  AiProviderId,
  getActiveAiCredentials,
  loadAiConfig,
  saveAiConfig,
  UnifiedAiConfig,
} from "../lib/aiConfig";

interface AiSettingsEditorProps {
  compact?: boolean;
  onSaved?: () => void;
}

export function AiSettingsEditor({ compact = false, onSaved }: AiSettingsEditorProps) {
  const t = useT();
  const [draft, setDraft] = useState<UnifiedAiConfig>(() => loadAiConfig());
  const [showKey, setShowKey] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [checking, setChecking] = useState(false);
  const [statusInfo, setStatusInfo] = useState<AiStatusInfo | null>(null);
  const [statusError, setStatusError] = useState("");

  useEffect(() => {
    const onSync = () => setDraft(loadAiConfig());
    window.addEventListener("doc-studio-ai-config-changed", onSync);
    return () => window.removeEventListener("doc-studio-ai-config-changed", onSync);
  }, []);

  const preset = AI_PROVIDERS[draft.provider] ?? AI_PROVIDERS.gemini;
  const currentKey = draft.keys[draft.provider] ?? "";
  const currentModel = draft.models[draft.provider] ?? preset.defaultModel;

  const handleSave = () => {
    saveAiConfig(draft);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
    if (onSaved) onSaved();
  };

  const handleCheckQuota = async () => {
    saveAiConfig(draft);
    setChecking(true);
    setStatusInfo(null);
    setStatusError("");
    const creds = getActiveAiCredentials(draft);
    try {
      const info = await tauriApi.aiCheckStatus({
        provider: creds.provider,
        base_url: creds.baseUrl,
        api_key: creds.apiKey,
      });
      setStatusInfo(info);
      if (info.ok && info.models.length > 0) {
        const curModel = draft.models[draft.provider] ?? preset.defaultModel;
        const nextModel = info.models.includes(curModel) ? curModel : info.models[0];
        const updated: UnifiedAiConfig = {
          ...draft,
          models: {
            ...draft.models,
            [draft.provider]: nextModel,
          },
          fetchedModels: {
            ...draft.fetchedModels,
            [draft.provider]: info.models,
          },
        };
        setDraft(updated);
        saveAiConfig(updated);
      }
    } catch (err) {
      setStatusError(String(err));
    } finally {
      setChecking(false);
    }
  };

  return (
    <div
      style={{
        padding: compact ? 10 : 16,
        borderRadius: 10,
        border: "1px solid var(--accent)",
        background: "var(--bg-surface)",
        display: "flex",
        flexDirection: "column",
        gap: 10,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 700, fontSize: compact ? 13 : 15 }}>
          <Sparkles size={16} color="var(--accent)" />
          {t("Cài đặt API AI & Model miễn phí", "AI API Settings & Free Models")}
        </span>
        {preset.hasFreeTier && (
          <span
            style={{
              fontSize: 11,
              fontWeight: 700,
              padding: "2px 8px",
              borderRadius: 99,
              background: "#dcfce7",
              color: "#166534",
            }}
          >
            {t("Có gói Miễn phí", "Free Tier")}
          </span>
        )}
      </div>

      {/* Quick free provider chips */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 5, alignItems: "center" }}>
        <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>{t("Chọn nhanh miễn phí:", "Quick free picks:")}</span>
        {(["gemini", "groq", "openrouter", "ollama"] as AiProviderId[]).map((pid) => (
          <button
            key={pid}
            type="button"
            className={`btn ${draft.provider === pid ? "btn-primary" : ""}`}
            style={{ fontSize: 11.5, padding: "3px 8px" }}
            onClick={() => {
              setDraft((d) => ({ ...d, provider: pid }));
              setStatusInfo(null);
              setStatusError("");
            }}
          >
            {pid === "gemini"
              ? "Gemini Free"
              : pid === "groq"
              ? "Groq Free"
              : pid === "openrouter"
              ? "OpenRouter :free"
              : "Ollama Offline"}
          </button>
        ))}
      </div>

      <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12.5 }}>
        <strong>{t("Nhà cung cấp AI:", "AI Provider:")}</strong>
        <select
          className="input-field"
          value={draft.provider}
          onChange={(e) => {
            setDraft((d) => ({ ...d, provider: e.target.value as AiProviderId }));
            setStatusInfo(null);
            setStatusError("");
          }}
        >
          {Object.values(AI_PROVIDERS).map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
        <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>{preset.freeNote}</span>
      </label>

      {draft.provider === "custom" && (
        <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12.5 }}>
          <strong>Base URL:</strong>
          <input
            className="input-field"
            value={draft.customBaseUrl}
            onChange={(e) => setDraft((d) => ({ ...d, customBaseUrl: e.target.value }))}
            placeholder="https://api.example.com/v1"
          />
        </label>
      )}

      {preset.needsKey && (
        <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12.5 }}>
          <strong>API Key ({preset.label}):</strong>
          <div style={{ display: "flex", gap: 6 }}>
            <input
              type={showKey ? "text" : "password"}
              className="input-field"
              style={{ flex: 1 }}
              value={currentKey}
              onChange={(e) =>
                setDraft((d) => ({
                  ...d,
                  keys: { ...d.keys, [d.provider]: e.target.value },
                }))
              }
              placeholder={preset.keyPlaceholder}
            />
            <button
              type="button"
              className="btn btn-icon"
              onClick={() => setShowKey((v) => !v)}
              title={showKey ? "Ẩn API Key" : "Hiện API Key"}
            >
              {showKey ? <EyeOff size={14} /> : <Eye size={14} />}
            </button>
          </div>
        </label>
      )}

      <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12.5 }}>
        <strong>Model đang dùng:</strong>
        {(preset.suggestedModels.length > 0 || (draft.fetchedModels[draft.provider]?.length ?? 0) > 0) && (
          <select
            className="input-field"
            value={currentModel}
            onChange={(e) => {
              if (e.target.value !== "__custom__") {
                const next = {
                  ...draft,
                  models: { ...draft.models, [draft.provider]: e.target.value },
                };
                setDraft(next);
                saveAiConfig(next);
              }
            }}
          >
            {(draft.fetchedModels[draft.provider]?.length ?? 0) > 0 && (
              <optgroup label={`Model mới nhất tải từ API (${draft.fetchedModels[draft.provider]!.length})`}>
                {draft.fetchedModels[draft.provider]!.map((m) => (
                  <option key={`live-${m}`} value={m}>
                    {m}
                  </option>
                ))}
              </optgroup>
            )}
            {preset.suggestedModels.length > 0 && (
              <optgroup label="Model đề xuất mặc định">
                {preset.suggestedModels.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </optgroup>
            )}
            <option value="__custom__">Nhập tên model khác bên dưới...</option>
          </select>
        )}
        <input
          className="input-field"
          value={currentModel}
          onChange={(e) =>
            setDraft((d) => ({
              ...d,
              models: { ...d.models, [d.provider]: e.target.value },
            }))
          }
          placeholder={preset.defaultModel || "Tên model..."}
        />
      </label>

      {/* Explicit Save + Check Quota & Fetch Latest Models Buttons */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <button type="button" className="btn btn-primary" onClick={handleSave}>
          {savedNotice ? <Check size={14} /> : <Save size={14} />}
          {savedNotice ? t("Đã lưu API Key!", "API Key Saved!") : t("Lưu API Key", "Save API Key")}
        </button>

        <button type="button" className="btn" disabled={checking} onClick={handleCheckQuota}>
          {checking ? <Loader2 size={14} /> : <Activity size={14} />}
          {checking ? t("Đang tải...", "Checking...") : t("Kiểm tra hạn mức & Tải Model mới nhất", "Check Quota & Fetch Latest Models")}
        </button>
      </div>

      {statusError && (
        <div
          style={{
            padding: 9,
            borderRadius: 6,
            background: "#fee2e2",
            color: "#991b1b",
            fontSize: 12,
            lineHeight: 1.45,
          }}
        >
          ❌ {statusError}
        </div>
      )}

      {statusInfo && (
        <div
          style={{
            padding: 10,
            borderRadius: 6,
            background: statusInfo.ok ? "#dcfce7" : "var(--warn-bg)",
            color: statusInfo.ok ? "#166534" : "var(--warn-text)",
            fontSize: 12,
            display: "flex",
            flexDirection: "column",
            gap: 6,
          }}
        >
          <div>
            <strong>{statusInfo.ok ? "✅" : "⚠️"} {statusInfo.summary}</strong>
          </div>
          <div>{statusInfo.quota_info}</div>
          {statusInfo.models.length > 0 && (
            <label style={{ display: "flex", flexDirection: "column", gap: 4, marginTop: 2 }}>
              <span>Chọn model từ danh sách tài khoản của bạn ({statusInfo.models.length}):</span>
              <select
                className="input-field"
                value={currentModel}
                onChange={(e) => {
                  const next = {
                    ...draft,
                    models: { ...draft.models, [draft.provider]: e.target.value },
                  };
                  setDraft(next);
                  saveAiConfig(next);
                }}
              >
                {statusInfo.models.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}
    </div>
  );
}
