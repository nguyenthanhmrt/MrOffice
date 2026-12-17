use crate::core::image_ops::{self, ImageInfo, ImageTransformOps};
use crate::core::pdf::{self, PdfInfo};

#[tauri::command]
pub fn image_inspect(path: String) -> Result<ImageInfo, String> {
    image_ops::image_inspect(&path)
}

#[tauri::command]
pub fn image_transform(data_url: String, ops: ImageTransformOps) -> Result<ImageInfo, String> {
    image_ops::image_transform(&data_url, &ops)
}

#[tauri::command]
pub fn image_save(
    data_url: String,
    output_path: String,
    format: String,
    quality: Option<u8>,
) -> Result<ImageInfo, String> {
    image_ops::image_save(&data_url, &output_path, &format, quality)
}

#[tauri::command]
pub fn image_data_url_to_pdf(data_url: String, output_path: String) -> Result<PdfInfo, String> {
    let tmp_path = std::env::temp_dir().join(format!(
        "doc-studio-export-{}.png",
        chrono::Utc::now().timestamp_nanos_opt().unwrap_or(0)
    ));
    let tmp_str = tmp_path.to_string_lossy().to_string();
    image_ops::image_save(&data_url, &tmp_str, "png", None)?;
    let res = pdf::images_to_pdf(&[tmp_str], &output_path);
    let _ = std::fs::remove_file(&tmp_path);
    res
}
