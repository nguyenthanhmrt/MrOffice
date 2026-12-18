use crate::core::ai::{self, AiRequest, AiStatusInfo, AiStatusRequest, AudioTranscribeRequest};

#[tauri::command]
pub async fn ai_chat(request: AiRequest) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || ai::call_ai_chat(&request))
        .await
        .map_err(|e| format!("Lỗi luồng AI: {e}"))?
}

#[tauri::command]
pub async fn ai_transcribe_audio(request: AudioTranscribeRequest) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || ai::transcribe_audio(&request))
        .await
        .map_err(|e| format!("Lỗi luồng nhận dạng giọng nói: {e}"))?
}

#[tauri::command]
pub async fn ai_check_status(request: AiStatusRequest) -> Result<AiStatusInfo, String> {
    tauri::async_runtime::spawn_blocking(move || ai::check_ai_status(&request))
        .await
        .map_err(|e| format!("Lỗi luồng kiểm tra AI: {e}"))?
}
