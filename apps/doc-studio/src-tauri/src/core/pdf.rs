use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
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
    let mut documents_pages: Vec<(ObjectId, Object)> = Vec::new();
    let mut documents_objects: BTreeMap<ObjectId, Object> = BTreeMap::new();
    let mut merged = Document::with_version("1.5");

    for mut doc in documents {
        doc.renumber_objects_with(max_id);
        max_id = doc.max_id + 1;

        for (_, object_id) in doc.get_pages() {
            if let Ok(obj) = doc.get_object(object_id) {
                documents_pages.push((object_id, obj.to_owned()));
            }
        }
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
                .iter()
                .map(|(id, _)| Object::Reference(*id))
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

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct PdfCompressResult {
    pub path: String,
    pub page_count: u32,
    pub original_bytes: u64,
    pub compressed_bytes: u64,
}

fn load_unencrypted_pdf(path: &str) -> Result<Document, String> {
    let doc = Document::load(path).map_err(|e| format!("Không thể mở file PDF: {}", e))?;
    if doc.is_encrypted() {
        return Err("File PDF có mật khẩu bảo vệ, chưa hỗ trợ xử lý trực tiếp.".to_string());
    }
    Ok(doc)
}

fn to_pdf_ascii(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    for ch in input.chars() {
        let mapped = match ch {
            'à' | 'á' | 'ạ' | 'ả' | 'ã' | 'â' | 'ầ' | 'ấ' | 'ậ' | 'ẩ' | 'ẫ' | 'ă' | 'ằ' | 'ắ' | 'ặ' | 'ẳ' | 'ẵ' => 'a',
            'À' | 'Á' | 'Ạ' | 'Ả' | 'Ã' | 'Â' | 'Ầ' | 'Ấ' | 'Ậ' | 'Ẩ' | 'Ẫ' | 'Ă' | 'Ằ' | 'Ắ' | 'Ặ' | 'Ẳ' | 'Ẵ' => 'A',
            'è' | 'é' | 'ẹ' | 'ẻ' | 'ẽ' | 'ê' | 'ề' | 'ế' | 'ệ' | 'ể' | 'ễ' => 'e',
            'È' | 'É' | 'Ẹ' | 'Ẻ' | 'Ẽ' | 'Ê' | 'Ề' | 'Ế' | 'Ệ' | 'Ể' | 'Ễ' => 'E',
            'ì' | 'í' | 'ị' | 'ỉ' | 'ĩ' => 'i',
            'Ì' | 'Í' | 'Ị' | 'Ỉ' | 'Ĩ' => 'I',
            'ò' | 'ó' | 'ọ' | 'ỏ' | 'õ' | 'ô' | 'ồ' | 'ố' | 'ộ' | 'ổ' | 'ỗ' | 'ơ' | 'ờ' | 'ớ' | 'ợ' | 'ở' | 'ỡ' => 'o',
            'Ò' | 'Ó' | 'Ọ' | 'Ỏ' | 'Õ' | 'Ô' | 'Ồ' | 'Ố' | 'Ộ' | 'Ổ' | 'Ỗ' | 'Ơ' | 'Ờ' | 'Ớ' | 'Ợ' | 'Ở' | 'Ỡ' => 'O',
            'ù' | 'ú' | 'ụ' | 'ủ' | 'ũ' | 'ư' | 'ừ' | 'ứ' | 'ự' | 'ử' | 'ữ' => 'u',
            'Ù' | 'Ú' | 'Ụ' | 'Ủ' | 'Ũ' | 'Ư' | 'Ừ' | 'Ứ' | 'Ự' | 'Ử' | 'Ữ' => 'U',
            'ỳ' | 'ý' | 'ỵ' | 'ỷ' | 'ỹ' => 'y',
            'Ỳ' | 'Ý' | 'Ỵ' | 'Ỷ' | 'Ỹ' => 'Y',
            'đ' => 'd',
            'Đ' => 'D',
            c if c.is_ascii() => c,
            _ => ' ',
        };
        out.push(mapped);
    }
    out
}

fn ensure_helvetica_font(doc: &mut Document, page_id: ObjectId, font_name: &[u8]) {
    let font_id = doc.add_object(dictionary! {
        "Type" => "Font",
        "Subtype" => "Type1",
        "BaseFont" => "Helvetica-Bold",
    });

    let resources_obj = doc
        .get_object(page_id)
        .ok()
        .and_then(|o| o.as_dict().ok())
        .and_then(|d| d.get(b"Resources").ok())
        .cloned();

    match resources_obj {
        Some(Object::Reference(res_id)) => {
            if let Ok(Object::Dictionary(res_dict)) = doc.get_object_mut(res_id) {
                if let Ok(Object::Dictionary(font_dict)) = res_dict.get_mut(b"Font") {
                    font_dict.set(font_name, Object::Reference(font_id));
                } else {
                    res_dict.set("Font", dictionary! { font_name => Object::Reference(font_id) });
                }
            }
        }
        Some(Object::Dictionary(mut res_dict)) => {
            if let Ok(Object::Dictionary(font_dict)) = res_dict.get_mut(b"Font") {
                font_dict.set(font_name, Object::Reference(font_id));
            } else {
                res_dict.set("Font", dictionary! { font_name => Object::Reference(font_id) });
            }
            if let Ok(Object::Dictionary(page_dict)) = doc.get_object_mut(page_id) {
                page_dict.set("Resources", Object::Dictionary(res_dict));
            }
        }
        _ => {
            let res = dictionary! {
                "Font" => dictionary! { font_name => Object::Reference(font_id) }
            };
            if let Ok(Object::Dictionary(page_dict)) = doc.get_object_mut(page_id) {
                page_dict.set("Resources", Object::Dictionary(res));
            }
        }
    }
}

fn append_page_overlay_stream(doc: &mut Document, page_id: ObjectId, overlay_bytes: Vec<u8>) {
    let overlay_id = doc.add_object(Stream::new(dictionary! {}, overlay_bytes));
    let existing = doc
        .get_object(page_id)
        .ok()
        .and_then(|o| o.as_dict().ok())
        .and_then(|d| d.get(b"Contents").ok())
        .cloned();

    let next_contents = match existing {
        Some(Object::Reference(id)) => {
            Object::Array(vec![Object::Reference(id), Object::Reference(overlay_id)])
        }
        Some(Object::Array(mut arr)) => {
            arr.push(Object::Reference(overlay_id));
            Object::Array(arr)
        }
        _ => Object::Reference(overlay_id),
    };

    if let Ok(Object::Dictionary(page_dict)) = doc.get_object_mut(page_id) {
        page_dict.set("Contents", next_contents);
    }
}

pub fn pdf_rotate(
    input_path: &str,
    page_ranges: &str,
    angle: i64,
    output_path: &str,
) -> Result<PdfInfo, String> {
    let norm = ((angle % 360) + 360) % 360;
    if ![90, 180, 270].contains(&norm) {
        return Err("Góc xoay PDF chỉ hỗ trợ 90, 180 hoặc 270 độ.".to_string());
    }
    let mut doc = load_unencrypted_pdf(input_path)?;
    let pages = doc.get_pages();
    let total = pages.len() as u32;
    let target: HashSet<u32> = if page_ranges.trim().is_empty()
        || page_ranges.trim().eq_ignore_ascii_case("all")
    {
        (1..=total).collect()
    } else {
        parse_page_ranges(page_ranges, total)?
    };

    for (page_num, page_id) in pages {
        if !target.contains(&page_num) {
            continue;
        }
        if let Ok(Object::Dictionary(dict)) = doc.get_object_mut(page_id) {
            let cur = dict
                .get(b"Rotate")
                .ok()
                .and_then(|o| o.as_i64().ok())
                .unwrap_or(0);
            dict.set("Rotate", Object::Integer((cur + norm) % 360));
        }
    }

    doc.compress();
    doc.save(output_path)
        .map_err(|e| format!("Không thể lưu file PDF đã xoay: {}", e))?;
    pdf_info(output_path)
}

pub fn pdf_delete_pages(
    input_path: &str,
    page_ranges: &str,
    output_path: &str,
) -> Result<PdfInfo, String> {
    let mut doc = load_unencrypted_pdf(input_path)?;
    let total = doc.get_pages().len() as u32;
    let del_set = parse_page_ranges(page_ranges, total)?;
    if del_set.len() as u32 >= total {
        return Err("Không thể xóa toàn bộ trang của file PDF.".to_string());
    }
    let mut to_delete: Vec<u32> = del_set.into_iter().collect();
    to_delete.sort_unstable();
    doc.delete_pages(&to_delete);
    doc.prune_objects();
    doc.compress();
    doc.save(output_path)
        .map_err(|e| format!("Không thể lưu file PDF sau khi xóa trang: {}", e))?;
    pdf_info(output_path)
}

pub fn pdf_reorder(
    input_path: &str,
    order_spec: &str,
    output_path: &str,
) -> Result<PdfInfo, String> {
    let mut doc = load_unencrypted_pdf(input_path)?;
    let pages = doc.get_pages();
    let total = pages.len() as u32;
    if total == 0 {
        return Err("File PDF không có trang nào.".to_string());
    }

    let order: Vec<u32> = if order_spec.trim().eq_ignore_ascii_case("reverse") {
        (1..=total).rev().collect()
    } else {
        let mut parsed = Vec::new();
        for part in order_spec.split(',') {
            let p: u32 = part
                .trim()
                .parse()
                .map_err(|_| format!("Thứ tự trang không hợp lệ: '{}'", part.trim()))?;
            if p == 0 || p > total {
                return Err(format!("Trang {} nằm ngoài phạm vi 1..{}.", p, total));
            }
            if parsed.contains(&p) {
                return Err(format!("Trang {} bị lặp lại trong thứ tự sắp xếp.", p));
            }
            parsed.push(p);
        }
        if parsed.is_empty() {
            return Err("Vui lòng nhập thứ tự trang (vd: 3, 1, 2) hoặc 'reverse'.".to_string());
        }
        parsed
    };

    let ordered_page_ids: Vec<ObjectId> = order
        .iter()
        .filter_map(|p| pages.get(p).copied())
        .collect();
    let ordered_kids: Vec<Object> = ordered_page_ids
        .iter()
        .map(|id| Object::Reference(*id))
        .collect();

    let pages_root_id = doc
        .catalog()
        .map_err(|e| format!("Lỗi đọc cấu trúc PDF: {}", e))?
        .get(b"Pages")
        .and_then(Object::as_reference)
        .map_err(|e| format!("Lỗi đọc danh sách trang PDF: {}", e))?;

    for page_id in &ordered_page_ids {
        if let Ok(Object::Dictionary(page_dict)) = doc.get_object_mut(*page_id) {
            page_dict.set("Parent", Object::Reference(pages_root_id));
        }
    }

    if let Ok(Object::Dictionary(pages_dict)) = doc.get_object_mut(pages_root_id) {
        pages_dict.set("Count", Object::Integer(ordered_kids.len() as i64));
        pages_dict.set("Kids", Object::Array(ordered_kids));
    }

    doc.prune_objects();
    doc.compress();
    doc.save(output_path)
        .map_err(|e| format!("Không thể lưu file PDF sau khi sắp xếp lại trang: {}", e))?;
    pdf_info(output_path)
}

pub fn pdf_add_watermark(
    input_path: &str,
    watermark_text: &str,
    output_path: &str,
) -> Result<PdfInfo, String> {
    let clean = to_pdf_ascii(watermark_text).trim().to_uppercase();
    if clean.is_empty() {
        return Err("Vui lòng nhập chữ Watermark.".to_string());
    }
    let mut doc = load_unencrypted_pdf(input_path)?;
    let pages: Vec<(u32, ObjectId)> = doc.get_pages().into_iter().collect();

    for (_, page_id) in pages {
        ensure_helvetica_font(&mut doc, page_id, b"FWM");
        let content = Content {
            operations: vec![
                Operation::new("q", vec![]),
                Operation::new("rg", vec![Object::Real(0.78), Object::Real(0.78), Object::Real(0.82)]),
                Operation::new("BT", vec![]),
                Operation::new("Tf", vec![Object::Name(b"FWM".to_vec()), Object::Real(48.0)]),
                // Diagonal rotation ~35 deg near center of A4
                Operation::new(
                    "Tm",
                    vec![
                        Object::Real(0.82),
                        Object::Real(0.57),
                        Object::Real(-0.57),
                        Object::Real(0.82),
                        Object::Real(140.0),
                        Object::Real(320.0),
                    ],
                ),
                Operation::new("Tj", vec![Object::string_literal(clean.clone())]),
                Operation::new("ET", vec![]),
                Operation::new("Q", vec![]),
            ],
        };
        let bytes = content
            .encode()
            .map_err(|e| format!("Lỗi mã hóa watermark: {}", e))?;
        append_page_overlay_stream(&mut doc, page_id, bytes);
    }

    doc.compress();
    doc.save(output_path)
        .map_err(|e| format!("Không thể lưu file PDF có Watermark: {}", e))?;
    pdf_info(output_path)
}

pub fn pdf_add_page_numbers(input_path: &str, output_path: &str) -> Result<PdfInfo, String> {
    let mut doc = load_unencrypted_pdf(input_path)?;
    let pages: Vec<(u32, ObjectId)> = doc.get_pages().into_iter().collect();
    let total = pages.len();

    for (page_num, page_id) in pages {
        ensure_helvetica_font(&mut doc, page_id, b"FPN");
        let label = format!("{} / {}", page_num, total);
        let content = Content {
            operations: vec![
                Operation::new("q", vec![]),
                Operation::new("rg", vec![Object::Real(0.35), Object::Real(0.35), Object::Real(0.4)]),
                Operation::new("BT", vec![]),
                Operation::new("Tf", vec![Object::Name(b"FPN".to_vec()), Object::Real(10.0)]),
                Operation::new("Td", vec![Object::Real(280.0), Object::Real(22.0)]),
                Operation::new("Tj", vec![Object::string_literal(label)]),
                Operation::new("ET", vec![]),
                Operation::new("Q", vec![]),
            ],
        };
        let bytes = content
            .encode()
            .map_err(|e| format!("Lỗi tạo số trang PDF: {}", e))?;
        append_page_overlay_stream(&mut doc, page_id, bytes);
    }

    doc.compress();
    doc.save(output_path)
        .map_err(|e| format!("Không thể lưu file PDF đã đánh số trang: {}", e))?;
    pdf_info(output_path)
}

pub fn pdf_compress(input_path: &str, output_path: &str) -> Result<PdfCompressResult, String> {
    let original_bytes = fs::metadata(input_path)
        .map_err(|e| format!("Không thể đọc dung lượng file PDF gốc: {}", e))?
        .len();
    let mut doc = load_unencrypted_pdf(input_path)?;
    doc.prune_objects();
    doc.renumber_objects();
    doc.compress();
    doc.save(output_path)
        .map_err(|e| format!("Không thể lưu file PDF nén: {}", e))?;
    let info = pdf_info(output_path)?;
    Ok(PdfCompressResult {
        path: info.path,
        page_count: info.page_count,
        original_bytes,
        compressed_bytes: info.file_size_bytes,
    })
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PdfPageEdit {
    pub page_num: u32,
    pub kind: String, // "whiteout" | "redact" | "highlight" | "image"
    pub x_norm: f32,
    pub y_norm: f32,
    pub w_norm: f32,
    pub h_norm: f32,
    pub image_data_url: Option<String>,
}

fn get_page_mediabox(doc: &Document, page_id: ObjectId) -> (f32, f32, f32, f32) {
    let extract = |obj: &Object| -> Option<(f32, f32, f32, f32)> {
        let arr = obj.as_array().ok()?;
        if arr.len() < 4 {
            return None;
        }
        let to_f = |o: &Object| -> Option<f32> {
            match o {
                Object::Real(v) => Some(*v),
                Object::Integer(v) => Some(*v as f32),
                _ => None,
            }
        };
        Some((to_f(&arr[0])?, to_f(&arr[1])?, to_f(&arr[2])?, to_f(&arr[3])?))
    };

    if let Ok(Object::Dictionary(dict)) = doc.get_object(page_id) {
        if let Ok(mb) = dict.get(b"MediaBox") {
            if let Some(box_vals) = extract(mb) {
                return box_vals;
            }
        }
        if let Ok(Object::Reference(parent_id)) = dict.get(b"Parent") {
            if let Ok(Object::Dictionary(pdict)) = doc.get_object(*parent_id) {
                if let Ok(mb) = pdict.get(b"MediaBox") {
                    if let Some(box_vals) = extract(mb) {
                        return box_vals;
                    }
                }
            }
        }
    }
    (0.0, 0.0, 595.28, 841.89)
}

fn attach_xobject_image(doc: &mut Document, page_id: ObjectId, xobj_name: &[u8], img_id: ObjectId) {
    let resources_obj = doc
        .get_object(page_id)
        .ok()
        .and_then(|o| o.as_dict().ok())
        .and_then(|d| d.get(b"Resources").ok())
        .cloned();

    match resources_obj {
        Some(Object::Reference(res_id)) => {
            if let Ok(Object::Dictionary(res_dict)) = doc.get_object_mut(res_id) {
                if let Ok(Object::Dictionary(xobj_dict)) = res_dict.get_mut(b"XObject") {
                    xobj_dict.set(xobj_name, Object::Reference(img_id));
                } else {
                    res_dict.set("XObject", dictionary! { xobj_name => Object::Reference(img_id) });
                }
            }
        }
        Some(Object::Dictionary(mut res_dict)) => {
            if let Ok(Object::Dictionary(xobj_dict)) = res_dict.get_mut(b"XObject") {
                xobj_dict.set(xobj_name, Object::Reference(img_id));
            } else {
                res_dict.set("XObject", dictionary! { xobj_name => Object::Reference(img_id) });
            }
            if let Ok(Object::Dictionary(page_dict)) = doc.get_object_mut(page_id) {
                page_dict.set("Resources", Object::Dictionary(res_dict));
            }
        }
        _ => {
            let res = dictionary! {
                "XObject" => dictionary! { xobj_name => Object::Reference(img_id) }
            };
            if let Ok(Object::Dictionary(page_dict)) = doc.get_object_mut(page_id) {
                page_dict.set("Resources", Object::Dictionary(res));
            }
        }
    }
}

fn add_rgba_image_xobject(doc: &mut Document, data_url: &str) -> Result<ObjectId, String> {
    let b64 = data_url
        .split_once(",")
        .map(|(_, s)| s)
        .unwrap_or(data_url);
    let raw_bytes = BASE64
        .decode(b64.trim())
        .map_err(|e| format!("Lỗi giải mã ảnh Base64: {}", e))?;
    let dyn_img = image::load_from_memory(&raw_bytes)
        .map_err(|e| format!("Không thể đọc dữ liệu ảnh chèn vào PDF: {}", e))?;
    let rgba = dyn_img.to_rgba8();
    let (w, h) = rgba.dimensions();

    let mut rgb_buf = Vec::with_capacity((w * h * 3) as usize);
    let mut alpha_buf = Vec::with_capacity((w * h) as usize);
    let mut has_transparency = false;

    for px in rgba.pixels() {
        rgb_buf.push(px[0]);
        rgb_buf.push(px[1]);
        rgb_buf.push(px[2]);
        alpha_buf.push(px[3]);
        if px[3] < 250 {
            has_transparency = true;
        }
    }

    let mut img_dict = dictionary! {
        "Type" => "XObject",
        "Subtype" => "Image",
        "Width" => w as i64,
        "Height" => h as i64,
        "ColorSpace" => "DeviceRGB",
        "BitsPerComponent" => 8,
    };

    if has_transparency {
        let mut smask_stream = Stream::new(
            dictionary! {
                "Type" => "XObject",
                "Subtype" => "Image",
                "Width" => w as i64,
                "Height" => h as i64,
                "ColorSpace" => "DeviceGray",
                "BitsPerComponent" => 8,
            },
            alpha_buf,
        );
        let _ = smask_stream.compress();
        let smask_id = doc.add_object(smask_stream);
        img_dict.set("SMask", Object::Reference(smask_id));
    }

    let mut img_stream = Stream::new(img_dict, rgb_buf);
    let _ = img_stream.compress();
    Ok(doc.add_object(img_stream))
}

pub fn pdf_unlock(input_path: &str, password: &str, output_path: &str) -> Result<PdfInfo, String> {
    let mut doc = Document::load(input_path)
        .map_err(|e| format!("Không thể đọc file PDF: {}", e))?;

    if doc.is_encrypted() {
        doc.decrypt(password).map_err(|_| {
            if password.is_empty() {
                "File PDF này yêu cầu mật khẩu mở trang. Vui lòng nhập mật khẩu của file để mở khóa.".to_string()
            } else {
                "Mật khẩu không đúng hoặc chuẩn mã hóa PDF chưa được hỗ trợ.".to_string()
            }
        })?;
        doc.trailer.remove(b"Encrypt");
    }

    doc.prune_objects();
    doc.compress();
    doc.save(output_path)
        .map_err(|e| format!("Không thể lưu file PDF đã mở khóa: {}", e))?;
    pdf_info(output_path)
}

pub fn pdf_edit_metadata(
    input_path: &str,
    title: &str,
    author: &str,
    subject: &str,
    keywords: &str,
    output_path: &str,
) -> Result<PdfInfo, String> {
    let mut doc = load_unencrypted_pdf(input_path)?;
    let info_dict = dictionary! {
        "Title" => Object::string_literal(to_pdf_ascii(title)),
        "Author" => Object::string_literal(to_pdf_ascii(author)),
        "Subject" => Object::string_literal(to_pdf_ascii(subject)),
        "Keywords" => Object::string_literal(to_pdf_ascii(keywords)),
        "Producer" => Object::string_literal("MrOffice - Developed by Nguyen Thanh"),
    };
    let info_id = doc.add_object(info_dict);
    doc.trailer.set("Info", Object::Reference(info_id));
    doc.compress();
    doc.save(output_path)
        .map_err(|e| format!("Không thể lưu metadata PDF: {}", e))?;
    pdf_info(output_path)
}

pub fn pdf_apply_edits(
    input_path: &str,
    edits: &[PdfPageEdit],
    output_path: &str,
) -> Result<PdfInfo, String> {
    if edits.is_empty() {
        return Err("Chưa có chỉnh sửa nào để áp dụng lên PDF.".to_string());
    }
    let mut doc = load_unencrypted_pdf(input_path)?;
    let pages = doc.get_pages();

    for (idx, edit) in edits.iter().enumerate() {
        let Some(&page_id) = pages.get(&edit.page_num) else {
            continue;
        };
        let (x0, y0, x1, y1) = get_page_mediabox(&doc, page_id);
        let page_w = (x1 - x0).abs().max(1.0);
        let page_h = (y1 - y0).abs().max(1.0);

        let rx = x0 + edit.x_norm.clamp(0.0, 1.0) * page_w;
        let rw = (edit.w_norm.clamp(0.005, 1.0) * page_w).max(2.0);
        let rh = (edit.h_norm.clamp(0.005, 1.0) * page_h).max(2.0);
        // Convert top-left normalized Y to PDF bottom-left Y
        let ry = y1 - (edit.y_norm.clamp(0.0, 1.0) * page_h) - rh;

        match edit.kind.as_str() {
            "whiteout" => {
                let content = Content {
                    operations: vec![
                        Operation::new("q", vec![]),
                        Operation::new("rg", vec![Object::Real(1.0), Object::Real(1.0), Object::Real(1.0)]),
                        Operation::new("re", vec![Object::Real(rx), Object::Real(ry), Object::Real(rw), Object::Real(rh)]),
                        Operation::new("f", vec![]),
                        Operation::new("Q", vec![]),
                    ],
                };
                if let Ok(bytes) = content.encode() {
                    append_page_overlay_stream(&mut doc, page_id, bytes);
                }
            }
            "redact" => {
                let content = Content {
                    operations: vec![
                        Operation::new("q", vec![]),
                        Operation::new("rg", vec![Object::Real(0.05), Object::Real(0.05), Object::Real(0.07)]),
                        Operation::new("re", vec![Object::Real(rx), Object::Real(ry), Object::Real(rw), Object::Real(rh)]),
                        Operation::new("f", vec![]),
                        Operation::new("Q", vec![]),
                    ],
                };
                if let Ok(bytes) = content.encode() {
                    append_page_overlay_stream(&mut doc, page_id, bytes);
                }
            }
            "highlight" => {
                let content = Content {
                    operations: vec![
                        Operation::new("q", vec![]),
                        Operation::new("RG", vec![Object::Real(0.95), Object::Real(0.76), Object::Real(0.05)]),
                        Operation::new("w", vec![Object::Real(2.0)]),
                        Operation::new("re", vec![Object::Real(rx), Object::Real(ry), Object::Real(rw), Object::Real(rh)]),
                        Operation::new("S", vec![]),
                        Operation::new("Q", vec![]),
                    ],
                };
                if let Ok(bytes) = content.encode() {
                    append_page_overlay_stream(&mut doc, page_id, bytes);
                }
            }
            "image" => {
                if let Some(ref data_url) = edit.image_data_url {
                    let img_id = add_rgba_image_xobject(&mut doc, data_url)?;
                    let name = format!("EDIMG{}", idx);
                    attach_xobject_image(&mut doc, page_id, name.as_bytes(), img_id);
                    let content = Content {
                        operations: vec![
                            Operation::new("q", vec![]),
                            Operation::new(
                                "cm",
                                vec![
                                    Object::Real(rw),
                                    Object::Real(0.0),
                                    Object::Real(0.0),
                                    Object::Real(rh),
                                    Object::Real(rx),
                                    Object::Real(ry),
                                ],
                            ),
                            Operation::new("Do", vec![Object::Name(name.into_bytes())]),
                            Operation::new("Q", vec![]),
                        ],
                    };
                    if let Ok(bytes) = content.encode() {
                        append_page_overlay_stream(&mut doc, page_id, bytes);
                    }
                }
            }
            _ => {}
        }
    }

    doc.compress();
    doc.save(output_path)
        .map_err(|e| format!("Không thể lưu file PDF đã chỉnh sửa: {}", e))?;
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

    #[test]
    fn test_pdf_pro_rotate_delete_reorder_watermark_numbers_compress() {
        let dir = tempfile::tempdir().unwrap();
        let img1 = make_temp_png(dir.path(), "1.png", [255, 0, 0]);
        let img2 = make_temp_png(dir.path(), "2.png", [0, 255, 0]);
        let img3 = make_temp_png(dir.path(), "3.png", [0, 0, 255]);
        let src = dir.path().join("src.pdf").to_string_lossy().to_string();
        images_to_pdf(&[img1, img2, img3], &src).unwrap();

        let rot_out = dir.path().join("rot.pdf").to_string_lossy().to_string();
        let rot_info = pdf_rotate(&src, "all", 90, &rot_out).unwrap();
        assert_eq!(rot_info.page_count, 3);

        let del_out = dir.path().join("del.pdf").to_string_lossy().to_string();
        let del_info = pdf_delete_pages(&src, "2", &del_out).unwrap();
        assert_eq!(del_info.page_count, 2);

        let rev_out = dir.path().join("rev.pdf").to_string_lossy().to_string();
        let rev_info = pdf_reorder(&src, "reverse", &rev_out).unwrap();
        assert_eq!(rev_info.page_count, 3);

        let wm_out = dir.path().join("wm.pdf").to_string_lossy().to_string();
        let wm_info = pdf_add_watermark(&src, "BẢN NHÁP", &wm_out).unwrap();
        assert_eq!(wm_info.page_count, 3);

        let pn_out = dir.path().join("pn.pdf").to_string_lossy().to_string();
        let pn_info = pdf_add_page_numbers(&src, &pn_out).unwrap();
        assert_eq!(pn_info.page_count, 3);

        let cmp_out = dir.path().join("cmp.pdf").to_string_lossy().to_string();
        let cmp = pdf_compress(&src, &cmp_out).unwrap();
        assert_eq!(cmp.page_count, 3);
        assert!(cmp.compressed_bytes > 0);

        let unlock_out = dir.path().join("unlocked.pdf").to_string_lossy().to_string();
        let unlocked = pdf_unlock(&src, "", &unlock_out).unwrap();
        assert_eq!(unlocked.page_count, 3);

        let meta_out = dir.path().join("meta.pdf").to_string_lossy().to_string();
        let meta_info = pdf_edit_metadata(&src, "Báo cáo", "An", "PDF", "rust", &meta_out).unwrap();
        assert_eq!(meta_info.page_count, 3);

        let edit_out = dir.path().join("edited.pdf").to_string_lossy().to_string();
        let edits = vec![
            PdfPageEdit {
                page_num: 1,
                kind: "whiteout".to_string(),
                x_norm: 0.1,
                y_norm: 0.1,
                w_norm: 0.3,
                h_norm: 0.08,
                image_data_url: None,
            },
            PdfPageEdit {
                page_num: 1,
                kind: "redact".to_string(),
                x_norm: 0.1,
                y_norm: 0.25,
                w_norm: 0.25,
                h_norm: 0.06,
                image_data_url: None,
            },
        ];
        let edited = pdf_apply_edits(&src, &edits, &edit_out).unwrap();
        assert_eq!(edited.page_count, 3);
    }
}
