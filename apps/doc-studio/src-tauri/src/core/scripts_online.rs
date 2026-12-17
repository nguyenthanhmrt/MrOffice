use serde::{Deserialize, Serialize};
use std::io::Read;
use std::time::Duration;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OnlineScriptResult {
    pub id: String,
    pub name: String,
    pub description: String,
    pub author: String,
    pub stars: u64,
    pub html_url: String,
    pub raw_url: String,
}

/// Convert a regular GitHub blob URL into a raw.githubusercontent.com URL.
pub fn normalize_script_url(url: &str) -> Result<String, String> {
    let trimmed = url.trim();
    if !(trimmed.starts_with("https://") || trimmed.starts_with("http://")) {
        return Err("URL phải bắt đầu bằng https:// hoặc http://".to_string());
    }
    if trimmed.contains("github.com/") && trimmed.contains("/blob/") {
        let raw = trimmed
            .replace("https://github.com/", "https://raw.githubusercontent.com/")
            .replace("http://github.com/", "https://raw.githubusercontent.com/")
            .replace("/blob/", "/");
        return Ok(raw);
    }
    Ok(trimmed.to_string())
}

fn encode_query_component(s: &str) -> String {
    let mut out = String::with_capacity(s.len() * 2);
    for b in s.bytes() {
        match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(b as char);
            }
            b' ' => out.push('+'),
            _ => out.push_str(&format!("%{:02X}", b)),
        }
    }
    out
}

pub fn search_github_scripts(query: &str) -> Result<Vec<OnlineScriptResult>, String> {
    let q = query.trim();
    if q.is_empty() {
        return Err("Vui lòng nhập từ khóa tìm kiếm script.".to_string());
    }

    let agent = ureq::AgentBuilder::new()
        .timeout(Duration::from_secs(15))
        .user_agent("DocStudio-RustOffice/1.0")
        .build();

    let search_q = format!("{q} language:javascript");
    let url = format!(
        "https://api.github.com/search/repositories?q={}&sort=stars&per_page=10",
        encode_query_component(&search_q)
    );

    let resp = agent
        .get(&url)
        .set("Accept", "application/vnd.github+json")
        .call()
        .map_err(|e| format!("Không kết nối được GitHub ({e}). Kiểm tra kết nối mạng."))?;

    let body: serde_json::Value = resp
        .into_json()
        .map_err(|e| format!("Lỗi đọc JSON từ GitHub: {e}"))?;

    let items = body
        .get("items")
        .and_then(|v| v.as_array())
        .cloned()
        .unwrap_or_default();

    let mut results = Vec::new();
    for item in items {
        let full_name = item
            .get("full_name")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();
        let name = item
            .get("name")
            .and_then(|v| v.as_str())
            .unwrap_or(&full_name)
            .to_string();
        let description = item
            .get("description")
            .and_then(|v| v.as_str())
            .unwrap_or("Kho script JavaScript trên GitHub")
            .to_string();
        let author = item
            .get("owner")
            .and_then(|o| o.get("login"))
            .and_then(|v| v.as_str())
            .unwrap_or("github")
            .to_string();
        let stars = item
            .get("stargazers_count")
            .and_then(|v| v.as_u64())
            .unwrap_or(0);
        let html_url = item
            .get("html_url")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();
        let default_branch = item
            .get("default_branch")
            .and_then(|v| v.as_str())
            .unwrap_or("main");
        let raw_url = format!(
            "https://raw.githubusercontent.com/{full_name}/{default_branch}/index.js"
        );

        results.push(OnlineScriptResult {
            id: format!("gh-{full_name}"),
            name,
            description,
            author,
            stars,
            html_url,
            raw_url,
        });
    }

    Ok(results)
}

pub fn fetch_script_text(url: &str) -> Result<String, String> {
    let normalized = normalize_script_url(url)?;
    let agent = ureq::AgentBuilder::new()
        .timeout(Duration::from_secs(15))
        .user_agent("DocStudio-RustOffice/1.0")
        .build();

    let resp = agent
        .get(&normalized)
        .call()
        .map_err(|e| format!("Không tải được URL ({e})"))?;

    let mut buf = Vec::new();
    let max_bytes: u64 = 512 * 1024;
    resp.into_reader()
        .take(max_bytes + 1)
        .read_to_end(&mut buf)
        .map_err(|e| format!("Lỗi đọc nội dung script: {e}"))?;

    if buf.len() as u64 > max_bytes {
        return Err("Tệp script quá lớn (giới hạn 512 KB).".to_string());
    }

    String::from_utf8(buf)
        .map_err(|_| "Nội dung tải về không phải văn bản UTF-8 hợp lệ.".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_normalize_github_blob_url() {
        let raw = normalize_script_url("https://github.com/user/repo/blob/main/macro.js").unwrap();
        assert_eq!(
            raw,
            "https://raw.githubusercontent.com/user/repo/main/macro.js"
        );
    }

    #[test]
    fn test_reject_invalid_scheme() {
        assert!(normalize_script_url("file:///C:/Windows/win.ini").is_err());
        assert!(normalize_script_url("ftp://example.com/a.js").is_err());
    }
}
