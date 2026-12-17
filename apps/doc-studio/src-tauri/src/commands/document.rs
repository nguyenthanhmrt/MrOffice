use crate::core::document::{self, DocComment, DocVersion, DocumentPayload, PageSetup};
use crate::core::mail_merge;

#[tauri::command]
pub fn doc_open(path: String, password: Option<String>) -> Result<DocumentPayload, String> {
    document::open_document_with_password(&path, password.as_deref())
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
    password: Option<String>,
) -> Result<String, String> {
    document::save_document_full_with_password(
        &path,
        &title,
        &html,
        &format,
        page_setup,
        comments.unwrap_or_default(),
        versions.unwrap_or_default(),
        password.as_deref(),
    )
}

#[tauri::command]
pub fn doc_mail_merge(
    template_html: String,
    csv_path: String,
    output_dir: String,
    name_prefix: String,
    page_setup: Option<PageSetup>,
) -> Result<Vec<String>, String> {
    mail_merge::mail_merge_to_docx(&template_html, &csv_path, &output_dir, &name_prefix, page_setup)
}
