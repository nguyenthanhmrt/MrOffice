use serde::{Deserialize, Serialize};
use std::fs;
use std::io::Read;
use std::process::Command;
use std::time::Duration;

pub const DEFAULT_GITHUB_REPO: &str = "nguyenthanhmrt/MrOffice";

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateInfo {
    pub current_version: String,
    pub latest_version: String,
    pub has_update: bool,
    pub release_notes: String,
    pub download_url: String,
    pub html_url: String,
}

fn parse_semver(v: &str) -> (u32, u32, u32) {
    let clean = v.trim().trim_start_matches(['v', 'V']);
    let mut parts = clean.split('.').map(|p| {
        p.chars()
            .take_while(|c| c.is_ascii_digit())
            .collect::<String>()
            .parse::<u32>()
            .unwrap_or(0)
    });
    (
        parts.next().unwrap_or(0),
        parts.next().unwrap_or(0),
        parts.next().unwrap_or(0),
    )
}

pub fn is_newer_version(current: &str, latest: &str) -> bool {
    parse_semver(latest) > parse_semver(current)
}

pub fn check_github_update(
    repo: &str,
    asset_keyword: &str,
) -> Result<UpdateInfo, String> {
    let repo_clean = if repo.trim().is_empty() {
        DEFAULT_GITHUB_REPO
    } else {
        repo.trim()
    };
    let current_version = env!("CARGO_PKG_VERSION").to_string();
    let url = format!("https://api.github.com/repos/{repo_clean}/releases/latest");

    let agent = ureq::AgentBuilder::new()
        .timeout(Duration::from_secs(12))
        .user_agent("MrOffice-Updater/1.0")
        .build();

    let resp = match agent
        .get(&url)
        .set("Accept", "application/vnd.github+json")
        .call()
    {
        Ok(r) => r,
        Err(ureq::Error::Status(404, _)) => {
            return Ok(UpdateInfo {
                current_version: current_version.clone(),
                latest_version: current_version,
                has_update: false,
                release_notes: "Chưa có bản phát hành (Release) mới trên GitHub.".to_string(),
                download_url: String::new(),
                html_url: format!("https://github.com/{repo_clean}/releases"),
            });
        }
        Err(e) => return Err(format!("Không kiểm tra được cập nhật từ GitHub ({e})")),
    };

    let body: serde_json::Value = resp
        .into_json()
        .map_err(|e| format!("Lỗi đọc JSON Release: {e}"))?;

    let latest_version = body
        .get("tag_name")
        .and_then(|v| v.as_str())
        .unwrap_or(&current_version)
        .trim_start_matches(['v', 'V'])
        .to_string();

    let release_notes = body
        .get("body")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();

    let html_url = body
        .get("html_url")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();

    let mut download_url = String::new();
    if let Some(assets) = body.get("assets").and_then(|v| v.as_array()) {
        let kw = asset_keyword.to_lowercase();
        for asset in assets {
            let name = asset
                .get("name")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_lowercase();
            let dl = asset
                .get("browser_download_url")
                .and_then(|v| v.as_str())
                .unwrap_or("");
            if name.ends_with(".exe") && (kw.is_empty() || name.contains(&kw)) {
                download_url = dl.to_string();
                break;
            }
        }
        if download_url.is_empty() {
            for asset in assets {
                let name = asset
                    .get("name")
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .to_lowercase();
                if name.ends_with(".exe") {
                    download_url = asset
                        .get("browser_download_url")
                        .and_then(|v| v.as_str())
                        .unwrap_or("")
                        .to_string();
                    break;
                }
            }
        }
    }

    let has_update = is_newer_version(&current_version, &latest_version);

    Ok(UpdateInfo {
        current_version,
        latest_version,
        has_update,
        release_notes,
        download_url,
        html_url,
    })
}

pub fn download_and_install_update(download_url: &str) -> Result<String, String> {
    let allowed = download_url.starts_with("https://github.com/nguyenthanhmrt/MrOffice/")
        || download_url.starts_with("https://objects.githubusercontent.com/")
        || download_url.starts_with("https://release-assets.githubusercontent.com/");
    if !allowed {
        return Err("URL tải cập nhật không hợp lệ (chỉ chấp nhận nguồn phát hành chính thức GitHub của MrOffice).".to_string());
    }

    let current_exe = std::env::current_exe()
        .map_err(|e| format!("Không xác định được đường dẫn file chạy hiện tại: {e}"))?;
    let new_exe = current_exe.with_extension("exe.new");

    let agent = ureq::AgentBuilder::new()
        .timeout(Duration::from_secs(120))
        .user_agent("MrOffice-Updater/1.0")
        .build();

    let resp = agent
        .get(download_url)
        .call()
        .map_err(|e| format!("Không tải được bản cập nhật ({e})"))?;

    let mut bytes = Vec::new();
    resp.into_reader()
        .take(150 * 1024 * 1024)
        .read_to_end(&mut bytes)
        .map_err(|e| format!("Lỗi đọc dữ liệu bản cập nhật: {e}"))?;

    if bytes.len() < 1024 || &bytes[0..2] != b"MZ" {
        return Err("File tải về không phải file thực thi Windows (.exe) hợp lệ.".to_string());
    }

    fs::write(&new_exe, &bytes)
        .map_err(|e| format!("Không ghi được file cập nhật tạm: {e}"))?;

    let cur_str = current_exe.to_string_lossy().replace('\'', "''");
    let new_str = new_exe.to_string_lossy().replace('\'', "''");
    let pid = std::process::id();

    // Detached PowerShell script waits for current process to exit, swaps the .exe, and relaunches
    let ps_cmd = format!(
        "Start-Sleep -Milliseconds 900; \
         try {{ Wait-Process -Id {pid} -Timeout 15 -ErrorAction SilentlyContinue }} catch {{}}; \
         Move-Item -Path '{new_str}' -Destination '{cur_str}' -Force; \
         Start-Process -FilePath '{cur_str}'"
    );

    Command::new("powershell")
        .args(["-NoProfile", "-WindowStyle", "Hidden", "-Command", &ps_cmd])
        .spawn()
        .map_err(|e| format!("Không khởi chạy được trình áp dụng cập nhật: {e}"))?;

    Ok("Đã tải xong bản mới! Ứng dụng sẽ tự khởi động lại trong giây lát.".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_semver_comparison() {
        assert!(is_newer_version("1.0.0", "1.0.1"));
        assert!(is_newer_version("1.0.0", "v1.2.0"));
        assert!(is_newer_version("1.9.9", "2.0.0"));
        assert!(!is_newer_version("1.0.0", "1.0.0"));
        assert!(!is_newer_version("1.2.0", "1.1.9"));
    }
}
