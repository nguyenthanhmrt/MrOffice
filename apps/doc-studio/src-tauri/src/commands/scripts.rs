use crate::core::scripts_online::{fetch_script_text, search_github_scripts, OnlineScriptResult};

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
