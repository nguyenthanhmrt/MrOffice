use crate::core::pdf::{self, PdfCompressResult, PdfInfo, PdfPageEdit};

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

#[tauri::command]
pub fn pdf_rotate(
    input_path: String,
    page_ranges: String,
    angle: i64,
    output_path: String,
) -> Result<PdfInfo, String> {
    pdf::pdf_rotate(&input_path, &page_ranges, angle, &output_path)
}

#[tauri::command]
pub fn pdf_delete_pages(
    input_path: String,
    page_ranges: String,
    output_path: String,
) -> Result<PdfInfo, String> {
    pdf::pdf_delete_pages(&input_path, &page_ranges, &output_path)
}

#[tauri::command]
pub fn pdf_reorder(
    input_path: String,
    order_spec: String,
    output_path: String,
) -> Result<PdfInfo, String> {
    pdf::pdf_reorder(&input_path, &order_spec, &output_path)
}

#[tauri::command]
pub fn pdf_add_watermark(
    input_path: String,
    watermark_text: String,
    output_path: String,
) -> Result<PdfInfo, String> {
    pdf::pdf_add_watermark(&input_path, &watermark_text, &output_path)
}

#[tauri::command]
pub fn pdf_add_page_numbers(input_path: String, output_path: String) -> Result<PdfInfo, String> {
    pdf::pdf_add_page_numbers(&input_path, &output_path)
}

#[tauri::command]
pub fn pdf_compress(input_path: String, output_path: String) -> Result<PdfCompressResult, String> {
    pdf::pdf_compress(&input_path, &output_path)
}

#[tauri::command]
pub fn pdf_unlock(input_path: String, password: String, output_path: String) -> Result<PdfInfo, String> {
    pdf::pdf_unlock(&input_path, &password, &output_path)
}

#[tauri::command]
pub fn pdf_edit_metadata(
    input_path: String,
    title: String,
    author: String,
    subject: String,
    keywords: String,
    output_path: String,
) -> Result<PdfInfo, String> {
    pdf::pdf_edit_metadata(&input_path, &title, &author, &subject, &keywords, &output_path)
}

#[tauri::command]
pub fn pdf_apply_edits(
    input_path: String,
    edits: Vec<PdfPageEdit>,
    output_path: String,
) -> Result<PdfInfo, String> {
    pdf::pdf_apply_edits(&input_path, &edits, &output_path)
}
