use serde::{Deserialize, Serialize};
use serde_json::json;
use std::time::Duration;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AiRequest {
    pub base_url: String,
    pub api_key: String,
    pub model: String,
    pub system_prompt: String,
    pub user_prompt: String,
}

pub fn call_ai_chat(req: &AiRequest) -> Result<String, String> {
    let trimmed = req.base_url.trim().trim_end_matches('/');
    if trimmed.is_empty() || !(trimmed.starts_with("http://") || trimmed.starts_with("https://")) {
        return Err("Base URL không hợp lệ (cần http:// hoặc https://).".to_string());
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
    let agent = ureq::AgentBuilder::new().timeout(Duration::from_secs(60)).build();
    let mut r = agent.post(&url).set("Content-Type", "application/json");
    if !req.api_key.trim().is_empty() {
        r = r.set("Authorization", &format!("Bearer {}", req.api_key.trim()));
    }
    match r.send_json(payload) {
        Ok(resp) => {
            let body: serde_json::Value = resp.into_json().map_err(|e| format!("Lỗi JSON: {}", e))?;
            body.get("choices")
                .and_then(|c| c.get(0))
                .and_then(|f| f.get("message"))
                .and_then(|m| m.get("content"))
                .and_then(|t| t.as_str())
                .map(|s| s.trim().to_string())
                .ok_or_else(|| "Không đọc được nội dung phản hồi AI.".to_string())
        }
        Err(ureq::Error::Status(code, resp)) => {
            Err(format!("AI lỗi HTTP {}: {}", code, resp.into_string().unwrap_or_default()))
        }
        Err(ureq::Error::Transport(e)) => Err(format!("Không kết nối được AI: {}", e)),
    }
}
