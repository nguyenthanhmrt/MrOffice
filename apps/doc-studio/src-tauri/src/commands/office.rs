use crate::core::sheet::ai::{self as sheet_ai, AiRequest as SheetAiRequest};
use crate::core::sheet::formula::{recalculate_sheet, recalculate_workbook};
use crate::core::sheet::io as sheet_io;
use crate::core::sheet::model::{SheetData, WorkbookData};
use crate::core::slide::ai::{self as slide_ai, AiRequest as SlideAiRequest};
use crate::core::slide::io as slide_io;
use crate::core::slide::model::DeckData;

#[tauri::command]
pub fn sheet_open(path: String) -> Result<WorkbookData, String> {
    sheet_io::open_workbook(&path)
}

#[tauri::command]
pub fn sheet_save(path: String, mut workbook: WorkbookData, format: String) -> Result<String, String> {
    sheet_io::save_workbook(&path, &mut workbook, &format)
}

#[tauri::command]
pub fn sheet_recalc(mut sheet: SheetData) -> SheetData {
    recalculate_sheet(&mut sheet);
    sheet
}

#[tauri::command]
pub fn sheet_recalc_workbook(mut workbook: WorkbookData) -> WorkbookData {
    recalculate_workbook(&mut workbook);
    workbook
}

#[tauri::command]
pub async fn sheet_ai_chat(request: SheetAiRequest) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || sheet_ai::call_ai_chat(&request))
        .await
        .map_err(|e| format!("Task lỗi: {}", e))?
}

#[tauri::command]
pub fn slide_open(path: String) -> Result<DeckData, String> {
    slide_io::open_deck(&path)
}

#[tauri::command]
pub fn slide_save(path: String, deck: DeckData, format: String) -> Result<String, String> {
    slide_io::save_deck(&path, &deck, &format)
}

#[tauri::command]
pub fn slide_read_image(path: String) -> Result<String, String> {
    slide_io::read_image_data_url(&path)
}

#[tauri::command]
pub async fn slide_ai_chat(request: SlideAiRequest) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || slide_ai::call_ai_chat(&request))
        .await
        .map_err(|e| format!("Task lỗi: {}", e))?
}
