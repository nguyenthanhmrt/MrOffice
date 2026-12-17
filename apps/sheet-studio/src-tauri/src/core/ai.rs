use serde::{Deserialize, Serialize};
use serde_json::json;
use std::time::Duration;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AiRequest {
    #[serde(default)]
    pub provider: String,
    pub base_url: String,
    pub api_key: String,
    pub model: String,
    pub system_prompt: String,
    pub user_prompt: String,
}

fn is_gemini_native(req: &AiRequest) -> bool {
    let p = req.provider.trim().to_lowercase();
    let u = req.base_url.trim().to_lowercase();
    (p == "gemini" || u.contains("generativelanguage.googleapis.com")) && !u.contains("/openai")
}

fn is_claude(req: &AiRequest) -> bool {
    let p = req.provider.trim().to_lowercase();
    let u = req.base_url.trim().to_lowercase();
    p == "claude" || u.contains("api.anthropic.com")
}

pub fn call_ai_chat(req: &AiRequest) -> Result<String, String> {
    let trimmed = req.base_url.trim().trim_end_matches('/');
    if trimmed.is_empty() || !(trimmed.starts_with("http://") || trimmed.starts_with("https://")) {
        return Err("Base URL không hợp lệ (cần http:// hoặc https://).".to_string());
    }
    let agent = ureq::AgentBuilder::new()
        .timeout(Duration::from_secs(60))
        .build();

    if is_gemini_native(req) {
        if req.api_key.trim().is_empty() {
            return Err("Vui lòng nhập Gemini API Key.".to_string());
        }
        let model = req.model.trim().trim_start_matches("models/");
        let url = format!(
            "{}/models/{}:generateContent?key={}",
            trimmed,
            model,
            req.api_key.trim()
        );
        let payload = json!({
            "system_instruction": {
                "parts": [{ "text": req.system_prompt }]
            },
            "contents": [{
                "role": "user",
                "parts": [{ "text": req.user_prompt }]
            }],
            "generationConfig": { "temperature": 0.2 }
        });
        return match agent
            .post(&url)
            .set("Content-Type", "application/json")
            .send_json(payload)
        {
            Ok(resp) => {
                let body: serde_json::Value =
                    resp.into_json().map_err(|e| format!("Lỗi JSON Gemini: {}", e))?;
                body.get("candidates")
                    .and_then(|c| c.get(0))
                    .and_then(|c| c.get("content"))
                    .and_then(|c| c.get("parts"))
                    .and_then(|p| p.get(0))
                    .and_then(|t| t.get("text"))
                    .and_then(|s| s.as_str())
                    .map(|s| s.trim().to_string())
                    .ok_or_else(|| "Không đọc được phản hồi từ Gemini.".to_string())
            }
            Err(ureq::Error::Status(code, resp)) => Err(format!(
                "Gemini API lỗi HTTP {}: {}",
                code,
                resp.into_string().unwrap_or_default()
            )),
            Err(ureq::Error::Transport(e)) => Err(format!("Không kết nối được Gemini: {}", e)),
        };
    }

    if is_claude(req) {
        if req.api_key.trim().is_empty() {
            return Err("Vui lòng nhập Claude API Key.".to_string());
        }
        let url = if trimmed.ends_with("/messages") {
            trimmed.to_string()
        } else {
            format!("{}/messages", trimmed)
        };
        let payload = json!({
            "model": req.model.trim(),
            "max_tokens": 2048,
            "system": req.system_prompt,
            "messages": [{ "role": "user", "content": req.user_prompt }],
            "temperature": 0.2
        });
        return match agent
            .post(&url)
            .set("Content-Type", "application/json")
            .set("x-api-key", req.api_key.trim())
            .set("anthropic-version", "2023-06-01")
            .send_json(payload)
        {
            Ok(resp) => {
                let body: serde_json::Value =
                    resp.into_json().map_err(|e| format!("Lỗi JSON Claude: {}", e))?;
                body.get("content")
                    .and_then(|c| c.get(0))
                    .and_then(|b| b.get("text"))
                    .and_then(|s| s.as_str())
                    .map(|s| s.trim().to_string())
                    .ok_or_else(|| "Không đọc được phản hồi từ Claude.".to_string())
            }
            Err(ureq::Error::Status(code, resp)) => Err(format!(
                "Claude API lỗi HTTP {}: {}",
                code,
                resp.into_string().unwrap_or_default()
            )),
            Err(ureq::Error::Transport(e)) => Err(format!("Không kết nối được Claude: {}", e)),
        };
    }

    let url = if trimmed.ends_with("/chat/completions") {
        trimmed.to_string()
    } else {
        format!("{}/chat/completions", trimmed)
    };
    let payload = json!({
        "model": req.model.trim(),
        "messages": [
            { "role": "system", "content": req.system_prompt },
            { "role": "user", "content": req.user_prompt }
        ],
        "temperature": 0.2
    });
    let mut r = agent.post(&url).set("Content-Type", "application/json");
    if !req.api_key.trim().is_empty() {
        r = r.set("Authorization", &format!("Bearer {}", req.api_key.trim()));
    }
    match r.send_json(payload) {
        Ok(resp) => {
            let body: serde_json::Value =
                resp.into_json().map_err(|e| format!("Lỗi JSON: {}", e))?;
            body.get("choices")
                .and_then(|c| c.get(0))
                .and_then(|f| f.get("message"))
                .and_then(|m| m.get("content"))
                .and_then(|t| t.as_str())
                .map(|s| s.trim().to_string())
                .ok_or_else(|| "Không đọc được nội dung phản hồi AI.".to_string())
        }
        Err(ureq::Error::Status(code, resp)) => Err(format!(
            "AI lỗi HTTP {}: {}",
            code,
            resp.into_string().unwrap_or_default()
        )),
        Err(ureq::Error::Transport(e)) => Err(format!("Không kết nối được AI: {}", e)),
    }
}
