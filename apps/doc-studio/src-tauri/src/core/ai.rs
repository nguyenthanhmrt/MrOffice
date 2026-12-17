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

pub fn build_chat_endpoint(base_url: &str) -> Result<String, String> {
    let trimmed = base_url.trim().trim_end_matches('/');
    if trimmed.is_empty() {
        return Err("Vui lòng cấu hình địa chỉ API (Base URL) trong bảng Trợ lý AI.".to_string());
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

pub fn call_ai_chat(req: &AiRequest) -> Result<String, String> {
    let url = build_chat_endpoint(&req.base_url)?;
    if req.model.trim().is_empty() {
        return Err("Vui lòng nhập tên model AI (ví dụ: gpt-4o-mini, gemini-2.5-flash, llama3.2).".to_string());
    }

    let payload = json!({
        "model": req.model.trim(),
        "messages": [
            { "role": "system", "content": req.system_prompt },
            { "role": "user", "content": req.user_prompt }
        ],
        "temperature": 0.4
    });

    let agent = ureq::AgentBuilder::new()
        .timeout(Duration::from_secs(60))
        .build();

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
            Err(format!("API AI lỗi HTTP {}: {}", code, text.chars().take(300).collect::<String>()))
        }
        Err(ureq::Error::Transport(e)) => Err(format!(
            "Không kết nối được tới máy chủ AI ({}): {}",
            url, e
        )),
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
    fn test_parse_chat_response() {
        let ok_json = json!({
            "choices": [{ "message": { "content": "  Xin chào từ AI!  " } }]
        });
        assert_eq!(parse_chat_response(&ok_json).unwrap(), "Xin chào từ AI!");

        let err_json = json!({
            "error": { "message": "Invalid API key" }
        });
        assert!(parse_chat_response(&err_json).unwrap_err().contains("Invalid API key"));
    }
}
