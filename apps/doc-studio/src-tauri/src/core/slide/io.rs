use crate::core::slide::model::{DeckData, SlideData, SlideElement};
use base64::Engine;
use quick_xml::events::Event;
use quick_xml::Reader;
use std::collections::HashMap;
use std::fs::{self, File};
use std::io::{Read, Write};
use std::path::Path;
use zip::write::SimpleFileOptions;
use zip::{ZipArchive, ZipWriter};

fn xml_escape(s: &str) -> String {
    s.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&apos;")
}

fn extract_hex6(color: &str, fallback: &str) -> String {
    let trimmed = color.trim();
    if let Some(hex) = trimmed.strip_prefix('#') {
        if hex.len() == 6 && hex.chars().all(|c| c.is_ascii_hexdigit()) {
            return hex.to_uppercase();
        }
        if hex.len() == 3 && hex.chars().all(|c| c.is_ascii_hexdigit()) {
            let mut out = String::with_capacity(6);
            for ch in hex.chars() {
                out.push(ch);
                out.push(ch);
            }
            return out.to_uppercase();
        }
    }
    // Extract first #RRGGBB inside a CSS gradient (UTF-8 char-safe)
    for (byte_idx, ch) in trimmed.char_indices() {
        if ch == '#' {
            let candidate: String = trimmed[byte_idx + 1..].chars().take(6).collect();
            if candidate.len() == 6 && candidate.chars().all(|c| c.is_ascii_hexdigit()) {
                return candidate.to_uppercase();
            }
        }
    }
    fallback.to_string()
}

pub fn open_deck(path: &str) -> Result<DeckData, String> {
    let ext = Path::new(path)
        .extension()
        .and_then(|s| s.to_str())
        .unwrap_or("")
        .to_lowercase();
    if ext == "pptx" {
        return import_pptx(path);
    }
    let raw = fs::read_to_string(path).map_err(|e| format!("Không đọc được tệp: {}", e))?;
    let mut deck: DeckData =
        serde_json::from_str(&raw).map_err(|e| format!("Tệp .roslide không hợp lệ: {}", e))?;
    deck.path = Some(path.to_string());
    deck.format = "roslide".to_string();
    Ok(deck)
}

fn parse_data_url_image(data_url: &str) -> Option<(&'static str, Vec<u8>)> {
    let rest = data_url.strip_prefix("data:")?;
    let (meta, b64) = rest.split_once(";base64,")?;
    let ext = match meta.to_lowercase().as_str() {
        "image/jpeg" | "image/jpg" => "jpg",
        "image/gif" => "gif",
        "image/webp" => "webp",
        "image/png" => "png",
        _ => "png",
    };
    let bytes = base64::engine::general_purpose::STANDARD.decode(b64.trim()).ok()?;
    Some((ext, bytes))
}

fn parse_rels_map(xml: &str) -> HashMap<String, String> {
    let mut map = HashMap::new();
    let mut reader = Reader::from_str(xml);
    let mut buf = Vec::new();
    loop {
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(ref e)) | Ok(Event::Empty(ref e)) => {
                if e.name().local_name().as_ref() == b"Relationship" {
                    let mut id = String::new();
                    let mut target = String::new();
                    for attr in e.attributes().flatten() {
                        let k = attr.key.local_name();
                        let v = String::from_utf8_lossy(&attr.value).to_string();
                        if k.as_ref() == b"Id" { id = v; }
                        else if k.as_ref() == b"Target" { target = v; }
                    }
                    if !id.is_empty() && !target.is_empty() {
                        map.insert(id, target);
                    }
                }
            }
            Ok(Event::Eof) | Err(_) => break,
            _ => {}
        }
        buf.clear();
    }
    map
}

fn extract_plain_xml_text(xml: &str) -> String {
    let mut reader = Reader::from_str(xml);
    let mut buf = Vec::new();
    let mut in_t = false;
    let mut lines: Vec<String> = Vec::new();
    let mut cur = String::new();
    loop {
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(ref e)) => {
                if e.name().local_name().as_ref() == b"t" { in_t = true; }
            }
            Ok(Event::Text(e)) if in_t => {
                if let Ok(t) = e.unescape() { cur.push_str(&t); }
            }
            Ok(Event::End(ref e)) => {
                let loc = e.name().local_name();
                if loc.as_ref() == b"t" { in_t = false; }
                else if loc.as_ref() == b"p" && !cur.trim().is_empty() {
                    lines.push(std::mem::take(&mut cur));
                }
            }
            Ok(Event::Eof) | Err(_) => break,
            _ => {}
        }
        buf.clear();
    }
    lines.join("\n")
}

fn parse_pptx_slide_size(xml: &str) -> (f64, f64) {
    let mut reader = Reader::from_str(xml);
    let mut buf = Vec::new();
    let mut cx = 12_192_000.0_f64;
    let mut cy = 6_858_000.0_f64;
    loop {
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(ref e)) | Ok(Event::Empty(ref e)) => {
                if e.name().local_name().as_ref() == b"sldSz" {
                    for attr in e.attributes().flatten() {
                        let k = attr.key.local_name();
                        let v = String::from_utf8_lossy(&attr.value).parse::<f64>().unwrap_or(0.0);
                        if k.as_ref() == b"cx" && v > 0.0 { cx = v; }
                        else if k.as_ref() == b"cy" && v > 0.0 { cy = v; }
                    }
                    break;
                }
            }
            Ok(Event::Eof) | Err(_) => break,
            _ => {}
        }
        buf.clear();
    }
    (cx, cy)
}

fn parse_pptx_theme_colors(xml: &str) -> HashMap<String, String> {
    let mut map = HashMap::new();
    let mut reader = Reader::from_str(xml);
    let mut buf = Vec::new();
    let mut in_scheme = false;
    let mut cur_slot: Option<String> = None;
    loop {
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(ref e)) | Ok(Event::Empty(ref e)) => {
                let loc = String::from_utf8_lossy(e.name().local_name().as_ref()).to_string();
                if loc == "clrScheme" {
                    in_scheme = true;
                } else if in_scheme {
                    match loc.as_str() {
                        "dk1" | "lt1" | "dk2" | "lt2" | "accent1" | "accent2" | "accent3"
                        | "accent4" | "accent5" | "accent6" | "hlink" | "folHlink" => {
                            cur_slot = Some(loc);
                        }
                        "srgbClr" | "sysClr" => {
                            if let Some(ref slot) = cur_slot {
                                for attr in e.attributes().flatten() {
                                    let k = attr.key.local_name();
                                    if k.as_ref() == b"val" || k.as_ref() == b"lastClr" {
                                        let v = String::from_utf8_lossy(&attr.value).to_string();
                                        if v.len() == 6 && v.chars().all(|c| c.is_ascii_hexdigit()) {
                                            map.insert(slot.clone(), format!("#{}", v));
                                        }
                                    }
                                }
                            }
                        }
                        _ => {}
                    }
                }
            }
            Ok(Event::End(ref e)) => {
                let loc = String::from_utf8_lossy(e.name().local_name().as_ref()).to_string();
                if loc == "clrScheme" { in_scheme = false; cur_slot = None; }
                else if cur_slot.as_deref() == Some(loc.as_str()) { cur_slot = None; }
            }
            Ok(Event::Eof) | Err(_) => break,
            _ => {}
        }
        buf.clear();
    }
    // Standard PowerPoint color-map aliases
    if let Some(c) = map.get("dk1").cloned() { map.entry("tx1".into()).or_insert(c); }
    if let Some(c) = map.get("lt1").cloned() { map.entry("bg1".into()).or_insert(c); }
    if let Some(c) = map.get("dk2").cloned() { map.entry("tx2".into()).or_insert(c); }
    if let Some(c) = map.get("lt2").cloned() { map.entry("bg2".into()).or_insert(c); }
    map
}

/// Imports an OpenXML PowerPoint (.pptx) presentation into editable MrOffice Slide format.
pub fn import_pptx(path: &str) -> Result<DeckData, String> {
    let file = File::open(path).map_err(|e| format!("Không mở được tệp PPTX: {}", e))?;
    let mut archive = ZipArchive::new(file).map_err(|e| format!("Tệp PPTX không hợp lệ: {}", e))?;

    let mut slide_entries: Vec<(usize, String)> = Vec::new();
    for i in 0..archive.len() {
        if let Ok(entry) = archive.by_index(i) {
            let name = entry.name().to_string();
            if let Some(rest) = name.strip_prefix("ppt/slides/slide") {
                if let Some(num_str) = rest.strip_suffix(".xml") {
                    if let Ok(num) = num_str.parse::<usize>() {
                        slide_entries.push((num, name));
                    }
                }
            }
        }
    }
    slide_entries.sort_by_key(|(n, _)| *n);
    if slide_entries.is_empty() {
        return Err("Không tìm thấy slide nào trong tệp PPTX.".to_string());
    }

    // Read actual slide canvas dimensions from ppt/presentation.xml (supports 16:9, 4:3, custom)
    let (canvas_w, canvas_h) = archive
        .by_name("ppt/presentation.xml")
        .ok()
        .and_then(|mut f| {
            let mut s = String::new();
            f.read_to_string(&mut s).ok().map(|_| parse_pptx_slide_size(&s))
        })
        .unwrap_or((12_192_000.0, 6_858_000.0));

    // Read theme color scheme from ppt/theme/theme1.xml for resolving <a:schemeClr>
    let theme_colors = archive
        .by_name("ppt/theme/theme1.xml")
        .ok()
        .and_then(|mut f| {
            let mut s = String::new();
            f.read_to_string(&mut s).ok().map(|_| parse_pptx_theme_colors(&s))
        })
        .unwrap_or_default();

    let mut slides = Vec::new();

    for (s_idx, (slide_num, entry_name)) in slide_entries.into_iter().enumerate() {
        let mut xml = String::new();
        archive
            .by_name(&entry_name)
            .map_err(|e| e.to_string())?
            .read_to_string(&mut xml)
            .map_err(|e| e.to_string())?;

        // Read per-slide relationships for resolving embedded images
        let rels_path = format!("ppt/slides/_rels/slide{}.xml.rels", slide_num);
        let rels_map = archive
            .by_name(&rels_path)
            .ok()
            .and_then(|mut f| {
                let mut s = String::new();
                f.read_to_string(&mut s).ok().map(|_| parse_rels_map(&s))
            })
            .unwrap_or_default();

        // Read speaker notes if present
        let notes_path = format!("ppt/notesSlides/notesSlide{}.xml", slide_num);
        let slide_notes = archive
            .by_name(&notes_path)
            .ok()
            .and_then(|mut f| {
                let mut s = String::new();
                f.read_to_string(&mut s).ok().map(|_| extract_plain_xml_text(&s))
            })
            .unwrap_or_default();

        let mut reader = Reader::from_str(&xml);
        reader.config_mut().trim_text(false);
        let mut buf = Vec::new();

        let mut bg = "#ffffff".to_string();
        let mut in_bg = false;
        let mut in_sp = false;
        let mut in_pic = false;
        let mut in_tbl = false;
        let mut in_ln = false;
        let mut in_tx = false;
        let mut in_t = false;

        let mut elements: Vec<SlideElement> = Vec::new();
        let mut cur_x = 8.0_f64;
        let mut cur_y = 12.0_f64;
        let mut cur_w = 84.0_f64;
        let mut cur_h = 20.0_f64;
        let mut cur_has_xfrm = false;
        let mut cur_ph_type: Option<String> = None;
        let mut cur_lines: Vec<String> = Vec::new();
        let mut cur_para = String::new();
        let mut cur_tbl_rows: Vec<Vec<String>> = Vec::new();
        let mut cur_tbl_row: Vec<String> = Vec::new();
        let mut cur_tbl_cell = String::new();
        let mut cur_font = 22.0_f64;
        let mut cur_bold = false;
        let mut cur_italic = false;
        let mut cur_underline = false;
        let mut cur_align = "left".to_string();
        let mut cur_color = "#111827".to_string();
        let mut cur_fill: Option<String> = None;
        let mut cur_border: Option<String> = None;
        let mut cur_shape = "rect".to_string();
        let mut cur_pic_rid: Option<String> = None;

        loop {
            let ev = reader.read_event_into(&mut buf);
            match ev {
                Ok(Event::Start(ref e)) | Ok(Event::Empty(ref e)) => {
                    let is_empty = matches!(ev, Ok(Event::Empty(_)));
                    let qname = e.name();
                    let local = String::from_utf8_lossy(qname.local_name().as_ref()).to_string();
                    match local.as_str() {
                        "bg" if !is_empty => in_bg = true,
                        "ln" if in_sp && !is_empty => in_ln = true,
                        "tbl" if !is_empty => {
                            in_tbl = true;
                            cur_tbl_rows.clear();
                            cur_tbl_row.clear();
                            cur_tbl_cell.clear();
                        }
                        "tr" if in_tbl && !is_empty => { cur_tbl_row.clear(); }
                        "tc" if in_tbl && !is_empty => { cur_tbl_cell.clear(); }
                        "pic" if !is_empty => {
                            in_pic = true;
                            cur_x = 15.0;
                            cur_y = 15.0;
                            cur_w = 50.0;
                            cur_h = 50.0;
                            cur_pic_rid = None;
                        }
                        "blip" if in_pic => {
                            for attr in e.attributes().flatten() {
                                if attr.key.local_name().as_ref() == b"embed" {
                                    cur_pic_rid = Some(String::from_utf8_lossy(&attr.value).to_string());
                                }
                            }
                        }
                        "sp" if !is_empty => {
                            in_sp = true;
                            cur_has_xfrm = false;
                            cur_ph_type = None;
                            cur_x = 8.0;
                            cur_y = (12.0 + (elements.len() as f64) * 18.0).min(78.0);
                            cur_w = 84.0;
                            cur_h = 18.0;
                            cur_lines.clear();
                            cur_para.clear();
                            cur_font = 22.0;
                            cur_bold = false;
                            cur_italic = false;
                            cur_underline = false;
                            cur_align = "left".to_string();
                            cur_color = "#111827".to_string();
                            cur_fill = None;
                            cur_border = None;
                            cur_shape = "rect".to_string();
                        }
                        "ph" if in_sp => {
                            for attr in e.attributes().flatten() {
                                if attr.key.local_name().as_ref() == b"type" {
                                    cur_ph_type = Some(String::from_utf8_lossy(&attr.value).to_string());
                                }
                            }
                        }
                        "txBody" if in_sp && !is_empty => in_tx = true,
                        "off" if in_sp || in_pic => {
                            cur_has_xfrm = true;
                            for attr in e.attributes().flatten() {
                                let k = String::from_utf8_lossy(attr.key.local_name().as_ref()).to_string();
                                let v = String::from_utf8_lossy(&attr.value).parse::<f64>().unwrap_or(0.0);
                                if k == "x" { cur_x = ((v / canvas_w) * 100.0).clamp(0.0, 95.0); }
                                if k == "y" { cur_y = ((v / canvas_h) * 100.0).clamp(0.0, 95.0); }
                            }
                        }
                        "ext" if in_sp || in_pic => {
                            for attr in e.attributes().flatten() {
                                let k = String::from_utf8_lossy(attr.key.local_name().as_ref()).to_string();
                                let v = String::from_utf8_lossy(&attr.value).parse::<f64>().unwrap_or(0.0);
                                if k == "cx" && v > 0.0 { cur_w = ((v / canvas_w) * 100.0).clamp(8.0, 100.0); }
                                if k == "cy" && v > 0.0 { cur_h = ((v / canvas_h) * 100.0).clamp(6.0, 100.0); }
                            }
                        }
                        "prstGeom" if in_sp => {
                            for attr in e.attributes().flatten() {
                                if attr.key.local_name().as_ref() == b"prst" {
                                    let v = String::from_utf8_lossy(&attr.value);
                                    cur_shape = match v.as_ref() {
                                        "ellipse" => "circle".into(),
                                        "roundRect" => "rounded".into(),
                                        _ => "rect".into(),
                                    };
                                }
                            }
                        }
                        "pPr" if in_tx => {
                            for attr in e.attributes().flatten() {
                                if attr.key.local_name().as_ref() == b"algn" {
                                    let v = String::from_utf8_lossy(&attr.value);
                                    cur_align = match v.as_ref() {
                                        "ctr" => "center".into(),
                                        "r" => "right".into(),
                                        _ => "left".into(),
                                    };
                                }
                            }
                        }
                        "rPr" if in_tx => {
                            for attr in e.attributes().flatten() {
                                let k = String::from_utf8_lossy(attr.key.local_name().as_ref()).to_string();
                                let v = String::from_utf8_lossy(&attr.value).to_string();
                                if k == "sz" {
                                    if let Ok(sz) = v.parse::<f64>() {
                                        cur_font = (sz / 100.0).clamp(10.0, 72.0);
                                    }
                                } else if k == "b" && (v == "1" || v == "true") {
                                    cur_bold = true;
                                } else if k == "i" && (v == "1" || v == "true") {
                                    cur_italic = true;
                                } else if k == "u" && v != "none" && v != "0" {
                                    cur_underline = true;
                                }
                            }
                        }
                        "srgbClr" | "schemeClr" => {
                            let is_scheme = local == "schemeClr";
                            for attr in e.attributes().flatten() {
                                if attr.key.local_name().as_ref() == b"val" {
                                    let raw_v = String::from_utf8_lossy(&attr.value).to_string();
                                    let resolved = if is_scheme {
                                        theme_colors.get(&raw_v).cloned()
                                    } else if raw_v.len() == 6 && raw_v.chars().all(|c| c.is_ascii_hexdigit()) {
                                        Some(format!("#{}", raw_v))
                                    } else {
                                        None
                                    };
                                    if let Some(hex) = resolved {
                                        if in_bg {
                                            bg = hex;
                                        } else if in_tx {
                                            cur_color = hex;
                                        } else if in_ln {
                                            cur_border = Some(hex);
                                        } else if in_sp {
                                            cur_fill = Some(hex);
                                        }
                                    }
                                }
                            }
                        }
                        "t" if (in_tx || in_tbl) && !is_empty => in_t = true,
                        _ => {}
                    }
                }
                Ok(Event::Text(e)) if in_t => {
                    if let Ok(txt) = e.unescape() {
                        if in_tbl {
                            cur_tbl_cell.push_str(&txt);
                        } else {
                            cur_para.push_str(&txt);
                        }
                    }
                }
                Ok(Event::End(ref e)) => {
                    let qname = e.name();
                    let local = String::from_utf8_lossy(qname.local_name().as_ref()).to_string();
                    match local.as_str() {
                        "bg" => in_bg = false,
                        "ln" => in_ln = false,
                        "t" => in_t = false,
                        "tc" if in_tbl => {
                            cur_tbl_row.push(std::mem::take(&mut cur_tbl_cell).trim().to_string());
                        }
                        "tr" if in_tbl => {
                            if !cur_tbl_row.is_empty() {
                                cur_tbl_rows.push(std::mem::take(&mut cur_tbl_row));
                            }
                        }
                        "tbl" if in_tbl => {
                            in_tbl = false;
                            if !cur_tbl_rows.is_empty() {
                                let table_txt = cur_tbl_rows
                                    .iter()
                                    .map(|r| r.join("  |  "))
                                    .collect::<Vec<_>>()
                                    .join("\n");
                                elements.push(SlideElement {
                                    id: format!("imp_tbl_{}_{}", s_idx + 1, elements.len() + 1),
                                    kind: "shape".into(),
                                    x: 6.0,
                                    y: 24.0,
                                    w: 88.0,
                                    h: 58.0,
                                    text: table_txt,
                                    src: None,
                                    shape: Some("rounded".into()),
                                    font_size: 16.0,
                                    bold: false,
                                    italic: false,
                                    underline: false,
                                    align: "left".into(),
                                    color: "#1e293b".into(),
                                    bg: Some("#f8fafc".into()),
                                    border_color: Some("#cbd5e1".into()),
                                    border_radius: Some(8.0),
                                    opacity: Some(1.0),
                                    rotation: None,
                                    shadow: None,
                                    locked: None,
                                    animation: "fadeIn".into(),
                                    anim_delay: 0.08,
                                    anim_duration: 0.45,
                                });
                            }
                        }
                        "p" if in_tx => {
                            cur_lines.push(std::mem::take(&mut cur_para));
                        }
                        "txBody" => in_tx = false,
                        "pic" => {
                            in_pic = false;
                            if let Some(rid) = cur_pic_rid.take() {
                                if let Some(target) = rels_map.get(&rid) {
                                    let norm = target.trim_start_matches("../").trim_start_matches('/');
                                    let zip_key = if norm.starts_with("ppt/") {
                                        norm.to_string()
                                    } else {
                                        format!("ppt/{}", norm)
                                    };
                                    if let Ok(mut img_entry) = archive.by_name(&zip_key) {
                                        let mut img_bytes = Vec::new();
                                        if img_entry.read_to_end(&mut img_bytes).is_ok() && !img_bytes.is_empty() {
                                            let ext = Path::new(&zip_key)
                                                .extension()
                                                .and_then(|s| s.to_str())
                                                .unwrap_or("png")
                                                .to_lowercase();
                                            let mime = match ext.as_str() {
                                                "jpg" | "jpeg" => "image/jpeg",
                                                "gif" => "image/gif",
                                                "webp" => "image/webp",
                                                _ => "image/png",
                                            };
                                            let data_url = format!(
                                                "data:{};base64,{}",
                                                mime,
                                                base64::engine::general_purpose::STANDARD.encode(&img_bytes)
                                            );
                                            elements.push(SlideElement {
                                                id: format!("imp_img_{}_{}", s_idx + 1, elements.len() + 1),
                                                kind: "image".into(),
                                                x: (cur_x * 10.0).round() / 10.0,
                                                y: (cur_y * 10.0).round() / 10.0,
                                                w: (cur_w * 10.0).round() / 10.0,
                                                h: (cur_h * 10.0).round() / 10.0,
                                                text: String::new(),
                                                src: Some(data_url),
                                                shape: Some("rect".into()),
                                                font_size: 16.0,
                                                bold: false,
                                                italic: false,
                                                underline: false,
                                                align: "center".into(),
                                                color: "#111827".into(),
                                                bg: None,
                                                border_color: None,
                                                border_radius: Some(6.0),
                                                opacity: Some(1.0),
                                                rotation: None,
                                                shadow: None,
                                                locked: None,
                                                animation: "zoomPop".into(),
                                                anim_delay: 0.05,
                                                anim_duration: 0.45,
                                            });
                                        }
                                    }
                                }
                            }
                        }
                        "sp" => {
                            in_sp = false;
                            in_ln = false;
                            if !cur_has_xfrm {
                                match cur_ph_type.as_deref() {
                                    Some("ctrTitle") => { cur_x = 8.0; cur_y = 28.0; cur_w = 84.0; cur_h = 20.0; cur_font = cur_font.max(36.0); cur_bold = true; cur_align = "center".into(); }
                                    Some("title") => { cur_x = 6.0; cur_y = 7.0; cur_w = 88.0; cur_h = 14.0; cur_font = cur_font.max(30.0); cur_bold = true; }
                                    Some("subTitle") => { cur_x = 12.0; cur_y = 52.0; cur_w = 76.0; cur_h = 16.0; cur_align = "center".into(); }
                                    Some("body") => { cur_x = 6.0; cur_y = 25.0; cur_w = 88.0; cur_h = 62.0; }
                                    _ => {}
                                }
                            }
                            let text = cur_lines.join("\n").trim().to_string();
                            if !text.is_empty() || cur_fill.is_some() || cur_border.is_some() {
                                elements.push(SlideElement {
                                    id: format!("imp_{}_{}", s_idx + 1, elements.len() + 1),
                                    kind: if cur_fill.is_some() || cur_border.is_some() { "shape".into() } else { "text".into() },
                                    x: (cur_x * 10.0).round() / 10.0,
                                    y: (cur_y * 10.0).round() / 10.0,
                                    w: (cur_w * 10.0).round() / 10.0,
                                    h: (cur_h * 10.0).round() / 10.0,
                                    text,
                                    src: None,
                                    shape: Some(cur_shape.clone()),
                                    font_size: cur_font,
                                    bold: cur_bold,
                                    italic: cur_italic,
                                    underline: cur_underline,
                                    align: cur_align.clone(),
                                    color: cur_color.clone(),
                                    bg: cur_fill.clone(),
                                    border_color: cur_border.clone(),
                                    border_radius: Some(if cur_shape == "rounded" { 10.0 } else { 0.0 }),
                                    opacity: Some(1.0),
                                    rotation: None,
                                    shadow: None,
                                    locked: None,
                                    animation: "fadeIn".into(),
                                    anim_delay: 0.05,
                                    anim_duration: 0.45,
                                });
                            }
                        }
                        _ => {}
                    }
                }
                Ok(Event::Eof) => break,
                Err(_) => break,
                _ => {}
            }
            buf.clear();
        }

        slides.push(SlideData {
            id: format!("slide_imp_{}", s_idx + 1),
            background: bg,
            transition: "fade".into(),
            transition_duration: 0.45,
            notes: slide_notes,
            elements,
        });
    }

    let title = Path::new(path)
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("Imported PowerPoint")
        .to_string();

    Ok(DeckData {
        path: Some(path.to_string()),
        title,
        format: "pptx".into(),
        slides,
    })
}

pub fn save_deck(path: &str, deck: &DeckData, format: &str) -> Result<String, String> {
    match format.to_lowercase().as_str() {
        "pptx" => export_pptx(path, deck),
        "html" => export_html(path, deck),
        _ => {
            let json = serde_json::to_string_pretty(deck)
                .map_err(|e| format!("Lỗi tuần tự hóa JSON: {}", e))?;
            fs::write(path, json).map_err(|e| format!("Không ghi được tệp: {}", e))?;
            Ok(path.to_string())
        }
    }
}

pub fn read_image_data_url(path: &str) -> Result<String, String> {
    let bytes = fs::read(path).map_err(|e| format!("Không đọc được ảnh: {}", e))?;
    let ext = Path::new(path)
        .extension()
        .and_then(|s| s.to_str())
        .unwrap_or("png")
        .to_lowercase();
    let mime = match ext.as_str() {
        "jpg" | "jpeg" => "image/jpeg",
        "webp" => "image/webp",
        "gif" => "image/gif",
        "svg" => "image/svg+xml",
        _ => "image/png",
    };
    let b64 = base64::engine::general_purpose::STANDARD.encode(bytes);
    Ok(format!("data:{};base64,{}", mime, b64))
}

/// Generates a valid OpenXML PowerPoint (.pptx) 16:9 presentation.
pub fn export_pptx(path: &str, deck: &DeckData) -> Result<String, String> {
    let file = File::create(path).map_err(|e| format!("Không tạo được tệp PPTX: {}", e))?;
    let mut zip = ZipWriter::new(file);
    let opts = SimpleFileOptions::default().compression_method(zip::CompressionMethod::Deflated);

    let slide_count = deck.slides.len().max(1);
    let mut slide_overrides = String::new();
    let mut pres_rels = String::new();
    let mut sld_id_list = String::new();

    for i in 1..=slide_count {
        slide_overrides.push_str(&format!(
            r#"<Override PartName="/ppt/slides/slide{i}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>"#
        ));
        pres_rels.push_str(&format!(
            r#"<Relationship Id="rId{rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide{i}.xml"/>"#,
            rid = i + 1
        ));
        sld_id_list.push_str(&format!(
            r#"<p:sldId id="{sid}" r:id="rId{rid}"/>"#,
            sid = 255 + i,
            rid = i + 1
        ));
    }

    let content_types = format!(
        r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Default Extension="jpg" ContentType="image/jpeg"/>
  <Default Extension="gif" ContentType="image/gif"/>
  <Default Extension="webp" ContentType="image/webp"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
  <Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
  <Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
  {slide_overrides}
</Types>"#
    );
    zip.start_file("[Content_Types].xml", opts).map_err(|e| e.to_string())?;
    zip.write_all(content_types.as_bytes()).map_err(|e| e.to_string())?;

    let root_rels = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>"#;
    zip.start_file("_rels/.rels", opts).map_err(|e| e.to_string())?;
    zip.write_all(root_rels.as_bytes()).map_err(|e| e.to_string())?;

    let presentation_xml = format!(
        r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>
  <p:sldIdLst>{sld_id_list}</p:sldIdLst>
  <p:sldSz cx="12192000" cy="6858000"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>"#
    );
    zip.start_file("ppt/presentation.xml", opts).map_err(|e| e.to_string())?;
    zip.write_all(presentation_xml.as_bytes()).map_err(|e| e.to_string())?;

    let pres_rels_xml = format!(
        r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>
  {pres_rels}
</Relationships>"#
    );
    zip.start_file("ppt/_rels/presentation.xml.rels", opts).map_err(|e| e.to_string())?;
    zip.write_all(pres_rels_xml.as_bytes()).map_err(|e| e.to_string())?;

    // Minimal SlideMaster, SlideLayout, Theme
    let slide_master = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
  <p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
  <p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>
</p:sldMaster>"#;
    zip.start_file("ppt/slideMasters/slideMaster1.xml", opts).map_err(|e| e.to_string())?;
    zip.write_all(slide_master.as_bytes()).map_err(|e| e.to_string())?;

    let master_rels = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>
</Relationships>"#;
    zip.start_file("ppt/slideMasters/_rels/slideMaster1.xml.rels", opts).map_err(|e| e.to_string())?;
    zip.write_all(master_rels.as_bytes()).map_err(|e| e.to_string())?;

    let slide_layout = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank">
  <p:cSld name="Blank"><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
</p:sldLayout>"#;
    zip.start_file("ppt/slideLayouts/slideLayout1.xml", opts).map_err(|e| e.to_string())?;
    zip.write_all(slide_layout.as_bytes()).map_err(|e| e.to_string())?;

    let layout_rels = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>"#;
    zip.start_file("ppt/slideLayouts/_rels/slideLayout1.xml.rels", opts).map_err(|e| e.to_string())?;
    zip.write_all(layout_rels.as_bytes()).map_err(|e| e.to_string())?;

    let theme_xml = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="MrOffice Theme">
  <a:themeElements>
    <a:clrScheme name="MrOffice">
      <a:dk1><a:srgbClr val="111827"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1>
      <a:dk2><a:srgbClr val="334155"/></a:dk2><a:lt2><a:srgbClr val="F8FAFC"/></a:lt2>
      <a:accent1><a:srgbClr val="EA580C"/></a:accent1><a:accent2><a:srgbClr val="2563EB"/></a:accent2>
      <a:accent3><a:srgbClr val="16A34A"/></a:accent3><a:accent4><a:srgbClr val="7C3AED"/></a:accent4>
      <a:accent5><a:srgbClr val="0891B2"/></a:accent5><a:accent6><a:srgbClr val="D97706"/></a:accent6>
      <a:hlink><a:srgbClr val="2563EB"/></a:hlink><a:folHlink><a:srgbClr val="7C3AED"/></a:folHlink>
    </a:clrScheme>
    <a:fontScheme name="MrOffice"><a:majorFont><a:latin typeface="Segoe UI"/></a:majorFont><a:minorFont><a:latin typeface="Segoe UI"/></a:minorFont></a:fontScheme>
    <a:fmtScheme name="MrOffice"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme>
  </a:themeElements>
</a:theme>"#;
    zip.start_file("ppt/theme/theme1.xml", opts).map_err(|e| e.to_string())?;
    zip.write_all(theme_xml.as_bytes()).map_err(|e| e.to_string())?;

    let canvas_w: f64 = 12_192_000.0;
    let canvas_h: f64 = 6_858_000.0;
    let mut media_counter: usize = 0;

    let fallback_slides;
    let slides_to_write: &[SlideData] = if deck.slides.is_empty() {
        fallback_slides = vec![SlideData {
            id: "s1".to_string(),
            background: "#ffffff".to_string(),
            notes: String::new(),
            transition: "none".to_string(),
            transition_duration: 0.4,
            elements: vec![],
        }];
        &fallback_slides
    } else {
        &deck.slides
    };

    for (idx, slide) in slides_to_write.iter().enumerate() {
        let s_num = idx + 1;
        let bg_hex = extract_hex6(&slide.background, "FFFFFF");
        let mut shapes_xml = String::new();
        let mut extra_rels = String::new();
        let mut next_rid: usize = 2;

        for (eidx, el) in slide.elements.iter().enumerate() {
            let sp_id = eidx + 2;
            let x = ((el.x / 100.0) * canvas_w).max(0.0) as i64;
            let y = ((el.y / 100.0) * canvas_h).max(0.0) as i64;
            let w = ((el.w / 100.0) * canvas_w).max(100_000.0) as i64;
            let h = ((el.h / 100.0) * canvas_h).max(100_000.0) as i64;

            if el.kind == "image" {
                if let Some(src) = el.src.as_deref() {
                    if let Some((ext, bytes)) = parse_data_url_image(src) {
                        media_counter += 1;
                        let media_name = format!("image{media_counter}.{ext}");
                        zip.start_file(format!("ppt/media/{media_name}"), opts).map_err(|e| e.to_string())?;
                        zip.write_all(&bytes).map_err(|e| e.to_string())?;
                        let rid = format!("rId{next_rid}");
                        next_rid += 1;
                        extra_rels.push_str(&format!(
                            r#"<Relationship Id="{rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/{media_name}"/>"#
                        ));
                        shapes_xml.push_str(&format!(
                            r#"<p:pic>
  <p:nvPicPr><p:cNvPr id="{sp_id}" name="Image {sp_id}"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr>
  <p:blipFill><a:blip r:embed="{rid}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>
  <p:spPr><a:xfrm><a:off x="{x}" y="{y}"/><a:ext cx="{w}" cy="{h}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>
</p:pic>"#
                        ));
                        continue;
                    }
                }
            }

            let geom = match el.shape.as_deref() {
                Some("circle") => "ellipse",
                Some("rounded") | Some("pill") => "roundRect",
                _ => "rect",
            };
            let fill_xml = match el.bg.as_deref() {
                Some(bg) if !bg.trim().is_empty() && bg != "transparent" => {
                    format!(r#"<a:solidFill><a:srgbClr val="{}"/></a:solidFill>"#, extract_hex6(bg, "F1F5F9"))
                }
                _ => "<a:noFill/>".to_string(),
            };
            let ln_xml = match el.border_color.as_deref() {
                Some(bc) if !bc.trim().is_empty() => format!(
                    r#"<a:ln w="19050"><a:solidFill><a:srgbClr val="{}"/></a:solidFill></a:ln>"#,
                    extract_hex6(bc, "2563EB")
                ),
                _ => String::new(),
            };
            let algn = match el.align.as_str() {
                "center" => "ctr",
                "right" => "r",
                _ => "l",
            };
            let txt_hex = extract_hex6(&el.color, "111827");
            let sz_hundredths = (el.font_size.clamp(8.0, 96.0) * 100.0) as i64;
            let b_attr = if el.bold { "1" } else { "0" };
            let i_attr = if el.italic { "1" } else { "0" };
            let u_attr = if el.underline { r#" u="sng""# } else { "" };

            let mut paras = String::new();
            for line in el.text.split('\n') {
                paras.push_str(&format!(
                    r#"<a:p><a:pPr algn="{algn}"/><a:r><a:rPr lang="vi-VN" sz="{sz}" b="{b}" i="{it}"{u}><a:solidFill><a:srgbClr val="{clr}"/></a:solidFill><a:latin typeface="Segoe UI"/></a:rPr><a:t>{txt}</a:t></a:r></a:p>"#,
                    algn = algn,
                    sz = sz_hundredths,
                    b = b_attr,
                    it = i_attr,
                    u = u_attr,
                    clr = txt_hex,
                    txt = xml_escape(line)
                ));
            }
            if paras.is_empty() {
                paras.push_str("<a:p/>");
            }

            shapes_xml.push_str(&format!(
                r#"<p:sp>
  <p:nvSpPr><p:cNvPr id="{sp_id}" name="El {sp_id}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
  <p:spPr>
    <a:xfrm><a:off x="{x}" y="{y}"/><a:ext cx="{w}" cy="{h}"/></a:xfrm>
    <a:prstGeom prst="{geom}"><a:avLst/></a:prstGeom>
    {fill_xml}
    {ln_xml}
  </p:spPr>
  <p:txBody><a:bodyPr wrap="square"/><a:lstStyle/>{paras}</p:txBody>
</p:sp>"#
            ));
        }

        let slide_xml = format!(
            r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:bg><p:bgPr><a:solidFill><a:srgbClr val="{bg_hex}"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr/>
      {shapes_xml}
    </p:spTree>
  </p:cSld>
</p:sld>"#
        );

        zip.start_file(format!("ppt/slides/slide{s_num}.xml"), opts).map_err(|e| e.to_string())?;
        zip.write_all(slide_xml.as_bytes()).map_err(|e| e.to_string())?;

        let slide_rels_xml = format!(
            r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  {extra_rels}
</Relationships>"#
        );
        zip.start_file(format!("ppt/slides/_rels/slide{s_num}.xml.rels"), opts).map_err(|e| e.to_string())?;
        zip.write_all(slide_rels_xml.as_bytes()).map_err(|e| e.to_string())?;
    }

    zip.finish().map_err(|e| e.to_string())?;
    Ok(path.to_string())
}

/// Exports a standalone interactive HTML presentation with full CSS animations & keyboard controls.
pub fn export_html(path: &str, deck: &DeckData) -> Result<String, String> {
    let deck_json = serde_json::to_string(deck)
        .map_err(|e| e.to_string())?
        .replace("</", "<\\/");
    let title = xml_escape(&deck.title);
    let html = format!(
        r#"<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>{title} — MrOffice Slide</title>
<style>
*{{box-sizing:border-box}}html,body{{margin:0;width:100%;height:100%;background:#090d16;overflow:hidden;font-family:'Segoe UI',system-ui,sans-serif;color:#fff}}
#stage{{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:20px}}
#slide{{position:relative;width:min(96vw,calc(96vh * 16 / 9));aspect-ratio:16/9;overflow:hidden;border-radius:10px;box-shadow:0 24px 70px rgba(0,0,0,.6)}}
.el{{position:absolute;white-space:pre-wrap;word-break:break-word;display:flex;align-items:center;padding:8px 12px}}
.hud{{position:fixed;bottom:14px;right:18px;background:rgba(0,0,0,.55);padding:6px 12px;border-radius:20px;font-size:13px;display:flex;gap:10px;align-items:center}}
.hud button{{background:rgba(255,255,255,.15);border:none;color:#fff;padding:4px 10px;border-radius:6px;cursor:pointer}}
@keyframes fadeIn{{from{{opacity:0}}to{{opacity:1}}}}
@keyframes flyLeft{{from{{opacity:0;transform:translateX(-48px)}}to{{opacity:1;transform:none}}}}
@keyframes flyRight{{from{{opacity:0;transform:translateX(48px)}}to{{opacity:1;transform:none}}}}
@keyframes flyUp{{from{{opacity:0;transform:translateY(38px)}}to{{opacity:1;transform:none}}}}
@keyframes zoomPop{{from{{opacity:0;transform:scale(.75)}}to{{opacity:1;transform:scale(1)}}}}
</style>
</head>
<body>
<div id="stage"><div id="slide"></div></div>
<div class="hud"><button onclick="go(-1)">◀</button><span id="ctr">1/1</span><button onclick="go(1)">▶</button></div>
<script>
const DECK = {deck_json};
let idx = 0;
function render(){{
  const s = DECK.slides[idx]; const el = document.getElementById('slide');
  el.style.background = s.background || '#fff'; el.innerHTML = '';
  for(const item of s.elements){{
    const d = document.createElement('div'); d.className='el';
    d.style.left=item.x+'%'; d.style.top=item.y+'%'; d.style.width=item.w+'%'; d.style.height=item.h+'%';
    d.style.color=item.color||'#111'; d.style.fontSize=(item.font_size||24)/16+'vw';
    d.style.fontWeight=item.bold?'700':'400'; d.style.fontStyle=item.italic?'italic':'normal';
    d.style.justifyContent=item.align==='center'?'center':item.align==='right'?'flex-end':'flex-start';
    d.style.textAlign=item.align||'left';
    if(item.bg) d.style.background=item.bg;
    if(item.border_radius) d.style.borderRadius=item.border_radius+'px';
    if(item.animation && item.animation!=='none') d.style.animation=item.animation+' '+(item.anim_duration||0.55)+'s ease '+(item.anim_delay||0)+'s both';
    if(item.type==='image' && item.src){{const img=document.createElement('img');img.src=item.src;img.style.cssText='width:100%;height:100%;object-fit:contain';d.appendChild(img);}}
    else d.textContent=item.text||'';
    el.appendChild(d);
  }}
  document.getElementById('ctr').textContent=(idx+1)+' / '+DECK.slides.length;
}}
function go(delta){{idx=Math.max(0,Math.min(DECK.slides.length-1,idx+delta));render();}}
window.addEventListener('keydown',e=>{{if(e.key==='ArrowRight'||e.key===' ')go(1);if(e.key==='ArrowLeft')go(-1);}});
render();
</script>
</body>
</html>"#
    );
    fs::write(path, html).map_err(|e| format!("Không ghi được tệp HTML: {}", e))?;
    Ok(path.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::core::slide::model::{SlideData, SlideElement};
    use tempfile::tempdir;

    fn sample_deck() -> DeckData {
        DeckData {
            path: None,
            title: "Bài thuyết trình mẫu".into(),
            format: "roslide".into(),
            slides: vec![SlideData {
                id: "s1".into(),
                background: "linear-gradient(135deg, #1e3a8a, #0f172a)".into(),
                transition: "fade".into(),
                transition_duration: 0.45,
                notes: "Ghi chú diễn giả".into(),
                elements: vec![
                    SlideElement {
                        id: "e1".into(),
                        kind: "text".into(),
                        x: 8.0,
                        y: 20.0,
                        w: 84.0,
                        h: 25.0,
                        text: "Xin chào MrOffice Slide".into(),
                        src: None,
                        shape: Some("rounded".into()),
                        font_size: 40.0,
                        bold: true,
                        italic: false,
                        underline: false,
                        align: "center".into(),
                        color: "#ffffff".into(),
                        bg: Some("#ea580c".into()),
                        border_color: None,
                        border_radius: Some(12.0),
                        opacity: Some(1.0),
                        rotation: None,
                        shadow: None,
                        locked: None,
                        animation: "flyUp".into(),
                        anim_delay: 0.1,
                        anim_duration: 0.5,
                    },
                    SlideElement {
                        id: "e2".into(),
                        kind: "image".into(),
                        x: 35.0,
                        y: 52.0,
                        w: 30.0,
                        h: 30.0,
                        text: String::new(),
                        src: Some("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==".into()),
                        shape: Some("rect".into()),
                        font_size: 16.0,
                        bold: false,
                        italic: false,
                        underline: false,
                        align: "center".into(),
                        color: "#111827".into(),
                        bg: None,
                        border_color: None,
                        border_radius: Some(6.0),
                        opacity: Some(1.0),
                        rotation: None,
                        shadow: None,
                        locked: None,
                        animation: "zoomPop".into(),
                        anim_delay: 0.1,
                        anim_duration: 0.5,
                    },
                ],
            }],
        }
    }

    #[test]
    fn test_roslide_pptx_and_html_export() {
        let dir = tempdir().unwrap();
        let deck = sample_deck();

        let ro_path = dir.path().join("test.roslide");
        save_deck(ro_path.to_str().unwrap(), &deck, "roslide").unwrap();
        let loaded = open_deck(ro_path.to_str().unwrap()).unwrap();
        assert_eq!(loaded.title, "Bài thuyết trình mẫu");
        assert_eq!(loaded.slides.len(), 1);

        let pptx_path = dir.path().join("test.pptx");
        save_deck(pptx_path.to_str().unwrap(), &deck, "pptx").unwrap();
        let zip_file = File::open(&pptx_path).unwrap();
        let mut archive = zip::ZipArchive::new(zip_file).unwrap();
        assert!(archive.by_name("ppt/presentation.xml").is_ok());
        assert!(archive.by_name("ppt/slides/slide1.xml").is_ok());

        let html_path = dir.path().join("test.html");
        save_deck(html_path.to_str().unwrap(), &deck, "html").unwrap();
        let html_content = fs::read_to_string(&html_path).unwrap();
        assert!(html_content.contains("Xin chào MrOffice Slide"));

        // Verify roundtrip PPTX import (text + embedded image)
        let imported = open_deck(pptx_path.to_str().unwrap()).unwrap();
        assert_eq!(imported.slides.len(), 1);
        assert!(imported.slides[0]
            .elements
            .iter()
            .any(|e| e.text.contains("Xin chào MrOffice Slide")));
        assert!(imported.slides[0]
            .elements
            .iter()
            .any(|e| e.kind == "image" && e.src.as_deref().unwrap_or("").starts_with("data:image/png;base64,")));
    }
}
