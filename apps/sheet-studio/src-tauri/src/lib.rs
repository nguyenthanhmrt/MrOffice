pub mod core;

use crate::core::ai::{self, AiRequest};
use crate::core::formula::recalculate_sheet;
use crate::core::io;
use crate::core::model::{SheetData, WorkbookData};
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
fn sheet_open(path: String) -> Result<WorkbookData, String> {
    io::open_workbook(&path)
}

#[tauri::command]
fn sheet_save(path: String, mut workbook: WorkbookData, format: String) -> Result<String, String> {
    io::save_workbook(&path, &mut workbook, &format)
}

#[tauri::command]
fn sheet_recalc(mut sheet: SheetData) -> SheetData {
    recalculate_sheet(&mut sheet);
    sheet
}

#[tauri::command]
async fn sheet_ai_chat(request: AiRequest) -> Result<String, String> {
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
            sheet_open,
            sheet_save,
            sheet_recalc,
            sheet_ai_chat,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Sheet Studio");
}
