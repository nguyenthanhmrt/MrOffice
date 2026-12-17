use crate::core::sheet::formula::recalculate_sheet;
use crate::core::sheet::model::{
    make_cell_key, parse_cell_key, CellData, CellStyle, SheetData, WorkbookData,
};
use calamine::{open_workbook_auto, Data, Reader};
use rust_xlsxwriter::{Color, Format, FormatAlign, Workbook};
use std::fs;
use std::path::Path;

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
                                Data::DateTime(dt) => dt.to_string(),
                                Data::DateTimeIso(s) | Data::DurationIso(s) => s.clone(),
                            };
                            if !raw_str.is_empty() {
                                sheet.cells.insert(
                                    make_cell_key(start_r as usize + r, start_c as usize + c),
                                    CellData {
                                        raw: raw_str,
                                        display: String::new(),
                                        style: CellStyle::default(),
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
                                sheet.cells.insert(
                                    make_cell_key(f_start_r as usize + r, f_start_c as usize + c),
                                    CellData {
                                        raw: formula_raw,
                                        display: String::new(),
                                        style: CellStyle::default(),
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
            WorkbookData {
                path: Some(path.to_string()),
                title: file_stem_title(path),
                format: ext,
                sheets,
            }
        }
        other => return Err(format!("Định dạng .{} chưa được hỗ trợ.", other)),
    };

    for s in &mut wb.sheets {
        recalculate_sheet(s);
    }
    Ok(wb)
}

pub fn save_workbook(path: &str, wb: &mut WorkbookData, format: &str) -> Result<String, String> {
    for s in &mut wb.sheets {
        recalculate_sheet(s);
    }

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
            fs::write(path, lines.join("\n"))
                .map_err(|e| format!("Không thể lưu file CSV: {}", e))?;
            Ok(path.to_string())
        }
        "xlsx" => {
            let mut excel = Workbook::new();
            for sheet in &wb.sheets {
                let ws = excel.add_worksheet();
                ws.set_name(&sheet.name)
                    .map_err(|e| format!("Tên sheet '{}' không hợp lệ: {}", sheet.name, e))?;

                for (&col_idx, &w_px) in &sheet.col_widths {
                    let _ = ws.set_column_width(col_idx as u16, (w_px as f64) / 7.5);
                }

                for (key, cell) in &sheet.cells {
                    let Some((r, c)) = parse_cell_key(key) else { continue };
                    let mut fmt = Format::new();
                    if cell.style.bold {
                        fmt = fmt.set_bold();
                    }
                    if cell.style.italic {
                        fmt = fmt.set_italic();
                    }
                    if let Some(ref al) = cell.style.align {
                        fmt = match al.as_str() {
                            "center" => fmt.set_align(FormatAlign::Center),
                            "right" => fmt.set_align(FormatAlign::Right),
                            _ => fmt.set_align(FormatAlign::Left),
                        };
                    }
                    if let Some(ref bg) = cell.style.bg {
                        if let Some(rgb) = parse_hex_rgb(bg) {
                            fmt = fmt.set_background_color(Color::RGB(rgb));
                        }
                    }
                    if let Some(ref col) = cell.style.color {
                        if let Some(rgb) = parse_hex_rgb(col) {
                            fmt = fmt.set_font_color(Color::RGB(rgb));
                        }
                    }
                    match cell.style.num_format.as_deref() {
                        Some("currency_vnd") => fmt = fmt.set_num_format("#,##0 \"₫\""),
                        Some("percent") => fmt = fmt.set_num_format("0.0%"),
                        Some("number") => fmt = fmt.set_num_format("#,##0.00"),
                        _ => {}
                    }

                    let raw = cell.raw.trim();
                    if raw.starts_with('=') {
                        let _ = ws.write_formula_with_format(r as u32, c as u16, raw, &fmt);
                    } else if let Ok(num) = raw.replace(',', "").parse::<f64>() {
                        let _ = ws.write_number_with_format(r as u32, c as u16, num, &fmt);
                    } else {
                        let _ = ws.write_string_with_format(r as u32, c as u16, &cell.raw, &fmt);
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
        sheet.cells.insert("A1".into(), CellData { raw: "Khoản mục".into(), ..Default::default() });
        sheet.cells.insert("B1".into(), CellData { raw: "Số tiền".into(), ..Default::default() });
        sheet.cells.insert("A2".into(), CellData { raw: "Tiền nhà".into(), ..Default::default() });
        sheet.cells.insert("B2".into(), CellData { raw: "5000000".into(), ..Default::default() });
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
        assert_eq!(loaded.sheets[0].cells["B2"].display, "5000000");
        assert_eq!(loaded.sheets[0].cells["B3"].display, "5000000");
    }
}
