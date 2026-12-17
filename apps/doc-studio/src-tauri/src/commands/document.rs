use crate::core::document::{self, DocumentPayload, PageSetup};

#[tauri::command]
pub fn doc_open(path: String) -> Result<DocumentPayload, String> {
    document::open_document(&path)
}

#[tauri::command]
pub fn doc_save(
    path: String,
    title: String,
    html: String,
    format: String,
    page_setup: Option<PageSetup>,
) -> Result<String, String> {
    document::save_document_with_setup(&path, &title, &html, &format, page_setup)
}
