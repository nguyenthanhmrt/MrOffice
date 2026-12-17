use image::codecs::jpeg::JpegEncoder;
use lopdf::content::{Content, Operation};
use lopdf::{dictionary, Bookmark, Document, Object, ObjectId, Stream};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, HashSet};
use std::fs;
use std::io::Cursor;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct PdfInfo {
    pub path: String,
    pub page_count: u32,
    pub file_size_bytes: u64,
}

pub fn pdf_info(path: &str) -> Result<PdfInfo, String> {
    let doc = Document::load(path).map_err(|e| format!("Không thể đọc file PDF: {}", e))?;
    if doc.is_encrypted() {
        return Err("File PDF có mật khẩu bảo vệ, chưa hỗ trợ xử lý trực tiếp.".to_string());
    }
    let meta = fs::metadata(path).map_err(|e| format!("Không thể đọc thông tin file PDF: {}", e))?;
    let page_count = doc.get_pages().len() as u32;
    Ok(PdfInfo {
        path: path.to_string(),
        page_count,
        file_size_bytes: meta.len(),
    })
}

pub fn pdf_read_bytes(path: &str) -> Result<Vec<u8>, String> {
    fs::read(path).map_err(|e| format!("Không thể đọc dữ liệu file PDF: {}", e))
}

pub fn images_to_pdf(image_paths: &[String], output_path: &str) -> Result<PdfInfo, String> {
    if image_paths.is_empty() {
        return Err("Cần chọn ít nhất 1 hình ảnh để tạo PDF.".to_string());
    }

    let mut doc = Document::with_version("1.5");
    let pages_id = doc.new_object_id();
    let mut page_ids: Vec<Object> = Vec::new();

    const PAGE_W: f32 = 595.28; // A4 width in points
    const PAGE_H: f32 = 841.89; // A4 height in points
    const MARGIN: f32 = 36.0;
    let avail_w = PAGE_W - 2.0 * MARGIN;
    let avail_h = PAGE_H - 2.0 * MARGIN;

    for img_path in image_paths {
        let dyn_img = image::open(img_path)
            .map_err(|e| format!("Không thể mở ảnh '{}': {}", img_path, e))?;
        let rgb = dyn_img.to_rgb8();
        let (img_w, img_h) = rgb.dimensions();

        let mut jpeg_bytes = Vec::new();
        {
            let mut cursor = Cursor::new(&mut jpeg_bytes);
            let mut encoder = JpegEncoder::new_with_quality(&mut cursor, 90);
            encoder
                .encode_image(&rgb)
                .map_err(|e| format!("Lỗi nén ảnh JPEG cho PDF: {}", e))?;
        }

        let img_stream = Stream::new(
            dictionary! {
                "Type" => "XObject",
                "Subtype" => "Image",
                "Width" => img_w as i64,
                "Height" => img_h as i64,
                "ColorSpace" => "DeviceRGB",
                "BitsPerComponent" => 8,
                "Filter" => "DCTDecode",
            },
            jpeg_bytes,
        );
        let img_id = doc.add_object(img_stream);

        let scale = (avail_w / (img_w.max(1) as f32)).min(avail_h / (img_h.max(1) as f32));
        let draw_w = (img_w as f32) * scale;
        let draw_h = (img_h as f32) * scale;
        let x = (PAGE_W - draw_w) / 2.0;
        let y = (PAGE_H - draw_h) / 2.0;

        let content = Content {
            operations: vec![
                Operation::new("q", vec![]),
                Operation::new(
                    "cm",
                    vec![
                        Object::Real(draw_w),
                        Object::Integer(0),
                        Object::Integer(0),
                        Object::Real(draw_h),
                        Object::Real(x),
                        Object::Real(y),
                    ],
                ),
                Operation::new("Do", vec![Object::Name(b"Im0".to_vec())]),
                Operation::new("Q", vec![]),
            ],
        };
        let content_bytes = content
            .encode()
            .map_err(|e| format!("Lỗi tạo nội dung trang PDF: {}", e))?;
        let content_id = doc.add_object(Stream::new(dictionary! {}, content_bytes));

        let resources_id = doc.add_object(dictionary! {
            "XObject" => dictionary! {
                "Im0" => img_id,
            },
        });

        let page_id = doc.add_object(dictionary! {
            "Type" => "Page",
            "Parent" => pages_id,
            "MediaBox" => vec![0.into(), 0.into(), Object::Real(PAGE_W), Object::Real(PAGE_H)],
            "Resources" => resources_id,
            "Contents" => content_id,
        });
        page_ids.push(page_id.into());
    }

    let pages = dictionary! {
        "Type" => "Pages",
        "Kids" => page_ids,
        "Count" => image_paths.len() as i64,
    };
    doc.objects.insert(pages_id, Object::Dictionary(pages));

    let catalog_id = doc.add_object(dictionary! {
        "Type" => "Catalog",
        "Pages" => pages_id,
    });
    doc.trailer.set("Root", catalog_id);
    doc.compress();
    doc.save(output_path)
        .map_err(|e| format!("Không thể lưu file PDF: {}", e))?;

    pdf_info(output_path)
}

pub fn pdf_merge(input_paths: &[String], output_path: &str) -> Result<PdfInfo, String> {
    if input_paths.len() < 2 {
        return Err("Cần chọn ít nhất 2 file PDF để ghép.".to_string());
    }

    let mut documents = Vec::with_capacity(input_paths.len());
    for p in input_paths {
        let d = Document::load(p)
            .map_err(|e| format!("Không thể mở file PDF '{}': {}", p, e))?;
        if d.is_encrypted() {
            return Err(format!("File PDF '{}' có mật khẩu bảo vệ, không thể ghép.", p));
        }
        documents.push(d);
    }

    let mut max_id = 1u32;
    let mut documents_pages: BTreeMap<ObjectId, Object> = BTreeMap::new();
    let mut documents_objects: BTreeMap<ObjectId, Object> = BTreeMap::new();
    let mut merged = Document::with_version("1.5");

    for mut doc in documents {
        doc.renumber_objects_with(max_id);
        max_id = doc.max_id + 1;

        let mut page_entries: Vec<(ObjectId, Object)> = Vec::new();
        for (_, object_id) in doc.get_pages() {
            if let Ok(obj) = doc.get_object(object_id) {
                page_entries.push((object_id, obj.to_owned()));
            }
        }
        documents_pages.extend(page_entries);
        documents_objects.extend(doc.objects);
    }

    let mut catalog_object: Option<(ObjectId, Object)> = None;
    let mut pages_object: Option<(ObjectId, Object)> = None;

    for (object_id, object) in documents_objects.iter() {
        match object.type_name().unwrap_or("") {
            "Catalog" => {
                catalog_object = Some((
                    if let Some((id, _)) = catalog_object { id } else { *object_id },
                    object.clone(),
                ));
            }
            "Pages" => {
                if let Ok(dictionary) = object.as_dict() {
                    let mut dictionary = dictionary.clone();
                    if let Some((_, ref existing)) = pages_object {
                        if let Ok(old_dict) = existing.as_dict() {
                            dictionary.extend(old_dict);
                        }
                    }
                    pages_object = Some((
                        if let Some((id, _)) = pages_object { id } else { *object_id },
                        Object::Dictionary(dictionary),
                    ));
                }
            }
            "Page" | "Outlines" | "Outline" => {}
            _ => {
                merged.objects.insert(*object_id, object.clone());
            }
        }
    }

    let (pages_id, pages_obj) = pages_object.ok_or("Không tìm thấy cây trang PDF hợp lệ.")?;
    let (catalog_id, catalog_obj) = catalog_object.ok_or("Không tìm thấy Catalog PDF hợp lệ.")?;

    for (object_id, object) in documents_pages.iter() {
        if let Ok(dictionary) = object.as_dict() {
            let mut dictionary = dictionary.clone();
            dictionary.set("Parent", pages_id);
            merged.objects.insert(*object_id, Object::Dictionary(dictionary));
        }
    }

    if let Ok(dictionary) = pages_obj.as_dict() {
        let mut dictionary = dictionary.clone();
        dictionary.set("Count", documents_pages.len() as u32);
        dictionary.set(
            "Kids",
            documents_pages
                .keys()
                .map(|&id| Object::Reference(id))
                .collect::<Vec<_>>(),
        );
        merged.objects.insert(pages_id, Object::Dictionary(dictionary));
    }

    if let Ok(dictionary) = catalog_obj.as_dict() {
        let mut dictionary = dictionary.clone();
        dictionary.set("Pages", pages_id);
        dictionary.remove(b"Outlines");
        merged.objects.insert(catalog_id, Object::Dictionary(dictionary));
    }

    let _ = Bookmark::new("Merged".to_string(), [0.0, 0.0, 1.0], 0, (0, 0));
    merged.trailer.set("Root", catalog_id);
    merged.max_id = merged.objects.len() as u32;
    merged.renumber_objects();
    merged.adjust_zero_pages();
    merged.compress();
    merged
        .save(output_path)
        .map_err(|e| format!("Không thể lưu file PDF đã ghép: {}", e))?;

    pdf_info(output_path)
}

fn parse_page_ranges(range_str: &str, max_pages: u32) -> Result<HashSet<u32>, String> {
    let trimmed = range_str.trim();
    if trimmed.is_empty() {
        return Err("Vui lòng nhập phạm vi trang (ví dụ: 1-3, 5).".to_string());
    }
    let mut pages = HashSet::new();
    for part in trimmed.split(',') {
        let token = part.trim();
        if token.is_empty() {
            continue;
        }
        if let Some((a, b)) = token.split_once('-') {
            let start: u32 = a
                .trim()
                .parse()
                .map_err(|_| format!("Số trang không hợp lệ: '{}'", token))?;
            let end: u32 = b
                .trim()
                .parse()
                .map_err(|_| format!("Số trang không hợp lệ: '{}'", token))?;
            if start == 0 || end == 0 || start > end || end > max_pages {
                return Err(format!(
                    "Phạm vi trang '{}' vượt ngoài số trang của tài liệu (1..={}).",
                    token, max_pages
                ));
            }
            for p in start..=end {
                pages.insert(p);
            }
        } else {
            let page: u32 = token
                .parse()
                .map_err(|_| format!("Số trang không hợp lệ: '{}'", token))?;
            if page == 0 || page > max_pages {
                return Err(format!(
                    "Trang {} không tồn tại (tài liệu chỉ có {} trang).",
                    page, max_pages
                ));
            }
            pages.insert(page);
        }
    }
    if pages.is_empty() {
        return Err("Không có trang nào được chọn để tách.".to_string());
    }
    Ok(pages)
}

pub fn pdf_split(
    input_path: &str,
    page_ranges: &str,
    output_path: &str,
) -> Result<PdfInfo, String> {
    let mut doc = Document::load(input_path)
        .map_err(|e| format!("Không thể mở file PDF nguồn: {}", e))?;
    if doc.is_encrypted() {
        return Err("File PDF có mật khẩu bảo vệ, không thể tách trang.".to_string());
    }
    let total_pages = doc.get_pages().len() as u32;
    let keep = parse_page_ranges(page_ranges, total_pages)?;

    let to_delete: Vec<u32> = (1..=total_pages).filter(|p| !keep.contains(p)).collect();
    if !to_delete.is_empty() {
        doc.delete_pages(&to_delete);
    }
    doc.prune_objects();
    doc.compress();
    doc.save(output_path)
        .map_err(|e| format!("Không thể lưu file PDF đã tách: {}", e))?;

    pdf_info(output_path)
}

#[cfg(test)]
mod tests {
    use super::*;
    use image::{Rgb, RgbImage};

    fn make_temp_png(dir: &std::path::Path, name: &str, color: [u8; 3]) -> String {
        let path = dir.join(name);
        let mut img = RgbImage::new(80, 60);
        for p in img.pixels_mut() {
            *p = Rgb(color);
        }
        img.save(&path).unwrap();
        path.to_string_lossy().to_string()
    }

    #[test]
    fn test_images_to_pdf_and_info() {
        let dir = tempfile::tempdir().unwrap();
        let img1 = make_temp_png(dir.path(), "a.png", [255, 0, 0]);
        let img2 = make_temp_png(dir.path(), "b.png", [0, 128, 255]);
        let out = dir.path().join("out.pdf").to_string_lossy().to_string();

        let created = images_to_pdf(&[img1, img2], &out).unwrap();
        assert_eq!(created.page_count, 2);
        assert!(created.file_size_bytes > 0);

        let info = pdf_info(&out).unwrap();
        assert_eq!(info.page_count, 2);
        assert_eq!(info.file_size_bytes, created.file_size_bytes);
    }

    #[test]
    fn test_pdf_merge() {
        let dir = tempfile::tempdir().unwrap();
        let img1 = make_temp_png(dir.path(), "a.png", [255, 0, 0]);
        let img2 = make_temp_png(dir.path(), "b.png", [0, 255, 0]);
        let img3 = make_temp_png(dir.path(), "c.png", [0, 0, 255]);
        let pdf1 = dir.path().join("p1.pdf").to_string_lossy().to_string();
        let pdf2 = dir.path().join("p2.pdf").to_string_lossy().to_string();
        let merged = dir.path().join("merged.pdf").to_string_lossy().to_string();

        images_to_pdf(&[img1, img2], &pdf1).unwrap();
        images_to_pdf(&[img3], &pdf2).unwrap();

        let info = pdf_merge(&[pdf1, pdf2], &merged).unwrap();
        assert_eq!(info.page_count, 3);
    }

    #[test]
    fn test_pdf_split_valid_range() {
        let dir = tempfile::tempdir().unwrap();
        let img1 = make_temp_png(dir.path(), "a.png", [255, 0, 0]);
        let img2 = make_temp_png(dir.path(), "b.png", [0, 255, 0]);
        let img3 = make_temp_png(dir.path(), "c.png", [0, 0, 255]);
        let src = dir.path().join("src.pdf").to_string_lossy().to_string();
        let split_out = dir.path().join("split.pdf").to_string_lossy().to_string();

        images_to_pdf(&[img1, img2, img3], &src).unwrap();
        let info = pdf_split(&src, "1, 3", &split_out).unwrap();
        assert_eq!(info.page_count, 2);
    }

    #[test]
    fn test_pdf_split_invalid_ranges_and_bad_file() {
        let dir = tempfile::tempdir().unwrap();
        let img1 = make_temp_png(dir.path(), "a.png", [100, 100, 100]);
        let src = dir.path().join("src.pdf").to_string_lossy().to_string();
        let out = dir.path().join("out.pdf").to_string_lossy().to_string();
        images_to_pdf(&[img1], &src).unwrap();

        assert!(pdf_split(&src, "0-1", &out).is_err());
        assert!(pdf_split(&src, "3-1", &out).is_err());
        assert!(pdf_split(&src, "5", &out).is_err());

        let bad = dir.path().join("bad.pdf");
        std::fs::write(&bad, b"not a pdf").unwrap();
        assert!(pdf_info(&bad.to_string_lossy()).is_err());
    }
}
