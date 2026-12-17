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

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct DocumentPayload {
    pub path: String,
    pub title: String,
    pub format: String,
    pub html: String,
    pub is_imported_docx: bool,
}

#[derive(Debug, Serialize, Deserialize)]
struct RodocFile {
    version: u32,
    title: String,
    html: String,
    updated_at: String,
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
    let format = detect_format(path);
    match format.as_str() {
        "rodoc" => {
            let raw = fs::read_to_string(path)
                .map_err(|e| format!("Không thể đọc file .rodoc: {}", e))?;
            let parsed: RodocFile = serde_json::from_str(&raw)
                .map_err(|e| format!("File .rodoc bị lỗi định dạng: {}", e))?;
            Ok(DocumentPayload {
                path: path.to_string(),
                title: parsed.title,
                format: "rodoc".to_string(),
                html: parsed.html,
                is_imported_docx: false,
            })
        }
        "docx" => {
            let html = read_docx_to_html(path)?;
            Ok(DocumentPayload {
                path: path.to_string(),
                title: file_stem_title(path),
                format: "docx".to_string(),
                html,
                is_imported_docx: true,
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
    let fmt = format.to_lowercase();
    match fmt.as_str() {
        "rodoc" => {
            let doc = RodocFile {
                version: 1,
                title: title.to_string(),
                html: html.to_string(),
                updated_at: Utc::now().to_rfc3339(),
            };
            let json = serde_json::to_string_pretty(&doc)
                .map_err(|e| format!("Lỗi tuần tự hóa .rodoc: {}", e))?;
            fs::write(path, json).map_err(|e| format!("Không thể lưu file .rodoc: {}", e))?;
            Ok(path.to_string())
        }
        "docx" => {
            write_html_to_docx(path, html)?;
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
            DocBlock::Heading(level, runs) => {
                let hashes = "#".repeat(level.clamp(1, 3) as usize);
                lines.push(format!("{} {}", hashes, runs_to_markdown(&runs)));
            }
            DocBlock::Paragraph(runs) => {
                lines.push(runs_to_markdown(&runs));
            }
            DocBlock::ListItem(runs) => {
                lines.push(format!("- {}", runs_to_markdown(&runs)));
            }
            DocBlock::Table(rows) => {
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

#[derive(Debug, Clone)]
struct InlineRun {
    text: String,
    bold: bool,
    italic: bool,
    underline: bool,
}

#[derive(Debug, Clone)]
enum DocBlock {
    Heading(u8, Vec<InlineRun>),
    Paragraph(Vec<InlineRun>),
    ListItem(Vec<InlineRun>),
    Table(Vec<Vec<Vec<InlineRun>>>),
    Image(String),
}

fn read_docx_to_html(path: &str) -> Result<String, String> {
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
                        if !id.is_empty() && target.starts_with("media/") {
                            pairs.push((id, format!("word/{}", target)));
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
    let mut in_tr = false;
    let mut in_tc = false;
    let mut in_list = false;

    let mut in_p = false;
    let mut p_heading: Option<u8> = None;
    let mut p_is_list = false;
    let mut p_content = String::new();

    let mut in_r = false;
    let mut r_bold = false;
    let mut r_italic = false;
    let mut r_underline = false;
    let mut in_t = false;
    let mut r_text = String::new();

    let flush_run = |r_text: &mut String,
                     r_bold: bool,
                     r_italic: bool,
                     r_underline: bool,
                     p_content: &mut String| {
        if r_text.is_empty() {
            return;
        }
        let mut seg = escape_xml(r_text);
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
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(e)) => {
                let name = e.name();
                let local = local_name(name.as_ref());
                match local {
                    b"tbl" => {
                        if in_list {
                            html.push_str("</ul>");
                            in_list = false;
                        }
                        in_table = true;
                        html.push_str("<table><tbody>");
                    }
                    b"tr" if in_table => {
                        in_tr = true;
                        html.push_str("<tr>");
                    }
                    b"tc" if in_tr => {
                        in_tc = true;
                        html.push_str("<td>");
                    }
                    b"p" => {
                        in_p = true;
                        p_heading = None;
                        p_is_list = false;
                        p_content.clear();
                    }
                    b"pStyle" if in_p => {
                        for attr in e.attributes().flatten() {
                            if local_name(attr.key.as_ref()) == b"val" {
                                let v = attr.unescape_value().unwrap_or_default().to_lowercase();
                                if v.contains("heading1") || v == "1" {
                                    p_heading = Some(1);
                                } else if v.contains("heading2") || v == "2" {
                                    p_heading = Some(2);
                                } else if v.contains("heading3") || v == "3" {
                                    p_heading = Some(3);
                                }
                            }
                        }
                    }
                    b"numPr" if in_p => {
                        p_is_list = true;
                    }
                    b"r" if in_p => {
                        in_r = true;
                        r_bold = false;
                        r_italic = false;
                        r_underline = false;
                        r_text.clear();
                    }
                    b"b" if in_r => r_bold = ooxml_flag_enabled(&e),
                    b"i" if in_r => r_italic = ooxml_flag_enabled(&e),
                    b"u" if in_r => r_underline = ooxml_flag_enabled(&e),
                    b"t" if in_r => in_t = true,
                    b"blip" if in_p => {
                        for attr in e.attributes().flatten() {
                            if local_name(attr.key.as_ref()) == b"embed" {
                                let rid = attr.unescape_value().unwrap_or_default().to_string();
                                if let Some(data_url) = rel_images.get(&rid) {
                                    p_content.push_str(&format!("<img src=\"{}\" />", data_url));
                                }
                            }
                        }
                    }
                    _ => {}
                }
            }
            Ok(Event::Empty(e)) => {
                let name = e.name();
                let local = local_name(name.as_ref());
                match local {
                    b"pStyle" if in_p => {
                        for attr in e.attributes().flatten() {
                            if local_name(attr.key.as_ref()) == b"val" {
                                let v = attr.unescape_value().unwrap_or_default().to_lowercase();
                                if v.contains("heading1") || v == "1" {
                                    p_heading = Some(1);
                                } else if v.contains("heading2") || v == "2" {
                                    p_heading = Some(2);
                                } else if v.contains("heading3") || v == "3" {
                                    p_heading = Some(3);
                                }
                            }
                        }
                    }
                    b"b" if in_r => r_bold = ooxml_flag_enabled(&e),
                    b"i" if in_r => r_italic = ooxml_flag_enabled(&e),
                    b"u" if in_r => r_underline = ooxml_flag_enabled(&e),
                    b"br" if in_r => p_content.push_str("<br />"),
                    b"blip" if in_p => {
                        for attr in e.attributes().flatten() {
                            if local_name(attr.key.as_ref()) == b"embed" {
                                let rid = attr.unescape_value().unwrap_or_default().to_string();
                                if let Some(data_url) = rel_images.get(&rid) {
                                    p_content.push_str(&format!("<img src=\"{}\" />", data_url));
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
                    b"r" if in_r => {
                        flush_run(&mut r_text, r_bold, r_italic, r_underline, &mut p_content);
                        in_r = false;
                    }
                    b"p" if in_p => {
                        if in_tc {
                            html.push_str(&format!("<p>{}</p>", p_content));
                        } else if p_is_list {
                            if !in_list {
                                html.push_str("<ul>");
                                in_list = true;
                            }
                            html.push_str(&format!("<li><p>{}</p></li>", p_content));
                        } else {
                            if in_list {
                                html.push_str("</ul>");
                                in_list = false;
                            }
                            if let Some(level) = p_heading {
                                html.push_str(&format!("<h{0}>{1}</h{0}>", level, p_content));
                            } else {
                                html.push_str(&format!("<p>{}</p>", p_content));
                            }
                        }
                        in_p = false;
                    }
                    b"tc" if in_tc => {
                        html.push_str("</td>");
                        in_tc = false;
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

    if in_list {
        html.push_str("</ul>");
    }

    Ok(html)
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

fn parse_html_blocks(html: &str) -> Vec<DocBlock> {
    let mut blocks = Vec::new();
    let bytes = html.as_bytes();
    let mut i = 0;

    let mut cur_tag: Option<String> = None;
    let mut cur_runs: Vec<InlineRun> = Vec::new();
    let mut bold = false;
    let mut italic = false;
    let mut underline = false;
    let mut text_buf = String::new();

    let mut in_table = false;
    let mut table_rows: Vec<Vec<Vec<InlineRun>>> = Vec::new();
    let mut current_row: Vec<Vec<InlineRun>> = Vec::new();
    let mut in_cell = false;
    let mut cell_runs: Vec<InlineRun> = Vec::new();

    let flush_text = |text_buf: &mut String,
                      bold: bool,
                      italic: bool,
                      underline: bool,
                      in_cell: bool,
                      cell_runs: &mut Vec<InlineRun>,
                      cur_runs: &mut Vec<InlineRun>| {
        if text_buf.is_empty() {
            return;
        }
        let run = InlineRun {
            text: unescape_html_entities(text_buf),
            bold,
            italic,
            underline,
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
                    (false, "table") => {
                        in_table = true;
                        table_rows.clear();
                    }
                    (true, "table") => {
                        if !table_rows.is_empty() {
                            blocks.push(DocBlock::Table(std::mem::take(&mut table_rows)));
                        }
                        in_table = false;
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
                            bold: false,
                            italic: false,
                            underline: false,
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
                                blocks.push(DocBlock::Paragraph(std::mem::take(&mut cur_runs)));
                            }
                            blocks.push(DocBlock::Image(src));
                        }
                    }
                    (false, "h1") | (false, "h2") | (false, "h3") | (false, "p") | (false, "li")
                        if !in_cell =>
                    {
                        if cur_tag.as_deref() != Some("li") {
                            cur_tag = Some(tag_name);
                            cur_runs.clear();
                        }
                    }
                    (true, "h1") if !in_cell => {
                        blocks.push(DocBlock::Heading(1, std::mem::take(&mut cur_runs)));
                        cur_tag = None;
                    }
                    (true, "h2") if !in_cell => {
                        blocks.push(DocBlock::Heading(2, std::mem::take(&mut cur_runs)));
                        cur_tag = None;
                    }
                    (true, "h3") if !in_cell => {
                        blocks.push(DocBlock::Heading(3, std::mem::take(&mut cur_runs)));
                        cur_tag = None;
                    }
                    (true, "li") if !in_cell => {
                        blocks.push(DocBlock::ListItem(std::mem::take(&mut cur_runs)));
                        cur_tag = None;
                    }
                    (true, "p") if !in_cell => {
                        if cur_tag.as_deref() != Some("li") {
                            blocks.push(DocBlock::Paragraph(std::mem::take(&mut cur_runs)));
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
        in_cell,
        &mut cell_runs,
        &mut cur_runs,
    );
    if !cur_runs.is_empty() {
        blocks.push(DocBlock::Paragraph(cur_runs));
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
        if run.bold {
            rpr.push_str("<w:b/>");
        }
        if run.italic {
            rpr.push_str("<w:i/>");
        }
        if run.underline {
            rpr.push_str("<w:u w:val=\"single\"/>");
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

fn write_html_to_docx(path: &str, html: &str) -> Result<(), String> {
    let blocks = parse_html_blocks(html);
    let mut body_xml = String::new();
    let mut rels_xml = String::new();
    let mut media_files: Vec<(String, Vec<u8>)> = Vec::new();
    let mut next_rel_id = 3usize;

    for block in blocks {
        match block {
            DocBlock::Heading(level, runs) => {
                body_xml.push_str(&format!(
                    "<w:p><w:pPr><w:pStyle w:val=\"Heading{}\"/></w:pPr>{}</w:p>",
                    level,
                    runs_to_ooxml(&runs)
                ));
            }
            DocBlock::Paragraph(runs) => {
                body_xml.push_str(&format!("<w:p>{}</w:p>", runs_to_ooxml(&runs)));
            }
            DocBlock::ListItem(runs) => {
                body_xml.push_str(&format!(
                    "<w:p><w:pPr><w:numPr><w:ilvl w:val=\"0\"/><w:numId w:val=\"1\"/></w:numPr></w:pPr>{}</w:p>",
                    runs_to_ooxml(&runs)
                ));
            }
            DocBlock::Table(rows) => {
                body_xml.push_str("<w:tbl><w:tblPr><w:tblBorders><w:top w:val=\"single\" w:sz=\"4\"/><w:left w:val=\"single\" w:sz=\"4\"/><w:bottom w:val=\"single\" w:sz=\"4\"/><w:right w:val=\"single\" w:sz=\"4\"/><w:insideH w:val=\"single\" w:sz=\"4\"/><w:insideV w:val=\"single\" w:sz=\"4\"/></w:tblBorders></w:tblPr>");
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

        let content_types = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Default Extension="jpg" ContentType="image/jpeg"/>
  <Default Extension="jpeg" ContentType="image/jpeg"/>
  <Default Extension="webp" ContentType="image/webp"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
  <Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>
</Types>"#;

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

        let document_xml = format!(
            "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n<w:document xmlns:w=\"http://schemas.openxmlformats.org/wordprocessingml/2006/main\" xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\"><w:body>{}<w:sectPr><w:pgSz w:w=\"11906\" w:h=\"16838\"/><w:pgMar w:top=\"1134\" w:right=\"1134\" w:bottom=\"1134\" w:left=\"1134\"/></w:sectPr></w:body></w:document>",
            body_xml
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
}
