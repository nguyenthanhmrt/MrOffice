use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use image::codecs::jpeg::JpegEncoder;
use image::imageops::FilterType;
use image::{DynamicImage, ImageFormat};
use serde::{Deserialize, Serialize};
use std::fs;
use std::io::Cursor;
use std::path::Path;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct ImageInfo {
    pub path: Option<String>,
    pub width: u32,
    pub height: u32,
    pub format: String,
    pub file_size_bytes: u64,
    pub data_url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CropRect {
    pub x: u32,
    pub y: u32,
    pub width: u32,
    pub height: u32,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct ImageTransformOps {
    pub crop: Option<CropRect>,
    pub rotate_deg: Option<i32>,
    pub flip_h: bool,
    pub flip_v: bool,
    pub resize_width: Option<u32>,
    pub resize_height: Option<u32>,
    pub brightness: Option<i32>,
    pub contrast: Option<f32>,
    pub grayscale: bool,
}

fn encode_png_data_url(img: &DynamicImage) -> Result<(String, u64), String> {
    let mut png_bytes = Vec::new();
    img.write_to(&mut Cursor::new(&mut png_bytes), ImageFormat::Png)
        .map_err(|e| format!("Lỗi mã hóa ảnh PNG: {}", e))?;
    let len = png_bytes.len() as u64;
    let data_url = format!("data:image/png;base64,{}", BASE64.encode(&png_bytes));
    Ok((data_url, len))
}

fn decode_data_url(data_url: &str) -> Result<DynamicImage, String> {
    let b64 = match data_url.split_once(";base64,") {
        Some((_, rest)) => rest,
        None => return Err("Chuỗi ảnh data URL không hợp lệ.".to_string()),
    };
    let bytes = BASE64
        .decode(b64.trim())
        .map_err(|e| format!("Không thể giải mã base64 ảnh: {}", e))?;
    image::load_from_memory(&bytes).map_err(|e| format!("Không thể đọc dữ liệu ảnh: {}", e))
}

pub fn image_inspect(path: &str) -> Result<ImageInfo, String> {
    let meta = fs::metadata(path).map_err(|e| format!("Không thể đọc thông tin ảnh: {}", e))?;
    let img = image::open(path).map_err(|e| format!("Không thể mở file ảnh: {}", e))?;
    let format = Path::new(path)
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_uppercase())
        .unwrap_or_else(|| "PNG".to_string());
    let (data_url, _) = encode_png_data_url(&img)?;
    Ok(ImageInfo {
        path: Some(path.to_string()),
        width: img.width(),
        height: img.height(),
        format,
        file_size_bytes: meta.len(),
        data_url,
    })
}

pub fn image_transform(data_url: &str, ops: &ImageTransformOps) -> Result<ImageInfo, String> {
    let mut img = decode_data_url(data_url)?;

    if let Some(ref c) = ops.crop {
        let img_w = img.width();
        let img_h = img.height();
        if c.x >= img_w || c.y >= img_h || c.width == 0 || c.height == 0 {
            return Err("Vùng cắt ảnh không hợp lệ.".to_string());
        }
        let clamped_w = c.width.min(img_w - c.x);
        let clamped_h = c.height.min(img_h - c.y);
        if clamped_w == 0 || clamped_h == 0 {
            return Err("Vùng cắt ảnh sau khi giới hạn bằng 0.".to_string());
        }
        img = img.crop_imm(c.x, c.y, clamped_w, clamped_h);
    }

    if let Some(deg) = ops.rotate_deg {
        let norm = ((deg % 360) + 360) % 360;
        img = match norm {
            90 => img.rotate90(),
            180 => img.rotate180(),
            270 => img.rotate270(),
            _ => img,
        };
    }

    if ops.flip_h {
        img = img.fliph();
    }
    if ops.flip_v {
        img = img.flipv();
    }

    if ops.resize_width.is_some() || ops.resize_height.is_some() {
        let cur_w = img.width().max(1);
        let cur_h = img.height().max(1);
        let (target_w, target_h) = match (ops.resize_width, ops.resize_height) {
            (Some(w), Some(h)) => (w, h),
            (Some(w), None) => {
                let h = ((cur_h as f64) * (w as f64 / cur_w as f64)).round() as u32;
                (w, h.max(1))
            }
            (None, Some(h)) => {
                let w = ((cur_w as f64) * (h as f64 / cur_h as f64)).round() as u32;
                (w.max(1), h)
            }
            (None, None) => (cur_w, cur_h),
        };
        if target_w == 0 || target_h == 0 || target_w > 16000 || target_h > 16000 {
            return Err("Kích thước đổi cỡ ảnh phải nằm trong khoảng 1..=16000 px.".to_string());
        }
        img = img.resize_exact(target_w, target_h, FilterType::Lanczos3);
    }

    if let Some(b) = ops.brightness {
        if b != 0 {
            img = img.brighten(b.clamp(-100, 100));
        }
    }

    if let Some(c) = ops.contrast {
        if c.abs() > f32::EPSILON {
            img = img.adjust_contrast(c.clamp(-100.0, 100.0));
        }
    }

    if ops.grayscale {
        img = img.grayscale();
    }

    let (new_data_url, byte_len) = encode_png_data_url(&img)?;
    Ok(ImageInfo {
        path: None,
        width: img.width(),
        height: img.height(),
        format: "PNG".to_string(),
        file_size_bytes: byte_len,
        data_url: new_data_url,
    })
}

pub fn image_save(
    data_url: &str,
    output_path: &str,
    format: &str,
    quality: Option<u8>,
) -> Result<ImageInfo, String> {
    let img = decode_data_url(data_url)?;
    let fmt = format.to_lowercase();
    match fmt.as_str() {
        "png" => {
            img.save_with_format(output_path, ImageFormat::Png)
                .map_err(|e| format!("Không thể lưu ảnh PNG: {}", e))?;
        }
        "jpg" | "jpeg" => {
            let rgb = img.to_rgb8();
            let q = quality.unwrap_or(90).clamp(1, 100);
            let mut out = fs::File::create(output_path)
                .map_err(|e| format!("Không thể tạo file JPG: {}", e))?;
            let mut enc = JpegEncoder::new_with_quality(&mut out, q);
            enc.encode_image(&rgb)
                .map_err(|e| format!("Không thể nén ảnh JPG: {}", e))?;
        }
        "webp" => {
            img.save_with_format(output_path, ImageFormat::WebP)
                .map_err(|e| format!("Không thể lưu ảnh WEBP: {}", e))?;
        }
        other => return Err(format!("Định dạng ảnh '{}' không được hỗ trợ lưu.", other)),
    }

    let meta = fs::metadata(output_path)
        .map_err(|e| format!("Không thể đọc thông tin ảnh đã lưu: {}", e))?;
    let (preview_url, _) = encode_png_data_url(&img)?;
    Ok(ImageInfo {
        path: Some(output_path.to_string()),
        width: img.width(),
        height: img.height(),
        format: fmt.to_uppercase(),
        file_size_bytes: meta.len(),
        data_url: preview_url,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use image::{Rgb, RgbImage};

    fn make_png(dir: &std::path::Path, name: &str, w: u32, h: u32) -> String {
        let p = dir.join(name);
        let mut img = RgbImage::new(w, h);
        for (x, y, pixel) in img.enumerate_pixels_mut() {
            *pixel = Rgb([(x % 255) as u8, (y % 255) as u8, 120]);
        }
        img.save(&p).unwrap();
        p.to_string_lossy().to_string()
    }

    #[test]
    fn test_image_inspect_and_save_formats() {
        let dir = tempfile::tempdir().unwrap();
        let src = make_png(dir.path(), "src.png", 100, 60);

        let info = image_inspect(&src).unwrap();
        assert_eq!(info.width, 100);
        assert_eq!(info.height, 60);
        assert!(info.data_url.starts_with("data:image/png;base64,"));

        let jpg_out = dir.path().join("out.jpg").to_string_lossy().to_string();
        let saved_jpg = image_save(&info.data_url, &jpg_out, "jpg", Some(85)).unwrap();
        assert_eq!(saved_jpg.width, 100);
        assert_eq!(saved_jpg.height, 60);

        let webp_out = dir.path().join("out.webp").to_string_lossy().to_string();
        let saved_webp = image_save(&info.data_url, &webp_out, "webp", None).unwrap();
        assert_eq!(saved_webp.width, 100);
        assert_eq!(saved_webp.height, 60);
    }

    #[test]
    fn test_image_transform_crop_rotate_resize_grayscale() {
        let dir = tempfile::tempdir().unwrap();
        let src = make_png(dir.path(), "src.png", 100, 80);
        let info = image_inspect(&src).unwrap();

        let ops = ImageTransformOps {
            crop: Some(CropRect {
                x: 10,
                y: 10,
                width: 50,
                height: 40,
            }),
            rotate_deg: Some(90),
            flip_h: true,
            flip_v: false,
            resize_width: Some(20),
            resize_height: Some(25),
            brightness: Some(10),
            contrast: Some(5.0),
            grayscale: true,
        };
        let transformed = image_transform(&info.data_url, &ops).unwrap();
        assert_eq!(transformed.width, 20);
        assert_eq!(transformed.height, 25);
        assert!(transformed.data_url.starts_with("data:image/png;base64,"));
    }

    #[test]
    fn test_image_transform_clamps_crop_and_rejects_zero_resize() {
        let dir = tempfile::tempdir().unwrap();
        let src = make_png(dir.path(), "src.png", 40, 30);
        let info = image_inspect(&src).unwrap();

        let clamped = image_transform(
            &info.data_url,
            &ImageTransformOps {
                crop: Some(CropRect {
                    x: 20,
                    y: 10,
                    width: 200,
                    height: 200,
                }),
                ..Default::default()
            },
        )
        .unwrap();
        assert_eq!(clamped.width, 20);
        assert_eq!(clamped.height, 20);

        let zero_err = image_transform(
            &info.data_url,
            &ImageTransformOps {
                resize_width: Some(0),
                resize_height: Some(20),
                ..Default::default()
            },
        );
        assert!(zero_err.is_err());
    }
}
