use crate::core::sheet::formula::{
    date_hms_to_excel_serial, parse_date_strict, parse_plain_sheet_num, parse_time_hms,
    recalculate_workbook,
};
use crate::core::sheet::model::{
    make_cell_key, parse_cell_key, CellData, CellStyle, SheetData, WorkbookData,
};
use calamine::{open_workbook_auto, Data, Reader};
use quick_xml::events::Event;
use quick_xml::Reader as XmlReader;
use rust_xlsxwriter::{Color, Format, FormatAlign, FormatBorder, FormatUnderline, Workbook};
use std::collections::HashMap;
use std::fs::{self, File};
use std::io::Read;
use std::path::Path;
use zip::ZipArchive;

fn file_stem_title(path: &str) -> String {
    Path::new(path)
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("Bảng tính mới")
        .to_string()
}

pub fn open_workbook(path: &str) -> Result<WorkbookData, String> {
    let ext = Path::new(path)
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_lowercase())
        .unwrap_or_default();

    let mut wb = match ext.as_str() {
        "rosheet" => {
            let raw = fs::read_to_string(path)
                .map_err(|e| format!("Không thể đọc file .rosheet: {}", e))?;
            let mut parsed: WorkbookData = serde_json::from_str(&raw)
                .map_err(|e| format!("File .rosheet lỗi định dạng: {}", e))?;
            parsed.path = Some(path.to_string());
            parsed.format = "rosheet".to_string();
            parsed
        }
        "csv" => {
            let raw = fs::read_to_string(path)
                .map_err(|e| format!("Không thể đọc file CSV: {}", e))?;
            let raw = raw.strip_prefix('\u{feff}').unwrap_or(&raw);
            let mut sheet = SheetData::new("Sheet1");
            let mut max_r = 50usize;
            let mut max_c = 20usize;
            for (r, line) in raw.lines().enumerate() {
                let cols = parse_csv_line(line);
                if r + 5 > max_r {
                    max_r = r + 10;
                }
                if cols.len() + 3 > max_c {
                    max_c = cols.len() + 5;
                }
                for (c, val) in cols.into_iter().enumerate() {
                    if !val.is_empty() {
                        sheet.cells.insert(
                            make_cell_key(r, c),
                            CellData {
                                raw: val,
                                display: String::new(),
                                style: CellStyle::default(),
                            },
                        );
                    }
                }
            }
            sheet.rows = max_r;
            sheet.cols = max_c;
            WorkbookData {
                path: Some(path.to_string()),
                title: file_stem_title(path),
                format: "csv".to_string(),
                sheets: vec![sheet],
            }
        }
        "xlsx" | "xls" | "ods" => {
            let mut excel = open_workbook_auto(path)
                .map_err(|e| format!("Không thể mở file Excel '{}': {}", path, e))?;
            let names = excel.sheet_names().to_vec();
            let mut sheets = Vec::new();
            for name in names {
                let mut sheet = SheetData::new(&name);
                if let Ok(range) = excel.worksheet_range(&name) {
                    let (start_r, start_c) = range.start().unwrap_or((0, 0));
                    let (h, w) = range.get_size();
                    sheet.rows = (start_r as usize + h + 20).max(50);
                    sheet.cols = (start_c as usize + w + 6).max(20);
                    for (r, row) in range.rows().enumerate() {
                        for (c, val) in row.iter().enumerate() {
                            let mut cell_style = CellStyle::default();
                            let raw_str = match val {
                                Data::Empty => String::new(),
                                Data::String(s) => s.clone(),
                                Data::Float(f) => {
                                    if (*f - f.round()).abs() < 1e-10 {
                                        format!("{}", f.round() as i64)
                                    } else {
                                        f.to_string()
                                    }
                                }
                                Data::Int(i) => i.to_string(),
                                Data::Bool(b) => if *b { "TRUE".into() } else { "FALSE".into() },
                                Data::Error(e) => format!("{:?}", e),
                                Data::DateTime(dt) => {
                                    let serial = dt.as_f64();
                                    let frac = (serial - serial.floor()).abs();
                                    cell_style.num_format = Some(if serial < 1.0 {
                                        "time_vn".to_string()
                                    } else if frac > 1e-6 {
                                        "datetime_vn".to_string()
                                    } else {
                                        "date_vn".to_string()
                                    });
                                    cell_style.align = Some("center".to_string());
                                    format!("{}", serial)
                                }
                                Data::DateTimeIso(s) => {
                                    cell_style.num_format = Some(if s.contains(':') {
                                        "datetime_vn".to_string()
                                    } else {
                                        "date_vn".to_string()
                                    });
                                    cell_style.align = Some("center".to_string());
                                    s.clone()
                                }
                                Data::DurationIso(s) => {
                                    cell_style.num_format = Some("time_vn".to_string());
                                    s.clone()
                                }
                            };
                            if !raw_str.is_empty() {
                                sheet.cells.insert(
                                    make_cell_key(start_r as usize + r, start_c as usize + c),
                                    CellData {
                                        raw: raw_str,
                                        display: String::new(),
                                        style: cell_style,
                                    },
                                );
                            }
                        }
                    }
                }
                // Also load formulas if present (respecting range start offset!)
                if let Ok(f_range) = excel.worksheet_formula(&name) {
                    let (f_start_r, f_start_c) = f_range.start().unwrap_or((0, 0));
                    for (r, row) in f_range.rows().enumerate() {
                        for (c, f_str) in row.iter().enumerate() {
                            if !f_str.is_empty() {
                                let formula_raw = if f_str.starts_with('=') {
                                    f_str.clone()
                                } else {
                                    format!("={}", f_str)
                                };
                                let key = make_cell_key(f_start_r as usize + r, f_start_c as usize + c);
                                let preserved_style = sheet
                                    .cells
                                    .get(&key)
                                    .map(|cd| cd.style.clone())
                                    .unwrap_or_default();
                                sheet.cells.insert(
                                    key,
                                    CellData {
                                        raw: formula_raw,
                                        display: String::new(),
                                        style: preserved_style,
                                    },
                                );
                            }
                        }
                    }
                }
                sheets.push(sheet);
            }
            if sheets.is_empty() {
                sheets.push(SheetData::new("Sheet1"));
            }
            if ext == "xlsx" {
                apply_xlsx_styles_and_layout(path, &mut sheets);
            }
            WorkbookData {
                path: Some(path.to_string()),
                title: file_stem_title(path),
                format: ext,
                sheets,
            }
        }
        other => return Err(format!("Định dạng .{} chưa được hỗ trợ.", other)),
    };

    recalculate_workbook(&mut wb);
    Ok(wb)
}

pub fn save_workbook(path: &str, wb: &mut WorkbookData, format: &str) -> Result<String, String> {
    recalculate_workbook(wb);

    match format.to_lowercase().as_str() {
        "rosheet" => {
            wb.path = Some(path.to_string());
            wb.format = "rosheet".to_string();
            let json = serde_json::to_string_pretty(wb)
                .map_err(|e| format!("Lỗi tuần tự hóa .rosheet: {}", e))?;
            fs::write(path, json).map_err(|e| format!("Không thể lưu .rosheet: {}", e))?;
            Ok(path.to_string())
        }
        "csv" => {
            let sheet = wb.sheets.first().ok_or("Workbook không có sheet nào.")?;
            let (mut max_r, mut max_c) = (0usize, 0usize);
            for k in sheet.cells.keys() {
                if let Some((r, c)) = parse_cell_key(k) {
                    max_r = max_r.max(r);
                    max_c = max_c.max(c);
                }
            }
            let mut lines = Vec::new();
            for r in 0..=max_r {
                let mut cols = Vec::new();
                for c in 0..=max_c {
                    let val = sheet
                        .cells
                        .get(&make_cell_key(r, c))
                        .map(|cd| cd.display.as_str())
                        .unwrap_or("");
                    if val.contains(',') || val.contains('"') || val.contains('\n') {
                        cols.push(format!("\"{}\"", val.replace('"', "\"\"")));
                    } else {
                        cols.push(val.to_string());
                    }
                }
                lines.push(cols.join(","));
            }
            let csv_with_bom = format!("\u{feff}{}", lines.join("\n"));
            fs::write(path, csv_with_bom)
                .map_err(|e| format!("Không thể lưu file CSV: {}", e))?;
            Ok(path.to_string())
        }
        "xlsx" => {
            let mut excel = Workbook::new();
            for sheet in &wb.sheets {
                let ws = excel.add_worksheet();
                ws.set_name(&sheet.name)
                    .map_err(|e| format!("Tên sheet '{}' không hợp lệ: {}", sheet.name, e))?;

                if sheet.freeze_header || sheet.freeze_col {
                    let _ = ws.set_freeze_panes(
                        if sheet.freeze_header { 1 } else { 0 },
                        if sheet.freeze_col { 1 } else { 0 },
                    );
                }

                for (&col_idx, &w_px) in &sheet.col_widths {
                    let _ = ws.set_column_width(col_idx as u16, (w_px as f64) / 7.5);
                }

                for (&row_idx, &h_px) in &sheet.row_heights {
                    let _ = ws.set_row_height(row_idx as u32, (h_px as f64) * 0.75);
                }

                for (key, cell) in &sheet.cells {
                    let Some((r, c)) = parse_cell_key(key) else { continue };
                    let build_cell_format = |style: &CellStyle| -> Format {
                        let mut fmt = Format::new();
                        if style.bold { fmt = fmt.set_bold(); }
                        if style.italic { fmt = fmt.set_italic(); }
                        if style.underline { fmt = fmt.set_underline(FormatUnderline::Single); }
                        if style.wrap_text { fmt = fmt.set_text_wrap(); }
                        if let Some(fs) = style.font_size {
                            if (8..=72).contains(&fs) {
                                fmt = fmt.set_font_size(fs as f64);
                            }
                        }
                        if let Some(ref b) = style.border {
                            fmt = match b.as_str() {
                                "all" | "outer" => fmt.set_border(FormatBorder::Thin),
                                "bottom" => fmt.set_border_bottom(FormatBorder::Thin),
                                "bottom_double" => fmt.set_border_bottom(FormatBorder::Double),
                                _ => fmt,
                            };
                        }
                        if let Some(ref al) = style.align {
                            fmt = match al.as_str() {
                                "center" => fmt.set_align(FormatAlign::Center),
                                "right" => fmt.set_align(FormatAlign::Right),
                                _ => fmt.set_align(FormatAlign::Left),
                            };
                        }
                        if let Some(ref bg) = style.bg {
                            if let Some(rgb) = parse_hex_rgb(bg) { fmt = fmt.set_background_color(Color::RGB(rgb)); }
                        }
                        if let Some(ref col) = style.color {
                            if let Some(rgb) = parse_hex_rgb(col) { fmt = fmt.set_font_color(Color::RGB(rgb)); }
                        }
                        match style.num_format.as_deref() {
                            Some("currency_vnd") => fmt = fmt.set_num_format("#,##0 \"₫\""),
                            Some("accounting_vnd") => fmt = fmt.set_num_format("#,##0;[Red](#,##0);\"-\""),
                            Some("currency_usd") => fmt = fmt.set_num_format("$#,##0.00"),
                            Some("integer") => fmt = fmt.set_num_format("#,##0"),
                            Some("percent") => fmt = fmt.set_num_format("0.0%"),
                            Some("number") => fmt = fmt.set_num_format("#,##0.00"),
                            Some("date_vn") => fmt = fmt.set_num_format("dd/mm/yyyy"),
                            Some("datetime_vn") => fmt = fmt.set_num_format("dd/mm/yyyy hh:mm"),
                            Some("time_vn") => fmt = fmt.set_num_format("hh:mm:ss"),
                            _ => {}
                        }
                        fmt
                    };

                    let write_cell_typed = |ws: &mut rust_xlsxwriter::Worksheet, r: u32, c: u16, cell: &CellData, fmt: &Format| {
                        let raw = cell.raw.trim();
                        if raw.starts_with('=') {
                            let _ = ws.write_formula_with_format(r, c, raw, fmt);
                        } else if raw.eq_ignore_ascii_case("true") {
                            let _ = ws.write_boolean_with_format(r, c, true, fmt);
                        } else if raw.eq_ignore_ascii_case("false") {
                            let _ = ws.write_boolean_with_format(r, c, false, fmt);
                        } else if let Some(num) = parse_plain_sheet_num(raw) {
                            let _ = ws.write_number_with_format(r, c, num, fmt);
                        } else if matches!(
                            cell.style.num_format.as_deref(),
                            Some("date_vn") | Some("datetime_vn") | Some("time_vn")
                        ) {
                            let serial_opt = match cell.style.num_format.as_deref() {
                                Some("time_vn") => parse_time_hms(raw)
                                    .map(|(h, m, s)| (h as f64 * 3600.0 + m as f64 * 60.0 + s as f64) / 86_400.0),
                                Some("datetime_vn") => parse_date_strict(raw).map(|d| {
                                    let (h, m, s) = parse_time_hms(raw).unwrap_or((0, 0, 0));
                                    date_hms_to_excel_serial(d, h, m, s)
                                }),
                                _ => parse_date_strict(raw).map(|d| date_hms_to_excel_serial(d, 0, 0, 0)),
                            };
                            if let Some(serial) = serial_opt {
                                let _ = ws.write_number_with_format(r, c, serial, fmt);
                            } else {
                                let _ = ws.write_string_with_format(r, c, &cell.raw, fmt);
                            }
                        } else {
                            let _ = ws.write_string_with_format(r, c, &cell.raw, fmt);
                        }
                    };

                    let fmt = build_cell_format(&cell.style);
                    write_cell_typed(ws, r as u32, c as u16, cell, &fmt);
                }

                // Export merged cell ranges without overwriting formulas/numbers/dates
                for m_ref in &sheet.merges {
                    if let Some((a, b)) = m_ref.split_once(':') {
                        if let (Some((r1, c1)), Some((r2, c2))) = (parse_cell_key(a), parse_cell_key(b)) {
                            let (min_r, max_r) = (r1.min(r2), r1.max(r2));
                            let (min_c, max_c) = (c1.min(c2), c1.max(c2));
                            let top_key = make_cell_key(min_r, min_c);
                            let top_cell = sheet.cells.get(&top_key);
                            let mut fmt = Format::new();
                            if let Some(cd) = top_cell {
                                if cd.style.bold { fmt = fmt.set_bold(); }
                                if cd.style.italic { fmt = fmt.set_italic(); }
                                if let Some(ref al) = cd.style.align {
                                    fmt = match al.as_str() {
                                        "center" => fmt.set_align(FormatAlign::Center),
                                        "right" => fmt.set_align(FormatAlign::Right),
                                        _ => fmt.set_align(FormatAlign::Left),
                                    };
                                }
                                if let Some(ref bg) = cd.style.bg {
                                    if let Some(rgb) = parse_hex_rgb(bg) { fmt = fmt.set_background_color(Color::RGB(rgb)); }
                                }
                                if let Some(ref col) = cd.style.color {
                                    if let Some(rgb) = parse_hex_rgb(col) { fmt = fmt.set_font_color(Color::RGB(rgb)); }
                                }
                                match cd.style.num_format.as_deref() {
                                    Some("currency_vnd") => fmt = fmt.set_num_format("#,##0 \"₫\""),
                                    Some("accounting_vnd") => fmt = fmt.set_num_format("#,##0;[Red](#,##0);\"-\""),
                                    Some("percent") => fmt = fmt.set_num_format("0.0%"),
                                    Some("number") => fmt = fmt.set_num_format("#,##0.00"),
                                    Some("date_vn") => fmt = fmt.set_num_format("dd/mm/yyyy"),
                                    Some("datetime_vn") => fmt = fmt.set_num_format("dd/mm/yyyy hh:mm"),
                                    Some("time_vn") => fmt = fmt.set_num_format("hh:mm:ss"),
                                    _ => {}
                                }
                            }
                            let _ = ws.merge_range(
                                min_r as u32,
                                min_c as u16,
                                max_r as u32,
                                max_c as u16,
                                "",
                                &fmt,
                            );
                            if let Some(cd) = top_cell {
                                let raw = cd.raw.trim();
                                if raw.starts_with('=') {
                                    let _ = ws.write_formula_with_format(min_r as u32, min_c as u16, raw, &fmt);
                                } else if let Ok(num) = raw.replace(',', "").parse::<f64>() {
                                    let unsigned = raw.strip_prefix('-').or_else(|| raw.strip_prefix('+')).unwrap_or(raw);
                                    let is_lz = unsigned.len() > 1 && unsigned.starts_with('0') && !unsigned.starts_with("0.");
                                    if !is_lz && num.is_finite() {
                                        let _ = ws.write_number_with_format(min_r as u32, min_c as u16, num, &fmt);
                                    } else {
                                        let _ = ws.write_string_with_format(min_r as u32, min_c as u16, &cd.raw, &fmt);
                                    }
                                } else if matches!(cd.style.num_format.as_deref(), Some("date_vn") | Some("datetime_vn") | Some("time_vn")) {
                                    let serial_opt = match cd.style.num_format.as_deref() {
                                        Some("time_vn") => parse_time_hms(raw).map(|(h, m, s)| (h as f64 * 3600.0 + m as f64 * 60.0 + s as f64) / 86_400.0),
                                        Some("datetime_vn") => parse_date_strict(raw).map(|d| { let (h, m, s) = parse_time_hms(raw).unwrap_or((0, 0, 0)); date_hms_to_excel_serial(d, h, m, s) }),
                                        _ => parse_date_strict(raw).map(|d| date_hms_to_excel_serial(d, 0, 0, 0)),
                                    };
                                    if let Some(serial) = serial_opt {
                                        let _ = ws.write_number_with_format(min_r as u32, min_c as u16, serial, &fmt);
                                    } else {
                                        let _ = ws.write_string_with_format(min_r as u32, min_c as u16, &cd.raw, &fmt);
                                    }
                                } else {
                                    let _ = ws.write_string_with_format(min_r as u32, min_c as u16, &cd.raw, &fmt);
                                }
                            }
                        }
                    }
                }
            }
            excel
                .save(path)
                .map_err(|e| format!("Không thể lưu file Excel .xlsx: {}", e))?;
            Ok(path.to_string())
        }
        other => Err(format!("Không hỗ trợ lưu định dạng .{}", other)),
    }
}

fn normalize_xlsx_argb(val: &str) -> Option<String> {
    let v = val.trim().trim_start_matches('#');
    if v.len() == 8 && v.chars().all(|c| c.is_ascii_hexdigit()) {
        // AARRGGBB -> #RRGGBB
        Some(format!("#{}", &v[2..]))
    } else if v.len() == 6 && v.chars().all(|c| c.is_ascii_hexdigit()) {
        Some(format!("#{}", v))
    } else {
        None
    }
}

fn strip_xlsx_fmt_meta(code: &str) -> String {
    let mut out = String::with_capacity(code.len());
    let mut in_bracket = false;
    let mut in_quote = false;
    let mut prev_bs = false;
    for ch in code.chars() {
        if prev_bs {
            prev_bs = false;
            continue;
        }
        if ch == '\\' && !in_quote {
            prev_bs = true;
            continue;
        }
        if ch == '"' {
            in_quote = !in_quote;
            continue;
        }
        if in_quote {
            continue;
        }
        if ch == '[' {
            in_bracket = true;
            continue;
        }
        if ch == ']' {
            in_bracket = false;
            continue;
        }
        if !in_bracket {
            out.push(ch);
        }
    }
    out.to_lowercase()
}

fn classify_xlsx_num_format(num_fmt_id: u32, custom_code: Option<&str>) -> Option<String> {
    if let Some(code) = custom_code {
        let lower = code.to_lowercase();
        let cleaned = strip_xlsx_fmt_meta(code);
        let has_date = cleaned.contains('y')
            || cleaned.contains('d')
            || (cleaned.contains('m') && (cleaned.contains('/') || cleaned.contains('-') || cleaned.contains('.')));
        let has_time = cleaned.contains('h') || cleaned.contains(":ss") || cleaned.contains("mm:ss") || cleaned.contains("am/pm");
        if has_date && has_time {
            return Some("datetime_vn".to_string());
        }
        if has_date {
            return Some("date_vn".to_string());
        }
        if has_time {
            return Some("time_vn".to_string());
        }
        if lower.contains('₫') || lower.contains("vnd") {
            return Some("currency_vnd".to_string());
        }
        if lower.contains('$') {
            return Some("currency_usd".to_string());
        }
        if lower.contains('%') {
            return Some("percent".to_string());
        }
        if lower.contains("#,##0.0") {
            return Some("number".to_string());
        }
        if lower.contains("#,##0") {
            return Some("integer".to_string());
        }
    }
    match num_fmt_id {
        14..=17 | 27..=36 | 50..=58 => Some("date_vn".to_string()),
        18..=21 | 45..=47 => Some("time_vn".to_string()),
        22 => Some("datetime_vn".to_string()),
        9 | 10 => Some("percent".to_string()),
        3 | 4 | 37 | 38 | 39 | 40 => Some("number".to_string()),
        5 | 6 | 7 | 8 | 41 | 42 | 43 | 44 => Some("currency_vnd".to_string()),
        _ => None,
    }
}

fn parse_xlsx_styles_xml(xml: &str) -> Vec<CellStyle> {
    let mut fonts: Vec<(bool, bool, Option<String>)> = Vec::new();
    let mut fills: Vec<Option<String>> = Vec::new();
    let mut custom_fmts: HashMap<u32, String> = HashMap::new();
    let mut xf_styles: Vec<CellStyle> = Vec::new();

    let mut reader = XmlReader::from_str(xml);
    let mut buf = Vec::new();
    let mut section = "";
    let mut in_font = false;
    let mut f_bold = false;
    let mut f_italic = false;
    let mut f_color: Option<String> = None;

    let mut in_fill = false;
    let mut fill_pattern_solid = false;
    let mut fill_bg: Option<String> = None;

    let mut in_xf = false;
    let mut xf_font_id: usize = 0;
    let mut xf_fill_id: usize = 0;
    let mut xf_num_fmt_id: u32 = 0;
    let mut xf_align: Option<String> = None;

    loop {
        let ev = reader.read_event_into(&mut buf);
        match ev {
            Ok(Event::Start(ref e)) | Ok(Event::Empty(ref e)) => {
                let is_empty = matches!(ev, Ok(Event::Empty(_)));
                let q = e.name();
                let loc = q.local_name();
                match loc.as_ref() {
                    b"numFmts" if !is_empty => section = "numFmts",
                    b"fonts" if !is_empty => section = "fonts",
                    b"fills" if !is_empty => section = "fills",
                    b"cellXfs" if !is_empty => section = "cellXfs",
                    b"numFmt" if section == "numFmts" => {
                        let mut id = 0u32;
                        let mut code = String::new();
                        for a in e.attributes().flatten() {
                            let k = a.key.local_name();
                            let v = a.unescape_value().unwrap_or_default().to_string();
                            if k.as_ref() == b"numFmtId" { id = v.parse().unwrap_or(0); }
                            else if k.as_ref() == b"formatCode" { code = v; }
                        }
                        if id > 0 && !code.is_empty() {
                            custom_fmts.insert(id, code);
                        }
                    }
                    b"font" if section == "fonts" => {
                        f_bold = false;
                        f_italic = false;
                        f_color = None;
                        if is_empty {
                            fonts.push((false, false, None));
                        } else {
                            in_font = true;
                        }
                    }
                    b"b" if in_font => {
                        let mut on = true;
                        for a in e.attributes().flatten() {
                            if a.key.local_name().as_ref() == b"val" {
                                let v = a.unescape_value().unwrap_or_default();
                                if v == "0" || v.eq_ignore_ascii_case("false") { on = false; }
                            }
                        }
                        f_bold = on;
                    }
                    b"i" if in_font => {
                        let mut on = true;
                        for a in e.attributes().flatten() {
                            if a.key.local_name().as_ref() == b"val" {
                                let v = a.unescape_value().unwrap_or_default();
                                if v == "0" || v.eq_ignore_ascii_case("false") { on = false; }
                            }
                        }
                        f_italic = on;
                    }
                    b"color" if in_font => {
                        for a in e.attributes().flatten() {
                            if a.key.local_name().as_ref() == b"rgb" {
                                let v = a.unescape_value().unwrap_or_default();
                                if let Some(hex) = normalize_xlsx_argb(&v) {
                                    if !hex.eq_ignore_ascii_case("#000000") {
                                        f_color = Some(hex);
                                    }
                                }
                            }
                        }
                    }
                    b"fill" if section == "fills" => {
                        fill_pattern_solid = false;
                        fill_bg = None;
                        if is_empty {
                            fills.push(None);
                        } else {
                            in_fill = true;
                        }
                    }
                    b"patternFill" if in_fill => {
                        for a in e.attributes().flatten() {
                            if a.key.local_name().as_ref() == b"patternType" {
                                let v = a.unescape_value().unwrap_or_default();
                                fill_pattern_solid = v.eq_ignore_ascii_case("solid");
                            }
                        }
                    }
                    b"fgColor" if in_fill && fill_pattern_solid => {
                        for a in e.attributes().flatten() {
                            if a.key.local_name().as_ref() == b"rgb" {
                                let v = a.unescape_value().unwrap_or_default();
                                if let Some(hex) = normalize_xlsx_argb(&v) {
                                    if !hex.eq_ignore_ascii_case("#ffffff") && !hex.eq_ignore_ascii_case("#000000") {
                                        fill_bg = Some(hex);
                                    }
                                }
                            }
                        }
                    }
                    b"xf" if section == "cellXfs" => {
                        xf_font_id = 0;
                        xf_fill_id = 0;
                        xf_num_fmt_id = 0;
                        xf_align = None;
                        for a in e.attributes().flatten() {
                            let k = a.key.local_name();
                            let v = a.unescape_value().unwrap_or_default();
                            match k.as_ref() {
                                b"fontId" => xf_font_id = v.parse().unwrap_or(0),
                                b"fillId" => xf_fill_id = v.parse().unwrap_or(0),
                                b"numFmtId" => xf_num_fmt_id = v.parse().unwrap_or(0),
                                _ => {}
                            }
                        }
                        if is_empty {
                            let (bold, italic, color) = fonts.get(xf_font_id).cloned().unwrap_or((false, false, None));
                            let bg = fills.get(xf_fill_id).cloned().flatten();
                            let num_format = classify_xlsx_num_format(xf_num_fmt_id, custom_fmts.get(&xf_num_fmt_id).map(|s| s.as_str()));
                            xf_styles.push(CellStyle { bold, italic, align: None, bg, color, num_format, ..Default::default() });
                        } else {
                            in_xf = true;
                        }
                    }
                    b"alignment" if in_xf => {
                        for a in e.attributes().flatten() {
                            if a.key.local_name().as_ref() == b"horizontal" {
                                let v = a.unescape_value().unwrap_or_default().to_lowercase();
                                xf_align = match v.as_str() {
                                    "center" | "centercontinuous" => Some("center".to_string()),
                                    "right" => Some("right".to_string()),
                                    "left" => Some("left".to_string()),
                                    _ => None,
                                };
                            }
                        }
                    }
                    _ => {}
                }
            }
            Ok(Event::End(ref e)) => {
                let q = e.name();
                let loc = q.local_name();
                match loc.as_ref() {
                    b"numFmts" | b"fonts" | b"fills" | b"cellXfs" => section = "",
                    b"font" if in_font => {
                        fonts.push((f_bold, f_italic, f_color.take()));
                        in_font = false;
                    }
                    b"fill" if in_fill => {
                        fills.push(if fill_pattern_solid { fill_bg.take() } else { None });
                        in_fill = false;
                    }
                    b"xf" if in_xf => {
                        let (bold, italic, color) = fonts.get(xf_font_id).cloned().unwrap_or((false, false, None));
                        let bg = fills.get(xf_fill_id).cloned().flatten();
                        let num_format = classify_xlsx_num_format(xf_num_fmt_id, custom_fmts.get(&xf_num_fmt_id).map(|s| s.as_str()));
                        xf_styles.push(CellStyle {
                            bold,
                            italic,
                            align: xf_align.take(),
                            bg,
                            color,
                            num_format,
                            ..Default::default()
                        });
                        in_xf = false;
                    }
                    _ => {}
                }
            }
            Ok(Event::Eof) | Err(_) => break,
            _ => {}
        }
        buf.clear();
    }
    xf_styles
}

fn resolve_xlsx_sheet_paths(archive: &mut ZipArchive<File>) -> HashMap<String, String> {
    let mut rid_to_target: HashMap<String, String> = HashMap::new();
    if let Ok(mut f) = archive.by_name("xl/_rels/workbook.xml.rels") {
        let mut xml = String::new();
        if f.read_to_string(&mut xml).is_ok() {
            let mut r = XmlReader::from_str(&xml);
            let mut buf = Vec::new();
            loop {
                match r.read_event_into(&mut buf) {
                    Ok(Event::Start(ref e)) | Ok(Event::Empty(ref e)) => {
                        let q = e.name();
                        if q.local_name().as_ref() == b"Relationship" {
                            let (mut id, mut target) = (String::new(), String::new());
                            for a in e.attributes().flatten() {
                                let k = a.key.local_name();
                                let v = a.unescape_value().unwrap_or_default().to_string();
                                if k.as_ref() == b"Id" { id = v; }
                                else if k.as_ref() == b"Target" { target = v; }
                            }
                            if !id.is_empty() && !target.is_empty() {
                                let clean = target.trim_start_matches('/');
                                let full = if clean.starts_with("xl/") {
                                    clean.to_string()
                                } else {
                                    format!("xl/{}", clean)
                                };
                                rid_to_target.insert(id, full);
                            }
                        }
                    }
                    Ok(Event::Eof) | Err(_) => break,
                    _ => {}
                }
                buf.clear();
            }
        }
    }
    let mut name_to_path: HashMap<String, String> = HashMap::new();
    if let Ok(mut f) = archive.by_name("xl/workbook.xml") {
        let mut xml = String::new();
        if f.read_to_string(&mut xml).is_ok() {
            let mut r = XmlReader::from_str(&xml);
            let mut buf = Vec::new();
            loop {
                match r.read_event_into(&mut buf) {
                    Ok(Event::Start(ref e)) | Ok(Event::Empty(ref e)) => {
                        let q = e.name();
                        if q.local_name().as_ref() == b"sheet" {
                            let (mut name, mut rid) = (String::new(), String::new());
                            for a in e.attributes().flatten() {
                                let k = a.key.local_name();
                                let v = a.unescape_value().unwrap_or_default().to_string();
                                if k.as_ref() == b"name" { name = v; }
                                else if k.as_ref() == b"id" { rid = v; }
                            }
                            if let Some(path) = rid_to_target.get(&rid) {
                                name_to_path.insert(name, path.clone());
                            }
                        }
                    }
                    Ok(Event::Eof) | Err(_) => break,
                    _ => {}
                }
                buf.clear();
            }
        }
    }
    name_to_path
}

fn apply_xlsx_styles_and_layout(path: &str, sheets: &mut [SheetData]) {
    let Ok(file) = File::open(path) else { return };
    let Ok(mut archive) = ZipArchive::new(file) else { return };

    let sheet_paths = resolve_xlsx_sheet_paths(&mut archive);
    let xf_styles = archive
        .by_name("xl/styles.xml")
        .ok()
        .and_then(|mut f| {
            let mut s = String::new();
            f.read_to_string(&mut s).ok().map(|_| parse_xlsx_styles_xml(&s))
        })
        .unwrap_or_default();

    for (idx, sheet) in sheets.iter_mut().enumerate() {
        let ws_path = sheet_paths
            .get(&sheet.name)
            .cloned()
            .unwrap_or_else(|| format!("xl/worksheets/sheet{}.xml", idx + 1));
        let Ok(mut ws_file) = archive.by_name(&ws_path) else { continue };
        let mut ws_xml = String::new();
        if ws_file.read_to_string(&mut ws_xml).is_err() {
            continue;
        }

        let mut reader = XmlReader::from_str(&ws_xml);
        let mut buf = Vec::new();
        loop {
            match reader.read_event_into(&mut buf) {
                Ok(Event::Start(ref e)) | Ok(Event::Empty(ref e)) => {
                    let q = e.name();
                    let loc = q.local_name();
                    match loc.as_ref() {
                        b"pane" => {
                            for a in e.attributes().flatten() {
                                if a.key.local_name().as_ref() == b"ySplit" {
                                    if a.unescape_value().unwrap_or_default().parse::<f64>().unwrap_or(0.0) >= 1.0 {
                                        sheet.freeze_header = true;
                                    }
                                }
                            }
                        }
                        b"row" => {
                            let mut r_idx = 0usize;
                            let mut ht = 0.0f64;
                            for a in e.attributes().flatten() {
                                let k = a.key.local_name();
                                let v = a.unescape_value().unwrap_or_default();
                                if k.as_ref() == b"r" { r_idx = v.parse().unwrap_or(0); }
                                else if k.as_ref() == b"ht" { ht = v.parse().unwrap_or(0.0); }
                            }
                            if r_idx >= 1 && ht > 10.0 {
                                let h_px = (ht / 0.75).round().clamp(20.0, 220.0) as u32;
                                sheet.row_heights.insert(r_idx - 1, h_px);
                            }
                        }
                        b"col" => {
                            let mut min_c = 0usize;
                            let mut max_c = 0usize;
                            let mut width = 0.0f64;
                            for a in e.attributes().flatten() {
                                let k = a.key.local_name();
                                let v = a.unescape_value().unwrap_or_default();
                                match k.as_ref() {
                                    b"min" => min_c = v.parse().unwrap_or(0),
                                    b"max" => max_c = v.parse().unwrap_or(0),
                                    b"width" => width = v.parse().unwrap_or(0.0),
                                    _ => {}
                                }
                            }
                            if min_c >= 1 && max_c >= min_c && width > 0.0 {
                                let w_px = (width * 7.5).round().clamp(45.0, 420.0) as u32;
                                for c1 in min_c..=max_c.min(min_c + 40) {
                                    sheet.col_widths.insert(c1 - 1, w_px);
                                }
                            }
                        }
                        b"c" => {
                            let mut cell_ref = String::new();
                            let mut s_idx: Option<usize> = None;
                            for a in e.attributes().flatten() {
                                let k = a.key.local_name();
                                let v = a.unescape_value().unwrap_or_default();
                                if k.as_ref() == b"r" { cell_ref = v.to_string(); }
                                else if k.as_ref() == b"s" { s_idx = v.parse().ok(); }
                            }
                            if let (false, Some(si)) = (cell_ref.is_empty(), s_idx) {
                                if let Some(style) = xf_styles.get(si) {
                                    let has_style = style.bold
                                        || style.italic
                                        || style.align.is_some()
                                        || style.bg.is_some()
                                        || style.color.is_some()
                                        || style.num_format.is_some();
                                    if has_style {
                                        if let Some(cell) = sheet.cells.get_mut(&cell_ref) {
                                            let mut merged = style.clone();
                                            if merged.num_format.is_none() {
                                                merged.num_format = cell.style.num_format.clone();
                                            }
                                            if merged.align.is_none() {
                                                merged.align = cell.style.align.clone();
                                            }
                                            cell.style = merged;
                                        } else if style.bg.is_some() {
                                            sheet.cells.insert(
                                                cell_ref,
                                                CellData {
                                                    raw: String::new(),
                                                    display: String::new(),
                                                    style: style.clone(),
                                                },
                                            );
                                        }
                                    }
                                }
                            }
                        }
                        b"mergeCell" => {
                            for a in e.attributes().flatten() {
                                if a.key.local_name().as_ref() == b"ref" {
                                    let r = a.unescape_value().unwrap_or_default().to_string();
                                    if r.contains(':') && !sheet.merges.contains(&r) {
                                        sheet.merges.push(r);
                                    }
                                }
                            }
                        }
                        _ => {}
                    }
                }
                Ok(Event::Eof) | Err(_) => break,
                _ => {}
            }
            buf.clear();
        }
    }
}

fn parse_hex_rgb(hex: &str) -> Option<u32> {
    let h = hex.trim().strip_prefix('#')?;
    if h.len() == 6 {
        u32::from_str_radix(h, 16).ok()
    } else {
        None
    }
}

fn parse_csv_line(line: &str) -> Vec<String> {
    let mut fields = Vec::new();
    let mut current = String::new();
    let mut in_quotes = false;
    let mut chars = line.chars().peekable();
    while let Some(ch) = chars.next() {
        match ch {
            '"' => {
                if in_quotes && chars.peek() == Some(&'"') {
                    chars.next();
                    current.push('"');
                } else {
                    in_quotes = !in_quotes;
                }
            }
            ',' if !in_quotes => {
                fields.push(current.trim().to_string());
                current.clear();
            }
            _ => current.push(ch),
        }
    }
    fields.push(current.trim().to_string());
    fields
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_xlsx_and_csv_roundtrip() {
        let dir = tempfile::tempdir().unwrap();
        let xlsx_path = dir.path().join("chi-tieu.xlsx").to_string_lossy().to_string();

        let mut sheet = SheetData::new("Tháng 12");
        sheet.col_widths.insert(0, 180);
        sheet.merges.push("A1:B1".into());
        sheet.cells.insert(
            "A1".into(),
            CellData {
                raw: "Báo cáo chi tiêu".into(),
                display: String::new(),
                style: CellStyle {
                    bold: true,
                    italic: false,
                    align: Some("center".into()),
                    bg: Some("#DCFCE7".into()),
                    color: Some("#14532D".into()),
                    num_format: None,
                    ..Default::default()
                },
            },
        );
        sheet.cells.insert("A2".into(), CellData { raw: "Tiền nhà".into(), ..Default::default() });
        sheet.cells.insert(
            "B2".into(),
            CellData {
                raw: "5000000".into(),
                display: String::new(),
                style: CellStyle {
                    num_format: Some("currency_vnd".into()),
                    align: Some("right".into()),
                    ..Default::default()
                },
            },
        );
        sheet.cells.insert("A3".into(), CellData { raw: "Tổng".into(), ..Default::default() });
        sheet.cells.insert("B3".into(), CellData { raw: "=SUM(B2:B2)".into(), ..Default::default() });

        let mut wb = WorkbookData {
            path: None,
            title: "Chi tiêu".into(),
            format: "xlsx".into(),
            sheets: vec![sheet],
        };

        save_workbook(&xlsx_path, &mut wb, "xlsx").unwrap();
        let loaded = open_workbook(&xlsx_path).unwrap();
        assert_eq!(loaded.sheets[0].name, "Tháng 12");
        assert_eq!(loaded.sheets[0].cells["A2"].display, "Tiền nhà");
        assert!(loaded.sheets[0].cells["A1"].style.bold);
        assert_eq!(loaded.sheets[0].cells["A1"].style.align.as_deref(), Some("center"));
        assert_eq!(loaded.sheets[0].cells["A1"].style.bg.as_deref(), Some("#DCFCE7"));
        assert!(loaded.sheets[0].col_widths.get(&0).copied().unwrap_or(0) >= 160);
        assert!(loaded.sheets[0].merges.iter().any(|m| m == "A1:B1"));
        assert_eq!(loaded.sheets[0].cells["B3"].display, "5000000");
    }

    #[test]
    fn test_date_time_formats_and_xlsx_roundtrip() {
        let dir = tempfile::tempdir().unwrap();
        let xlsx_path = dir.path().join("ngay-gio.xlsx").to_string_lossy().to_string();

        let mut sheet = SheetData::new("Lich");
        let date_style = CellStyle { num_format: Some("date_vn".into()), align: Some("center".into()), ..Default::default() };
        let dt_style = CellStyle { num_format: Some("datetime_vn".into()), align: Some("center".into()), ..Default::default() };
        let time_style = CellStyle { num_format: Some("time_vn".into()), align: Some("center".into()), ..Default::default() };

        sheet.cells.insert("A1".into(), CellData { raw: "5/1/26".into(), display: String::new(), style: date_style.clone() });
        sheet.cells.insert("A2".into(), CellData { raw: "18.12.2026".into(), display: String::new(), style: date_style.clone() });
        sheet.cells.insert("A3".into(), CellData { raw: "2026-12-18 14:35".into(), display: String::new(), style: dt_style });
        sheet.cells.insert("A4".into(), CellData { raw: "9:05:30".into(), display: String::new(), style: time_style });
        sheet.cells.insert("B1".into(), CellData { raw: "=A2+7".into(), display: String::new(), style: date_style.clone() });
        sheet.cells.insert("B2".into(), CellData { raw: "=B1-A2".into(), display: String::new(), style: CellStyle::default() });
        sheet.cells.insert("B3".into(), CellData { raw: "=A1<A2".into(), display: String::new(), style: CellStyle::default() });
        sheet.cells.insert("B4".into(), CellData { raw: "=HOUR(A3)".into(), display: String::new(), style: CellStyle::default() });

        let mut wb = WorkbookData {
            path: None,
            title: "Lich".into(),
            format: "xlsx".into(),
            sheets: vec![sheet],
        };

        save_workbook(&xlsx_path, &mut wb, "xlsx").unwrap();
        assert_eq!(wb.sheets[0].cells["A1"].display, "05/01/2026");
        assert_eq!(wb.sheets[0].cells["A2"].display, "18/12/2026");
        assert_eq!(wb.sheets[0].cells["A3"].display, "18/12/2026 14:35");
        assert_eq!(wb.sheets[0].cells["A4"].display, "09:05:30");
        assert_eq!(wb.sheets[0].cells["B1"].display, "25/12/2026");
        assert_eq!(wb.sheets[0].cells["B2"].display, "7");
        assert_eq!(wb.sheets[0].cells["B3"].display, "TRUE");
        assert_eq!(wb.sheets[0].cells["B4"].display, "14");

        // Reopen .xlsx and verify native Excel serial dates roundtrip cleanly to dd/mm/yyyy
        let loaded = open_workbook(&xlsx_path).unwrap();
        assert_eq!(loaded.sheets[0].cells["A1"].display, "05/01/2026");
        assert_eq!(loaded.sheets[0].cells["A2"].display, "18/12/2026");
        assert_eq!(loaded.sheets[0].cells["A3"].display, "18/12/2026 14:35");
        assert_eq!(loaded.sheets[0].cells["A4"].display, "09:05:30");
        assert_eq!(loaded.sheets[0].cells["B1"].display, "25/12/2026");
    }

    #[test]
    fn test_accounting_formulas_and_styles_roundtrip() {
        let mut sheet = SheetData::new("KeToan");
        sheet.cells.insert("A1".into(), CellData { raw: "Phòng".into(), ..Default::default() });
        sheet.cells.insert("B1".into(), CellData { raw: "Trạng thái".into(), ..Default::default() });
        sheet.cells.insert("C1".into(), CellData { raw: "Số tiền".into(), ..Default::default() });

        sheet.cells.insert("A2".into(), CellData { raw: "Kinh doanh".into(), ..Default::default() });
        sheet.cells.insert("B2".into(), CellData { raw: "Đã duyệt".into(), ..Default::default() });
        sheet.cells.insert("C2".into(), CellData { raw: "4.500.000".into(), ..Default::default() });

        sheet.cells.insert("A3".into(), CellData { raw: "Kinh doanh".into(), ..Default::default() });
        sheet.cells.insert("B3".into(), CellData { raw: "Chờ".into(), ..Default::default() });
        sheet.cells.insert("C3".into(), CellData { raw: "2.000.000".into(), ..Default::default() });

        sheet.cells.insert("A4".into(), CellData { raw: "Kỹ thuật".into(), ..Default::default() });
        sheet.cells.insert("B4".into(), CellData { raw: "Đã duyệt".into(), ..Default::default() });
        sheet.cells.insert("C4".into(), CellData { raw: "3.000.000".into(), ..Default::default() });

        sheet.cells.insert("D1".into(), CellData { raw: "15%".into(), ..Default::default() });
        sheet.cells.insert("D2".into(), CellData { raw: "=C2*D1".into(), ..Default::default() });
        sheet.cells.insert("D3".into(), CellData { raw: "=SUMIFS(C2:C4, A2:A4, \"Kinh*\", B2:B4, \"Đã duyệt\")".into(), ..Default::default() });
        sheet.cells.insert("D4".into(), CellData { raw: "=COUNTIFS(B2:B4, \"Đã duyệt\")".into(), ..Default::default() });
        sheet.cells.insert("D5".into(), CellData { raw: "=MROUND(12340, 1000)".into(), ..Default::default() });
        sheet.cells.insert("D6".into(), CellData { raw: "=NETWORKDAYS(\"01/12/2026\", \"07/12/2026\")".into(), ..Default::default() });
        sheet.cells.insert("D7".into(), CellData { raw: "=TEXT(\"18/12/2026\", \"dd/mm/yyyy\")".into(), ..Default::default() });
        sheet.cells.insert("D8".into(), CellData { raw: "=IFNA(VLOOKUP(\"Không có\", A2:C4, 3), 0)".into(), ..Default::default() });

        let mut wb = WorkbookData { path: None, title: "KT".into(), format: "xlsx".into(), sheets: vec![sheet] };
        recalculate_workbook(&mut wb);
        let c = &wb.sheets[0].cells;
        assert_eq!(c["D2"].display, "675000");
        assert_eq!(c["D3"].display, "4500000");
        assert_eq!(c["D4"].display, "2");
        assert_eq!(c["D5"].display, "12000");
        assert_eq!(c["D6"].display, "5");
        assert_eq!(c["D7"].display, "18/12/2026");
        assert_eq!(c["D8"].display, "0");
    }
}
