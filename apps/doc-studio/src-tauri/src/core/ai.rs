use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use serde::{Deserialize, Serialize};
use serde_json::json;
use std::time::Duration;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AiRequest {
    #[serde(default)]
    pub provider: String, // "gemini" | "claude" | "openai" | "groq" | "kira" | "ollama" | "custom"
    pub base_url: String,
    pub api_key: String,
    pub model: String,
    pub system_prompt: String,
    pub user_prompt: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AudioTranscribeRequest {
    pub provider: String, // "gemini" | "openai" | "groq" | "custom"
    pub base_url: String,
    pub api_key: String,
    pub model: String,
    pub audio_base64: String,
    pub mime_type: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AiStatusRequest {
    pub provider: String,
    pub base_url: String,
    pub api_key: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AiStatusInfo {
    pub ok: bool,
    pub summary: String,
    pub quota_info: String,
    pub models: Vec<String>,
}

pub fn build_chat_endpoint(base_url: &str) -> Result<String, String> {
    let trimmed = base_url.trim().trim_end_matches('/');
    if trimmed.is_empty() {
        return Err("Vui lòng cấu hình địa chỉ API (Base URL) trong phần Cài đặt AI.".to_string());
    }
    if !(trimmed.starts_with("http://") || trimmed.starts_with("https://")) {
        return Err("Base URL phải bắt đầu bằng http:// hoặc https://.".to_string());
    }
    if trimmed.ends_with("/chat/completions") {
        Ok(trimmed.to_string())
    } else {
        Ok(format!("{}/chat/completions", trimmed))
    }
}

pub fn parse_chat_response(body: &serde_json::Value) -> Result<String, String> {
    if let Some(content) = body
        .get("choices")
        .and_then(|c| c.get(0))
        .and_then(|first| first.get("message"))
        .and_then(|m| m.get("content"))
        .and_then(|t| t.as_str())
    {
        return Ok(content.trim().to_string());
    }
    if let Some(err_msg) = body
        .get("error")
        .and_then(|e| e.get("message"))
        .and_then(|m| m.as_str())
    {
        return Err(format!("API AI trả về lỗi: {}", err_msg));
    }
    Err("Không đọc được nội dung phản hồi từ API AI.".to_string())
}

pub fn parse_claude_response(body: &serde_json::Value) -> Result<String, String> {
    if let Some(arr) = body.get("content").and_then(|c| c.as_array()) {
        let joined: String = arr
            .iter()
            .filter_map(|item| item.get("text").and_then(|t| t.as_str()))
            .collect::<Vec<_>>()
            .join("\n");
        if !joined.trim().is_empty() {
            return Ok(joined.trim().to_string());
        }
    }
    if let Some(err_msg) = body
        .get("error")
        .and_then(|e| e.get("message"))
        .and_then(|m| m.as_str())
    {
        return Err(format!("Claude API lỗi: {}", err_msg));
    }
    Err("Không đọc được phản hồi từ Claude API.".to_string())
}

pub fn parse_gemini_response(body: &serde_json::Value) -> Result<String, String> {
    if let Some(text) = body
        .get("candidates")
        .and_then(|c| c.get(0))
        .and_then(|first| first.get("content"))
        .and_then(|c| c.get("parts"))
        .and_then(|p| p.get(0))
        .and_then(|part| part.get("text"))
        .and_then(|t| t.as_str())
    {
        return Ok(text.trim().to_string());
    }
    if let Some(err_msg) = body
        .get("error")
        .and_then(|e| e.get("message"))
        .and_then(|m| m.as_str())
    {
        return Err(format!("Gemini API lỗi: {}", err_msg));
    }
    Err("Không đọc được phản hồi từ Gemini API.".to_string())
}

pub fn call_ai_chat(req: &AiRequest) -> Result<String, String> {
    let provider = req.provider.trim().to_lowercase();
    let agent = ureq::AgentBuilder::new()
        .timeout(Duration::from_secs(60))
        .build();

    // 1. Native Anthropic Claude Messages API
    if provider == "claude" || req.base_url.contains("anthropic.com") {
        if req.api_key.trim().is_empty() {
            return Err("Vui lòng nhập Claude API Key (sk-ant-...) trong phần Cài đặt AI.".to_string());
        }
        let base = if req.base_url.trim().is_empty() {
            "https://api.anthropic.com/v1"
        } else {
            req.base_url.trim().trim_end_matches('/')
        };
        let url = if base.ends_with("/messages") {
            base.to_string()
        } else {
            format!("{}/messages", base)
        };
        let model = if req.model.trim().is_empty() {
            "claude-sonnet-4-5-20250929"
        } else {
            req.model.trim()
        };
        let payload = json!({
            "model": model,
            "max_tokens": 2048,
            "system": req.system_prompt,
            "messages": [
                { "role": "user", "content": req.user_prompt }
            ]
        });
        return match agent
            .post(&url)
            .set("Content-Type", "application/json")
            .set("x-api-key", req.api_key.trim())
            .set("anthropic-version", "2023-06-01")
            .send_json(payload)
        {
            Ok(resp) => {
                let body: serde_json::Value = resp
                    .into_json()
                    .map_err(|e| format!("Lỗi đọc JSON Claude: {}", e))?;
                parse_claude_response(&body)
            }
            Err(ureq::Error::Status(code, resp)) => {
                let text = resp.into_string().unwrap_or_default();
                Err(format!(
                    "Claude API lỗi HTTP {}: {}",
                    code,
                    text.chars().take(300).collect::<String>()
                ))
            }
            Err(ureq::Error::Transport(e)) => {
                Err(format!("Không kết nối được Claude API: {}", e))
            }
        };
    }

    // 2. Native Google Gemini generateContent API
    if provider == "gemini" {
        if req.api_key.trim().is_empty() {
            return Err("Vui lòng nhập Gemini API Key (AIza...) trong phần Cài đặt AI.".to_string());
        }
        let model = if req.model.trim().is_empty() {
            "gemini-3.5-flash-lite"
        } else {
            req.model.trim()
        };
        let url = format!(
            "https://generativelanguage.googleapis.com/v1beta/models/{}:generateContent?key={}",
            model,
            req.api_key.trim()
        );
        let payload = json!({
            "system_instruction": { "parts": [{ "text": req.system_prompt }] },
            "contents": [{ "role": "user", "parts": [{ "text": req.user_prompt }] }],
            "generationConfig": { "temperature": 0.4 }
        });
        return match agent
            .post(&url)
            .set("Content-Type", "application/json")
            .send_json(payload)
        {
            Ok(resp) => {
                let body: serde_json::Value = resp
                    .into_json()
                    .map_err(|e| format!("Lỗi đọc JSON Gemini: {}", e))?;
                parse_gemini_response(&body)
            }
            Err(ureq::Error::Status(code, resp)) => {
                let text = resp.into_string().unwrap_or_default();
                Err(format!(
                    "Gemini API lỗi HTTP {}: {}",
                    code,
                    text.chars().take(300).collect::<String>()
                ))
            }
            Err(ureq::Error::Transport(e)) => {
                Err(format!("Không kết nối được Gemini API: {}", e))
            }
        };
    }

    // 3. OpenAI-compatible (OpenAI, Groq, Kira AI, Ollama, Custom)
    let url = build_chat_endpoint(&req.base_url)?;
    if req.model.trim().is_empty() {
        return Err("Vui lòng nhập tên model AI (ví dụ: gpt-4o-mini, llama-3.3-70b-versatile, qwen2.5:7b).".to_string());
    }
    let payload = json!({
        "model": req.model.trim(),
        "messages": [
            { "role": "system", "content": req.system_prompt },
            { "role": "user", "content": req.user_prompt }
        ],
        "temperature": 0.4
    });

    let mut request = agent.post(&url).set("Content-Type", "application/json");
    if !req.api_key.trim().is_empty() {
        request = request.set("Authorization", &format!("Bearer {}", req.api_key.trim()));
    }

    match request.send_json(payload) {
        Ok(resp) => {
            let body: serde_json::Value = resp
                .into_json()
                .map_err(|e| format!("Lỗi đọc JSON phản hồi AI: {}", e))?;
            parse_chat_response(&body)
        }
        Err(ureq::Error::Status(code, resp)) => {
            let text = resp.into_string().unwrap_or_default();
            Err(format!(
                "API AI lỗi HTTP {}: {}",
                code,
                text.chars().take(300).collect::<String>()
            ))
        }
        Err(ureq::Error::Transport(e)) => Err(format!(
            "Không kết nối được tới máy chủ AI ({}): {}",
            url, e
        )),
    }
}

pub fn transcribe_audio(req: &AudioTranscribeRequest) -> Result<String, String> {
    if req.api_key.trim().is_empty() {
        return Err("Cần nhập API Key (Gemini, OpenAI hoặc Groq) trong Cài đặt AI để chuyển giọng nói thành văn bản.".to_string());
    }
    let provider = req.provider.trim().to_lowercase();
    let agent = ureq::AgentBuilder::new()
        .timeout(Duration::from_secs(90))
        .build();

    // Native Gemini audio transcription (best Vietnamese accuracy!)
    if provider == "gemini" {
        let model = if req.model.trim().is_empty() {
            "gemini-3.5-flash-lite"
        } else {
            req.model.trim()
        };
        let url = format!(
            "https://generativelanguage.googleapis.com/v1beta/models/{}:generateContent?key={}",
            model,
            req.api_key.trim()
        );
        let clean_mime = req.mime_type.split(';').next().unwrap_or("audio/webm").trim();
        let payload = json!({
            "contents": [{
                "parts": [
                    {
                        "text": "Chép chính xác lời nói tiếng Việt trong đoạn âm thanh này thành văn bản có dấu câu đầy đủ. Chỉ trả về đúng phần văn bản nghe được, không thêm bình luận hay giải thích."
                    },
                    {
                        "inline_data": {
                            "mime_type": clean_mime,
                            "data": req.audio_base64.trim()
                        }
                    }
                ]
            }]
        });
        return match agent
            .post(&url)
            .set("Content-Type", "application/json")
            .send_json(payload)
        {
            Ok(resp) => {
                let body: serde_json::Value = resp
                    .into_json()
                    .map_err(|e| format!("Lỗi đọc JSON Gemini Audio: {}", e))?;
                parse_gemini_response(&body)
            }
            Err(ureq::Error::Status(code, resp)) => {
                let text = resp.into_string().unwrap_or_default();
                Err(format!(
                    "Gemini nhận diện giọng nói lỗi HTTP {}: {}",
                    code,
                    text.chars().take(300).collect::<String>()
                ))
            }
            Err(ureq::Error::Transport(e)) => {
                Err(format!("Không kết nối được Gemini Audio: {}", e))
            }
        };
    }

    // OpenAI / Groq Whisper multipart/form-data
    let audio_bytes = BASE64
        .decode(req.audio_base64.trim())
        .map_err(|e| format!("Lỗi giải mã âm thanh base64: {}", e))?;
    let base = req.base_url.trim().trim_end_matches('/');
    let url = format!("{}/audio/transcriptions", base);
    let whisper_model = if provider == "groq" {
        "whisper-large-v3-turbo"
    } else {
        "whisper-1"
    };

    let boundary = "----DocStudioAudioBoundary7MA4YWxkTrZu0gW";
    let mut body: Vec<u8> = Vec::new();
    let push_field = |buf: &mut Vec<u8>, name: &str, value: &str| {
        buf.extend_from_slice(
            format!(
                "--{boundary}\r\nContent-Disposition: form-data; name=\"{name}\"\r\n\r\n{value}\r\n"
            )
            .as_bytes(),
        );
    };
    push_field(&mut body, "model", whisper_model);
    push_field(&mut body, "language", "vi");
    body.extend_from_slice(
        format!(
            "--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"voice.webm\"\r\nContent-Type: audio/webm\r\n\r\n"
        )
        .as_bytes(),
    );
    body.extend_from_slice(&audio_bytes);
    body.extend_from_slice(format!("\r\n--{boundary}--\r\n").as_bytes());

    match agent
        .post(&url)
        .set("Authorization", &format!("Bearer {}", req.api_key.trim()))
        .set(
            "Content-Type",
            &format!("multipart/form-data; boundary={boundary}"),
        )
        .send_bytes(&body)
    {
        Ok(resp) => {
            let val: serde_json::Value = resp
                .into_json()
                .map_err(|e| format!("Lỗi đọc JSON Whisper: {}", e))?;
            val.get("text")
                .and_then(|t| t.as_str())
                .map(|s| s.trim().to_string())
                .ok_or_else(|| "Không nhận được văn bản từ dịch vụ Whisper.".to_string())
        }
        Err(ureq::Error::Status(code, resp)) => {
            let text = resp.into_string().unwrap_or_default();
            Err(format!(
                "Whisper lỗi HTTP {}: {}",
                code,
                text.chars().take(300).collect::<String>()
            ))
        }
        Err(ureq::Error::Transport(e)) => Err(format!("Không kết nối được Whisper: {}", e)),
    }
}

pub fn check_ai_status(req: &AiStatusRequest) -> Result<AiStatusInfo, String> {
    let provider = req.provider.trim().to_lowercase();
    let agent = ureq::AgentBuilder::new()
        .timeout(Duration::from_secs(20))
        .build();

    // 1. Google Gemini: GET /v1beta/models?key=...
    if provider == "gemini" {
        if req.api_key.trim().is_empty() {
            return Err("Chưa nhập Google Gemini API Key (AIza...).".to_string());
        }
        let url = format!(
            "https://generativelanguage.googleapis.com/v1beta/models?key={}",
            req.api_key.trim()
        );
        return match agent.get(&url).call() {
            Ok(resp) => {
                let body: serde_json::Value = resp
                    .into_json()
                    .map_err(|e| format!("Lỗi đọc JSON Gemini: {}", e))?;
                let mut models: Vec<String> = body
                    .get("models")
                    .and_then(|m| m.as_array())
                    .map(|arr| {
                        arr.iter()
                            .filter_map(|item| {
                                let name = item.get("name").and_then(|n| n.as_str())?;
                                let methods = item
                                    .get("supportedGenerationMethods")
                                    .and_then(|m| m.as_array());
                                let can_gen = methods
                                    .map(|ms| {
                                        ms.iter().any(|x| x.as_str() == Some("generateContent"))
                                    })
                                    .unwrap_or(true);
                                if can_gen && (name.contains("gemini") || name.contains("neon")) {
                                    Some(name.trim_start_matches("models/").to_string())
                                } else {
                                    None
                                }
                            })
                            .collect()
                    })
                    .unwrap_or_default();
                models.sort_by(|a, b| b.cmp(a));
                models.truncate(60);
                Ok(AiStatusInfo {
                    ok: true,
                    summary: format!("Key Gemini hợp lệ • Tìm thấy {} model Gemini khả dụng.", models.len()),
                    quota_info: "Gói miễn phí Google AI Studio: khuyên dùng gemini-3.5-flash-lite (hỗ trợ cả viết bài & giọng nói Tiếng Việt).".to_string(),
                    models,
                })
            }
            Err(ureq::Error::Status(429, _)) => Ok(AiStatusInfo {
                ok: false,
                summary: "Key Gemini đúng nhưng hiện đang chạm giới hạn hạn mức (HTTP 429).".to_string(),
                quota_info: "Vui lòng chờ 1 phút hoặc đổi sang model nhẹ hơn như gemini-2.0-flash.".to_string(),
                models: vec![],
            }),
            Err(ureq::Error::Status(code, resp)) => {
                let txt = resp.into_string().unwrap_or_default();
                Err(format!("Gemini API Key không hợp lệ hoặc bị từ chối (HTTP {}): {}", code, txt.chars().take(200).collect::<String>()))
            }
            Err(ureq::Error::Transport(e)) => Err(format!("Không kết nối được Gemini: {}", e)),
        };
    }

    // 2. Anthropic Claude: GET /v1/models
    if provider == "claude" || req.base_url.contains("anthropic.com") {
        if req.api_key.trim().is_empty() {
            return Err("Chưa nhập Anthropic Claude API Key (sk-ant-...).".to_string());
        }
        let base = if req.base_url.trim().is_empty() {
            "https://api.anthropic.com/v1"
        } else {
            req.base_url.trim().trim_end_matches('/')
        };
        let url = format!("{}/models", base);
        return match agent
            .get(&url)
            .set("x-api-key", req.api_key.trim())
            .set("anthropic-version", "2023-06-01")
            .call()
        {
            Ok(resp) => {
                let rem_req = resp.header("anthropic-ratelimit-requests-remaining").map(|s| s.to_string());
                let rem_tok = resp.header("anthropic-ratelimit-tokens-remaining").map(|s| s.to_string());
                let body: serde_json::Value = resp.into_json().unwrap_or(json!({}));
                let models: Vec<String> = body
                    .get("data")
                    .and_then(|d| d.as_array())
                    .map(|arr| {
                        arr.iter()
                            .filter_map(|item| item.get("id").and_then(|n| n.as_str()))
                            .map(|s| s.to_string())
                            .take(20)
                            .collect()
                    })
                    .unwrap_or_default();
                let quota = match (rem_req, rem_tok) {
                    (Some(r), Some(t)) => format!("Hạn mức còn lại (phút): {} yêu cầu • {} token.", r, t),
                    (Some(r), None) => format!("Hạn mức còn lại (phút): {} yêu cầu.", r),
                    _ => "Claude API tính phí theo credit trong Anthropic Console (console.anthropic.com).".to_string(),
                };
                Ok(AiStatusInfo {
                    ok: true,
                    summary: format!("Key Claude hợp lệ • Tìm thấy {} model Claude.", models.len()),
                    quota_info: quota,
                    models,
                })
            }
            Err(ureq::Error::Status(429, _)) => Ok(AiStatusInfo {
                ok: false,
                summary: "Key Claude đúng nhưng đang chạm hạn mức / hết credit (HTTP 429).".to_string(),
                quota_info: "Kiểm tra số dư credit tại console.anthropic.com.".to_string(),
                models: vec![],
            }),
            Err(ureq::Error::Status(code, resp)) => {
                let txt = resp.into_string().unwrap_or_default();
                Err(format!("Claude API lỗi HTTP {}: {}", code, txt.chars().take(200).collect::<String>()))
            }
            Err(ureq::Error::Transport(e)) => Err(format!("Không kết nối được Claude: {}", e)),
        };
    }

    // 3. OpenAI-compatible (Groq, OpenRouter, OpenAI, Kira AI, Ollama, Custom): GET /models
    let base = req.base_url.trim().trim_end_matches('/');
    if base.is_empty() {
        return Err("Chưa cấu hình Base URL.".to_string());
    }
    let url = format!("{}/models", base);
    let mut r = agent.get(&url);
    if !req.api_key.trim().is_empty() {
        r = r.set("Authorization", &format!("Bearer {}", req.api_key.trim()));
    }
    match r.call() {
        Ok(resp) => {
            let rem_req = resp
                .header("x-ratelimit-remaining-requests")
                .map(|s| s.to_string());
            let lim_req = resp
                .header("x-ratelimit-limit-requests")
                .map(|s| s.to_string());
            let rem_tok = resp
                .header("x-ratelimit-remaining-tokens")
                .map(|s| s.to_string());

            let body: serde_json::Value = resp.into_json().unwrap_or(json!({}));
            let mut models: Vec<String> = body
                .get("data")
                .and_then(|d| d.as_array())
                .map(|arr| {
                    arr.iter()
                        .filter_map(|item| item.get("id").and_then(|n| n.as_str()))
                        .map(|s| s.to_string())
                        .collect()
                })
                .unwrap_or_default();
            if provider == "openrouter" {
                // Put :free models first, then newest descending
                models.sort_by(|a, b| {
                    let af = a.ends_with(":free");
                    let bf = b.ends_with(":free");
                    bf.cmp(&af).then_with(|| b.cmp(a))
                });
            } else {
                models.sort_by(|a, b| b.cmp(a));
            }
            models.truncate(80);

            let mut quota_parts = Vec::new();
            if let Some(r) = rem_req {
                if let Some(l) = lim_req {
                    quota_parts.push(format!("Yêu cầu còn: {}/{}", r, l));
                } else {
                    quota_parts.push(format!("Yêu cầu còn: {}", r));
                }
            }
            if let Some(t) = rem_tok {
                quota_parts.push(format!("Token còn: {}", t));
            }
            let quota_info = if !quota_parts.is_empty() {
                quota_parts.join(" • ")
            } else if provider == "ollama" {
                "Chạy offline 100% trên máy — Không giới hạn hạn mức & hoàn toàn miễn phí!".to_string()
            } else if provider == "groq" {
                "Groq có gói miễn phí giới hạn theo ngày (xem chi tiết tại console.groq.com).".to_string()
            } else if provider == "openrouter" {
                "OpenRouter hỗ trợ nhiều model miễn phí đuôi ':free'.".to_string()
            } else {
                "Kết nối API hợp lệ (nhà cung cấp không trả header hạn mức cho endpoint /models).".to_string()
            };

            Ok(AiStatusInfo {
                ok: true,
                summary: format!("Kết nối thành công • Tìm thấy {} model khả dụng.", models.len()),
                quota_info,
                models,
            })
        }
        Err(ureq::Error::Status(429, _)) => Ok(AiStatusInfo {
            ok: false,
            summary: "Tài khoản đang chạm giới hạn hạn mức (HTTP 429).".to_string(),
            quota_info: "Vui lòng chờ đặt lại hạn mức hoặc chuyển sang model miễn phí khác.".to_string(),
            models: vec![],
        }),
        Err(ureq::Error::Status(code, resp)) => {
            let txt = resp.into_string().unwrap_or_default();
            Err(format!("API lỗi HTTP {}: {}", code, txt.chars().take(200).collect::<String>()))
        }
        Err(ureq::Error::Transport(e)) => Err(format!("Không kết nối được tới {}: {}", url, e)),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_build_chat_endpoint() {
        assert_eq!(
            build_chat_endpoint("http://localhost:11434/v1/").unwrap(),
            "http://localhost:11434/v1/chat/completions"
        );
        assert_eq!(
            build_chat_endpoint("https://api.openai.com/v1/chat/completions").unwrap(),
            "https://api.openai.com/v1/chat/completions"
        );
        assert!(build_chat_endpoint("").is_err());
        assert!(build_chat_endpoint("ftp://bad").is_err());
    }

    #[test]
    fn test_parse_openai_claude_and_gemini_responses() {
        let openai_json = json!({
            "choices": [{ "message": { "content": "  Xin chào OpenAI!  " } }]
        });
        assert_eq!(parse_chat_response(&openai_json).unwrap(), "Xin chào OpenAI!");

        let claude_json = json!({
            "content": [{ "type": "text", "text": "  Xin chào Claude!  " }]
        });
        assert_eq!(parse_claude_response(&claude_json).unwrap(), "Xin chào Claude!");

        let gemini_json = json!({
            "candidates": [{ "content": { "parts": [{ "text": "  Xin chào Gemini!  " }] } }]
        });
        assert_eq!(parse_gemini_response(&gemini_json).unwrap(), "Xin chào Gemini!");
    }
}
