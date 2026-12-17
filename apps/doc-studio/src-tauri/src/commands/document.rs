use crate::core::document::{self, DocumentPayload};

#[tauri::command]
pub fn doc_open(path: String) -> Result<DocumentPayload, String> {
    document::open_document(&path)
}

#[tauri::command]
pub fn doc_save(path: String, title: String, html: String, format: String) -> Result<String, String> {
    document::save_document(&path, &title, &html, &format)
}
