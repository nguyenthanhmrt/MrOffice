pub mod core;

use crate::core::ai::{self, AiRequest};
use crate::core::io;
use crate::core::model::DeckData;
use std::path::Path;

#[tauri::command]
fn get_initial_file() -> Option<String> {
    for arg in std::env::args().skip(1) {
        if !arg.starts_with('-') {
            let p = Path::new(&arg);
            if p.exists() && p.is_file() {
                return Some(arg);
            }
        }
    }
    None
}

#[tauri::command]
fn slide_open(path: String) -> Result<DeckData, String> {
    io::open_deck(&path)
}

#[tauri::command]
fn slide_save(path: String, deck: DeckData, format: String) -> Result<String, String> {
    io::save_deck(&path, &deck, &format)
}

#[tauri::command]
fn slide_read_image(path: String) -> Result<String, String> {
    io::read_image_data_url(&path)
}

#[tauri::command]
async fn slide_ai_chat(request: AiRequest) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || ai::call_ai_chat(&request))
        .await
        .map_err(|e| format!("Task lỗi: {}", e))?
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            get_initial_file,
            slide_open,
            slide_save,
            slide_read_image,
            slide_ai_chat,
        ])
        .run(tauri::generate_context!())
        .expect("error while running MrOffice Slide");
}
