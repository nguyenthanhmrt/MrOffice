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
    defaultModel: "gemini-3.5-flash-lite",
    keyPlaceholder: "AIzaSy...",
    supportsAudio: true,
    needsKey: true,
    hasFreeTier: true,
    freeNote: "Miễn phí trên Google AI Studio (aistudio.google.com) — mặc định gemini-3.5-flash-lite, hỗ trợ cả Giọng nói Tiếng Việt!",
    suggestedModels: [
      { id: "gemini-3.5-flash-lite", label: "gemini-3.5-flash-lite (Mặc định • Miễn phí • Mới nhất)", free: true },
      { id: "gemini-3.5-flash", label: "gemini-3.5-flash (Mới • Nhanh & thông minh)", free: true },
      { id: "gemini-3.5-pro", label: "gemini-3.5-pro (Mạnh cho văn bản dài)", free: true },
      { id: "gemini-4-neon", label: "gemini-4-neon (Gemini 4 Neon)", free: true },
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
      { id: "meta-llama/llama-4-scout-17b-16e-instruct", label: "Llama 4 Scout 17B (Mới • Miễn phí)", free: true },
      { id: "qwen-qwq-32b", label: "Qwen QwQ 32B (Miễn phí • Lập luận tốt)", free: true },
      { id: "llama-3.1-8b-instant", label: "llama-3.1-8b-instant (Miễn phí • Tức thì)", free: true },
    ],
  },
  openrouter: {
    id: "openrouter",
    label: "OpenRouter (Nhiều Model :free)",
    baseUrl: "https://openrouter.ai/api/v1",
    defaultModel: "deepseek/deepseek-chat-v3-0324:free",
    keyPlaceholder: "sk-or-v1-...",
    supportsAudio: false,
    needsKey: true,
    hasFreeTier: true,
    freeNote: "Miễn phí các model đuôi ':free' tại openrouter.ai — bấm 'Cập nhật Model từ API' để lấy đủ danh sách mới nhất.",
    suggestedModels: [
      { id: "deepseek/deepseek-chat-v3-0324:free", label: "DeepSeek V3 (:free • Viết tiếng Việt tốt)", free: true },
      { id: "deepseek/deepseek-r1:free", label: "DeepSeek R1 (:free • Lập luận sâu)", free: true },
      { id: "google/gemini-2.5-pro-exp-03-25:free", label: "Gemini 2.5 Pro Exp (:free)", free: true },
      { id: "meta-llama/llama-3.3-70b-instruct:free", label: "Llama 3.3 70B (:free)", free: true },
    ],
  },
  ollama: {
    id: "ollama",
    label: "Ollama (Miễn phí 100% Offline)",
    baseUrl: "http://localhost:11434/v1",
    defaultModel: "qwen3:8b",
    keyPlaceholder: "(Không cần API Key)",
    supportsAudio: false,
    needsKey: false,
    hasFreeTier: true,
    freeNote: "Chạy ngay trên máy tính cá nhân, không cần mạng, không giới hạn hạn mức.",
    suggestedModels: [
      { id: "qwen3:8b", label: "qwen3:8b (Mới • Miễn phí • Tiếng Việt xuất sắc)", free: true },
      { id: "gemma3:4b", label: "gemma3:4b (Mới • Miễn phí • Nhẹ)", free: true },
      { id: "qwen2.5:7b", label: "qwen2.5:7b (Miễn phí • Ổn định)", free: true },
      { id: "llama3.2", label: "llama3.2 (Miễn phí)", free: true },
    ],
  },
  claude: {
    id: "claude",
    label: "Anthropic Claude",
    baseUrl: "https://api.anthropic.com/v1",
    defaultModel: "claude-sonnet-4-5-20250929",
    keyPlaceholder: "sk-ant-api03-...",
    supportsAudio: false,
    needsKey: true,
    hasFreeTier: false,
    freeNote: "Tính phí theo credit tại console.anthropic.com — bấm 'Cập nhật Model từ API' để tải danh sách model mới nhất.",
    suggestedModels: [
      { id: "claude-sonnet-4-5-20250929", label: "Claude Sonnet 4.5 (Mới nhất • Viết văn xuất sắc)", free: false },
      { id: "claude-opus-4-1-20250805", label: "Claude Opus 4.1 (Cao cấp nhất)", free: false },
      { id: "claude-sonnet-4-20250514", label: "Claude Sonnet 4", free: false },
      { id: "claude-3-5-haiku-20241022", label: "Claude 3.5 Haiku (Nhanh, tiết kiệm)", free: false },
    ],
  },
  openai: {
    id: "openai",
    label: "OpenAI (ChatGPT / Whisper)",
    baseUrl: "https://api.openai.com/v1",
    defaultModel: "gpt-4.1-mini",
    keyPlaceholder: "sk-proj-...",
    supportsAudio: true,
    needsKey: true,
    hasFreeTier: false,
    freeNote: "Tính phí theo token tại platform.openai.com (hỗ trợ Whisper giọng nói).",
    suggestedModels: [
      { id: "gpt-4.1-mini", label: "gpt-4.1-mini (Mới • Nhanh, thông minh, tiết kiệm)", free: false },
      { id: "gpt-4.1", label: "gpt-4.1 (Mới • Mạnh mẽ)", free: false },
      { id: "o4-mini", label: "o4-mini (Mới • Lập luận sâu)", free: false },
      { id: "gpt-4o-mini", label: "gpt-4o-mini (Tiết kiệm)", free: false },
    ],
  },
  kira: {
    id: "kira",
    label: "Kira AI",
    baseUrl: "https://kiraai.vn/api/v1",
    defaultModel: "gpt-4.1-mini",
    keyPlaceholder: "kira-...",
    supportsAudio: false,
    needsKey: true,
    hasFreeTier: false,
    freeNote: "Dùng API Key từ kiraai.vn — bấm 'Cập nhật Model từ API' để đồng bộ model mới nhất từ Kira.",
    suggestedModels: [
      { id: "gpt-4.1-mini", label: "gpt-4.1-mini", free: false },
      { id: "claude-sonnet-4-5-20250929", label: "claude-sonnet-4-5", free: false },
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
    freeNote: "Nhập Base URL bất kỳ chuẩn OpenAI /v1 rồi bấm 'Cập nhật Model từ API'.",
    suggestedModels: [],
  },
};

export interface UnifiedAiConfig {
  provider: AiProviderId;
  keys: Partial<Record<AiProviderId, string>>;
  models: Partial<Record<AiProviderId, string>>;
  fetchedModels: Partial<Record<AiProviderId, string[]>>;
  customBaseUrl: string;
}

const STORAGE_KEY = "doc_studio_ai_config_v2";

export function loadAiConfig(): UnifiedAiConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const models: Partial<Record<AiProviderId, string>> = parsed.models || {};
      // Auto-migrate deprecated Gemini 2.x model IDs to gemini-3.5-flash-lite
      if (
        models.gemini === "gemini-2.5-flash" ||
        models.gemini === "gemini-2.0-flash" ||
        models.gemini === "gemini-1.5-flash"
      ) {
        models.gemini = "gemini-3.5-flash-lite";
      }
      return {
        provider: parsed.provider || "gemini",
        keys: parsed.keys || {},
        models,
        fetchedModels: parsed.fetchedModels || {},
        customBaseUrl: parsed.customBaseUrl || "",
      };
    }
  } catch {}
  return {
    provider: "gemini",
    keys: {},
    models: {},
    fetchedModels: {},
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
