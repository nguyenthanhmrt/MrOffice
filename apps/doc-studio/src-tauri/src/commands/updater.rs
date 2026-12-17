use crate::core::updater::{check_github_update, download_and_install_update, UpdateInfo};

#[tauri::command]
pub async fn app_check_update(repo: Option<String>) -> Result<UpdateInfo, String> {
    let r = repo.unwrap_or_default();
    tauri::async_runtime::spawn_blocking(move || check_github_update(&r, "mroffice"))
        .await
        .map_err(|e| format!("Lỗi kiểm tra cập nhật: {e}"))?
}

#[tauri::command]
pub async fn app_apply_update(download_url: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || download_and_install_update(&download_url))
        .await
        .map_err(|e| format!("Lỗi tải cập nhật: {e}"))?
}
