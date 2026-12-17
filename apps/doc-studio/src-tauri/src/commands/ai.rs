use crate::core::ai::{self, AiRequest, AudioTranscribeRequest};

#[tauri::command]
pub fn ai_chat(request: AiRequest) -> Result<String, String> {
    ai::call_ai_chat(&request)
}

#[tauri::command]
pub fn ai_transcribe_audio(request: AudioTranscribeRequest) -> Result<String, String> {
    ai::transcribe_audio(&request)
}
