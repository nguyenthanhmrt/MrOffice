export type AiProviderId =
  | "gemini"
  | "groq"
  | "openrouter"
  | "ollama"
  | "claude"
  | "openai"
  | "kira"
  | "custom";

export interface ModelSuggestion {
  id: string;
  label: string;
  free: boolean;
}

export interface ProviderPreset {
  id: AiProviderId;
  label: string;
  baseUrl: string;
  defaultModel: string;
  keyPlaceholder: string;
  supportsAudio: boolean;
  needsKey: boolean;
  hasFreeTier: boolean;
  freeNote: string;
  suggestedModels: ModelSuggestion[];
}

export const AI_PROVIDERS: Record<AiProviderId, ProviderPreset> = {
  gemini: {
    id: "gemini",
    label: "Google Gemini (Có gói Miễn phí)",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta",
    defaultModel: "gemini-2.5-flash",
    keyPlaceholder: "AIzaSy...",
    supportsAudio: true,
    needsKey: true,
    hasFreeTier: true,
    freeNote: "Miễn phí trên Google AI Studio (aistudio.google.com) — hỗ trợ cả Giọng nói Tiếng Việt!",
    suggestedModels: [
      { id: "gemini-2.5-flash", label: "gemini-2.5-flash (Miễn phí • Khuyên dùng)", free: true },
      { id: "gemini-2.0-flash", label: "gemini-2.0-flash (Miễn phí • Siêu nhanh)", free: true },
      { id: "gemini-2.5-pro", label: "gemini-2.5-pro (Miễn phí giới hạn • Thông minh)", free: true },
    ],
  },
  groq: {
    id: "groq",
    label: "Groq (Miễn phí • Siêu nhanh)",
    baseUrl: "https://api.groq.com/openai/v1",
    defaultModel: "llama-3.3-70b-versatile",
    keyPlaceholder: "gsk_...",
    supportsAudio: true,
    needsKey: true,
    hasFreeTier: true,
    freeNote: "Miễn phí tại console.groq.com — tốc độ cực nhanh + hỗ trợ Whisper giọng nói!",
    suggestedModels: [
      { id: "llama-3.3-70b-versatile", label: "llama-3.3-70b-versatile (Miễn phí • Rất mạnh)", free: true },
      { id: "llama-3.1-8b-instant", label: "llama-3.1-8b-instant (Miễn phí • Tức thì)", free: true },
      { id: "gemma2-9b-it", label: "gemma2-9b-it (Miễn phí)", free: true },
    ],
  },
  openrouter: {
    id: "openrouter",
    label: "OpenRouter (Nhiều Model :free)",
    baseUrl: "https://openrouter.ai/api/v1",
    defaultModel: "google/gemini-2.0-flash-exp:free",
    keyPlaceholder: "sk-or-v1-...",
    supportsAudio: false,
    needsKey: true,
    hasFreeTier: true,
    freeNote: "Miễn phí các model đuôi ':free' tại openrouter.ai.",
    suggestedModels: [
      { id: "google/gemini-2.0-flash-exp:free", label: "Gemini 2.0 Flash (:free)", free: true },
      { id: "meta-llama/llama-3.3-70b-instruct:free", label: "Llama 3.3 70B (:free)", free: true },
      { id: "deepseek/deepseek-chat-v3-0324:free", label: "DeepSeek V3 (:free)", free: true },
    ],
  },
  ollama: {
    id: "ollama",
    label: "Ollama (Miễn phí 100% Offline)",
    baseUrl: "http://localhost:11434/v1",
    defaultModel: "qwen2.5:7b",
    keyPlaceholder: "(Không cần API Key)",
    supportsAudio: false,
    needsKey: false,
    hasFreeTier: true,
    freeNote: "Chạy ngay trên máy tính cá nhân, không cần mạng, không giới hạn hạn mức.",
    suggestedModels: [
      { id: "qwen2.5:7b", label: "qwen2.5:7b (Miễn phí • Tiếng Việt tốt)", free: true },
      { id: "gemma3:4b", label: "gemma3:4b (Miễn phí • Nhẹ)", free: true },
      { id: "llama3.2", label: "llama3.2 (Miễn phí)", free: true },
    ],
  },
  claude: {
    id: "claude",
    label: "Anthropic Claude",
    baseUrl: "https://api.anthropic.com/v1",
    defaultModel: "claude-sonnet-4-20250514",
    keyPlaceholder: "sk-ant-api03-...",
    supportsAudio: false,
    needsKey: true,
    hasFreeTier: false,
    freeNote: "Tính phí theo credit tại console.anthropic.com.",
    suggestedModels: [
      { id: "claude-sonnet-4-20250514", label: "Claude Sonnet 4 (Viết văn rất hay)", free: false },
      { id: "claude-3-5-haiku-20241022", label: "Claude 3.5 Haiku (Nhanh, tiết kiệm)", free: false },
    ],
  },
  openai: {
    id: "openai",
    label: "OpenAI (ChatGPT / Whisper)",
    baseUrl: "https://api.openai.com/v1",
    defaultModel: "gpt-4o-mini",
    keyPlaceholder: "sk-proj-...",
    supportsAudio: true,
    needsKey: true,
    hasFreeTier: false,
    freeNote: "Tính phí theo token tại platform.openai.com (hỗ trợ Whisper giọng nói).",
    suggestedModels: [
      { id: "gpt-4o-mini", label: "gpt-4o-mini (Nhanh, rẻ)", free: false },
      { id: "gpt-4o", label: "gpt-4o (Mạnh)", free: false },
    ],
  },
  kira: {
    id: "kira",
    label: "Kira AI",
    baseUrl: "https://kiraai.vn/api/v1",
    defaultModel: "gpt-4o-mini",
    keyPlaceholder: "kira-...",
    supportsAudio: false,
    needsKey: true,
    hasFreeTier: false,
    freeNote: "Dùng API Key từ kiraai.vn.",
    suggestedModels: [
      { id: "gpt-4o-mini", label: "gpt-4o-mini", free: false },
    ],
  },
  custom: {
    id: "custom",
    label: "Tùy chỉnh (OpenAI-compatible)",
    baseUrl: "",
    defaultModel: "",
    keyPlaceholder: "sk-...",
    supportsAudio: false,
    needsKey: false,
    hasFreeTier: false,
    freeNote: "Nhập Base URL bất kỳ chuẩn OpenAI /v1.",
    suggestedModels: [],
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
