use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use chrono::Utc;
use pulldown_cmark::{html as cmark_html, Options, Parser};
use quick_xml::events::Event;
use quick_xml::Reader;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs::{self, File};
use std::io::{Cursor, Read, Write};
use std::path::Path;
use zip::write::SimpleFileOptions;
use zip::{ZipArchive, ZipWriter};

fn default_columns() -> u8 {
    1
}

fn default_page_border() -> String {
    "none".to_string()
}

fn default_page_num_pos() -> String {
    "bottom-center".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct PageSetup {
    pub paper_size: String,   // "A4" | "A5" | "Letter"
    pub orientation: String,  // "portrait" | "landscape"
    pub margin_top_mm: u32,
    pub margin_right_mm: u32,
    pub margin_bottom_mm: u32,
    pub margin_left_mm: u32,
    pub header_text: String,
    pub footer_text: String,
    pub show_page_numbers: bool,
    #[serde(default = "default_page_num_pos")]
    pub page_number_position: String, // "top-center" (ND30) | "bottom-center" | "bottom-right"
    #[serde(default)]
    pub hide_first_page_number: bool, // true = ND30 (an so trang 1, danh tu trang 2)
    #[serde(default = "default_columns")]
    pub columns: u8,          // 1 | 2 | 3
    #[serde(default)]
    pub watermark: String,    // e.g. "BẢN NHÁP", "MẬT", ""
    #[serde(default = "default_page_border")]
    pub page_border: String,  // "none" | "single" | "double" | "dashed"
    #[serde(default)]
    pub page_bg: String,      // "" | "#ffffff" | "#fdfbf7" | "#f8fafc" | "#f0f9ff"
}

impl Default for PageSetup {
    fn default() -> Self {
        Self {
            paper_size: "A4".to_string(),
            orientation: "portrait".to_string(),
            margin_top_mm: 20,
            margin_right_mm: 20,
            margin_bottom_mm: 20,
            margin_left_mm: 20,
            header_text: String::new(),
            footer_text: String::new(),
            show_page_numbers: true,
            page_number_position: "bottom-center".to_string(),
            hide_first_page_number: false,
            columns: 1,
            watermark: String::new(),
            page_border: "none".to_string(),
            page_bg: String::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct DocComment {
    pub id: String,
    pub quote: String,
    pub text: String,
    pub created_at: String,
    pub resolved: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct DocVersion {
    pub id: String,
    pub label: String,
    pub saved_at: String,
    pub html: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct DocumentPayload {
    pub path: String,
    pub title: String,
    pub format: String,
    pub html: String,
    pub is_imported_docx: bool,
    #[serde(default)]
    pub page_setup: PageSetup,
    #[serde(default)]
    pub comments: Vec<DocComment>,
    #[serde(default)]
    pub versions: Vec<DocVersion>,
}

#[derive(Debug, Serialize, Deserialize)]
struct RodocFile {
    version: u32,
    title: String,
    html: String,
    updated_at: String,
    #[serde(default)]
    page_setup: PageSetup,
    #[serde(default)]
    comments: Vec<DocComment>,
    #[serde(default)]
    versions: Vec<DocVersion>,
}

fn file_stem_title(path: &str) -> String {
    Path::new(path)
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("Tài liệu mới")
        .to_string()
}

fn detect_format(path: &str) -> String {
    Path::new(path)
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.to_lowercase())
        .unwrap_or_else(|| "rodoc".to_string())
}

fn escape_xml(input: &str) -> String {
    input
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
}

fn unescape_html_entities(input: &str) -> String {
    input
        .replace("&nbsp;", " ")
        .replace("&quot;", "\"")
        .replace("&#39;", "'")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&amp;", "&")
}

pub fn open_document(path: &str) -> Result<DocumentPayload, String> {
    open_document_with_password(path, None)
}

pub fn open_document_with_password(
    path: &str,
    password: Option<&str>,
) -> Result<DocumentPayload, String> {
    let format = detect_format(path);
    match format.as_str() {
        "rodoc" => {
            let raw = fs::read_to_string(path)
                .map_err(|e| format!("Không thể đọc file .rodoc: {}", e))?;
            let json_text = if crate::core::crypto::is_encrypted_envelope(&raw) {
                match password {
                    Some(pw) if !pw.is_empty() => crate::core::crypto::decrypt_json(&raw, pw)?,
                    _ => return Err("PASSWORD_REQUIRED:File .rodoc này được khóa mật khẩu AES-256.".to_string()),
                }
            } else {
                raw
            };
            let parsed: RodocFile = serde_json::from_str(&json_text)
                .map_err(|e| format!("File .rodoc bị lỗi định dạng: {}", e))?;
            Ok(DocumentPayload {
                path: path.to_string(),
                title: parsed.title,
                format: "rodoc".to_string(),
                html: parsed.html,
                is_imported_docx: false,
                page_setup: parsed.page_setup,
                comments: parsed.comments,
                versions: parsed.versions,
            })
        }
        "docx" => {
            let (html, page_setup) = read_docx_to_html(path)?;
            Ok(DocumentPayload {
                path: path.to_string(),
                title: file_stem_title(path),
                format: "docx".to_string(),
                html,
                is_imported_docx: true,
                page_setup,
                comments: Vec::new(),
                versions: Vec::new(),
            })
        }
        "doc" => {
            let (html, page_setup) = read_legacy_doc_to_html(path)?;
            Ok(DocumentPayload {
                path: path.to_string(),
                title: file_stem_title(path),
                format: "docx".to_string(),
                html,
                is_imported_docx: true,
                page_setup,
                comments: Vec::new(),
                versions: Vec::new(),
            })
        }
        "md" | "markdown" => {
            let raw = fs::read_to_string(path)
                .map_err(|e| format!("Không thể đọc file Markdown: {}", e))?;
            let mut opts = Options::empty();
            opts.insert(Options::ENABLE_TABLES);
            opts.insert(Options::ENABLE_STRIKETHROUGH);
            let parser = Parser::new_ext(&raw, opts);
            let mut html = String::new();
            cmark_html::push_html(&mut html, parser);
            Ok(DocumentPayload {
                path: path.to_string(),
                title: file_stem_title(path),
                format: "md".to_string(),
                html,
                is_imported_docx: false,
                page_setup: PageSetup::default(),
                comments: Vec::new(),
                versions: Vec::new(),
            })
        }
        "txt" => {
            let raw = fs::read_to_string(path)
                .map_err(|e| format!("Không thể đọc file văn bản: {}", e))?;
            let html = raw
                .lines()
                .map(|line| {
                    if line.trim().is_empty() {
                        "<p></p>".to_string()
                    } else {
                        format!("<p>{}</p>", escape_xml(line))
                    }
                })
                .collect::<Vec<_>>()
                .join("");
            Ok(DocumentPayload {
                path: path.to_string(),
                title: file_stem_title(path),
                format: "txt".to_string(),
                html,
                is_imported_docx: false,
                page_setup: PageSetup::default(),
                comments: Vec::new(),
                versions: Vec::new(),
            })
        }
        "html" | "htm" => {
            let raw = fs::read_to_string(path)
                .map_err(|e| format!("Không thể đọc file HTML: {}", e))?;
            let html = extract_html_body(&raw);
            Ok(DocumentPayload {
                path: path.to_string(),
                title: file_stem_title(path),
                format: "html".to_string(),
                html,
                is_imported_docx: false,
                page_setup: PageSetup::default(),
                comments: Vec::new(),
                versions: Vec::new(),
            })
        }
        other => Err(format!("Định dạng .{} chưa được hỗ trợ.", other)),
    }
}

pub fn save_document(
    path: &str,
    title: &str,
    html: &str,
    format: &str,
) -> Result<String, String> {
    save_document_with_setup(path, title, html, format, None)
}

pub fn save_document_with_setup(
    path: &str,
    title: &str,
    html: &str,
    format: &str,
    page_setup: Option<PageSetup>,
) -> Result<String, String> {
    save_document_full(path, title, html, format, page_setup, Vec::new(), Vec::new())
}

pub fn save_document_full(
    path: &str,
    title: &str,
    html: &str,
    format: &str,
    page_setup: Option<PageSetup>,
    comments: Vec<DocComment>,
    versions: Vec<DocVersion>,
) -> Result<String, String> {
    save_document_full_with_password(path, title, html, format, page_setup, comments, versions, None)
}

pub fn save_document_full_with_password(
    path: &str,
    title: &str,
    html: &str,
    format: &str,
    page_setup: Option<PageSetup>,
    comments: Vec<DocComment>,
    versions: Vec<DocVersion>,
    password: Option<&str>,
) -> Result<String, String> {
    let setup = page_setup.unwrap_or_default();
    let fmt = format.to_lowercase();
    match fmt.as_str() {
        "rodoc" => {
            let doc = RodocFile {
                version: 3,
                title: title.to_string(),
                html: html.to_string(),
                updated_at: Utc::now().to_rfc3339(),
                page_setup: setup,
                comments,
                versions,
            };
            let json = serde_json::to_string_pretty(&doc)
                .map_err(|e| format!("Lỗi tuần tự hóa .rodoc: {}", e))?;
            let final_data = match password {
                Some(pw) if !pw.is_empty() => crate::core::crypto::encrypt_json(&json, pw)?,
                _ => json,
            };
            fs::write(path, final_data).map_err(|e| format!("Không thể lưu file .rodoc: {}", e))?;
            Ok(path.to_string())
        }
        "docx" => {
            write_html_to_docx(path, html, &setup)?;
            Ok(path.to_string())
        }
        "md" | "markdown" => {
            let md = html_to_markdown(html);
            fs::write(path, md).map_err(|e| format!("Không thể lưu file Markdown: {}", e))?;
            Ok(path.to_string())
        }
        "txt" => {
            let txt = html_to_plain_text(html);
            fs::write(path, txt).map_err(|e| format!("Không thể lưu file .txt: {}", e))?;
            Ok(path.to_string())
        }
        "html" | "htm" => {
            let full_html = format!(
                "<!doctype html>\n<html lang=\"vi\">\n<head>\n<meta charset=\"UTF-8\">\n<title>{}</title>\n</head>\n<body>\n{}\n</body>\n</html>\n",
                escape_xml(title),
                html
            );
            fs::write(path, full_html).map_err(|e| format!("Không thể lưu file HTML: {}", e))?;
            Ok(path.to_string())
        }
        other => Err(format!("Không hỗ trợ lưu định dạng .{}", other)),
    }
}

fn find_ascii_ci(haystack: &str, needle: &str) -> Option<usize> {
    let h = haystack.as_bytes();
    let n = needle.as_bytes();
    if n.is_empty() || n.len() > h.len() {
        return None;
    }
    h.windows(n.len()).position(|w| w.eq_ignore_ascii_case(n))
}

fn rfind_ascii_ci(haystack: &str, needle: &str) -> Option<usize> {
    let h = haystack.as_bytes();
    let n = needle.as_bytes();
    if n.is_empty() || n.len() > h.len() {
        return None;
    }
    h.windows(n.len()).rposition(|w| w.eq_ignore_ascii_case(n))
}

fn extract_html_body(raw: &str) -> String {
    if let Some(body_start) = find_ascii_ci(raw, "<body") {
        if let Some(gt_offset) = raw[body_start..].find('>') {
            let content_start = body_start + gt_offset + 1;
            if let Some(body_end) = rfind_ascii_ci(&raw[content_start..], "</body>") {
                return raw[content_start..content_start + body_end]
                    .trim()
                    .to_string();
            }
        }
    }
    raw.to_string()
}

fn html_to_plain_text(html: &str) -> String {
    let mut out = String::new();
    let mut in_tag = false;
    let mut tag_buf = String::new();

    for ch in html.chars() {
        match ch {
            '<' => {
                in_tag = true;
                tag_buf.clear();
            }
            '>' => {
                in_tag = false;
                let tag = tag_buf.trim().to_lowercase();
                if tag.starts_with("/p")
                    || tag.starts_with("/h1")
                    || tag.starts_with("/h2")
                    || tag.starts_with("/h3")
                    || tag.starts_with("/li")
                    || tag.starts_with("/tr")
                    || tag.starts_with("br")
                {
                    if !out.ends_with('\n') {
                        out.push('\n');
                    }
                } else if tag.starts_with("/td") || tag.starts_with("/th") {
                    out.push('\t');
                }
            }
            _ => {
                if in_tag {
                    tag_buf.push(ch);
                } else {
                    out.push(ch);
                }
            }
        }
    }
    unescape_html_entities(out.trim())
}

fn html_to_markdown(html: &str) -> String {
    let blocks = parse_html_blocks(html);
    let mut lines = Vec::new();
    for block in blocks {
        match block {
            DocBlock::Heading { level, runs, .. } => {
                let hashes = "#".repeat(level.clamp(1, 3) as usize);
                lines.push(format!("{} {}", hashes, runs_to_markdown(&runs)));
            }
            DocBlock::Paragraph { runs, .. } => {
                lines.push(runs_to_markdown(&runs));
            }
            DocBlock::ListItem(runs) => {
                lines.push(format!("- {}", runs_to_markdown(&runs)));
            }
            DocBlock::Table { rows, .. } => {
                for (i, row) in rows.iter().enumerate() {
                    let cols: Vec<String> = row.iter().map(|c| runs_to_markdown(c)).collect();
                    lines.push(format!("| {} |", cols.join(" | ")));
                    if i == 0 {
                        let sep = vec!["---"; cols.len()].join(" | ");
                        lines.push(format!("| {} |", sep));
                    }
                }
            }
            DocBlock::Image(data_url) => {
                lines.push(format!("![]({})", data_url));
            }
        }
    }
    lines.join("\n\n")
}

fn runs_to_markdown(runs: &[InlineRun]) -> String {
    let mut out = String::new();
    for run in runs {
        let mut s = run.text.clone();
        if run.bold {
            s = format!("**{}**", s);
        }
        if run.italic {
            s = format!("*{}*", s);
        }
        out.push_str(&s);
    }
    out
}

#[derive(Debug, Clone, Default)]
struct InlineRun {
    text: String,
    bold: bool,
    italic: bool,
    underline: bool,
    sub: bool,
    sup: bool,
    font_family: Option<String>,
    font_size_pt: Option<f32>,
    color_hex: Option<String>,
}

#[derive(Debug, Clone)]
enum DocBlock {
    Heading {
        level: u8,
        align: Option<String>,
        runs: Vec<InlineRun>,
    },
    Paragraph {
        align: Option<String>,
        line_height: Option<f32>,
        runs: Vec<InlineRun>,
    },
    ListItem(Vec<InlineRun>),
    Table {
        rows: Vec<Vec<Vec<InlineRun>>>,
        borderless: bool,
    },
    Image(String),
}

fn extract_ooxml_part_text(xml: &str) -> String {
    let mut reader = Reader::from_str(xml);
    let mut buf = Vec::new();
    let mut in_t = false;
    let mut out = String::new();
    loop {
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(ref e)) => {
                if local_name(e.name().as_ref()) == b"t" {
                    in_t = true;
                }
            }
            Ok(Event::Text(e)) if in_t => {
                if let Ok(t) = e.unescape() {
                    out.push_str(&t);
                }
            }
            Ok(Event::End(ref e)) => {
                let q = e.name();
                let loc = local_name(q.as_ref());
                if loc == b"t" {
                    in_t = false;
                } else if loc == b"p" && !out.is_empty() && !out.ends_with(' ') {
                    out.push(' ');
                }
            }
            Ok(Event::Eof) | Err(_) => break,
            _ => {}
        }
        buf.clear();
    }
    out.trim().to_string()
}

fn parse_docx_default_style(xml: &str) -> (Option<String>, Option<f32>) {
    let mut reader = Reader::from_str(xml);
    let mut buf = Vec::new();
    let mut in_rpr_default = false;
    let mut def_font: Option<String> = None;
    let mut def_size: Option<f32> = None;
    loop {
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(ref e)) | Ok(Event::Empty(ref e)) => {
                let q = e.name();
                let loc = local_name(q.as_ref());
                if loc == b"rPrDefault" {
                    in_rpr_default = true;
                } else if in_rpr_default && loc == b"rFonts" && def_font.is_none() {
                    for attr in e.attributes().flatten() {
                        let k = local_name(attr.key.as_ref());
                        if k == b"ascii" || k == b"hAnsi" {
                            let v = attr.unescape_value().unwrap_or_default().to_string();
                            if !v.is_empty() {
                                def_font = Some(v);
                                break;
                            }
                        }
                    }
                } else if in_rpr_default && loc == b"sz" && def_size.is_none() {
                    for attr in e.attributes().flatten() {
                        if local_name(attr.key.as_ref()) == b"val" {
                            if let Ok(hp) = attr.unescape_value().unwrap_or_default().parse::<f32>() {
                                if hp > 0.0 {
                                    def_size = Some(hp / 2.0);
                                }
                            }
                        }
                    }
                }
            }
            Ok(Event::End(ref e)) => {
                if local_name(e.name().as_ref()) == b"rPrDefault" {
                    in_rpr_default = false;
                }
            }
            Ok(Event::Eof) | Err(_) => break,
            _ => {}
        }
        buf.clear();
    }
    (def_font, def_size)
}

fn parse_docx_ordered_num_ids(xml: &str) -> HashMap<String, bool> {
    // Map abstractNumId -> is_ordered, then numId -> is_ordered
    let mut abstract_ordered: HashMap<String, bool> = HashMap::new();
    let mut num_to_abstract: HashMap<String, String> = HashMap::new();
    let mut reader = Reader::from_str(xml);
    let mut buf = Vec::new();
    let mut cur_abs: Option<String> = None;
    let mut cur_num: Option<String> = None;
    loop {
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(ref e)) | Ok(Event::Empty(ref e)) => {
                let q = e.name();
                let loc = local_name(q.as_ref());
                if loc == b"abstractNum" {
                    for attr in e.attributes().flatten() {
                        if local_name(attr.key.as_ref()) == b"abstractNumId" {
                            cur_abs = Some(attr.unescape_value().unwrap_or_default().to_string());
                        }
                    }
                } else if loc == b"numFmt" {
                    if let Some(ref abs_id) = cur_abs {
                        if !abstract_ordered.contains_key(abs_id) {
                            for attr in e.attributes().flatten() {
                                if local_name(attr.key.as_ref()) == b"val" {
                                    let v = attr.unescape_value().unwrap_or_default().to_lowercase();
                                    let ordered = v != "bullet" && v != "none";
                                    abstract_ordered.insert(abs_id.clone(), ordered);
                                }
                            }
                        }
                    }
                } else if loc == b"num" {
                    for attr in e.attributes().flatten() {
                        if local_name(attr.key.as_ref()) == b"numId" {
                            cur_num = Some(attr.unescape_value().unwrap_or_default().to_string());
                        }
                    }
                } else if loc == b"abstractNumId" {
                    if let Some(ref nid) = cur_num {
                        for attr in e.attributes().flatten() {
                            if local_name(attr.key.as_ref()) == b"val" {
                                num_to_abstract.insert(nid.clone(), attr.unescape_value().unwrap_or_default().to_string());
                            }
                        }
                    }
                }
            }
            Ok(Event::End(ref e)) => {
                let q = e.name();
                let loc = local_name(q.as_ref());
                if loc == b"abstractNum" { cur_abs = None; }
                else if loc == b"num" { cur_num = None; }
            }
            Ok(Event::Eof) | Err(_) => break,
            _ => {}
        }
        buf.clear();
    }
    let mut out = HashMap::new();
    for (nid, aid) in num_to_abstract {
        if let Some(&ord) = abstract_ordered.get(&aid) {
            out.insert(nid, ord);
        }
    }
    out
}

fn map_word_highlight_color(name: &str) -> Option<&'static str> {
    match name.to_lowercase().as_str() {
        "yellow" => Some("#fef08a"),
        "green" => Some("#bbf7d0"),
        "cyan" => Some("#a5f3fc"),
        "magenta" => Some("#f5d0fe"),
        "blue" => Some("#bfdbfe"),
        "red" => Some("#fecaca"),
        "lightgray" | "lightGray" => Some("#e5e7eb"),
        "darkgray" | "darkGray" => Some("#9ca3af"),
        _ => None,
    }
}

fn read_docx_to_html(path: &str) -> Result<(String, PageSetup), String> {
    let file = File::open(path).map_err(|e| format!("Không thể mở file .docx: {}", e))?;
    let mut archive = ZipArchive::new(file)
        .map_err(|e| format!("File .docx không hợp lệ (không phải gói ZIP OOXML): {}", e))?;

    // 1. Parse relationships for embedded images
    let mut rel_images: HashMap<String, String> = HashMap::new();
    let rels_xml_opt = {
        if let Ok(mut rels_file) = archive.by_name("word/_rels/document.xml.rels") {
            let mut rels_xml = String::new();
            rels_file
                .read_to_string(&mut rels_xml)
                .map_err(|e| format!("Lỗi đọc quan hệ trong .docx: {}", e))?;
            Some(rels_xml)
        } else {
            None
        }
    };
    if let Some(rels_xml) = rels_xml_opt {
        let mut reader = Reader::from_str(&rels_xml);
        let mut buf = Vec::new();
        let mut pairs: Vec<(String, String)> = Vec::new();
        loop {
            match reader.read_event_into(&mut buf) {
                Ok(Event::Empty(e)) | Ok(Event::Start(e)) => {
                    if e.name().as_ref().ends_with(b"Relationship") {
                        let mut id = String::new();
                        let mut target = String::new();
                        for attr in e.attributes().flatten() {
                            let key = attr.key.as_ref();
                            let val = attr.unescape_value().unwrap_or_default().to_string();
                            if key == b"Id" {
                                id = val;
                            } else if key == b"Target" {
                                target = val;
                            }
                        }
                        let norm = target.trim_start_matches('/').trim_start_matches("../");
                        if !id.is_empty() && (norm.starts_with("media/") || norm.starts_with("word/media/")) {
                            let zip_key = if norm.starts_with("word/") {
                                norm.to_string()
                            } else {
                                format!("word/{}", norm)
                            };
                            pairs.push((id, zip_key));
                        }
                    }
                }
                Ok(Event::Eof) => break,
                Err(_) => break,
                _ => {}
            }
            buf.clear();
        }

        for (id, zip_path) in pairs {
            if let Ok(mut media) = archive.by_name(&zip_path) {
                let mut bytes = Vec::new();
                if media.read_to_end(&mut bytes).is_ok() {
                    let mime = if zip_path.ends_with(".jpg") || zip_path.ends_with(".jpeg") {
                        "image/jpeg"
                    } else if zip_path.ends_with(".webp") {
                        "image/webp"
                    } else if zip_path.ends_with(".gif") {
                        "image/gif"
                    } else {
                        "image/png"
                    };
                    rel_images.insert(id, format!("data:{};base64,{}", mime, BASE64.encode(&bytes)));
                }
            }
        }
    }

    // 1b. Read optional default styles, numbering, header & footer
    let (doc_default_font, doc_default_size) = archive
        .by_name("word/styles.xml")
        .ok()
        .and_then(|mut f| {
            let mut s = String::new();
            f.read_to_string(&mut s).ok().map(|_| parse_docx_default_style(&s))
        })
        .unwrap_or((None, None));

    let ordered_nums = archive
        .by_name("word/numbering.xml")
        .ok()
        .and_then(|mut f| {
            let mut s = String::new();
            f.read_to_string(&mut s).ok().map(|_| parse_docx_ordered_num_ids(&s))
        })
        .unwrap_or_default();

    let mut page_setup = PageSetup::default();
    if let Ok(mut hf) = archive.by_name("word/header1.xml") {
        let mut s = String::new();
        if hf.read_to_string(&mut s).is_ok() {
            page_setup.header_text = extract_ooxml_part_text(&s);
        }
    }
    if let Ok(mut ff) = archive.by_name("word/footer1.xml") {
        let mut s = String::new();
        if ff.read_to_string(&mut s).is_ok() {
            page_setup.footer_text = extract_ooxml_part_text(&s);
        }
    }

    // 2. Read word/document.xml
    let mut doc_xml = String::new();
    {
        let mut doc_file = archive
            .by_name("word/document.xml")
            .map_err(|_| "File .docx thiếu word/document.xml.".to_string())?;
        doc_file
            .read_to_string(&mut doc_xml)
            .map_err(|e| format!("Không thể đọc nội dung word/document.xml: {}", e))?;
    }

    let mut reader = Reader::from_str(&doc_xml);
    let mut buf = Vec::new();
    let mut html = String::new();

    let mut in_table = false;
    let mut tbl_open_idx: Option<usize> = None;
    let mut in_tr = false;
    let mut in_tc = false;
    let mut in_tc_pr = false;
    let mut tc_colspan: u32 = 1;
    let mut tc_bg: Option<String> = None;
    let mut tc_buf = String::new();
    let mut active_list_tag: Option<&'static str> = None;

    let mut in_p = false;
    let mut in_num_pr = false;
    let mut p_heading: Option<u8> = None;
    let mut p_is_list = false;
    let mut p_list_ordered = false;
    let mut p_align: Option<String> = None;
    let mut p_line_height: Option<f32> = None;
    let mut p_indent_pt: Option<f32> = None;
    let mut p_margin_left_pt: Option<f32> = None;
    let mut p_content = String::new();

    let mut in_r = false;
    let mut r_bold = false;
    let mut r_italic = false;
    let mut r_underline = false;
    let mut r_strike = false;
    let mut r_vert: Option<String> = None;
    let mut r_font: Option<String> = None;
    let mut r_size_pt: Option<f32> = None;
    let mut r_color: Option<String> = None;
    let mut r_bg: Option<String> = None;
    let mut in_t = false;
    let mut r_text = String::new();
    let mut pending_img_w_px: Option<u32> = None;

    let flush_run = |r_text: &mut String,
                     r_bold: bool,
                     r_italic: bool,
                     r_underline: bool,
                     r_strike: bool,
                     r_vert: &Option<String>,
                     r_font: &Option<String>,
                     r_size_pt: Option<f32>,
                     r_color: &Option<String>,
                     r_bg: &Option<String>,
                     p_content: &mut String| {
        if r_text.is_empty() {
            return;
        }
        let mut seg = escape_xml(r_text);
        let mut styles = Vec::new();
        if let Some(ref f) = r_font {
            styles.push(format!("font-family: {}", escape_xml(f)));
        }
        if let Some(sz) = r_size_pt {
            styles.push(format!("font-size: {}pt", sz));
        }
        if let Some(ref c) = r_color {
            styles.push(format!("color: #{}", escape_xml(c)));
        }
        if let Some(ref bg) = r_bg {
            styles.push(format!("background-color: {}", escape_xml(bg)));
        }
        if !styles.is_empty() {
            seg = format!("<span style=\"{}\">{}</span>", styles.join("; "), seg);
        }
        if r_strike {
            seg = format!("<s>{}</s>", seg);
        }
        if let Some(ref v) = r_vert {
            if v == "superscript" {
                seg = format!("<sup>{}</sup>", seg);
            } else if v == "subscript" {
                seg = format!("<sub>{}</sub>", seg);
            }
        }
        if r_underline {
            seg = format!("<u>{}</u>", seg);
        }
        if r_italic {
            seg = format!("<em>{}</em>", seg);
        }
        if r_bold {
            seg = format!("<strong>{}</strong>", seg);
        }
        p_content.push_str(&seg);
        r_text.clear();
    };

    loop {
        let ev = reader.read_event_into(&mut buf);
        match ev {
            Ok(Event::Start(ref e)) | Ok(Event::Empty(ref e)) => {
                let is_empty = matches!(ev, Ok(Event::Empty(_)));
                let name = e.name();
                let local = local_name(name.as_ref());
                match local {
                    b"tbl" if !is_empty => {
                        if let Some(tag) = active_list_tag.take() {
                            html.push_str(&format!("</{}>", tag));
                        }
                        in_table = true;
                        tbl_open_idx = Some(html.len());
                        html.push_str("<table><tbody>");
                    }
                    b"top" if in_table && !in_tr => {
                        for attr in e.attributes().flatten() {
                            if local_name(attr.key.as_ref()) == b"val" {
                                let v = attr.unescape_value().unwrap_or_default();
                                if v.eq_ignore_ascii_case("none") || v.eq_ignore_ascii_case("nil") {
                                    if let Some(idx) = tbl_open_idx.take() {
                                        if html.get(idx..idx + 7) == Some("<table>") {
                                            html.replace_range(idx..idx + 7, "<table data-borderless=\"true\">");
                                        }
                                    }
                                }
                            }
                        }
                    }
                    b"tr" if in_table && !is_empty => {
                        in_tr = true;
                        html.push_str("<tr>");
                    }
                    b"tc" if in_tr && !is_empty => {
                        in_tc = true;
                        tc_colspan = 1;
                        tc_bg = None;
                        tc_buf.clear();
                    }
                    b"tcPr" if in_tc && !is_empty => {
                        in_tc_pr = true;
                    }
                    b"gridSpan" if in_tc_pr => {
                        for attr in e.attributes().flatten() {
                            if local_name(attr.key.as_ref()) == b"val" {
                                if let Ok(n) = attr.unescape_value().unwrap_or_default().parse::<u32>() {
                                    if n > 1 {
                                        tc_colspan = n;
                                    }
                                }
                            }
                        }
                    }
                    b"shd" if in_tc_pr => {
                        for attr in e.attributes().flatten() {
                            if local_name(attr.key.as_ref()) == b"fill" {
                                let v = attr.unescape_value().unwrap_or_default().to_string();
                                if v.len() == 6 && v.chars().all(|c| c.is_ascii_hexdigit()) && !v.eq_ignore_ascii_case("FFFFFF") {
                                    tc_bg = Some(format!("#{}", v));
                                }
                            }
                        }
                    }
                    b"p" if !is_empty => {
                        in_p = true;
                        p_heading = None;
                        p_is_list = false;
                        p_list_ordered = false;
                        p_align = None;
                        p_line_height = None;
                        p_indent_pt = None;
                        p_margin_left_pt = None;
                        p_content.clear();
                    }
                    b"jc" if in_p => {
                        for attr in e.attributes().flatten() {
                            if local_name(attr.key.as_ref()) == b"val" {
                                let v = attr.unescape_value().unwrap_or_default().to_lowercase();
                                p_align = match v.as_str() {
                                    "center" => Some("center".to_string()),
                                    "right" => Some("right".to_string()),
                                    "both" | "justify" => Some("justify".to_string()),
                                    "left" => Some("left".to_string()),
                                    _ => None,
                                };
                            }
                        }
                    }
                    b"spacing" if in_p && !in_r => {
                        for attr in e.attributes().flatten() {
                            if local_name(attr.key.as_ref()) == b"line" {
                                if let Ok(line_240) = attr.unescape_value().unwrap_or_default().parse::<f32>() {
                                    let ratio = line_240 / 240.0;
                                    if (0.9..=3.0).contains(&ratio) {
                                        p_line_height = Some((ratio * 100.0).round() / 100.0);
                                    }
                                }
                            }
                        }
                    }
                    b"ind" if in_p && !in_r => {
                        for attr in e.attributes().flatten() {
                            let k = local_name(attr.key.as_ref());
                            if k == b"firstLine" {
                                if let Ok(tw) = attr.unescape_value().unwrap_or_default().parse::<f32>() {
                                    if tw > 0.0 {
                                        p_indent_pt = Some((tw / 20.0).min(120.0));
                                    }
                                }
                            } else if k == b"left" {
                                if let Ok(tw) = attr.unescape_value().unwrap_or_default().parse::<f32>() {
                                    if tw > 0.0 {
                                        p_margin_left_pt = Some((tw / 20.0).min(180.0));
                                    }
                                }
                            }
                        }
                    }
                    b"pStyle" if in_p => {
                        for attr in e.attributes().flatten() {
                            if local_name(attr.key.as_ref()) == b"val" {
                                let v = attr.unescape_value().unwrap_or_default().to_lowercase();
                                if v.contains("heading1") || v == "1" || v == "title" {
                                    p_heading = Some(1);
                                } else if v.contains("heading2") || v == "2" || v == "subtitle" {
                                    p_heading = Some(2);
                                } else if v.contains("heading3") || v == "3" {
                                    p_heading = Some(3);
                                }
                            }
                        }
                    }
                    b"numPr" if in_p && !is_empty => {
                        in_num_pr = true;
                        p_is_list = true;
                    }
                    b"numId" if in_num_pr => {
                        for attr in e.attributes().flatten() {
                            if local_name(attr.key.as_ref()) == b"val" {
                                let id = attr.unescape_value().unwrap_or_default().to_string();
                                if id == "0" {
                                    p_is_list = false;
                                } else if let Some(&ord) = ordered_nums.get(&id) {
                                    p_list_ordered = ord;
                                }
                            }
                        }
                    }
                    b"pgSz" => {
                        let mut w_tw: f64 = 0.0;
                        let mut h_tw: f64 = 0.0;
                        for attr in e.attributes().flatten() {
                            let k = local_name(attr.key.as_ref());
                            let v = attr.unescape_value().unwrap_or_default().to_lowercase();
                            if k == b"orient" && v == "landscape" {
                                page_setup.orientation = "landscape".to_string();
                            } else if k == b"w" {
                                w_tw = v.parse::<f64>().unwrap_or(0.0);
                            } else if k == b"h" {
                                h_tw = v.parse::<f64>().unwrap_or(0.0);
                            }
                        }
                        if w_tw > 0.0 && h_tw > 0.0 {
                            if w_tw > h_tw {
                                page_setup.orientation = "landscape".to_string();
                            }
                            let short_mm = w_tw.min(h_tw) / 56.6929;
                            let long_mm = w_tw.max(h_tw) / 56.6929;
                            if short_mm < 170.0 {
                                page_setup.paper_size = "A5".to_string();
                            } else if (short_mm - 215.9).abs() < 4.0 && (long_mm - 279.4).abs() < 6.0 {
                                page_setup.paper_size = "Letter".to_string();
                            } else {
                                page_setup.paper_size = "A4".to_string();
                            }
                        }
                    }
                    b"pgMar" => {
                        for attr in e.attributes().flatten() {
                            let k = local_name(attr.key.as_ref());
                            if let Ok(tw) = attr.unescape_value().unwrap_or_default().parse::<f64>() {
                                let mm = (tw / 56.6929).round().clamp(5.0, 60.0) as u32;
                                match k {
                                    b"top" => page_setup.margin_top_mm = mm,
                                    b"right" => page_setup.margin_right_mm = mm,
                                    b"bottom" => page_setup.margin_bottom_mm = mm,
                                    b"left" => page_setup.margin_left_mm = mm,
                                    _ => {}
                                }
                            }
                        }
                    }
                    b"r" if in_p && !is_empty => {
                        in_r = true;
                        r_bold = false;
                        r_italic = false;
                        r_underline = false;
                        r_strike = false;
                        r_vert = None;
                        r_font = doc_default_font.clone();
                        r_size_pt = doc_default_size;
                        r_color = None;
                        r_bg = None;
                        r_text.clear();
                    }
                    b"b" if in_r => r_bold = ooxml_flag_enabled(e),
                    b"i" if in_r => r_italic = ooxml_flag_enabled(e),
                    b"u" if in_r => r_underline = ooxml_flag_enabled(e),
                    b"strike" | b"dstrike" if in_r => r_strike = ooxml_flag_enabled(e),
                    b"vertAlign" if in_r => {
                        for attr in e.attributes().flatten() {
                            if local_name(attr.key.as_ref()) == b"val" {
                                let v = attr.unescape_value().unwrap_or_default().to_lowercase();
                                if v == "superscript" || v == "subscript" {
                                    r_vert = Some(v);
                                }
                            }
                        }
                    }
                    b"highlight" if in_r => {
                        for attr in e.attributes().flatten() {
                            if local_name(attr.key.as_ref()) == b"val" {
                                let v = attr.unescape_value().unwrap_or_default().to_string();
                                if let Some(hex) = map_word_highlight_color(&v) {
                                    r_bg = Some(hex.to_string());
                                }
                            }
                        }
                    }
                    b"shd" if in_r => {
                        for attr in e.attributes().flatten() {
                            if local_name(attr.key.as_ref()) == b"fill" {
                                let v = attr.unescape_value().unwrap_or_default().to_string();
                                if v.len() == 6 && v.chars().all(|c| c.is_ascii_hexdigit()) && !v.eq_ignore_ascii_case("FFFFFF") {
                                    r_bg = Some(format!("#{}", v));
                                }
                            }
                        }
                    }
                    b"rFonts" if in_r => {
                        for attr in e.attributes().flatten() {
                            let k = local_name(attr.key.as_ref());
                            if k == b"ascii" || k == b"hAnsi" {
                                let v = attr.unescape_value().unwrap_or_default().to_string();
                                if !v.is_empty() {
                                    r_font = Some(v);
                                    break;
                                }
                            }
                        }
                    }
                    b"sz" if in_r => {
                        for attr in e.attributes().flatten() {
                            if local_name(attr.key.as_ref()) == b"val" {
                                if let Ok(half_pt) = attr.unescape_value().unwrap_or_default().parse::<f32>() {
                                    if half_pt > 0.0 {
                                        r_size_pt = Some(half_pt / 2.0);
                                    }
                                }
                            }
                        }
                    }
                    b"color" if in_r => {
                        for attr in e.attributes().flatten() {
                            if local_name(attr.key.as_ref()) == b"val" {
                                let v = attr.unescape_value().unwrap_or_default().to_string();
                                if v.len() == 6 && v.chars().all(|c| c.is_ascii_hexdigit()) {
                                    r_color = Some(v);
                                }
                            }
                        }
                    }
                    b"br" if in_r => {
                        flush_run(
                            &mut r_text, r_bold, r_italic, r_underline, r_strike,
                            &r_vert, &r_font, r_size_pt, &r_color, &r_bg, &mut p_content,
                        );
                        p_content.push_str("<br />");
                    }
                    b"tab" if in_r => r_text.push_str("    "),
                    b"t" if in_r && !is_empty => in_t = true,
                    b"extent" if in_p => {
                        for attr in e.attributes().flatten() {
                            if local_name(attr.key.as_ref()) == b"cx" {
                                if let Ok(cx_emu) = attr.unescape_value().unwrap_or_default().parse::<f64>() {
                                    let px = (cx_emu / 9525.0).round().clamp(40.0, 640.0) as u32;
                                    pending_img_w_px = Some(px);
                                }
                            }
                        }
                    }
                    b"blip" if in_p => {
                        if in_r && !r_text.is_empty() {
                            flush_run(
                                &mut r_text, r_bold, r_italic, r_underline, r_strike,
                                &r_vert, &r_font, r_size_pt, &r_color, &r_bg, &mut p_content,
                            );
                        }
                        for attr in e.attributes().flatten() {
                            if local_name(attr.key.as_ref()) == b"embed" {
                                let rid = attr.unescape_value().unwrap_or_default().to_string();
                                if let Some(data_url) = rel_images.get(&rid) {
                                    if let Some(w_px) = pending_img_w_px.take() {
                                        p_content.push_str(&format!(
                                            "<img src=\"{}\" style=\"width: {}px; max-width: 100%; height: auto;\" />",
                                            data_url, w_px
                                        ));
                                    } else {
                                        p_content.push_str(&format!("<img src=\"{}\" />", data_url));
                                    }
                                }
                            }
                        }
                    }
                    _ => {}
                }
            }
            Ok(Event::Text(e)) if in_t => {
                if let Ok(text) = e.unescape() {
                    r_text.push_str(&text);
                }
            }
            Ok(Event::End(e)) => {
                let name = e.name();
                let local = local_name(name.as_ref());
                match local {
                    b"t" => in_t = false,
                    b"numPr" => in_num_pr = false,
                    b"tcPr" => in_tc_pr = false,
                    b"r" if in_r => {
                        flush_run(
                            &mut r_text,
                            r_bold,
                            r_italic,
                            r_underline,
                            r_strike,
                            &r_vert,
                            &r_font,
                            r_size_pt,
                            &r_color,
                            &r_bg,
                            &mut p_content,
                        );
                        in_r = false;
                    }
                    b"p" if in_p => {
                        let mut p_styles = Vec::new();
                        if let Some(ref a) = p_align {
                            if a != "left" {
                                p_styles.push(format!("text-align: {}", a));
                            }
                        }
                        if let Some(lh) = p_line_height {
                            p_styles.push(format!("line-height: {}", lh));
                        }
                        if let Some(ind) = p_indent_pt {
                            p_styles.push(format!("text-indent: {:.1}pt", ind));
                        }
                        if let Some(ml) = p_margin_left_pt {
                            if !p_is_list {
                                p_styles.push(format!("margin-left: {:.1}pt", ml));
                            }
                        }
                        let style_attr = if p_styles.is_empty() {
                            String::new()
                        } else {
                            format!(" style=\"{}\"", p_styles.join("; "))
                        };

                        if in_tc {
                            tc_buf.push_str(&format!("<p{}>{}</p>", style_attr, p_content));
                        } else if p_is_list {
                            let wanted = if p_list_ordered { "ol" } else { "ul" };
                            if active_list_tag != Some(wanted) {
                                if let Some(prev_tag) = active_list_tag.take() {
                                    html.push_str(&format!("</{}>", prev_tag));
                                }
                                html.push_str(&format!("<{}>", wanted));
                                active_list_tag = Some(wanted);
                            }
                            html.push_str(&format!("<li><p{}>{}</p></li>", style_attr, p_content));
                        } else {
                            if let Some(prev_tag) = active_list_tag.take() {
                                html.push_str(&format!("</{}>", prev_tag));
                            }
                            if let Some(level) = p_heading {
                                html.push_str(&format!("<h{0}{1}>{2}</h{0}>", level, style_attr, p_content));
                            } else {
                                html.push_str(&format!("<p{}>{}</p>", style_attr, p_content));
                            }
                        }
                        in_p = false;
                        pending_img_w_px = None;
                    }
                    b"tc" if in_tc => {
                        let mut td_attrs = String::new();
                        if tc_colspan > 1 {
                            td_attrs.push_str(&format!(" colspan=\"{}\"", tc_colspan));
                        }
                        if let Some(ref bg) = tc_bg {
                            td_attrs.push_str(&format!(" style=\"background-color: {}\"", bg));
                        }
                        html.push_str(&format!("<td{}>{}</td>", td_attrs, tc_buf));
                        tc_buf.clear();
                        in_tc = false;
                        in_tc_pr = false;
                    }
                    b"tr" if in_tr => {
                        html.push_str("</tr>");
                        in_tr = false;
                    }
                    b"tbl" if in_table => {
                        html.push_str("</tbody></table>");
                        in_table = false;
                    }
                    _ => {}
                }
            }
            Ok(Event::Eof) => break,
            Err(e) => return Err(format!("Lỗi phân tích XML trong .docx: {}", e)),
            _ => {}
        }
        buf.clear();
    }

    if let Some(prev_tag) = active_list_tag.take() {
        html.push_str(&format!("</{}>", prev_tag));
    }

    Ok((html, page_setup))
}

fn local_name(raw: &[u8]) -> &[u8] {
    match raw.iter().position(|&b| b == b':') {
        Some(idx) => &raw[idx + 1..],
        None => raw,
    }
}

fn ooxml_flag_enabled(e: &quick_xml::events::BytesStart<'_>) -> bool {
    for attr in e.attributes().flatten() {
        if local_name(attr.key.as_ref()) == b"val" {
            let v = attr.unescape_value().unwrap_or_default().to_lowercase();
            if v == "0" || v == "false" || v == "none" {
                return false;
            }
        }
    }
    true
}

fn parse_css_prop(style: &str, prop: &str) -> Option<String> {
    for decl in style.split(';') {
        if let Some((k, v)) = decl.split_once(':') {
            if k.trim().eq_ignore_ascii_case(prop) {
                let val = v.trim().trim_matches('"').trim_matches('\'').to_string();
                if !val.is_empty() {
                    return Some(val);
                }
            }
        }
    }
    None
}

fn parse_color_hex(val: &str) -> Option<String> {
    let v = val.trim();
    if let Some(hex) = v.strip_prefix('#') {
        if hex.len() == 6 && hex.chars().all(|c| c.is_ascii_hexdigit()) {
            return Some(hex.to_uppercase());
        }
        if hex.len() == 3 && hex.chars().all(|c| c.is_ascii_hexdigit()) {
            let expanded: String = hex.chars().flat_map(|c| [c, c]).collect();
            return Some(expanded.to_uppercase());
        }
    }
    None
}

fn parse_font_size_pt(val: &str) -> Option<f32> {
    let v = val.trim().to_lowercase();
    if let Some(pt) = v.strip_suffix("pt") {
        pt.trim().parse::<f32>().ok()
    } else if let Some(px) = v.strip_suffix("px") {
        px.trim().parse::<f32>().ok().map(|p| (p * 0.75 * 2.0).round() / 2.0)
    } else {
        None
    }
}

fn parse_html_blocks(html: &str) -> Vec<DocBlock> {
    let mut blocks = Vec::new();
    let bytes = html.as_bytes();
    let mut i = 0;

    let mut cur_tag: Option<String> = None;
    let mut cur_align: Option<String> = None;
    let mut cur_line_height: Option<f32> = None;
    let mut cur_runs: Vec<InlineRun> = Vec::new();
    let mut bold = false;
    let mut italic = false;
    let mut underline = false;
    let mut sub = false;
    let mut sup = false;
    let mut span_stack: Vec<(Option<String>, Option<f32>, Option<String>)> = Vec::new();
    let mut text_buf = String::new();

    let mut in_table = false;
    let mut table_borderless = false;
    let mut table_rows: Vec<Vec<Vec<InlineRun>>> = Vec::new();
    let mut current_row: Vec<Vec<InlineRun>> = Vec::new();
    let mut in_cell = false;
    let mut cell_runs: Vec<InlineRun> = Vec::new();

    let current_span_style = |stack: &[(Option<String>, Option<f32>, Option<String>)]| {
        let mut ff = None;
        let mut fs = None;
        let mut col = None;
        for (f, s, c) in stack {
            if f.is_some() {
                ff = f.clone();
            }
            if s.is_some() {
                fs = *s;
            }
            if c.is_some() {
                col = c.clone();
            }
        }
        (ff, fs, col)
    };

    let flush_text = |text_buf: &mut String,
                      bold: bool,
                      italic: bool,
                      underline: bool,
                      sub: bool,
                      sup: bool,
                      stack: &[(Option<String>, Option<f32>, Option<String>)],
                      in_cell: bool,
                      cell_runs: &mut Vec<InlineRun>,
                      cur_runs: &mut Vec<InlineRun>| {
        if text_buf.is_empty() {
            return;
        }
        let (font_family, font_size_pt, color_hex) = current_span_style(stack);
        let run = InlineRun {
            text: unescape_html_entities(text_buf),
            bold,
            italic,
            underline,
            sub,
            sup,
            font_family,
            font_size_pt,
            color_hex,
        };
        if in_cell {
            cell_runs.push(run);
        } else {
            cur_runs.push(run);
        }
        text_buf.clear();
    };

    while i < bytes.len() {
        if bytes[i] == b'<' {
            flush_text(
                &mut text_buf,
                bold,
                italic,
                underline,
                sub,
                sup,
                &span_stack,
                in_cell,
                &mut cell_runs,
                &mut cur_runs,
            );
            if let Some(end_rel) = html[i..].find('>') {
                let raw_tag = &html[i + 1..i + end_rel];
                let trimmed = raw_tag.trim();
                let is_closing = trimmed.starts_with('/');
                let tag_name = trimmed
                    .trim_start_matches('/')
                    .split(|c: char| c.is_whitespace() || c == '/')
                    .next()
                    .unwrap_or("")
                    .to_lowercase();

                match (is_closing, tag_name.as_str()) {
                    (false, "strong") | (false, "b") => bold = true,
                    (true, "strong") | (true, "b") => bold = false,
                    (false, "em") | (false, "i") => italic = true,
                    (true, "em") | (true, "i") => italic = false,
                    (false, "u") => underline = true,
                    (true, "u") => underline = false,
                    (false, "sub") => sub = true,
                    (true, "sub") => sub = false,
                    (false, "sup") => sup = true,
                    (true, "sup") => sup = false,
                    (false, "span") => {
                        let style = extract_attr(trimmed, "style").unwrap_or_default();
                        let ff = parse_css_prop(&style, "font-family")
                            .map(|f| f.split(',').next().unwrap_or("").trim().trim_matches('"').trim_matches('\'').to_string())
                            .filter(|s| !s.is_empty());
                        let fs = parse_css_prop(&style, "font-size").and_then(|s| parse_font_size_pt(&s));
                        let col = parse_css_prop(&style, "color").and_then(|c| parse_color_hex(&c));
                        span_stack.push((ff, fs, col));
                    }
                    (true, "span") => {
                        span_stack.pop();
                    }
                    (false, "table") => {
                        in_table = true;
                        let low_tag = trimmed.to_lowercase();
                        table_borderless = low_tag.contains("data-borderless=\"true\"")
                            || low_tag.contains("doc-table-borderless");
                        table_rows.clear();
                    }
                    (true, "table") => {
                        if !table_rows.is_empty() {
                            blocks.push(DocBlock::Table {
                                rows: std::mem::take(&mut table_rows),
                                borderless: table_borderless,
                            });
                        }
                        in_table = false;
                        table_borderless = false;
                    }
                    (false, "tr") if in_table => current_row.clear(),
                    (true, "tr") if in_table => {
                        table_rows.push(std::mem::take(&mut current_row));
                    }
                    (false, "td") | (false, "th") if in_table => {
                        in_cell = true;
                        cell_runs.clear();
                    }
                    (true, "td") | (true, "th") if in_table => {
                        current_row.push(std::mem::take(&mut cell_runs));
                        in_cell = false;
                    }
                    (false, "br") => {
                        let br_run = InlineRun {
                            text: "\n".to_string(),
                            ..Default::default()
                        };
                        if in_cell {
                            cell_runs.push(br_run);
                        } else {
                            cur_runs.push(br_run);
                        }
                    }
                    (false, "img") if !in_cell => {
                        if let Some(src) = extract_attr(trimmed, "src") {
                            if !cur_runs.is_empty() {
                                blocks.push(DocBlock::Paragraph {
                                    align: cur_align.take(),
                                    line_height: cur_line_height.take(),
                                    runs: std::mem::take(&mut cur_runs),
                                });
                            }
                            blocks.push(DocBlock::Image(src));
                        }
                    }
                    (false, "h1") | (false, "h2") | (false, "h3") | (false, "p") | (false, "li")
                        if !in_cell =>
                    {
                        if cur_tag.as_deref() != Some("li") {
                            cur_tag = Some(tag_name);
                            let style = extract_attr(trimmed, "style").unwrap_or_default();
                            cur_align = parse_css_prop(&style, "text-align");
                            cur_line_height =
                                parse_css_prop(&style, "line-height").and_then(|s| s.parse::<f32>().ok());
                            cur_runs.clear();
                        }
                    }
                    (true, "h1") if !in_cell => {
                        blocks.push(DocBlock::Heading {
                            level: 1,
                            align: cur_align.take(),
                            runs: std::mem::take(&mut cur_runs),
                        });
                        cur_tag = None;
                    }
                    (true, "h2") if !in_cell => {
                        blocks.push(DocBlock::Heading {
                            level: 2,
                            align: cur_align.take(),
                            runs: std::mem::take(&mut cur_runs),
                        });
                        cur_tag = None;
                    }
                    (true, "h3") if !in_cell => {
                        blocks.push(DocBlock::Heading {
                            level: 3,
                            align: cur_align.take(),
                            runs: std::mem::take(&mut cur_runs),
                        });
                        cur_tag = None;
                    }
                    (true, "li") if !in_cell => {
                        blocks.push(DocBlock::ListItem(std::mem::take(&mut cur_runs)));
                        cur_tag = None;
                    }
                    (true, "p") if !in_cell => {
                        if cur_tag.as_deref() != Some("li") {
                            blocks.push(DocBlock::Paragraph {
                                align: cur_align.take(),
                                line_height: cur_line_height.take(),
                                runs: std::mem::take(&mut cur_runs),
                            });
                            cur_tag = None;
                        }
                    }
                    _ => {}
                }
                i += end_rel + 1;
            } else {
                break;
            }
        } else {
            let ch = html[i..].chars().next().unwrap();
            text_buf.push(ch);
            i += ch.len_utf8();
        }
    }

    flush_text(
        &mut text_buf,
        bold,
        italic,
        underline,
        sub,
        sup,
        &span_stack,
        in_cell,
        &mut cell_runs,
        &mut cur_runs,
    );
    if !cur_runs.is_empty() {
        blocks.push(DocBlock::Paragraph {
            align: cur_align,
            line_height: cur_line_height,
            runs: cur_runs,
        });
    }

    blocks
}

fn extract_attr(tag_body: &str, attr_name: &str) -> Option<String> {
    let pattern = format!("{}=", attr_name);
    let idx = tag_body.find(&pattern)?;
    let rest = tag_body[idx + pattern.len()..].trim_start();
    let quote = rest.chars().next()?;
    if quote == '"' || quote == '\'' {
        let after = &rest[1..];
        let end = after.find(quote)?;
        Some(after[..end].to_string())
    } else {
        let end = rest.find(char::is_whitespace).unwrap_or(rest.len());
        Some(rest[..end].to_string())
    }
}

fn runs_to_ooxml(runs: &[InlineRun]) -> String {
    let mut out = String::new();
    for run in runs {
        if run.text == "\n" {
            out.push_str("<w:r><w:br/></w:r>");
            continue;
        }
        let mut rpr = String::new();
        if let Some(ref font) = run.font_family {
            let f = escape_xml(font);
            rpr.push_str(&format!("<w:rFonts w:ascii=\"{0}\" w:hAnsi=\"{0}\" w:cs=\"{0}\"/>", f));
        }
        if let Some(pt) = run.font_size_pt {
            let half_pt = (pt * 2.0).round().max(2.0) as u32;
            rpr.push_str(&format!("<w:sz w:val=\"{0}\"/><w:szCs w:val=\"{0}\"/>", half_pt));
        }
        if let Some(ref hex) = run.color_hex {
            rpr.push_str(&format!("<w:color w:val=\"{}\"/>", escape_xml(hex)));
        }
        if run.bold {
            rpr.push_str("<w:b/>");
        }
        if run.italic {
            rpr.push_str("<w:i/>");
        }
        if run.underline {
            rpr.push_str("<w:u w:val=\"single\"/>");
        }
        if run.sub {
            rpr.push_str("<w:vertAlign w:val=\"subscript\"/>");
        } else if run.sup {
            rpr.push_str("<w:vertAlign w:val=\"superscript\"/>");
        }
        let rpr_xml = if rpr.is_empty() {
            String::new()
        } else {
            format!("<w:rPr>{}</w:rPr>", rpr)
        };
        out.push_str(&format!(
            "<w:r>{}<w:t xml:space=\"preserve\">{}</w:t></w:r>",
            rpr_xml,
            escape_xml(&run.text)
        ));
    }
    out
}

fn align_to_ooxml(align: &Option<String>) -> String {
    match align.as_deref() {
        Some("center") => "<w:jc w:val=\"center\"/>".to_string(),
        Some("right") => "<w:jc w:val=\"right\"/>".to_string(),
        Some("justify") => "<w:jc w:val=\"both\"/>".to_string(),
        _ => String::new(),
    }
}

fn write_html_to_docx(path: &str, html: &str, setup: &PageSetup) -> Result<(), String> {
    let blocks = parse_html_blocks(html);
    let mut body_xml = String::new();
    let mut rels_xml = String::new();
    let mut media_files: Vec<(String, Vec<u8>)> = Vec::new();
    let mut next_rel_id = 3usize;

    for block in blocks {
        match block {
            DocBlock::Heading { level, align, runs } => {
                let jc = align_to_ooxml(&align);
                body_xml.push_str(&format!(
                    "<w:p><w:pPr><w:pStyle w:val=\"Heading{}\"/>{}</w:pPr>{}</w:p>",
                    level,
                    jc,
                    runs_to_ooxml(&runs)
                ));
            }
            DocBlock::Paragraph {
                align,
                line_height,
                runs,
            } => {
                let mut ppr = align_to_ooxml(&align);
                if let Some(lh) = line_height {
                    let line_val = (lh * 240.0).round().max(120.0) as u32;
                    ppr.push_str(&format!("<w:spacing w:line=\"{}\" w:lineRule=\"auto\"/>", line_val));
                }
                let ppr_xml = if ppr.is_empty() {
                    String::new()
                } else {
                    format!("<w:pPr>{}</w:pPr>", ppr)
                };
                body_xml.push_str(&format!("<w:p>{}{}</w:p>", ppr_xml, runs_to_ooxml(&runs)));
            }
            DocBlock::ListItem(runs) => {
                body_xml.push_str(&format!(
                    "<w:p><w:pPr><w:numPr><w:ilvl w:val=\"0\"/><w:numId w:val=\"1\"/></w:numPr></w:pPr>{}</w:p>",
                    runs_to_ooxml(&runs)
                ));
            }
            DocBlock::Table { rows, borderless } => {
                if borderless {
                    body_xml.push_str("<w:tbl><w:tblPr><w:tblW w:w=\"5000\" w:type=\"pct\"/><w:tblBorders><w:top w:val=\"none\" w:sz=\"0\" w:space=\"0\" w:color=\"auto\"/><w:left w:val=\"none\" w:sz=\"0\" w:space=\"0\" w:color=\"auto\"/><w:bottom w:val=\"none\" w:sz=\"0\" w:space=\"0\" w:color=\"auto\"/><w:right w:val=\"none\" w:sz=\"0\" w:space=\"0\" w:color=\"auto\"/><w:insideH w:val=\"none\" w:sz=\"0\" w:space=\"0\" w:color=\"auto\"/><w:insideV w:val=\"none\" w:sz=\"0\" w:space=\"0\" w:color=\"auto\"/></w:tblBorders></w:tblPr>");
                } else {
                    body_xml.push_str("<w:tbl><w:tblPr><w:tblW w:w=\"5000\" w:type=\"pct\"/><w:tblBorders><w:top w:val=\"single\" w:sz=\"4\"/><w:left w:val=\"single\" w:sz=\"4\"/><w:bottom w:val=\"single\" w:sz=\"4\"/><w:right w:val=\"single\" w:sz=\"4\"/><w:insideH w:val=\"single\" w:sz=\"4\"/><w:insideV w:val=\"single\" w:sz=\"4\"/></w:tblBorders></w:tblPr>");
                }
                for row in rows {
                    body_xml.push_str("<w:tr>");
                    for cell in row {
                        body_xml.push_str(&format!(
                            "<w:tc><w:p>{}</w:p></w:tc>",
                            runs_to_ooxml(&cell)
                        ));
                    }
                    body_xml.push_str("</w:tr>");
                }
                body_xml.push_str("</w:tbl>");
            }
            DocBlock::Image(data_url) => {
                if let Some((ext, bytes)) = decode_data_url_image(&data_url) {
                    let img_idx = media_files.len() + 1;
                    let rel_id = format!("rId{}", next_rel_id);
                    next_rel_id += 1;
                    let target = format!("media/image{}.{}", img_idx, ext);
                    rels_xml.push_str(&format!(
                        "<Relationship Id=\"{}\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/image\" Target=\"{}\"/>",
                        rel_id, target
                    ));
                    let (cx, cy) = image_emu_dimensions(&bytes);
                    body_xml.push_str(&format!(
                        "<w:p><w:r><w:drawing><wp:inline xmlns:wp=\"http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing\"><wp:extent cx=\"{cx}\" cy=\"{cy}\"/><wp:docPr id=\"{img_idx}\" name=\"Image {img_idx}\"/><a:graphic xmlns:a=\"http://schemas.openxmlformats.org/drawingml/2006/main\"><a:graphicData uri=\"http://schemas.openxmlformats.org/drawingml/2006/picture\"><pic:pic xmlns:pic=\"http://schemas.openxmlformats.org/drawingml/2006/picture\"><pic:nvPicPr><pic:cNvPr id=\"{img_idx}\" name=\"image{img_idx}.{ext}\"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed=\"{rel_id}\"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x=\"0\" y=\"0\"/><a:ext cx=\"{cx}\" cy=\"{cy}\"/></a:xfrm><a:prstGeom prst=\"rect\"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>"
                    ));
                    media_files.push((format!("word/{}", target), bytes));
                }
            }
        }
    }

    let mut buffer = Cursor::new(Vec::new());
    {
        let mut zip = ZipWriter::new(&mut buffer);
        let opts = SimpleFileOptions::default().compression_method(zip::CompressionMethod::Deflated);

        let has_top_page_num = setup.show_page_numbers && setup.page_number_position == "top-center";
        let has_bottom_page_num = setup.show_page_numbers && setup.page_number_position != "top-center";
        let has_header = !setup.header_text.trim().is_empty() || has_top_page_num;
        let has_footer = !setup.footer_text.trim().is_empty() || has_bottom_page_num;

        let mut extra_ct = String::new();
        let mut sect_hf_refs = String::new();
        let mut header_xml_opt: Option<String> = None;
        let mut footer_xml_opt: Option<String> = None;

        if has_header {
            let hdr_rid = format!("rId{}", next_rel_id);
            next_rel_id += 1;
            rels_xml.push_str(&format!(
                "<Relationship Id=\"{}\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/header\" Target=\"header1.xml\"/>",
                hdr_rid
            ));
            extra_ct.push_str("\n  <Override PartName=\"/word/header1.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml\"/>");
            sect_hf_refs.push_str(&format!("<w:headerReference w:type=\"default\" r:id=\"{}\"/>", hdr_rid));
            let mut hp = String::new();
            if has_top_page_num {
                hp.push_str("<w:p><w:pPr><w:jc w:val=\"center\"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii=\"Times New Roman\" w:hAnsi=\"Times New Roman\"/><w:sz w:val=\"26\"/></w:rPr><w:fldChar w:fldCharType=\"begin\"/></w:r><w:r><w:instrText xml:space=\"preserve\"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType=\"separate\"/></w:r><w:r><w:rPr><w:rFonts w:ascii=\"Times New Roman\" w:hAnsi=\"Times New Roman\"/><w:sz w:val=\"26\"/></w:rPr><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType=\"end\"/></w:r></w:p>");
            }
            if !setup.header_text.trim().is_empty() {
                hp.push_str(&format!(
                    "<w:p><w:pPr><w:jc w:val=\"center\"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii=\"Times New Roman\" w:hAnsi=\"Times New Roman\"/><w:sz w:val=\"22\"/></w:rPr><w:t>{}</w:t></w:r></w:p>",
                    escape_xml(setup.header_text.trim())
                ));
            }
            header_xml_opt = Some(format!(
                "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n<w:hdr xmlns:w=\"http://schemas.openxmlformats.org/wordprocessingml/2006/main\">{}</w:hdr>",
                hp
            ));
        }

        if has_footer {
            let ftr_rid = format!("rId{}", next_rel_id);
            let _ = next_rel_id;
            rels_xml.push_str(&format!(
                "<Relationship Id=\"{}\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer\" Target=\"footer1.xml\"/>",
                ftr_rid
            ));
            extra_ct.push_str("\n  <Override PartName=\"/word/footer1.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml\"/>");
            sect_hf_refs.push_str(&format!("<w:footerReference w:type=\"default\" r:id=\"{}\"/>", ftr_rid));
            let jc = if setup.page_number_position == "bottom-right" { "right" } else { "center" };
            let mut fp = String::new();
            if !setup.footer_text.trim().is_empty() {
                fp.push_str(&format!(
                    "<w:p><w:pPr><w:jc w:val=\"left\"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii=\"Times New Roman\" w:hAnsi=\"Times New Roman\"/><w:sz w:val=\"20\"/></w:rPr><w:t>{}</w:t></w:r></w:p>",
                    escape_xml(setup.footer_text.trim())
                ));
            }
            if has_bottom_page_num {
                fp.push_str(&format!(
                    "<w:p><w:pPr><w:jc w:val=\"{}\"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii=\"Times New Roman\" w:hAnsi=\"Times New Roman\"/><w:sz w:val=\"24\"/></w:rPr><w:fldChar w:fldCharType=\"begin\"/></w:r><w:r><w:instrText xml:space=\"preserve\"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType=\"separate\"/></w:r><w:r><w:rPr><w:rFonts w:ascii=\"Times New Roman\" w:hAnsi=\"Times New Roman\"/><w:sz w:val=\"24\"/></w:rPr><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType=\"end\"/></w:r></w:p>",
                    jc
                ));
            }
            footer_xml_opt = Some(format!(
                "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n<w:ftr xmlns:w=\"http://schemas.openxmlformats.org/wordprocessingml/2006/main\">{}</w:ftr>",
                fp
            ));
        }

        if setup.hide_first_page_number && (has_header || has_footer) {
            sect_hf_refs.push_str("<w:titlePg/>");
        }

        let content_types = format!(
            r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Default Extension="jpg" ContentType="image/jpeg"/>
  <Default Extension="jpeg" ContentType="image/jpeg"/>
  <Default Extension="webp" ContentType="image/webp"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
  <Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>{}
</Types>"#,
            extra_ct
        );

        let root_rels = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>"#;

        let doc_rels = format!(
            "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"><Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles\" Target=\"styles.xml\"/><Relationship Id=\"rId2\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering\" Target=\"numbering.xml\"/>{}</Relationships>",
            rels_xml
        );

        let numbering_xml = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:abstractNum w:abstractNumId="0">
    <w:lvl w:ilvl="0">
      <w:start w:val="1"/>
      <w:numFmt w:val="bullet"/>
      <w:lvlText w:val="•"/>
      <w:lvlJc w:val="left"/>
    </w:lvl>
  </w:abstractNum>
  <w:num w:numId="1">
    <w:abstractNumId w:val="0"/>
  </w:num>
</w:numbering>"#;

        let styles_xml = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:rPr><w:b/><w:sz w:val="36"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:rPr><w:b/><w:sz w:val="28"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:rPr><w:b/><w:sz w:val="24"/></w:rPr></w:style>
</w:styles>"#;

        let (base_w, base_h) = match setup.paper_size.as_str() {
            "A5" => (8391u32, 11906u32),
            "Letter" => (12240u32, 15840u32),
            _ => (11906u32, 16838u32), // A4
        };
        let is_landscape = setup.orientation.eq_ignore_ascii_case("landscape");
        let (pg_w, pg_h, orient_attr) = if is_landscape {
            (base_h, base_w, " w:orient=\"landscape\"")
        } else {
            (base_w, base_h, "")
        };
        let mm_to_twips = |mm: u32| ((mm as f64) * 56.6929).round() as u32;
        let mar_t = mm_to_twips(setup.margin_top_mm);
        let mar_r = mm_to_twips(setup.margin_right_mm);
        let mar_b = mm_to_twips(setup.margin_bottom_mm);
        let mar_l = mm_to_twips(setup.margin_left_mm);

        let document_xml = format!(
            "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n<w:document xmlns:w=\"http://schemas.openxmlformats.org/wordprocessingml/2006/main\" xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\"><w:body>{}<w:sectPr>{}<w:pgSz w:w=\"{}\" w:h=\"{}\"{}/><w:pgMar w:top=\"{}\" w:right=\"{}\" w:bottom=\"{}\" w:left=\"{}\"/></w:sectPr></w:body></w:document>",
            body_xml, sect_hf_refs, pg_w, pg_h, orient_attr, mar_t, mar_r, mar_b, mar_l
        );

        let write_entry = |zip: &mut ZipWriter<&mut Cursor<Vec<u8>>>,
                           name: &str,
                           data: &[u8]|
         -> Result<(), String> {
            zip.start_file(name, opts)
                .map_err(|e| format!("Lỗi tạo mục {} trong .docx: {}", name, e))?;
            zip.write_all(data)
                .map_err(|e| format!("Lỗi ghi mục {} trong .docx: {}", name, e))
        };

        write_entry(&mut zip, "[Content_Types].xml", content_types.as_bytes())?;
        write_entry(&mut zip, "_rels/.rels", root_rels.as_bytes())?;
        write_entry(&mut zip, "word/_rels/document.xml.rels", doc_rels.as_bytes())?;
        write_entry(&mut zip, "word/styles.xml", styles_xml.as_bytes())?;
        write_entry(&mut zip, "word/numbering.xml", numbering_xml.as_bytes())?;
        if let Some(ref hxml) = header_xml_opt {
            write_entry(&mut zip, "word/header1.xml", hxml.as_bytes())?;
        }
        if let Some(ref fxml) = footer_xml_opt {
            write_entry(&mut zip, "word/footer1.xml", fxml.as_bytes())?;
        }
        write_entry(&mut zip, "word/document.xml", document_xml.as_bytes())?;
        for (media_path, bytes) in media_files {
            write_entry(&mut zip, &media_path, &bytes)?;
        }

        zip.finish()
            .map_err(|e| format!("Lỗi đóng gói file .docx: {}", e))?;
    }

    fs::write(path, buffer.into_inner())
        .map_err(|e| format!("Không thể ghi file .docx ra đĩa: {}", e))
}

fn decode_data_url_image(data_url: &str) -> Option<(String, Vec<u8>)> {
    let rest = data_url.strip_prefix("data:image/")?;
    let (mime_ext, b64) = rest.split_once(";base64,")?;
    let ext = match mime_ext.to_lowercase().as_str() {
        "jpeg" | "jpg" => "jpg",
        "webp" => "webp",
        _ => "png",
    };
    let bytes = BASE64.decode(b64.trim()).ok()?;
    Some((ext.to_string(), bytes))
}

fn image_emu_dimensions(bytes: &[u8]) -> (u64, u64) {
    if let Ok(img) = image::load_from_memory(bytes) {
        let max_emu: f64 = 5_400_000.0; // ~15cm width on A4
        let w = img.width().max(1) as f64 * 9525.0;
        let h = img.height().max(1) as f64 * 9525.0;
        if w > max_emu {
            let scale = max_emu / w;
            ((w * scale) as u64, (h * scale) as u64)
        } else {
            (w as u64, h as u64)
        }
    } else {
        (2_857_500, 1_905_000)
    }
}

fn read_legacy_doc_to_html(path: &str) -> Result<(String, PageSetup), String> {
    let bytes = fs::read(path).map_err(|e| format!("Không thể đọc file .doc: {}", e))?;
    // Case 1: Actually a modern .docx (ZIP header PK\x03\x04) renamed to .doc
    if bytes.starts_with(b"PK\x03\x04") {
        return read_docx_to_html(path);
    }
    // Case 2: HTML / MHTML saved with .doc extension
    if let Ok(text) = std::str::from_utf8(&bytes) {
        let lower = text.trim_start().to_ascii_lowercase();
        if lower.starts_with("<!doctype") || lower.starts_with("<html") || lower.contains("<body") {
            return Ok((extract_html_body(text), PageSetup::default()));
        }
        // Plain UTF-8 text saved as .doc
        if !lower.starts_with("{\\rtf") {
            let html = text
                .lines()
                .map(|l| {
                    if l.trim().is_empty() {
                        "<p></p>".to_string()
                    } else {
                        format!("<p>{}</p>", escape_xml(l))
                    }
                })
                .collect::<Vec<_>>()
                .join("");
            return Ok((html, PageSetup::default()));
        }
    }
    // Case 3: Legacy binary Word 97-2003 (.doc OLE2) — extract readable UTF-16LE / ASCII paragraphs
    let mut extracted = Vec::<String>::new();
    let mut cur = String::new();
    let mut i = 0usize;
    while i + 1 < bytes.len() {
        let code = u16::from_le_bytes([bytes[i], bytes[i + 1]]);
        if let Some(ch) = char::from_u32(code as u32) {
            if ch == '\r' || ch == '\n' {
                let trimmed = cur.trim();
                if trimmed.chars().count() >= 4 {
                    extracted.push(trimmed.to_string());
                }
                cur.clear();
            } else if !ch.is_control() && code < 0xE000 {
                cur.push(ch);
            } else {
                let trimmed = cur.trim();
                if trimmed.chars().count() >= 8 {
                    extracted.push(trimmed.to_string());
                }
                cur.clear();
            }
        }
        i += 2;
    }
    if extracted.is_empty() {
        return Err(
            "File .doc nhị phân cũ (Word 97-2003) không chứa văn bản thuần đọc được. Hãy lưu sang .docx rồi mở lại.".to_string()
        );
    }
    let body = extracted
        .into_iter()
        .take(400)
        .map(|p| format!("<p>{}</p>", escape_xml(&p)))
        .collect::<Vec<_>>()
        .join("");
    Ok((body, PageSetup::default()))
}

#[cfg(test)]
mod tests {
    use super::*;

    const SAMPLE_PNG_DATA_URL: &str = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

    #[test]
    fn test_rodoc_roundtrip() {
        let dir = tempfile::tempdir().unwrap();
        let file = dir.path().join("bao-cao.rodoc");
        let path_str = file.to_string_lossy().to_string();
        let html = format!(
            "<h1>Báo cáo Tiếng Việt</h1><p>Nội dung có dấu: ă, â, đ, ê, ô, ơ, ư</p><img src=\"{}\" />",
            SAMPLE_PNG_DATA_URL
        );

        save_document(&path_str, "Báo cáo cá nhân", &html, "rodoc").unwrap();
        let loaded = open_document(&path_str).unwrap();

        assert_eq!(loaded.title, "Báo cáo cá nhân");
        assert_eq!(loaded.format, "rodoc");
        assert_eq!(loaded.html, html);
        assert!(!loaded.is_imported_docx);
    }

    #[test]
    fn test_docx_roundtrip_vietnamese_and_formatting() {
        let dir = tempfile::tempdir().unwrap();
        let file = dir.path().join("van-ban.docx");
        let path_str = file.to_string_lossy().to_string();
        let html = format!(
            "<h1>Tiêu đề Tiếng Việt &amp; ký tự đặc biệt</h1>\
             <p>Đoạn <strong>đậm</strong>, <em>nghiêng</em>, <u>gạch chân</u></p>\
             <ul><li>Mục 1</li></ul>\
             <p><img src=\"{}\" /></p>",
            SAMPLE_PNG_DATA_URL
        );

        save_document(&path_str, "Văn bản", &html, "docx").unwrap();
        let loaded = open_document(&path_str).unwrap();

        assert_eq!(loaded.format, "docx");
        assert!(loaded.is_imported_docx);
        assert!(
            loaded.html.contains("Tiêu đề Tiếng Việt &amp; ký tự đặc biệt"),
            "html was: {}",
            loaded.html
        );
        assert!(loaded.html.contains("<strong>đậm</strong>"), "html was: {}", loaded.html);
        assert!(loaded.html.contains("<em>nghiêng</em>"), "html was: {}", loaded.html);
        assert!(loaded.html.contains("<u>gạch chân</u>"), "html was: {}", loaded.html);
        assert!(loaded.html.contains("Mục 1"), "html was: {}", loaded.html);
        assert!(loaded.html.contains("data:image/"), "html was: {}", loaded.html);
    }

    #[test]
    fn test_md_and_txt_io() {
        let dir = tempfile::tempdir().unwrap();
        let md_path = dir.path().join("note.md").to_string_lossy().to_string();
        let txt_path = dir.path().join("note.txt").to_string_lossy().to_string();

        save_document(&md_path, "Note", "<h1>Tiêu đề</h1><p>Xin chào <strong>Rust</strong></p>", "md").unwrap();
        let loaded_md = open_document(&md_path).unwrap();
        assert_eq!(loaded_md.format, "md");
        assert!(loaded_md.html.contains("Tiêu đề"));
        assert!(loaded_md.html.contains("Rust"));

        save_document(&txt_path, "Note", "<p>Dòng 1</p><p>Dòng 2</p>", "txt").unwrap();
        let loaded_txt = open_document(&txt_path).unwrap();
        assert_eq!(loaded_txt.format, "txt");
        assert!(loaded_txt.html.contains("Dòng 1"));
        assert!(loaded_txt.html.contains("Dòng 2"));
    }

    #[test]
    fn test_corrupt_docx_and_rodoc_return_err() {
        let dir = tempfile::tempdir().unwrap();
        let bad_docx = dir.path().join("corrupt.docx");
        std::fs::write(&bad_docx, b"not a zip archive").unwrap();
        assert!(open_document(&bad_docx.to_string_lossy()).is_err());

        let bad_rodoc = dir.path().join("corrupt.rodoc");
        std::fs::write(&bad_rodoc, b"{invalid json").unwrap();
        assert!(open_document(&bad_rodoc.to_string_lossy()).is_err());
    }

    #[test]
    fn test_html_body_utf8_case_folding_no_panic() {
        let dir = tempfile::tempdir().unwrap();
        let html_file = dir.path().join("unicode.html");
        std::fs::write(
            &html_file,
            "<html><head><title>İstanbul Kelvin</title></head><BODY><p>Xin chào Tiếng Việt</p></BODY></html>",
        )
        .unwrap();
        let loaded = open_document(&html_file.to_string_lossy()).unwrap();
        assert_eq!(loaded.html, "<p>Xin chào Tiếng Việt</p>");
    }

    #[test]
    fn test_docx_line_breaks_preserved() {
        let dir = tempfile::tempdir().unwrap();
        let file = dir.path().join("breaks.docx");
        let path_str = file.to_string_lossy().to_string();
        save_document(&path_str, "Breaks", "<p>Dòng 1<br />Dòng 2</p>", "docx").unwrap();
        let loaded = open_document(&path_str).unwrap();
        assert!(loaded.html.contains("<br />"), "html was: {}", loaded.html);
    }

    #[test]
    fn test_docx_word_pro_styles_and_landscape() {
        let dir = tempfile::tempdir().unwrap();
        let file = dir.path().join("styled.docx");
        let path_str = file.to_string_lossy().to_string();
        let html = "<p style=\"text-align: center\"><span style=\"font-family: Times New Roman; font-size: 14pt; color: #1D4ED8\">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</span></p>";
        let setup = PageSetup {
            orientation: "landscape".to_string(),
            ..Default::default()
        };

        save_document_with_setup(&path_str, "Styled", html, "docx", Some(setup)).unwrap();
        let loaded = open_document(&path_str).unwrap();
        assert_eq!(loaded.page_setup.orientation, "landscape");
        assert!(loaded.html.contains("text-align: center"), "html was: {}", loaded.html);
        assert!(loaded.html.contains("Times New Roman"), "html was: {}", loaded.html);
        assert!(loaded.html.contains("14pt"), "html was: {}", loaded.html);
        assert!(loaded.html.contains("#1D4ED8"), "html was: {}", loaded.html);
    }

    #[test]
    fn test_nd30_docx_borderless_tables_and_page_numbers() {
        let dir = tempfile::tempdir().unwrap();
        let file = dir.path().join("nd30.docx");
        let path_str = file.to_string_lossy().to_string();
        let html = "<table data-borderless=\"true\"><tbody><tr><td>UBND TỈNH</td><td>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</td></tr></tbody></table><p>Nội dung công văn</p>";
        let setup = PageSetup {
            margin_top_mm: 20,
            margin_bottom_mm: 20,
            margin_left_mm: 30,
            margin_right_mm: 15,
            show_page_numbers: true,
            page_number_position: "top-center".to_string(),
            hide_first_page_number: true,
            ..Default::default()
        };

        save_document_with_setup(&path_str, "ND30", html, "docx", Some(setup)).unwrap();

        // Verify OOXML header1.xml + <w:titlePg/> + borderless table
        let f = File::open(&path_str).unwrap();
        let mut zip = ZipArchive::new(f).unwrap();
        let mut hdr = String::new();
        zip.by_name("word/header1.xml").unwrap().read_to_string(&mut hdr).unwrap();
        assert!(hdr.contains("PAGE"), "header1.xml missing PAGE field: {}", hdr);
        let mut doc_xml = String::new();
        zip.by_name("word/document.xml").unwrap().read_to_string(&mut doc_xml).unwrap();
        assert!(doc_xml.contains("<w:titlePg/>"), "document.xml missing <w:titlePg/>");
        assert!(doc_xml.contains("w:val=\"none\""), "document.xml missing borderless table");

        // Verify roundtrip re-import preserves data-borderless="true"
        let loaded = open_document(&path_str).unwrap();
        assert!(loaded.html.contains("data-borderless=\"true\""), "re-imported html missing borderless: {}", loaded.html);
    }
}
