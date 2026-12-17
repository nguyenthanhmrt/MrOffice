use crate::core::document::{self, DocComment, DocVersion, DocumentPayload, PageSetup};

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
    comments: Option<Vec<DocComment>>,
    versions: Option<Vec<DocVersion>>,
) -> Result<String, String> {
    document::save_document_full(
        &path,
        &title,
        &html,
        &format,
        page_setup,
        comments.unwrap_or_default(),
        versions.unwrap_or_default(),
    )
}
