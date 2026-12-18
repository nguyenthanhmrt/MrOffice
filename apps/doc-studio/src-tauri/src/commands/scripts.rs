use crate::core::scripts_online::{fetch_script_text, search_github_scripts, OnlineScriptResult};
use std::fs;
use std::process::Command;

#[tauri::command]
pub async fn scripts_search_online(query: String) -> Result<Vec<OnlineScriptResult>, String> {
    tauri::async_runtime::spawn_blocking(move || search_github_scripts(&query))
        .await
        .map_err(|e| format!("Lỗi luồng tìm kiếm: {e}"))?
}

#[tauri::command]
pub async fn scripts_fetch_url(url: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || fetch_script_text(&url))
        .await
        .map_err(|e| format!("Lỗi luồng tải script: {e}"))?
}

/// Runs a native Windows VBScript (.vbs) via Windows Script Host (cscript.exe //Nologo //B //T:15).
#[tauri::command]
pub async fn run_windows_vbs(code: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        #[cfg(not(target_os = "windows"))]
        {
            let _ = code;
            return Err("Windows VBScript (cscript.exe) chỉ hỗ trợ trên hệ điều hành Windows.".to_string());
        }

        #[cfg(target_os = "windows")]
        {
            use std::os::windows::process::CommandExt;
            const CREATE_NO_WINDOW: u32 = 0x0800_0000;

            let tmp_dir = std::env::temp_dir();
            let stamp = std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .map(|d| d.as_nanos())
                .unwrap_or(0);
            let pid = std::process::id();
            let script_path = tmp_dir.join(format!("mroffice_macro_{pid}_{stamp}.vbs"));

            // Write UTF-16 LE with BOM so cscript.exe handles Vietnamese Unicode strings cleanly!
            let mut utf16_bytes = vec![0xFFu8, 0xFEu8];
            for u in code.encode_utf16() {
                utf16_bytes.extend_from_slice(&u.to_le_bytes());
            }
            fs::write(&script_path, utf16_bytes)
                .map_err(|e| format!("Không thể tạo tệp tạm .vbs: {e}"))?;

            let output = Command::new("cscript.exe")
                .args(["//Nologo", "//B", "//T:15", "//U"])
                .arg(&script_path)
                .creation_flags(CREATE_NO_WINDOW)
                .output();

            let _ = fs::remove_file(&script_path);

            let out = output.map_err(|e| format!("Không thể khởi chạy cscript.exe: {e}"))?;
            let decode_utf16_or_utf8 = |bytes: &[u8]| -> String {
                if bytes.len() >= 2 && bytes.len() % 2 == 0 {
                    let u16s: Vec<u16> = bytes
                        .chunks_exact(2)
                        .map(|c| u16::from_le_bytes([c[0], c[1]]))
                        .collect();
                    if let Ok(s) = String::from_utf16(&u16s) {
                        return s.trim_start_matches('\u{feff}').trim().to_string();
                    }
                }
                String::from_utf8_lossy(bytes).trim().to_string()
            };

            let stdout = decode_utf16_or_utf8(&out.stdout);
            let stderr = decode_utf16_or_utf8(&out.stderr);
            if !out.status.success() {
                return Err(if !stderr.is_empty() {
                    stderr
                } else {
                    format!("cscript.exe thoát với mã lỗi {:?}", out.status.code())
                });
            }
            Ok(if !stdout.is_empty() {
                stdout
            } else {
                "Đã thực thi VBScript thành công (không có đầu ra văn bản).".to_string()
            })
        }
    })
    .await
    .map_err(|e| format!("Lỗi luồng chạy VBS: {e}"))?
}
