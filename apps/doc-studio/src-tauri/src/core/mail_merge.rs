use crate::core::document::{save_document_with_setup, PageSetup};
use std::fs;
use std::path::Path;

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

fn escape_html_value(s: &str) -> String {
    s.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
}

pub fn mail_merge_to_docx(
    template_html: &str,
    csv_path: &str,
    output_dir: &str,
    name_prefix: &str,
    page_setup: Option<PageSetup>,
) -> Result<Vec<String>, String> {
    let raw = fs::read_to_string(csv_path)
        .map_err(|e| format!("Không thể đọc file CSV '{}': {}", csv_path, e))?;
    let raw = raw.strip_prefix('\u{feff}').unwrap_or(&raw);

    let mut lines = raw.lines().filter(|l| !l.trim().is_empty());
    let header_line = lines
        .next()
        .ok_or("File CSV trống, cần ít nhất 1 dòng tiêu đề cột.")?;
    let headers = parse_csv_line(header_line);
    if headers.is_empty() {
        return Err("Không đọc được tiêu đề cột trong file CSV.".to_string());
    }

    fs::create_dir_all(output_dir)
        .map_err(|e| format!("Không thể tạo thư mục xuất '{}': {}", output_dir, e))?;

    let sanitized_prefix: String = name_prefix
        .trim()
        .chars()
        .filter(|c| !matches!(c, '/' | '\\' | ':' | '*' | '?' | '"' | '<' | '>' | '|'))
        .collect::<String>()
        .replace("..", "");
    let prefix = if sanitized_prefix.trim().is_empty() {
        "van-ban"
    } else {
        sanitized_prefix.trim()
    };

    let mut created_files = Vec::new();
    for (idx, line) in lines.enumerate() {
        let values = parse_csv_line(line);
        let mut merged = template_html.to_string();
        for (col_idx, col_name) in headers.iter().enumerate() {
            if col_name.is_empty() {
                continue;
            }
            let val = values.get(col_idx).map(|s| s.as_str()).unwrap_or("");
            let placeholder = format!("{{{{{}}}}}", col_name);
            merged = merged.replace(&placeholder, &escape_html_value(val));
        }

        let file_name = format!("{}-{:03}.docx", prefix, idx + 1);
        let out_path = Path::new(output_dir).join(file_name);
        let out_str = out_path.to_string_lossy().to_string();
        save_document_with_setup(&out_str, prefix, &merged, "docx", page_setup.clone())?;
        created_files.push(out_str);
    }

    if created_files.is_empty() {
        return Err("File CSV không có dòng dữ liệu nào sau dòng tiêu đề.".to_string());
    }

    Ok(created_files)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::core::document::open_document;

    #[test]
    fn test_mail_merge_csv_generates_docx_files() {
        let dir = tempfile::tempdir().unwrap();
        let csv = dir.path().join("ds.csv");
        fs::write(
            &csv,
            "HoTen,ChucVu\nNguyễn Văn An,Trưởng phòng\nTrần Thị Bình,Kỹ sư\n",
        )
        .unwrap();
        let out_dir = dir.path().join("merged");
        let tpl = "<p>Kính gửi: <strong>{{HoTen}}</strong> ({{ChucVu}})</p>";

        let files = mail_merge_to_docx(
            tpl,
            &csv.to_string_lossy(),
            &out_dir.to_string_lossy(),
            "thu-moi",
            None,
        )
        .unwrap();

        assert_eq!(files.len(), 2);
        let doc1 = open_document(&files[0]).unwrap();
        assert!(doc1.html.contains("Nguyễn Văn An"));
        assert!(doc1.html.contains("Trưởng phòng"));
        let doc2 = open_document(&files[1]).unwrap();
        assert!(doc2.html.contains("Trần Thị Bình"));
    }
}
