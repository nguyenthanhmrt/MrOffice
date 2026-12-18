use crate::core::sheet::model::{make_cell_key, parse_cell_key, CellStyle, SheetData, WorkbookData};
use chrono::{Datelike, Local, NaiveDate, Timelike};
use std::collections::{HashMap, HashSet};

#[derive(Debug, Clone, PartialEq)]
pub enum Val {
    Num(f64),
    Text(String),
    Bool(bool),
    Empty,
    Err(String),
}

impl Val {
    fn as_num(&self) -> Result<f64, String> {
        match self {
            Val::Num(n) => Ok(*n),
            Val::Bool(b) => Ok(if *b { 1.0 } else { 0.0 }),
            Val::Empty => Ok(0.0),
            Val::Text(s) => s
                .trim()
                .replace(',', "")
                .parse::<f64>()
                .map_err(|_| "#VALUE!".to_string()),
            Val::Err(e) => Err(e.clone()),
        }
    }

    fn as_text(&self) -> String {
        match self {
            Val::Num(n) => format_plain_num(*n),
            Val::Text(s) => s.clone(),
            Val::Bool(b) => if *b { "TRUE".to_string() } else { "FALSE".to_string() },
            Val::Empty => String::new(),
            Val::Err(e) => e.clone(),
        }
    }

    fn as_bool(&self) -> Result<bool, String> {
        match self {
            Val::Bool(b) => Ok(*b),
            Val::Num(n) => Ok(n.abs() > f64::EPSILON),
            Val::Empty => Ok(false),
            Val::Text(s) => match s.trim().to_uppercase().as_str() {
                "TRUE" => Ok(true),
                "FALSE" | "" => Ok(false),
                _ => Err("#VALUE!".to_string()),
            },
            Val::Err(e) => Err(e.clone()),
        }
    }
}

fn format_plain_num(n: f64) -> String {
    if !n.is_finite() {
        return "#NUM!".to_string();
    }
    if (n - n.round()).abs() < 1e-10 {
        format!("{}", n.round() as i64)
    } else {
        let s = format!("{:.6}", n);
        s.trim_end_matches('0').trim_end_matches('.').to_string()
    }
}

fn format_with_thousands(n: f64, decimals: usize, sep: char, dec: char) -> String {
    let neg = n < 0.0;
    let abs = n.abs();
    let fixed = format!("{:.*}", decimals, abs);
    let mut parts = fixed.split('.');
    let int_part = parts.next().unwrap_or("0");
    let frac_part = parts.next();

    let mut grouped = String::new();
    for (i, ch) in int_part.chars().rev().enumerate() {
        if i > 0 && i % 3 == 0 {
            grouped.push(sep);
        }
        grouped.push(ch);
    }
    let grouped: String = grouped.chars().rev().collect();
    let sign = if neg { "-" } else { "" };
    match frac_part {
        Some(f) if decimals > 0 => format!("{}{}{}{}", sign, grouped, dec, f),
        _ => format!("{}{}", sign, grouped),
    }
}

pub fn excel_serial_to_date_hms(serial: f64) -> Option<(NaiveDate, u32, u32, u32)> {
    if !serial.is_finite() || serial < 0.0 || serial > 2_958_465.0 {
        return None;
    }
    let days = serial.floor() as i64;
    let frac = (serial - serial.floor()).max(0.0);
    let total_secs = (frac * 86_400.0).round() as u32;
    let extra_days = (total_secs / 86_400) as i64;
    let rem = total_secs % 86_400;
    let adj_days = days + extra_days;
    // Excel 1900 date system: serial 1 = 1900-01-01, serial 60 = fake 1900-02-29, serial 61 = 1900-03-01
    let epoch = if adj_days >= 60 {
        NaiveDate::from_ymd_opt(1899, 12, 30)?
    } else {
        NaiveDate::from_ymd_opt(1899, 12, 31)?
    };
    let date = epoch.checked_add_signed(chrono::Duration::days(adj_days))?;
    Some((date, rem / 3600, (rem % 3600) / 60, rem % 60))
}

pub fn date_hms_to_excel_serial(date: NaiveDate, h: u32, m: u32, s: u32) -> f64 {
    let march1_1900 = NaiveDate::from_ymd_opt(1900, 3, 1).unwrap();
    let epoch = if date >= march1_1900 {
        NaiveDate::from_ymd_opt(1899, 12, 30).unwrap()
    } else {
        NaiveDate::from_ymd_opt(1899, 12, 31).unwrap()
    };
    let days = (date - epoch).num_days() as f64;
    let frac = (h as f64 * 3600.0 + m as f64 * 60.0 + s as f64) / 86_400.0;
    days + frac
}

pub fn parse_time_hms(s: &str) -> Option<(u32, u32, u32)> {
    let t = s.trim();
    if t.is_empty() {
        return None;
    }
    if let Ok(serial) = t.replace(',', "").parse::<f64>() {
        if let Some((_, h, m, sec)) = excel_serial_to_date_hms(serial) {
            return Some((h, m, sec));
        }
    }
    // Extract time part after space or 'T' if datetime string
    let time_part = t
        .split(|c| c == ' ' || c == 'T')
        .find(|p| p.contains(':'))
        .unwrap_or(t);
    let upper = time_part.to_uppercase();
    let is_pm = upper.ends_with("PM");
    let is_am = upper.ends_with("AM");
    let clean = upper.trim_end_matches("PM").trim_end_matches("AM").trim();
    let parts: Vec<&str> = clean.split(':').collect();
    if parts.len() >= 2 {
        let mut h = parts[0].trim().parse::<u32>().ok()?;
        let m = parts[1].trim().parse::<u32>().ok()?;
        let sec = parts
            .get(2)
            .and_then(|v| v.split('.').next()?.trim().parse::<u32>().ok())
            .unwrap_or(0);
        if is_pm && h < 12 {
            h += 12;
        } else if is_am && h == 12 {
            h = 0;
        }
        if h < 24 && m < 60 && sec < 60 {
            return Some((h, m, sec));
        }
    }
    None
}

pub fn format_val_with_style(val: &Val, style: &CellStyle) -> String {
    match style.num_format.as_deref() {
        Some("date_vn") => match val {
            Val::Num(n) => {
                if *n >= 1.0 {
                    excel_serial_to_date_hms(*n)
                        .map(|(d, _, _, _)| d.format("%d/%m/%Y").to_string())
                        .unwrap_or_else(|| format_plain_num(*n))
                } else {
                    format_plain_num(*n)
                }
            }
            Val::Text(s) => parse_date_strict(s)
                .map(|d| d.format("%d/%m/%Y").to_string())
                .unwrap_or_else(|| s.clone()),
            _ => val.as_text(),
        },
        Some("datetime_vn") => match val {
            Val::Num(n) => {
                if *n >= 1.0 {
                    excel_serial_to_date_hms(*n)
                        .map(|(d, h, m, _)| format!("{} {:02}:{:02}", d.format("%d/%m/%Y"), h, m))
                        .unwrap_or_else(|| format_plain_num(*n))
                } else {
                    format_plain_num(*n)
                }
            }
            Val::Text(s) => {
                if let Some(d) = parse_date_strict(s) {
                    let (h, m, _) = parse_time_hms(s).unwrap_or((0, 0, 0));
                    format!("{} {:02}:{:02}", d.format("%d/%m/%Y"), h, m)
                } else {
                    s.clone()
                }
            }
            _ => val.as_text(),
        },
        Some("time_vn") => match val {
            Val::Num(n) => excel_serial_to_date_hms(*n)
                .map(|(_, h, m, s)| format!("{:02}:{:02}:{:02}", h, m, s))
                .unwrap_or_else(|| format_plain_num(*n)),
            Val::Text(s) => parse_time_hms(s)
                .map(|(h, m, sec)| format!("{:02}:{:02}:{:02}", h, m, sec))
                .unwrap_or_else(|| s.clone()),
            _ => val.as_text(),
        },
        _ => match val {
            Val::Num(n) => match style.num_format.as_deref() {
                Some("currency_vnd") => format!("{} ₫", format_with_thousands(*n, 0, '.', ',')),
                Some("percent") => format!("{}%", format_plain_num(*n * 100.0)),
                Some("number") => format_with_thousands(*n, 2, ',', '.'),
                _ => format_plain_num(*n),
            },
            _ => val.as_text(),
        },
    }
}

#[derive(Debug, Clone, PartialEq)]
enum Tok {
    Num(f64),
    Str(String),
    Ident(String),
    Cell(String),
    Range(String, String),
    SheetCell(String, String),
    SheetRange(String, String, String),
    Plus,
    Minus,
    Star,
    Slash,
    Caret,
    Amp,
    Percent,
    LParen,
    RParen,
    Comma,
    Eq,
    Neq,
    Lt,
    Lte,
    Gt,
    Gte,
}

fn tokenize(expr: &str) -> Result<Vec<Tok>, String> {
    let chars: Vec<char> = expr.chars().collect();
    let mut i = 0;
    let mut out = Vec::new();

    while i < chars.len() {
        let c = chars[i];
        if c.is_whitespace() {
            i += 1;
            continue;
        }
        if c == '"' {
            i += 1;
            let mut s = String::new();
            while i < chars.len() {
                if chars[i] == '"' {
                    if i + 1 < chars.len() && chars[i + 1] == '"' {
                        s.push('"');
                        i += 2;
                    } else {
                        i += 1;
                        break;
                    }
                } else {
                    s.push(chars[i]);
                    i += 1;
                }
            }
            out.push(Tok::Str(s));
            continue;
        }
        if c.is_ascii_digit() || (c == '.' && i + 1 < chars.len() && chars[i + 1].is_ascii_digit()) {
            let start = i;
            while i < chars.len() && (chars[i].is_ascii_digit() || chars[i] == '.') {
                i += 1;
            }
            let num_str: String = chars[start..i].iter().collect();
            let n = num_str.parse::<f64>().map_err(|_| "#VALUE!".to_string())?;
            out.push(Tok::Num(n));
            continue;
        }
        if c == '\'' {
            // Quoted sheet name reference: 'Tháng 12'!A1 or 'Tháng 12'!A1:B5
            i += 1;
            let mut sname = String::new();
            while i < chars.len() && chars[i] != '\'' {
                sname.push(chars[i]);
                i += 1;
            }
            if i < chars.len() && chars[i] == '\'' {
                i += 1;
            }
            if i < chars.len() && chars[i] == '!' {
                i += 1;
                let s1 = i;
                while i < chars.len() && (chars[i].is_ascii_alphanumeric() || chars[i] == '$') {
                    i += 1;
                }
                let first: String = chars[s1..i].iter().collect();
                if i < chars.len() && chars[i] == ':' {
                    i += 1;
                    let s2 = i;
                    while i < chars.len() && (chars[i].is_ascii_alphanumeric() || chars[i] == '$') {
                        i += 1;
                    }
                    let second: String = chars[s2..i].iter().collect();
                    out.push(Tok::SheetRange(sname, first.replace('$', "").to_uppercase(), second.replace('$', "").to_uppercase()));
                } else {
                    out.push(Tok::SheetCell(sname, first.replace('$', "").to_uppercase()));
                }
                continue;
            }
            return Err("#NAME?".to_string());
        }
        if c.is_ascii_alphabetic() || c == '$' || c == '_' {
            let start = i;
            while i < chars.len()
                && (chars[i].is_ascii_alphanumeric() || chars[i] == '$' || chars[i] == '_')
            {
                i += 1;
            }
            let first: String = chars[start..i].iter().collect();
            if i < chars.len() && chars[i] == '!' {
                i += 1;
                let s1 = i;
                while i < chars.len() && (chars[i].is_ascii_alphanumeric() || chars[i] == '$') {
                    i += 1;
                }
                let cell1: String = chars[s1..i].iter().collect();
                if i < chars.len() && chars[i] == ':' {
                    i += 1;
                    let s2 = i;
                    while i < chars.len() && (chars[i].is_ascii_alphanumeric() || chars[i] == '$') {
                        i += 1;
                    }
                    let cell2: String = chars[s2..i].iter().collect();
                    out.push(Tok::SheetRange(first, cell1.replace('$', "").to_uppercase(), cell2.replace('$', "").to_uppercase()));
                } else {
                    out.push(Tok::SheetCell(first, cell1.replace('$', "").to_uppercase()));
                }
                continue;
            }
            if i < chars.len() && chars[i] == ':' {
                i += 1;
                let start2 = i;
                while i < chars.len() && (chars[i].is_ascii_alphanumeric() || chars[i] == '$') {
                    i += 1;
                }
                let second: String = chars[start2..i].iter().collect();
                out.push(Tok::Range(first.to_uppercase(), second.to_uppercase()));
            } else if parse_cell_key(&first).is_some()
                && (i >= chars.len() || chars[i] != '(')
            {
                out.push(Tok::Cell(first.replace('$', "").to_uppercase()));
            } else {
                out.push(Tok::Ident(first.to_uppercase()));
            }
            continue;
        }

        match c {
            '+' => { out.push(Tok::Plus); i += 1; }
            '-' => { out.push(Tok::Minus); i += 1; }
            '*' => { out.push(Tok::Star); i += 1; }
            '/' => { out.push(Tok::Slash); i += 1; }
            '^' => { out.push(Tok::Caret); i += 1; }
            '&' => { out.push(Tok::Amp); i += 1; }
            '%' => { out.push(Tok::Percent); i += 1; }
            '(' => { out.push(Tok::LParen); i += 1; }
            ')' => { out.push(Tok::RParen); i += 1; }
            ',' | ';' => { out.push(Tok::Comma); i += 1; }
            '=' => { out.push(Tok::Eq); i += 1; }
            '<' => {
                if i + 1 < chars.len() && chars[i + 1] == '>' {
                    out.push(Tok::Neq);
                    i += 2;
                } else if i + 1 < chars.len() && chars[i + 1] == '=' {
                    out.push(Tok::Lte);
                    i += 2;
                } else {
                    out.push(Tok::Lt);
                    i += 1;
                }
            }
            '>' => {
                if i + 1 < chars.len() && chars[i + 1] == '=' {
                    out.push(Tok::Gte);
                    i += 2;
                } else {
                    out.push(Tok::Gt);
                    i += 1;
                }
            }
            _ => return Err("#NAME?".to_string()),
        }
    }
    Ok(out)
}

struct Evaluator<'a> {
    sheet: &'a SheetData,
    all_sheets: Option<&'a [SheetData]>,
    cache: &'a mut HashMap<String, Val>,
    visiting: &'a mut HashSet<String>,
    current_key: String,
}

fn parse_plain_sheet_num(raw: &str) -> Option<f64> {
    let t = raw.trim();
    if t.is_empty() {
        return None;
    }
    // Preserve leading-zero identifiers like Vietnamese phone numbers ("0912345678") or codes ("0012")
    let unsigned = t.strip_prefix('-').or_else(|| t.strip_prefix('+')).unwrap_or(t);
    if unsigned.len() > 1 && unsigned.starts_with('0') && !unsigned.starts_with("0.") {
        return None;
    }
    let cleaned = t.replace(',', "");
    match cleaned.parse::<f64>() {
        Ok(n) if n.is_finite() => Some(n),
        _ => None,
    }
}

impl<'a> Evaluator<'a> {
    fn eval_external_cell(&mut self, sheet_name: &str, key: &str) -> Val {
        let Some(sheets) = self.all_sheets else {
            return Val::Err("#REF!".to_string());
        };
        let Some(target) = sheets.iter().find(|s| s.name.eq_ignore_ascii_case(sheet_name)) else {
            return Val::Err("#REF!".to_string());
        };
        let up = key.to_uppercase();
        let cache_key = format!("{}!{}", target.name.to_uppercase(), up);
        if let Some(v) = self.cache.get(&cache_key) {
            return v.clone();
        }
        if !self.visiting.insert(cache_key.clone()) {
            return Val::Err("#CYCLE!".to_string());
        }
        let mut sub_eval = Evaluator {
            sheet: target,
            all_sheets: self.all_sheets,
            cache: self.cache,
            visiting: self.visiting,
            current_key: up.clone(),
        };
        let val = match target.cells.get(&up) {
            None => Val::Empty,
            Some(cell) => {
                let raw = cell.raw.trim();
                if raw.is_empty() {
                    Val::Empty
                } else if let Some(expr) = raw.strip_prefix('=') {
                    match tokenize(expr) {
                        Ok(tokens) => {
                            let mut pos = 0;
                            sub_eval.parse_comparison(&tokens, &mut pos)
                        }
                        Err(e) => Val::Err(e),
                    }
                } else if let Some(n) = parse_plain_sheet_num(raw) {
                    Val::Num(n)
                } else if raw.eq_ignore_ascii_case("true") {
                    Val::Bool(true)
                } else if raw.eq_ignore_ascii_case("false") {
                    Val::Bool(false)
                } else {
                    Val::Text(cell.raw.clone())
                }
            }
        };
        self.visiting.remove(&cache_key);
        self.cache.insert(cache_key, val.clone());
        val
    }

    fn expand_external_range(&mut self, sheet_name: &str, start: &str, end: &str) -> Result<Vec<Vec<Val>>, String> {
        let (r1, c1) = parse_cell_key(start).ok_or("#REF!")?;
        let (r2, c2) = parse_cell_key(end).ok_or("#REF!")?;
        let (rmin, rmax) = (r1.min(r2), r1.max(r2));
        let (cmin, cmax) = (c1.min(c2), c1.max(c2));
        if (rmax - rmin + 1) * (cmax - cmin + 1) > 20_000 {
            return Err("#REF!".to_string());
        }
        let mut grid = Vec::new();
        for r in rmin..=rmax {
            let mut row = Vec::new();
            for c in cmin..=cmax {
                row.push(self.eval_external_cell(sheet_name, &make_cell_key(r, c)));
            }
            grid.push(row);
        }
        Ok(grid)
    }

    fn eval_cell(&mut self, key: &str) -> Val {
        let up = key.to_uppercase();
        let cache_key = format!("{}!{}", self.sheet.name.to_uppercase(), up);
        if let Some(v) = self.cache.get(&cache_key) {
            return v.clone();
        }
        if !self.visiting.insert(cache_key.clone()) {
            return Val::Err("#CYCLE!".to_string());
        }
        let prev_key = std::mem::replace(&mut self.current_key, up.clone());
        let val = match self.sheet.cells.get(&up) {
            None => Val::Empty,
            Some(cell) => {
                let raw = cell.raw.trim();
                if raw.is_empty() {
                    Val::Empty
                } else if let Some(expr) = raw.strip_prefix('=') {
                    match tokenize(expr) {
                        Ok(tokens) => {
                            let mut pos = 0;
                            let res = self.parse_comparison(&tokens, &mut pos);
                            if pos < tokens.len() && !matches!(res, Val::Err(_)) {
                                Val::Err("#ERROR!".to_string())
                            } else {
                                res
                            }
                        }
                        Err(e) => Val::Err(e),
                    }
                } else if let Some(n) = parse_plain_sheet_num(raw) {
                    Val::Num(n)
                } else if raw.eq_ignore_ascii_case("true") {
                    Val::Bool(true)
                } else if raw.eq_ignore_ascii_case("false") {
                    Val::Bool(false)
                } else {
                    Val::Text(cell.raw.clone())
                }
            }
        };
        self.current_key = prev_key;
        self.visiting.remove(&cache_key);
        self.cache.insert(cache_key, val.clone());
        val
    }

    fn expand_range(&mut self, start: &str, end: &str) -> Result<Vec<Vec<Val>>, String> {
        let (r1, c1) = parse_cell_key(start).ok_or("#REF!")?;
        let (r2, c2) = parse_cell_key(end).ok_or("#REF!")?;
        let (rmin, rmax) = (r1.min(r2), r1.max(r2));
        let (cmin, cmax) = (c1.min(c2), c1.max(c2));
        if (rmax - rmin + 1) * (cmax - cmin + 1) > 20_000 {
            return Err("#REF!".to_string());
        }
        let mut grid = Vec::new();
        for r in rmin..=rmax {
            let mut row = Vec::new();
            for c in cmin..=cmax {
                row.push(self.eval_cell(&make_cell_key(r, c)));
            }
            grid.push(row);
        }
        Ok(grid)
    }

    fn parse_comparison(&mut self, toks: &[Tok], pos: &mut usize) -> Val {
        let mut left = self.parse_concat(toks, pos);
        while *pos < toks.len() {
            let op = toks[*pos].clone();
            if matches!(op, Tok::Eq | Tok::Neq | Tok::Lt | Tok::Lte | Tok::Gt | Tok::Gte) {
                *pos += 1;
                let right = self.parse_concat(toks, pos);
                left = compare_vals(&left, &right, &op);
            } else {
                break;
            }
        }
        left
    }

    fn parse_concat(&mut self, toks: &[Tok], pos: &mut usize) -> Val {
        let mut left = self.parse_add_sub(toks, pos);
        while *pos < toks.len() && toks[*pos] == Tok::Amp {
            *pos += 1;
            let right = self.parse_add_sub(toks, pos);
            left = Val::Text(format!("{}{}", left.as_text(), right.as_text()));
        }
        left
    }

    fn parse_add_sub(&mut self, toks: &[Tok], pos: &mut usize) -> Val {
        let mut left = self.parse_mul_div(toks, pos);
        while *pos < toks.len() {
            match toks[*pos] {
                Tok::Plus => {
                    *pos += 1;
                    let right = self.parse_mul_div(toks, pos);
                    left = match (left.as_num(), right.as_num()) {
                        (Ok(a), Ok(b)) => Val::Num(a + b),
                        _ => {
                            // Office date arithmetic: Date + days or days + Date
                            if let (Val::Text(s), Ok(days)) = (&left, right.as_num()) {
                                if let Some(d) = parse_date_strict(s) {
                                    if let Some(nd) = d.checked_add_signed(chrono::Duration::days(days.round() as i64)) {
                                        Val::Text(nd.format("%d/%m/%Y").to_string())
                                    } else {
                                        Val::Err("#NUM!".to_string())
                                    }
                                } else {
                                    Val::Err("#VALUE!".to_string())
                                }
                            } else if let (Ok(days), Val::Text(s)) = (left.as_num(), &right) {
                                if let Some(d) = parse_date_strict(s) {
                                    if let Some(nd) = d.checked_add_signed(chrono::Duration::days(days.round() as i64)) {
                                        Val::Text(nd.format("%d/%m/%Y").to_string())
                                    } else {
                                        Val::Err("#NUM!".to_string())
                                    }
                                } else {
                                    Val::Err("#VALUE!".to_string())
                                }
                            } else if let Val::Err(e) = left {
                                Val::Err(e)
                            } else if let Val::Err(e) = right {
                                Val::Err(e)
                            } else {
                                Val::Err("#VALUE!".to_string())
                            }
                        }
                    };
                }
                Tok::Minus => {
                    *pos += 1;
                    let right = self.parse_mul_div(toks, pos);
                    left = match (left.as_num(), right.as_num()) {
                        (Ok(a), Ok(b)) => Val::Num(a - b),
                        _ => {
                            // Office date arithmetic: Date - Date = days, Date - days = Date
                            if let (Val::Text(s1), Val::Text(s2)) = (&left, &right) {
                                if let (Some(d1), Some(d2)) = (parse_date_strict(s1), parse_date_strict(s2)) {
                                    Val::Num((d1 - d2).num_days() as f64)
                                } else {
                                    Val::Err("#VALUE!".to_string())
                                }
                            } else if let (Val::Text(s), Ok(days)) = (&left, right.as_num()) {
                                if let Some(d) = parse_date_strict(s) {
                                    if let Some(nd) = d.checked_sub_signed(chrono::Duration::days(days.round() as i64)) {
                                        Val::Text(nd.format("%d/%m/%Y").to_string())
                                    } else {
                                        Val::Err("#NUM!".to_string())
                                    }
                                } else {
                                    Val::Err("#VALUE!".to_string())
                                }
                            } else if let Val::Err(e) = left {
                                Val::Err(e)
                            } else if let Val::Err(e) = right {
                                Val::Err(e)
                            } else {
                                Val::Err("#VALUE!".to_string())
                            }
                        }
                    };
                }
                _ => break,
            }
        }
        left
    }

    fn parse_mul_div(&mut self, toks: &[Tok], pos: &mut usize) -> Val {
        let mut left = self.parse_power(toks, pos);
        while *pos < toks.len() {
            match toks[*pos] {
                Tok::Star => {
                    *pos += 1;
                    let right = self.parse_power(toks, pos);
                    left = match (left.as_num(), right.as_num()) {
                        (Ok(a), Ok(b)) => Val::Num(a * b),
                        (Err(e), _) | (_, Err(e)) => Val::Err(e),
                    };
                }
                Tok::Slash => {
                    *pos += 1;
                    let right = self.parse_power(toks, pos);
                    left = match (left.as_num(), right.as_num()) {
                        (Ok(_), Ok(b)) if b.abs() < f64::EPSILON => Val::Err("#DIV/0!".to_string()),
                        (Ok(a), Ok(b)) => Val::Num(a / b),
                        (Err(e), _) | (_, Err(e)) => Val::Err(e),
                    };
                }
                _ => break,
            }
        }
        left
    }

    fn parse_power(&mut self, toks: &[Tok], pos: &mut usize) -> Val {
        let mut left = self.parse_unary(toks, pos);
        if *pos < toks.len() && toks[*pos] == Tok::Caret {
            *pos += 1;
            let right = self.parse_power(toks, pos);
            left = match (left.as_num(), right.as_num()) {
                (Ok(a), Ok(b)) => Val::Num(a.powf(b)),
                (Err(e), _) | (_, Err(e)) => Val::Err(e),
            };
        }
        left
    }

    fn parse_unary(&mut self, toks: &[Tok], pos: &mut usize) -> Val {
        if *pos < toks.len() && toks[*pos] == Tok::Minus {
            *pos += 1;
            let v = self.parse_unary(toks, pos);
            return match v.as_num() {
                Ok(n) => Val::Num(-n),
                Err(e) => Val::Err(e),
            };
        }
        if *pos < toks.len() && toks[*pos] == Tok::Plus {
            *pos += 1;
            return self.parse_unary(toks, pos);
        }
        let mut val = self.parse_primary(toks, pos);
        while *pos < toks.len() && toks[*pos] == Tok::Percent {
            *pos += 1;
            val = match val.as_num() {
                Ok(n) => Val::Num(n / 100.0),
                Err(e) => Val::Err(e),
            };
        }
        val
    }

    fn parse_primary(&mut self, toks: &[Tok], pos: &mut usize) -> Val {
        if *pos >= toks.len() {
            return Val::Err("#ERROR!".to_string());
        }
        match toks[*pos].clone() {
            Tok::Num(n) => {
                *pos += 1;
                Val::Num(n)
            }
            Tok::Str(s) => {
                *pos += 1;
                Val::Text(s)
            }
            Tok::Cell(c) => {
                *pos += 1;
                self.eval_cell(&c)
            }
            Tok::SheetCell(sn, c) => {
                *pos += 1;
                self.eval_external_cell(&sn, &c)
            }
            Tok::LParen => {
                *pos += 1;
                let v = self.parse_comparison(toks, pos);
                if *pos < toks.len() && toks[*pos] == Tok::RParen {
                    *pos += 1;
                }
                v
            }
            Tok::Ident(name) => {
                *pos += 1;
                if name == "TRUE" {
                    return Val::Bool(true);
                }
                if name == "FALSE" {
                    return Val::Bool(false);
                }
                if *pos < toks.len() && toks[*pos] == Tok::LParen {
                    *pos += 1;
                    self.eval_function(&name, toks, pos)
                } else {
                    Val::Err("#NAME?".to_string())
                }
            }
            _ => Val::Err("#ERROR!".to_string()),
        }
    }

    fn eval_function(&mut self, name: &str, toks: &[Tok], pos: &mut usize) -> Val {
        // Special-case ROW([ref]) and COLUMN([ref]) before evaluating reference values
        if name == "ROW" || name == "COLUMN" {
            let target_key = if *pos < toks.len() && toks[*pos] == Tok::RParen {
                *pos += 1;
                self.current_key.clone()
            } else {
                let ref_k = match toks.get(*pos) {
                    Some(Tok::Cell(k)) => { *pos += 1; k.clone() }
                    Some(Tok::Range(s, _)) => { *pos += 1; s.clone() }
                    Some(Tok::SheetCell(_, k)) => { *pos += 1; k.clone() }
                    Some(Tok::SheetRange(_, s, _)) => { *pos += 1; s.clone() }
                    _ => self.current_key.clone(),
                };
                if *pos < toks.len() && toks[*pos] == Tok::RParen {
                    *pos += 1;
                }
                ref_k
            };
            return match parse_cell_key(&target_key) {
                Some((r, c)) => Val::Num(if name == "ROW" { (r + 1) as f64 } else { (c + 1) as f64 }),
                None => Val::Err("#REF!".to_string()),
            };
        }

        // Collect raw argument slices (handling ranges directly)
        enum Arg {
            Single(Val),
            Grid(Vec<Vec<Val>>),
        }
        let mut args: Vec<Arg> = Vec::new();

        if *pos < toks.len() && toks[*pos] == Tok::RParen {
            *pos += 1;
        } else {
            loop {
                if *pos < toks.len() {
                    if let Tok::Range(ref s, ref e) = toks[*pos] {
                        let s = s.clone();
                        let e = e.clone();
                        *pos += 1;
                        match self.expand_range(&s, &e) {
                            Ok(grid) => args.push(Arg::Grid(grid)),
                            Err(err) => return Val::Err(err),
                        }
                    } else if let Tok::SheetRange(ref sn, ref s, ref e) = toks[*pos] {
                        let sn = sn.clone();
                        let s = s.clone();
                        let e = e.clone();
                        *pos += 1;
                        match self.expand_external_range(&sn, &s, &e) {
                            Ok(grid) => args.push(Arg::Grid(grid)),
                            Err(err) => return Val::Err(err),
                        }
                    } else {
                        args.push(Arg::Single(self.parse_comparison(toks, pos)));
                    }
                }
                if *pos < toks.len() && toks[*pos] == Tok::Comma {
                    *pos += 1;
                } else {
                    if *pos < toks.len() && toks[*pos] == Tok::RParen {
                        *pos += 1;
                    }
                    break;
                }
            }
        }

        let flatten_vals = |items: &[Arg]| -> Vec<Val> {
            let mut out = Vec::new();
            for a in items {
                match a {
                    Arg::Single(v) => out.push(v.clone()),
                    Arg::Grid(g) => {
                        for row in g {
                            out.extend(row.iter().cloned());
                        }
                    }
                }
            }
            out
        };

        let first_val = |idx: usize| -> Val {
            match args.get(idx) {
                Some(Arg::Single(v)) => v.clone(),
                Some(Arg::Grid(g)) => g.first().and_then(|r| r.first()).cloned().unwrap_or(Val::Empty),
                None => Val::Empty,
            }
        };

        match name {
            "SUM" => {
                let mut sum = 0.0;
                for v in flatten_vals(&args) {
                    if let Val::Num(n) = v {
                        sum += n;
                    } else if let Val::Err(e) = v {
                        return Val::Err(e);
                    }
                }
                Val::Num(sum)
            }
            "AVERAGE" => {
                let mut sum = 0.0;
                let mut cnt = 0usize;
                for v in flatten_vals(&args) {
                    if let Val::Num(n) = v {
                        sum += n;
                        cnt += 1;
                    } else if let Val::Err(e) = v {
                        return Val::Err(e);
                    }
                }
                if cnt == 0 {
                    Val::Err("#DIV/0!".to_string())
                } else {
                    Val::Num(sum / cnt as f64)
                }
            }
            "COUNT" => {
                let cnt = flatten_vals(&args)
                    .into_iter()
                    .filter(|v| matches!(v, Val::Num(_)))
                    .count();
                Val::Num(cnt as f64)
            }
            "COUNTA" => {
                let cnt = flatten_vals(&args)
                    .into_iter()
                    .filter(|v| !matches!(v, Val::Empty) && !matches!(v, Val::Text(s) if s.is_empty()))
                    .count();
                Val::Num(cnt as f64)
            }
            "SUBTOTAL" => {
                let code = match first_val(0).as_num() {
                    Ok(n) => n.round() as i32,
                    Err(e) => return Val::Err(e),
                };
                let rest = if args.len() > 1 { flatten_vals(&args[1..]) } else { Vec::new() };
                match code {
                    1 | 101 => {
                        let nums: Vec<f64> = rest.into_iter().filter_map(|v| if let Val::Num(n) = v { Some(n) } else { None }).collect();
                        if nums.is_empty() { Val::Err("#DIV/0!".into()) } else { Val::Num(nums.iter().sum::<f64>() / nums.len() as f64) }
                    }
                    2 | 102 => Val::Num(rest.into_iter().filter(|v| matches!(v, Val::Num(_))).count() as f64),
                    3 | 103 => Val::Num(rest.into_iter().filter(|v| !matches!(v, Val::Empty) && !matches!(v, Val::Text(s) if s.is_empty())).count() as f64),
                    4 | 104 => {
                        let nums: Vec<f64> = rest.into_iter().filter_map(|v| if let Val::Num(n) = v { Some(n) } else { None }).collect();
                        Val::Num(if nums.is_empty() { 0.0 } else { nums.into_iter().fold(f64::NEG_INFINITY, f64::max) })
                    }
                    5 | 105 => {
                        let nums: Vec<f64> = rest.into_iter().filter_map(|v| if let Val::Num(n) = v { Some(n) } else { None }).collect();
                        Val::Num(if nums.is_empty() { 0.0 } else { nums.into_iter().fold(f64::INFINITY, f64::min) })
                    }
                    9 | 109 => {
                        let mut sum = 0.0;
                        for v in rest { if let Val::Num(n) = v { sum += n; } }
                        Val::Num(sum)
                    }
                    _ => Val::Err("#VALUE!".into()),
                }
            }
            "SEQUENCE" => {
                let rows = first_val(0).as_num().unwrap_or(1.0).max(1.0).min(100.0) as usize;
                let _cols = if args.len() >= 2 { first_val(1).as_num().unwrap_or(1.0).max(1.0) as usize } else { 1 };
                let start = if args.len() >= 3 { first_val(2).as_num().unwrap_or(1.0) } else { 1.0 };
                let step = if args.len() >= 4 { first_val(3).as_num().unwrap_or(1.0) } else { 1.0 };
                if rows == 1 {
                    Val::Num(start)
                } else {
                    let seq: Vec<String> = (0..rows).map(|i| format_plain_num(start + (i as f64) * step)).collect();
                    Val::Text(seq.join(", "))
                }
            }
            "MIN" => {
                let nums: Vec<f64> = flatten_vals(&args)
                    .into_iter()
                    .filter_map(|v| if let Val::Num(n) = v { Some(n) } else { None })
                    .collect();
                Val::Num(if nums.is_empty() {
                    0.0
                } else {
                    nums.into_iter().fold(f64::INFINITY, f64::min)
                })
            }
            "MAX" => {
                let nums: Vec<f64> = flatten_vals(&args)
                    .into_iter()
                    .filter_map(|v| if let Val::Num(n) = v { Some(n) } else { None })
                    .collect();
                Val::Num(if nums.is_empty() {
                    0.0
                } else {
                    nums.into_iter().fold(f64::NEG_INFINITY, f64::max)
                })
            }
            "IF" => {
                let cond = first_val(0);
                match cond.as_bool() {
                    Ok(true) => first_val(1),
                    Ok(false) => {
                        if args.len() >= 3 {
                            first_val(2)
                        } else {
                            Val::Bool(false)
                        }
                    }
                    Err(e) => Val::Err(e),
                }
            }
            "ROUND" => {
                let n = match first_val(0).as_num() {
                    Ok(v) => v,
                    Err(e) => return Val::Err(e),
                };
                let digits = first_val(1).as_num().unwrap_or(0.0).round() as i32;
                let factor = 10f64.powi(digits);
                Val::Num((n * factor).round() / factor)
            }
            "ABS" => match first_val(0).as_num() {
                Ok(n) => Val::Num(n.abs()),
                Err(e) => Val::Err(e),
            },
            "CONCAT" | "CONCATENATE" => {
                let mut s = String::new();
                for v in flatten_vals(&args) {
                    s.push_str(&v.as_text());
                }
                Val::Text(s)
            }
            "UPPER" => Val::Text(first_val(0).as_text().to_uppercase()),
            "LOWER" => Val::Text(first_val(0).as_text().to_lowercase()),
            "LEN" => Val::Num(first_val(0).as_text().chars().count() as f64),
            "TODAY" => Val::Text(Local::now().format("%d/%m/%Y").to_string()),
            "COUNTIF" => {
                if args.len() < 2 {
                    return Val::Err("#VALUE!".to_string());
                }
                let range_vals = match &args[0] {
                    Arg::Grid(g) => g.iter().flatten().cloned().collect::<Vec<_>>(),
                    Arg::Single(v) => vec![v.clone()],
                };
                let criteria = first_val(1);
                let cnt = range_vals
                    .iter()
                    .filter(|v| matches_criteria(v, &criteria))
                    .count();
                Val::Num(cnt as f64)
            }
            "SUMIF" => {
                if args.len() < 2 {
                    return Val::Err("#VALUE!".to_string());
                }
                let range_vals = match &args[0] {
                    Arg::Grid(g) => g.iter().flatten().cloned().collect::<Vec<_>>(),
                    Arg::Single(v) => vec![v.clone()],
                };
                let criteria = first_val(1);
                let sum_vals = match args.get(2) {
                    Some(Arg::Grid(g)) => g.iter().flatten().cloned().collect::<Vec<_>>(),
                    Some(Arg::Single(v)) => vec![v.clone()],
                    None => range_vals.clone(),
                };
                let mut total = 0.0;
                for (i, v) in range_vals.iter().enumerate() {
                    if matches_criteria(v, &criteria) {
                        if let Some(Val::Num(n)) = sum_vals.get(i) {
                            total += n;
                        }
                    }
                }
                Val::Num(total)
            }
            "VLOOKUP" => {
                if args.len() < 3 {
                    return Val::Err("#VALUE!".to_string());
                }
                let needle = first_val(0);
                let grid = match &args[1] {
                    Arg::Grid(g) => g,
                    _ => return Val::Err("#REF!".to_string()),
                };
                let col_idx = match first_val(2).as_num() {
                    Ok(n) if n >= 1.0 => (n.round() as usize) - 1,
                    _ => return Val::Err("#VALUE!".to_string()),
                };
                for row in grid {
                    if let Some(first_cell) = row.first() {
                        if vals_equal(first_cell, &needle) {
                            return row.get(col_idx).cloned().unwrap_or(Val::Err("#REF!".to_string()));
                        }
                    }
                }
                Val::Err("#N/A".to_string())
            }
            "HLOOKUP" => {
                if args.len() < 3 {
                    return Val::Err("#VALUE!".to_string());
                }
                let needle = first_val(0);
                let grid = match &args[1] {
                    Arg::Grid(g) => g,
                    _ => return Val::Err("#REF!".to_string()),
                };
                let row_idx = match first_val(2).as_num() {
                    Ok(n) if n >= 1.0 => (n.round() as usize) - 1,
                    _ => return Val::Err("#VALUE!".to_string()),
                };
                if let Some(first_row) = grid.first() {
                    for (c, cell) in first_row.iter().enumerate() {
                        if vals_equal(cell, &needle) {
                            return grid
                                .get(row_idx)
                                .and_then(|r| r.get(c))
                                .cloned()
                                .unwrap_or(Val::Err("#REF!".to_string()));
                        }
                    }
                }
                Val::Err("#N/A".to_string())
            }
            "XLOOKUP" => {
                if args.len() < 3 {
                    return Val::Err("#VALUE!".to_string());
                }
                let needle = first_val(0);
                let lookup_vals = match &args[1] {
                    Arg::Grid(g) => g.iter().flatten().cloned().collect::<Vec<_>>(),
                    Arg::Single(v) => vec![v.clone()],
                };
                let return_vals = match &args[2] {
                    Arg::Grid(g) => g.iter().flatten().cloned().collect::<Vec<_>>(),
                    Arg::Single(v) => vec![v.clone()],
                };
                for (i, v) in lookup_vals.iter().enumerate() {
                    if vals_equal(v, &needle) {
                        return return_vals.get(i).cloned().unwrap_or(Val::Err("#REF!".to_string()));
                    }
                }
                if args.len() >= 4 {
                    first_val(3)
                } else {
                    Val::Err("#N/A".to_string())
                }
            }
            "INDEX" => {
                if args.len() < 2 {
                    return Val::Err("#VALUE!".to_string());
                }
                let grid = match &args[0] {
                    Arg::Grid(g) => g,
                    Arg::Single(v) => return v.clone(),
                };
                let r = match first_val(1).as_num() {
                    Ok(n) if n >= 1.0 => (n.round() as usize) - 1,
                    _ => return Val::Err("#VALUE!".to_string()),
                };
                let c = if args.len() >= 3 {
                    match first_val(2).as_num() {
                        Ok(n) if n >= 1.0 => (n.round() as usize) - 1,
                        _ => return Val::Err("#VALUE!".to_string()),
                    }
                } else {
                    0
                };
                grid.get(r)
                    .and_then(|row| row.get(c))
                    .cloned()
                    .unwrap_or(Val::Err("#REF!".to_string()))
            }
            "MATCH" => {
                if args.len() < 2 {
                    return Val::Err("#VALUE!".to_string());
                }
                let needle = first_val(0);
                let vals = match &args[1] {
                    Arg::Grid(g) => g.iter().flatten().cloned().collect::<Vec<_>>(),
                    Arg::Single(v) => vec![v.clone()],
                };
                for (i, v) in vals.iter().enumerate() {
                    if vals_equal(v, &needle) {
                        return Val::Num((i + 1) as f64);
                    }
                }
                Val::Err("#N/A".to_string())
            }
            // Logic functions
            "AND" => {
                let mut res = true;
                for v in flatten_vals(&args) {
                    if matches!(v, Val::Empty) { continue; }
                    match v.as_bool() {
                        Ok(b) => { if !b { res = false; } }
                        Err(e) => return Val::Err(e),
                    }
                }
                Val::Bool(res)
            }
            "OR" => {
                let mut res = false;
                for v in flatten_vals(&args) {
                    if matches!(v, Val::Empty) { continue; }
                    match v.as_bool() {
                        Ok(b) => { if b { res = true; } }
                        Err(e) => return Val::Err(e),
                    }
                }
                Val::Bool(res)
            }
            "NOT" => match first_val(0).as_bool() {
                Ok(b) => Val::Bool(!b),
                Err(e) => Val::Err(e),
            },
            "XOR" => {
                let mut odd = false;
                for v in flatten_vals(&args) {
                    if matches!(v, Val::Empty) { continue; }
                    match v.as_bool() {
                        Ok(b) => { if b { odd = !odd; } }
                        Err(e) => return Val::Err(e),
                    }
                }
                Val::Bool(odd)
            }
            "IFERROR" => {
                let v = first_val(0);
                if matches!(v, Val::Err(_)) {
                    first_val(1)
                } else {
                    v
                }
            }
            "IFS" => {
                let mut i = 0;
                while i + 1 < args.len() {
                    match first_val(i).as_bool() {
                        Ok(true) => return first_val(i + 1),
                        Ok(false) => i += 2,
                        Err(e) => return Val::Err(e),
                    }
                }
                Val::Err("#N/A".to_string())
            }
            "ISBLANK" => Val::Bool(matches!(first_val(0), Val::Empty)),
            "ISNUMBER" => Val::Bool(matches!(first_val(0), Val::Num(_))),
            "ISTEXT" => Val::Bool(matches!(first_val(0), Val::Text(_))),
            // Math & Rounding
            "PRODUCT" => {
                let nums: Vec<f64> = flatten_vals(&args)
                    .into_iter()
                    .filter_map(|v| if let Val::Num(n) = v { Some(n) } else { None })
                    .collect();
                if nums.is_empty() {
                    Val::Num(0.0)
                } else {
                    Val::Num(nums.into_iter().product())
                }
            }
            "SUMPRODUCT" => {
                if args.is_empty() {
                    return Val::Err("#VALUE!".to_string());
                }
                let lists: Vec<Vec<f64>> = args
                    .iter()
                    .map(|a| match a {
                        Arg::Grid(g) => g.iter().flatten().map(|v| v.as_num().unwrap_or(0.0)).collect(),
                        Arg::Single(v) => vec![v.as_num().unwrap_or(0.0)],
                    })
                    .collect();
                let len = lists.iter().map(|l| l.len()).min().unwrap_or(0);
                let mut sum = 0.0;
                for i in 0..len {
                    let mut prod = 1.0;
                    for l in &lists {
                        prod *= l[i];
                    }
                    sum += prod;
                }
                Val::Num(sum)
            }
            "ROUNDUP" => {
                let n = match first_val(0).as_num() { Ok(v) => v, Err(e) => return Val::Err(e) };
                let d = first_val(1).as_num().unwrap_or(0.0).round() as i32;
                let f = 10f64.powi(d);
                let r = if n >= 0.0 { (n * f).ceil() / f } else { (n * f).floor() / f };
                Val::Num(r)
            }
            "ROUNDDOWN" => {
                let n = match first_val(0).as_num() { Ok(v) => v, Err(e) => return Val::Err(e) };
                let d = first_val(1).as_num().unwrap_or(0.0).round() as i32;
                let f = 10f64.powi(d);
                Val::Num((n * f).trunc() / f)
            }
            "INT" => match first_val(0).as_num() {
                Ok(n) => Val::Num(n.floor()),
                Err(e) => Val::Err(e),
            },
            "MOD" => {
                let a = match first_val(0).as_num() { Ok(v) => v, Err(e) => return Val::Err(e) };
                let b = match first_val(1).as_num() { Ok(v) => v, Err(e) => return Val::Err(e) };
                if b.abs() < f64::EPSILON {
                    Val::Err("#DIV/0!".to_string())
                } else {
                    Val::Num(a - b * (a / b).floor())
                }
            }
            "SQRT" => match first_val(0).as_num() {
                Ok(n) if n < 0.0 => Val::Err("#NUM!".to_string()),
                Ok(n) => Val::Num(n.sqrt()),
                Err(e) => Val::Err(e),
            },
            "POWER" => {
                let a = match first_val(0).as_num() { Ok(v) => v, Err(e) => return Val::Err(e) };
                let b = match first_val(1).as_num() { Ok(v) => v, Err(e) => return Val::Err(e) };
                Val::Num(a.powf(b))
            }
            "PI" => Val::Num(std::f64::consts::PI),
            "SIGN" => match first_val(0).as_num() {
                Ok(n) => Val::Num(if n > 0.0 { 1.0 } else if n < 0.0 { -1.0 } else { 0.0 }),
                Err(e) => Val::Err(e),
            },
            "LOG" => {
                let n = match first_val(0).as_num() { Ok(v) => v, Err(e) => return Val::Err(e) };
                let base = if args.len() >= 2 { first_val(1).as_num().unwrap_or(10.0) } else { 10.0 };
                if n <= 0.0 || base <= 0.0 || (base - 1.0).abs() < f64::EPSILON {
                    Val::Err("#NUM!".to_string())
                } else {
                    Val::Num(n.log(base))
                }
            }
            "LN" => match first_val(0).as_num() {
                Ok(n) if n <= 0.0 => Val::Err("#NUM!".to_string()),
                Ok(n) => Val::Num(n.ln()),
                Err(e) => Val::Err(e),
            },
            "EXP" => match first_val(0).as_num() {
                Ok(n) => Val::Num(n.exp()),
                Err(e) => Val::Err(e),
            },
            "RAND" => {
                let ns = Local::now().timestamp_subsec_nanos() as f64;
                Val::Num((ns % 1_000_000.0) / 1_000_000.0)
            }
            "RANDBETWEEN" => {
                let lo = match first_val(0).as_num() { Ok(v) if v.is_finite() => v.ceil() as i64, Ok(_) => return Val::Err("#NUM!".to_string()), Err(e) => return Val::Err(e) };
                let hi = match first_val(1).as_num() { Ok(v) if v.is_finite() => v.floor() as i64, Ok(_) => return Val::Err("#NUM!".to_string()), Err(e) => return Val::Err(e) };
                if lo > hi {
                    Val::Err("#NUM!".to_string())
                } else {
                    let span = (hi as i128 - lo as i128 + 1).max(1) as u128;
                    let ns = Local::now().timestamp_subsec_nanos() as u128;
                    Val::Num((lo as i128 + (ns % span) as i128) as f64)
                }
            }
            // Statistics
            "AVERAGEIF" => {
                if args.len() < 2 {
                    return Val::Err("#VALUE!".to_string());
                }
                let range_vals = match &args[0] {
                    Arg::Grid(g) => g.iter().flatten().cloned().collect::<Vec<_>>(),
                    Arg::Single(v) => vec![v.clone()],
                };
                let criteria = first_val(1);
                let avg_vals = match args.get(2) {
                    Some(Arg::Grid(g)) => g.iter().flatten().cloned().collect::<Vec<_>>(),
                    Some(Arg::Single(v)) => vec![v.clone()],
                    None => range_vals.clone(),
                };
                let mut total = 0.0;
                let mut cnt = 0usize;
                for (i, v) in range_vals.iter().enumerate() {
                    if matches_criteria(v, &criteria) {
                        if let Some(Val::Num(n)) = avg_vals.get(i) {
                            total += n;
                            cnt += 1;
                        }
                    }
                }
                if cnt == 0 { Val::Err("#DIV/0!".to_string()) } else { Val::Num(total / cnt as f64) }
            }
            "MEDIAN" => {
                let mut nums: Vec<f64> = flatten_vals(&args)
                    .into_iter()
                    .filter_map(|v| if let Val::Num(n) = v { Some(n) } else { None })
                    .collect();
                if nums.is_empty() {
                    return Val::Err("#NUM!".to_string());
                }
                nums.sort_by(|a, b| a.partial_cmp(b).unwrap_or(std::cmp::Ordering::Equal));
                let mid = nums.len() / 2;
                if nums.len() % 2 == 1 {
                    Val::Num(nums[mid])
                } else {
                    Val::Num((nums[mid - 1] + nums[mid]) / 2.0)
                }
            }
            "COUNTBLANK" => {
                let cnt = flatten_vals(&args)
                    .into_iter()
                    .filter(|v| matches!(v, Val::Empty) || matches!(v, Val::Text(s) if s.is_empty()))
                    .count();
                Val::Num(cnt as f64)
            }
            "LARGE" => {
                let k = match first_val(1).as_num() { Ok(n) if n >= 1.0 => n.round() as usize, _ => return Val::Err("#NUM!".to_string()) };
                let mut nums: Vec<f64> = match args.first() {
                    Some(Arg::Grid(g)) => g.iter().flatten().filter_map(|v| if let Val::Num(n) = v { Some(*n) } else { None }).collect(),
                    Some(Arg::Single(Val::Num(n))) => vec![*n],
                    _ => vec![],
                };
                nums.sort_by(|a, b| b.partial_cmp(a).unwrap_or(std::cmp::Ordering::Equal));
                nums.get(k - 1).map(|n| Val::Num(*n)).unwrap_or(Val::Err("#NUM!".to_string()))
            }
            "SMALL" => {
                let k = match first_val(1).as_num() { Ok(n) if n >= 1.0 => n.round() as usize, _ => return Val::Err("#NUM!".to_string()) };
                let mut nums: Vec<f64> = match args.first() {
                    Some(Arg::Grid(g)) => g.iter().flatten().filter_map(|v| if let Val::Num(n) = v { Some(*n) } else { None }).collect(),
                    Some(Arg::Single(Val::Num(n))) => vec![*n],
                    _ => vec![],
                };
                nums.sort_by(|a, b| a.partial_cmp(b).unwrap_or(std::cmp::Ordering::Equal));
                nums.get(k - 1).map(|n| Val::Num(*n)).unwrap_or(Val::Err("#NUM!".to_string()))
            }
            "RANK" => {
                let num = match first_val(0).as_num() { Ok(n) => n, Err(e) => return Val::Err(e) };
                let asc = first_val(2).as_num().unwrap_or(0.0) != 0.0;
                let mut nums: Vec<f64> = match args.get(1) {
                    Some(Arg::Grid(g)) => g.iter().flatten().filter_map(|v| if let Val::Num(n) = v { Some(*n) } else { None }).collect(),
                    Some(Arg::Single(Val::Num(n))) => vec![*n],
                    _ => vec![],
                };
                if asc {
                    nums.sort_by(|a, b| a.partial_cmp(b).unwrap_or(std::cmp::Ordering::Equal));
                } else {
                    nums.sort_by(|a, b| b.partial_cmp(a).unwrap_or(std::cmp::Ordering::Equal));
                }
                match nums.iter().position(|x| (*x - num).abs() < 1e-9) {
                    Some(idx) => Val::Num((idx + 1) as f64),
                    None => Val::Err("#N/A".to_string()),
                }
            }
            // Text functions
            "TEXTJOIN" => {
                if args.len() < 3 {
                    return Val::Err("#VALUE!".to_string());
                }
                let delim = first_val(0).as_text();
                let ignore_empty = first_val(1).as_bool().unwrap_or(true);
                let mut parts = Vec::new();
                for v in flatten_vals(&args[2..]) {
                    let s = v.as_text();
                    if ignore_empty && s.is_empty() {
                        continue;
                    }
                    parts.push(s);
                }
                Val::Text(parts.join(&delim))
            }
            "LEFT" => {
                let s = first_val(0).as_text();
                let n = if args.len() >= 2 { first_val(1).as_num().unwrap_or(1.0).max(0.0) as usize } else { 1 };
                Val::Text(s.chars().take(n).collect())
            }
            "RIGHT" => {
                let s = first_val(0).as_text();
                let chars: Vec<char> = s.chars().collect();
                let n = if args.len() >= 2 { first_val(1).as_num().unwrap_or(1.0).max(0.0) as usize } else { 1 };
                let start = chars.len().saturating_sub(n);
                Val::Text(chars[start..].iter().collect())
            }
            "MID" => {
                let s = first_val(0).as_text();
                let start = match first_val(1).as_num() { Ok(v) if v >= 1.0 => (v.round() as usize) - 1, _ => return Val::Err("#VALUE!".to_string()) };
                let len = first_val(2).as_num().unwrap_or(0.0).max(0.0) as usize;
                Val::Text(s.chars().skip(start).take(len).collect())
            }
            "TRIM" => {
                let s = first_val(0).as_text();
                let collapsed = s.split_whitespace().collect::<Vec<_>>().join(" ");
                Val::Text(collapsed)
            }
            "PROPER" => {
                let s = first_val(0).as_text();
                let mut out = String::new();
                let mut cap_next = true;
                for ch in s.chars() {
                    if ch.is_alphabetic() {
                        if cap_next {
                            out.extend(ch.to_uppercase());
                            cap_next = false;
                        } else {
                            out.extend(ch.to_lowercase());
                        }
                    } else {
                        out.push(ch);
                        cap_next = true;
                    }
                }
                Val::Text(out)
            }
            "FIND" | "SEARCH" => {
                let needle = first_val(0).as_text();
                let hay = first_val(1).as_text();
                let start_pos = if args.len() >= 3 {
                    first_val(2).as_num().unwrap_or(1.0).max(1.0) as usize - 1
                } else {
                    0
                };
                let sub: String = hay.chars().skip(start_pos).collect();
                let char_idx_opt = if name == "SEARCH" {
                    let sub_low = sub.to_lowercase();
                    let needle_low = needle.to_lowercase();
                    sub_low.find(&needle_low).map(|b| sub_low[..b].chars().count())
                } else {
                    sub.find(&needle).map(|b| sub[..b].chars().count())
                };
                match char_idx_opt {
                    Some(char_idx) => Val::Num((start_pos + char_idx + 1) as f64),
                    None => Val::Err("#VALUE!".to_string()),
                }
            }
            "SUBSTITUTE" => {
                let text = first_val(0).as_text();
                let old_s = first_val(1).as_text();
                let new_s = first_val(2).as_text();
                Val::Text(text.replace(&old_s, &new_s))
            }
            "REPLACE" => {
                let text: Vec<char> = first_val(0).as_text().chars().collect();
                let start = match first_val(1).as_num() { Ok(v) if v >= 1.0 => (v.round() as usize) - 1, _ => return Val::Err("#VALUE!".to_string()) };
                let num_chars = first_val(2).as_num().unwrap_or(0.0).max(0.0) as usize;
                let new_text = first_val(3).as_text();
                let mut out: String = text.iter().take(start).collect();
                out.push_str(&new_text);
                out.extend(text.iter().skip(start + num_chars));
                Val::Text(out)
            }
            "REPT" => {
                let s = first_val(0).as_text();
                let times = first_val(1).as_num().unwrap_or(0.0).clamp(0.0, 1000.0) as usize;
                Val::Text(s.repeat(times))
            }
            "VALUE" => match first_val(0).as_num() {
                Ok(n) => Val::Num(n),
                Err(e) => Val::Err(e),
            },
            // Date & Time
            "NOW" => Val::Text(Local::now().format("%d/%m/%Y %H:%M").to_string()),
            "DATE" => {
                let y = match first_val(0).as_num() { Ok(v) => v.round() as i32, Err(e) => return Val::Err(e) };
                let m = match first_val(1).as_num() { Ok(v) => v.round() as i32, Err(e) => return Val::Err(e) };
                let d = match first_val(2).as_num() { Ok(v) => v.round() as i32, Err(e) => return Val::Err(e) };
                // Excel-compatible month/day overflow arithmetic
                let total_months = y * 12 + (m - 1);
                let norm_y = total_months.div_euclid(12);
                let norm_m = (total_months.rem_euclid(12) + 1) as u32;
                match NaiveDate::from_ymd_opt(norm_y, norm_m, 1)
                    .and_then(|base| base.checked_add_signed(chrono::Duration::days((d - 1) as i64)))
                {
                    Some(dt) => Val::Text(dt.format("%d/%m/%Y").to_string()),
                    None => Val::Err("#NUM!".to_string()),
                }
            }
            "TIME" => {
                let h = first_val(0).as_num().unwrap_or(0.0).round() as i64;
                let m = first_val(1).as_num().unwrap_or(0.0).round() as i64;
                let s = first_val(2).as_num().unwrap_or(0.0).round() as i64;
                let total = (h * 3600 + m * 60 + s).rem_euclid(86_400);
                Val::Text(format!("{:02}:{:02}:{:02}", total / 3600, (total % 3600) / 60, total % 60))
            }
            "YEAR" => match parse_date_arg(&first_val(0).as_text()) {
                Some(d) => Val::Num(d.year() as f64),
                None => Val::Err("#VALUE!".to_string()),
            },
            "MONTH" => match parse_date_arg(&first_val(0).as_text()) {
                Some(d) => Val::Num(d.month() as f64),
                None => Val::Err("#VALUE!".to_string()),
            },
            "DAY" => match parse_date_arg(&first_val(0).as_text()) {
                Some(d) => Val::Num(d.day() as f64),
                None => Val::Err("#VALUE!".to_string()),
            },
            "WEEKDAY" => match parse_date_arg(&first_val(0).as_text()) {
                Some(d) => Val::Num((d.weekday().num_days_from_sunday() + 1) as f64),
                None => Val::Err("#VALUE!".to_string()),
            },
            "HOUR" => {
                let h = if args.is_empty() {
                    Some(Local::now().hour())
                } else {
                    parse_time_hms(&first_val(0).as_text()).map(|(h, _, _)| h)
                };
                match h {
                    Some(v) => Val::Num(v as f64),
                    None => Val::Err("#VALUE!".to_string()),
                }
            }
            "MINUTE" => {
                let m = if args.is_empty() {
                    Some(Local::now().minute())
                } else {
                    parse_time_hms(&first_val(0).as_text()).map(|(_, m, _)| m)
                };
                match m {
                    Some(v) => Val::Num(v as f64),
                    None => Val::Err("#VALUE!".to_string()),
                }
            }
            "SECOND" => {
                let s = if args.is_empty() {
                    Some(Local::now().second())
                } else {
                    parse_time_hms(&first_val(0).as_text()).map(|(_, _, s)| s)
                };
                match s {
                    Some(v) => Val::Num(v as f64),
                    None => Val::Err("#VALUE!".to_string()),
                }
            }
            "EDATE" => {
                let d1 = match parse_date_arg(&first_val(0).as_text()) { Some(d) => d, None => return Val::Err("#VALUE!".to_string()) };
                let months = match first_val(1).as_num() { Ok(v) => v.round() as i32, Err(e) => return Val::Err(e) };
                let total_m = d1.year() * 12 + (d1.month() as i32 - 1) + months;
                let ny = total_m.div_euclid(12);
                let nm = (total_m.rem_euclid(12) + 1) as u32;
                let mut nd = d1.day();
                while nd > 28 && NaiveDate::from_ymd_opt(ny, nm, nd).is_none() { nd -= 1; }
                match NaiveDate::from_ymd_opt(ny, nm, nd) {
                    Some(dt) => Val::Text(dt.format("%d/%m/%Y").to_string()),
                    None => Val::Err("#NUM!".to_string()),
                }
            }
            "EOMONTH" => {
                let d1 = match parse_date_arg(&first_val(0).as_text()) { Some(d) => d, None => return Val::Err("#VALUE!".to_string()) };
                let months = match first_val(1).as_num() { Ok(v) => v.round() as i32, Err(e) => return Val::Err(e) };
                let total_m = d1.year() * 12 + (d1.month() as i32 - 1) + months + 1;
                let ny = total_m.div_euclid(12);
                let nm = (total_m.rem_euclid(12) + 1) as u32;
                match NaiveDate::from_ymd_opt(ny, nm, 1).and_then(|d| d.pred_opt()) {
                    Some(dt) => Val::Text(dt.format("%d/%m/%Y").to_string()),
                    None => Val::Err("#NUM!".to_string()),
                }
            }
            "DATEDIF" => {
                let d1 = match parse_date_arg(&first_val(0).as_text()) { Some(d) => d, None => return Val::Err("#VALUE!".to_string()) };
                let d2 = match parse_date_arg(&first_val(1).as_text()) { Some(d) => d, None => return Val::Err("#VALUE!".to_string()) };
                if d1 > d2 {
                    return Val::Err("#NUM!".to_string());
                }
                let unit = first_val(2).as_text().trim().to_uppercase();
                let days = (d2 - d1).num_days();
                match unit.as_str() {
                    "D" => Val::Num(days as f64),
                    "M" => {
                        let mut months = (d2.year() - d1.year()) * 12 + (d2.month() as i32 - d1.month() as i32);
                        if d2.day() < d1.day() {
                            months -= 1;
                        }
                        Val::Num(months.max(0) as f64)
                    }
                    "Y" => {
                        let mut years = d2.year() - d1.year();
                        if (d2.month(), d2.day()) < (d1.month(), d1.day()) {
                            years -= 1;
                        }
                        Val::Num(years.max(0) as f64)
                    }
                    _ => Val::Err("#NUM!".to_string()),
                }
            }
            // Financial
            "PMT" => {
                let rate = match first_val(0).as_num() { Ok(v) => v, Err(e) => return Val::Err(e) };
                let nper = match first_val(1).as_num() { Ok(v) => v, Err(e) => return Val::Err(e) };
                let pv = match first_val(2).as_num() { Ok(v) => v, Err(e) => return Val::Err(e) };
                if nper.abs() < f64::EPSILON {
                    Val::Err("#DIV/0!".to_string())
                } else if rate.abs() < 1e-12 {
                    Val::Num(-pv / nper)
                } else {
                    let pow = (1.0 + rate).powf(nper);
                    Val::Num(-pv * (rate * pow) / (pow - 1.0))
                }
            }
            "FV" => {
                let rate = match first_val(0).as_num() { Ok(v) => v, Err(e) => return Val::Err(e) };
                let nper = match first_val(1).as_num() { Ok(v) => v, Err(e) => return Val::Err(e) };
                let pmt = match first_val(2).as_num() { Ok(v) => v, Err(e) => return Val::Err(e) };
                let pv = first_val(3).as_num().unwrap_or(0.0);
                if rate.abs() < 1e-12 {
                    Val::Num(-(pv + pmt * nper))
                } else {
                    let pow = (1.0 + rate).powf(nper);
                    Val::Num(-(pv * pow + pmt * (pow - 1.0) / rate))
                }
            }
            "PV" => {
                let rate = match first_val(0).as_num() { Ok(v) => v, Err(e) => return Val::Err(e) };
                let nper = match first_val(1).as_num() { Ok(v) => v, Err(e) => return Val::Err(e) };
                let pmt = match first_val(2).as_num() { Ok(v) => v, Err(e) => return Val::Err(e) };
                let fv = first_val(3).as_num().unwrap_or(0.0);
                if rate.abs() < 1e-12 {
                    Val::Num(-(fv + pmt * nper))
                } else {
                    let pow = (1.0 + rate).powf(nper);
                    Val::Num(-(fv / pow + pmt * (1.0 - 1.0 / pow) / rate))
                }
            }
            _ => Val::Err("#NAME?".to_string()),
        }
    }
}

pub fn parse_date_strict(s: &str) -> Option<NaiveDate> {
    let t = s.trim();
    if t.is_empty() {
        return None;
    }
    if let Ok(serial) = t.replace(',', "").parse::<f64>() {
        if serial >= 1.0 && serial <= 2_958_465.0 {
            if let Some((d, _, _, _)) = excel_serial_to_date_hms(serial) {
                return Some(d);
            }
        }
        return None;
    }
    let date_part = t.split(|c| c == ' ' || c == 'T').next().unwrap_or(t).trim();
    // 4-digit year formats (Vietnamese dd/mm/yyyy prioritized, plus ISO and dot/dash variants)
    for fmt in [
        "%d/%m/%Y",
        "%d-%m-%Y",
        "%d.%m.%Y",
        "%Y-%m-%d",
        "%Y/%m/%d",
        "%Y.%m.%d",
        "%m/%d/%Y",
        "%m-%d-%Y",
    ] {
        if let Ok(d) = NaiveDate::parse_from_str(date_part, fmt) {
            if d.year() >= 1900 && d.year() <= 2999 {
                return Some(d);
            }
        }
    }
    // 2-digit year formats (e.g. 18/12/26, 5-12-26, 18.12.26)
    for sep in ['/', '-', '.'] {
        let parts: Vec<&str> = date_part.split(sep).collect();
        if parts.len() == 3 && parts[2].len() == 2 && parts.iter().all(|p| !p.is_empty() && p.chars().all(|c| c.is_ascii_digit())) {
            if let (Ok(a), Ok(b), Ok(yy)) = (parts[0].parse::<u32>(), parts[1].parse::<u32>(), parts[2].parse::<i32>()) {
                let year = if yy <= 69 { 2000 + yy } else { 1900 + yy };
                if let Some(d) = NaiveDate::from_ymd_opt(year, b, a) {
                    return Some(d);
                }
                if let Some(d) = NaiveDate::from_ymd_opt(year, a, b) {
                    return Some(d);
                }
            }
        }
        // Short day/month without year (e.g. 18/12 or 5-12) -> current year
        if parts.len() == 2 && parts.iter().all(|p| !p.is_empty() && p.len() <= 2 && p.chars().all(|c| c.is_ascii_digit())) {
            if let (Ok(day), Ok(month)) = (parts[0].parse::<u32>(), parts[1].parse::<u32>()) {
                let year = Local::now().year();
                if let Some(d) = NaiveDate::from_ymd_opt(year, month, day) {
                    return Some(d);
                }
            }
        }
    }
    None
}

fn parse_date_arg(s: &str) -> Option<NaiveDate> {
    let t = s.trim();
    if t.is_empty() {
        return Some(Local::now().date_naive());
    }
    parse_date_strict(t)
}

fn vals_equal(a: &Val, b: &Val) -> bool {
    match (a, b) {
        (Val::Num(x), Val::Num(y)) => (x - y).abs() < 1e-9,
        _ => a.as_text().eq_ignore_ascii_case(&b.as_text()),
    }
}

fn matches_criteria(val: &Val, criteria: &Val) -> bool {
    let crit_str = criteria.as_text();
    let trimmed = crit_str.trim();
    if let Some(rest) = trimmed.strip_prefix(">=") {
        if let (Ok(v), Ok(c)) = (val.as_num(), rest.trim().parse::<f64>()) {
            return v >= c;
        }
    } else if let Some(rest) = trimmed.strip_prefix("<=") {
        if let (Ok(v), Ok(c)) = (val.as_num(), rest.trim().parse::<f64>()) {
            return v <= c;
        }
    } else if let Some(rest) = trimmed.strip_prefix("<>") {
        return !val.as_text().eq_ignore_ascii_case(rest.trim());
    } else if let Some(rest) = trimmed.strip_prefix('>') {
        if let (Ok(v), Ok(c)) = (val.as_num(), rest.trim().parse::<f64>()) {
            return v > c;
        }
    } else if let Some(rest) = trimmed.strip_prefix('<') {
        if let (Ok(v), Ok(c)) = (val.as_num(), rest.trim().parse::<f64>()) {
            return v < c;
        }
    }
    vals_equal(val, criteria)
}

fn compare_vals(a: &Val, b: &Val, op: &Tok) -> Val {
    if let Val::Err(e) = a {
        return Val::Err(e.clone());
    }
    if let Val::Err(e) = b {
        return Val::Err(e.clone());
    }
    let res = match (a.as_num(), b.as_num()) {
        (Ok(x), Ok(y)) => match op {
            Tok::Eq => (x - y).abs() < 1e-9,
            Tok::Neq => (x - y).abs() >= 1e-9,
            Tok::Lt => x < y,
            Tok::Lte => x <= y,
            Tok::Gt => x > y,
            Tok::Gte => x >= y,
            _ => false,
        },
        _ => {
            if let (Some(d1), Some(d2)) = (parse_date_strict(&a.as_text()), parse_date_strict(&b.as_text())) {
                match op {
                    Tok::Eq => d1 == d2,
                    Tok::Neq => d1 != d2,
                    Tok::Lt => d1 < d2,
                    Tok::Lte => d1 <= d2,
                    Tok::Gt => d1 > d2,
                    Tok::Gte => d1 >= d2,
                    _ => false,
                }
            } else {
                let x = a.as_text().to_lowercase();
                let y = b.as_text().to_lowercase();
                match op {
                    Tok::Eq => x == y,
                    Tok::Neq => x != y,
                    Tok::Lt => x < y,
                    Tok::Lte => x <= y,
                    Tok::Gt => x > y,
                    Tok::Gte => x >= y,
                    _ => false,
                }
            }
        }
    };
    Val::Bool(res)
}

pub fn recalculate_sheet(sheet: &mut SheetData) {
    let keys: Vec<String> = sheet.cells.keys().cloned().collect();
    let mut cache: HashMap<String, Val> = HashMap::new();
    let mut visiting: HashSet<String> = HashSet::new();

    {
        let mut eval = Evaluator {
            sheet,
            all_sheets: None,
            cache: &mut cache,
            visiting: &mut visiting,
            current_key: String::new(),
        };
        for key in &keys {
            eval.eval_cell(key);
        }
    }

    let sheet_up = sheet.name.to_uppercase();
    for key in keys {
        if let Some(cell) = sheet.cells.get_mut(&key) {
            let ck = format!("{}!{}", sheet_up, key.to_uppercase());
            if let Some(val) = cache.get(&ck) {
                cell.display = format_val_with_style(val, &cell.style);
            }
        }
    }
}

pub fn recalculate_workbook(wb: &mut WorkbookData) {
    let snapshot: Vec<SheetData> = wb.sheets.clone();
    for sheet in wb.sheets.iter_mut() {
        let keys: Vec<String> = sheet.cells.keys().cloned().collect();
        let mut cache: HashMap<String, Val> = HashMap::new();
        let mut visiting: HashSet<String> = HashSet::new();
        {
            let mut eval = Evaluator {
                sheet,
                all_sheets: Some(&snapshot),
                cache: &mut cache,
                visiting: &mut visiting,
                current_key: String::new(),
            };
            for key in &keys {
                eval.eval_cell(key);
            }
        }
        let sheet_up = sheet.name.to_uppercase();
        for key in keys {
            if let Some(cell) = sheet.cells.get_mut(&key) {
                let ck = format!("{}!{}", sheet_up, key.to_uppercase());
                if let Some(val) = cache.get(&ck) {
                    cell.display = format_val_with_style(val, &cell.style);
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::core::sheet::model::CellData;

    fn cell(raw: &str) -> CellData {
        CellData {
            raw: raw.to_string(),
            display: String::new(),
            style: CellStyle::default(),
        }
    }

    #[test]
    fn test_formula_sum_avg_if_vlookup_sumif() {
        let mut s = SheetData::new("Sheet1");
        s.cells.insert("A1".into(), cell("Áo"));
        s.cells.insert("B1".into(), cell("100000"));
        s.cells.insert("A2".into(), cell("Quần"));
        s.cells.insert("B2".into(), cell("250000"));
        s.cells.insert("A3".into(), cell("Áo"));
        s.cells.insert("B3".into(), cell("150000"));

        s.cells.insert("C1".into(), cell("=SUM(B1:B3)"));
        s.cells.insert("C2".into(), cell("=AVERAGE(B1:B3)"));
        s.cells.insert("C3".into(), cell("=IF(C1>400000, \"Đạt\", \"Chưa\")"));
        s.cells.insert("C4".into(), cell("=SUMIF(A1:A3, \"Áo\", B1:B3)"));
        s.cells.insert("C5".into(), cell("=VLOOKUP(\"Quần\", A1:B3, 2)"));
        s.cells.insert("C6".into(), cell("=B1*10%"));

        recalculate_sheet(&mut s);

        assert_eq!(s.cells["C1"].display, "500000");
        assert_eq!(s.cells["C2"].display, "166666.666667");
        assert_eq!(s.cells["C3"].display, "Đạt");
        assert_eq!(s.cells["C4"].display, "250000");
        assert_eq!(s.cells["C5"].display, "250000");
        assert_eq!(s.cells["C6"].display, "10000");
    }

    #[test]
    fn test_formula_cycle_and_div_zero() {
        let mut s = SheetData::new("Sheet1");
        s.cells.insert("A1".into(), cell("=B1+1"));
        s.cells.insert("B1".into(), cell("=A1+1"));
        s.cells.insert("C1".into(), cell("=10/0"));

        recalculate_sheet(&mut s);
        assert_eq!(s.cells["A1"].display, "#CYCLE!");
        assert_eq!(s.cells["C1"].display, "#DIV/0!");
    }

    #[test]
    fn test_extended_excel_functions() {
        let mut s = SheetData::new("Sheet1");
        s.cells.insert("A1".into(), cell("  nguyễn   văn a "));
        s.cells.insert("B1".into(), cell("10"));
        s.cells.insert("B2".into(), cell("20"));
        s.cells.insert("B3".into(), cell("30"));
        s.cells.insert("C1".into(), cell("2"));
        s.cells.insert("C2".into(), cell("3"));
        s.cells.insert("C3".into(), cell("4"));

        s.cells.insert("D1".into(), cell("=PROPER(TRIM(A1))"));
        s.cells.insert("D2".into(), cell("=SUMPRODUCT(B1:B3, C1:C3)"));
        s.cells.insert("D3".into(), cell("=MEDIAN(B1:B3)"));
        s.cells.insert("D4".into(), cell("=IFERROR(10/0, 99)"));
        s.cells.insert("D5".into(), cell("=XLOOKUP(20, B1:B3, C1:C3)"));
        s.cells.insert("D6".into(), cell("=INDEX(C1:C3, MATCH(30, B1:B3))"));
        s.cells.insert("D7".into(), cell("=TEXTJOIN(\"-\", TRUE, \"VN\", \"2026\")"));
        s.cells.insert("D8".into(), cell("=DATEDIF(\"01/12/2026\", \"17/12/2026\", \"D\")"));
        s.cells.insert("D9".into(), cell("=AND(B1<B2, B2<B3)"));
        s.cells.insert("D10".into(), cell("=ROUND(PMT(0.01, 12, -12000000), 0)"));

        recalculate_sheet(&mut s);

        assert_eq!(s.cells["D1"].display, "Nguyễn Văn A");
        assert_eq!(s.cells["D2"].display, "200");
        assert_eq!(s.cells["D3"].display, "20");
        assert_eq!(s.cells["D4"].display, "99");
        assert_eq!(s.cells["D5"].display, "3");
        assert_eq!(s.cells["D6"].display, "4");
        assert_eq!(s.cells["D7"].display, "VN-2026");
        assert_eq!(s.cells["D8"].display, "16");
        assert_eq!(s.cells["D9"].display, "TRUE");
        assert_eq!(s.cells["D10"].display, "1066185");
    }

    #[test]
    fn test_cross_sheet_formula() {
        let mut s1 = SheetData::new("Thang1");
        s1.cells.insert("A1".into(), cell("100"));
        s1.cells.insert("A2".into(), cell("250"));
        let mut s2 = SheetData::new("TongHop");
        s2.cells.insert("B1".into(), cell("=SUM(Thang1!A1:A2)+Thang1!A1"));
        let mut wb = WorkbookData {
            path: None,
            title: "Test".into(),
            format: "rosheet".into(),
            sheets: vec![s1, s2],
        };
        recalculate_workbook(&mut wb);
        assert_eq!(wb.sheets[1].cells["B1"].display, "450");
    }
}
