pub mod commands;
pub mod core;

use std::path::Path;

pub fn parse_initial_file_arg<I, S>(args: I) -> Option<String>
where
    I: IntoIterator<Item = S>,
    S: AsRef<str>,
{
    for arg in args.into_iter().skip(1) {
        let s = arg.as_ref();
        if s.starts_with('-') {
            continue;
        }
        let p = Path::new(s);
        if p.exists() && p.is_file() {
            return Some(s.to_string());
        }
    }
    None
}

#[tauri::command]
fn get_initial_file() -> Option<String> {
    parse_initial_file_arg(std::env::args())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            get_initial_file,
            commands::ai::ai_chat,
            commands::ai::ai_transcribe_audio,
            commands::ai::ai_check_status,
            commands::scripts::scripts_search_online,
            commands::scripts::scripts_fetch_url,
            commands::scripts::run_windows_vbs,
            commands::updater::app_check_update,
            commands::updater::app_apply_update,
            commands::document::doc_open,
            commands::document::doc_save,
            commands::document::doc_mail_merge,
            commands::pdf::pdf_info,
            commands::pdf::pdf_read_bytes,
            commands::pdf::images_to_pdf,
            commands::pdf::pdf_merge,
            commands::pdf::pdf_split,
            commands::pdf::pdf_rotate,
            commands::pdf::pdf_delete_pages,
            commands::pdf::pdf_reorder,
            commands::pdf::pdf_add_watermark,
            commands::pdf::pdf_add_page_numbers,
            commands::pdf::pdf_compress,
            commands::pdf::pdf_unlock,
            commands::pdf::pdf_edit_metadata,
            commands::pdf::pdf_apply_edits,
            commands::image::image_inspect,
            commands::image::image_transform,
            commands::image::image_save,
            commands::image::image_data_url_to_pdf,
            commands::office::sheet_open,
            commands::office::sheet_save,
            commands::office::sheet_recalc,
            commands::office::sheet_recalc_workbook,
            commands::office::sheet_ai_chat,
            commands::office::slide_open,
            commands::office::slide_save,
            commands::office::slide_read_image,
            commands::office::slide_ai_chat,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Doc Studio");
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    #[test]
    fn test_parse_initial_file_arg() {
        let mut tmp = tempfile::NamedTempFile::new().unwrap();
        writeln!(tmp, "hello").unwrap();
        let path_str = tmp.path().to_string_lossy().to_string();

        assert_eq!(
            parse_initial_file_arg(["doc-studio.exe", "--flag", &path_str]),
            Some(path_str)
        );
        assert_eq!(
            parse_initial_file_arg(["doc-studio.exe", "--flag", "Z:\\definitely_missing_12345.docx"]),
            None
        );
        assert_eq!(parse_initial_file_arg(["doc-studio.exe"]), None);
    }
}
