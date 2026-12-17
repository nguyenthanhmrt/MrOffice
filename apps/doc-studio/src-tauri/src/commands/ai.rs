use crate::core::ai::{self, AiRequest};

#[tauri::command]
pub fn ai_chat(request: AiRequest) -> Result<String, String> {
    ai::call_ai_chat(&request)
}
