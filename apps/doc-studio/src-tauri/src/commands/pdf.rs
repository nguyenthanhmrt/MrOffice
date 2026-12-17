use crate::core::pdf::{self, PdfInfo};

#[tauri::command]
pub fn pdf_info(path: String) -> Result<PdfInfo, String> {
    pdf::pdf_info(&path)
}

#[tauri::command]
pub fn pdf_read_bytes(path: String) -> Result<Vec<u8>, String> {
    pdf::pdf_read_bytes(&path)
}

#[tauri::command]
pub fn images_to_pdf(image_paths: Vec<String>, output_path: String) -> Result<PdfInfo, String> {
    pdf::images_to_pdf(&image_paths, &output_path)
}

#[tauri::command]
pub fn pdf_merge(input_paths: Vec<String>, output_path: String) -> Result<PdfInfo, String> {
    pdf::pdf_merge(&input_paths, &output_path)
}

#[tauri::command]
pub fn pdf_split(
    input_path: String,
    page_ranges: String,
    output_path: String,
) -> Result<PdfInfo, String> {
    pdf::pdf_split(&input_path, &page_ranges, &output_path)
}
