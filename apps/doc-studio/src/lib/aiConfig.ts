export type AiProviderId =
  | "gemini"
  | "claude"
  | "openai"
  | "groq"
  | "kira"
  | "ollama"
  | "custom";

export interface ProviderPreset {
  id: AiProviderId;
  label: string;
  baseUrl: string;
  defaultModel: string;
  keyPlaceholder: string;
  supportsAudio: boolean;
  needsKey: boolean;
}

export const AI_PROVIDERS: Record<AiProviderId, ProviderPreset> = {
  gemini: {
    id: "gemini",
    label: "Google Gemini",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta",
    defaultModel: "gemini-2.5-flash",
    keyPlaceholder: "AIzaSy...",
    supportsAudio: true,
    needsKey: true,
  },
  claude: {
    id: "claude",
    label: "Anthropic Claude",
    baseUrl: "https://api.anthropic.com/v1",
    defaultModel: "claude-sonnet-4-20250514",
    keyPlaceholder: "sk-ant-api03-...",
    supportsAudio: false,
    needsKey: true,
  },
  openai: {
    id: "openai",
    label: "OpenAI (ChatGPT)",
    baseUrl: "https://api.openai.com/v1",
    defaultModel: "gpt-4o-mini",
    keyPlaceholder: "sk-proj-...",
    supportsAudio: true,
    needsKey: true,
  },
  groq: {
    id: "groq",
    label: "Groq (Siêu nhanh + Whisper)",
    baseUrl: "https://api.groq.com/openai/v1",
    defaultModel: "llama-3.3-70b-versatile",
    keyPlaceholder: "gsk_...",
    supportsAudio: true,
    needsKey: true,
  },
  kira: {
    id: "kira",
    label: "Kira AI",
    baseUrl: "https://kiraai.vn/api/v1",
    defaultModel: "gpt-4o-mini",
    keyPlaceholder: "kira-...",
    supportsAudio: false,
    needsKey: true,
  },
  ollama: {
    id: "ollama",
    label: "Ollama (Chạy offline trên máy)",
    baseUrl: "http://localhost:11434/v1",
    defaultModel: "qwen2.5:7b",
    keyPlaceholder: "(Không cần API Key)",
    supportsAudio: false,
    needsKey: false,
  },
  custom: {
    id: "custom",
    label: "Tùy chỉnh (OpenAI-compatible)",
    baseUrl: "",
    defaultModel: "",
    keyPlaceholder: "sk-...",
    supportsAudio: false,
    needsKey: false,
  },
};

export interface UnifiedAiConfig {
  provider: AiProviderId;
  keys: Partial<Record<AiProviderId, string>>;
  models: Partial<Record<AiProviderId, string>>;
  customBaseUrl: string;
}

const STORAGE_KEY = "doc_studio_ai_config_v2";

export function loadAiConfig(): UnifiedAiConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        provider: parsed.provider || "gemini",
        keys: parsed.keys || {},
        models: parsed.models || {},
        customBaseUrl: parsed.customBaseUrl || "",
      };
    }
  } catch {}
  return {
    provider: "gemini",
    keys: {},
    models: {},
    customBaseUrl: "",
  };
}

export function saveAiConfig(cfg: UnifiedAiConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
    window.dispatchEvent(new Event("doc-studio-ai-config-changed"));
  } catch {}
}

export function getActiveAiCredentials(cfg: UnifiedAiConfig): {
  provider: AiProviderId;
  baseUrl: string;
  model: string;
  apiKey: string;
} {
  const preset = AI_PROVIDERS[cfg.provider] ?? AI_PROVIDERS.gemini;
  return {
    provider: preset.id,
    baseUrl: preset.id === "custom" ? cfg.customBaseUrl : preset.baseUrl,
    model: cfg.models[preset.id]?.trim() || preset.defaultModel,
    apiKey: cfg.keys[preset.id]?.trim() || "",
  };
}

/** Pick best available audio-capable provider (Gemini, Groq, or OpenAI) that has an API key */
export function getAudioAiCredentials(cfg: UnifiedAiConfig): {
  provider: AiProviderId;
  baseUrl: string;
  model: string;
  apiKey: string;
} | null {
  const order: AiProviderId[] = [cfg.provider, "gemini", "groq", "openai"];
  for (const id of order) {
    const preset = AI_PROVIDERS[id];
    const key = cfg.keys[id]?.trim();
    if (preset?.supportsAudio && key) {
      return {
        provider: id,
        baseUrl: preset.baseUrl,
        model: cfg.models[id]?.trim() || preset.defaultModel,
        apiKey: key,
      };
    }
  }
  return null;
}
