use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
pub struct CellStyle {
    #[serde(default)]
    pub bold: bool,
    #[serde(default)]
    pub italic: bool,
    #[serde(default)]
    pub underline: bool,
    #[serde(default)]
    pub wrap_text: bool,
    #[serde(default)]
    pub font_size: Option<u32>,
    #[serde(default)]
    pub border: Option<String>, // "all" | "outer" | "bottom" | "bottom_double" | "none"
    #[serde(default)]
    pub decimals: Option<u8>,
    #[serde(default)]
    pub align: Option<String>, // "left" | "center" | "right"
    #[serde(default)]
    pub bg: Option<String>, // "#RRGGBB"
    #[serde(default)]
    pub color: Option<String>, // "#RRGGBB"
    #[serde(default)]
    pub num_format: Option<String>, // "general" | "currency_vnd" | "accounting_vnd" | "currency_usd" | "integer" | "percent" | "number" | "date_vn" | "datetime_vn" | "time_vn"
}

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
pub struct CellData {
    pub raw: String,
    #[serde(default)]
    pub display: String,
    #[serde(default)]
    pub style: CellStyle,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct SheetData {
    pub name: String,
    pub rows: usize,
    pub cols: usize,
    pub cells: HashMap<String, CellData>, // key: "A1", "B2"
    #[serde(default)]
    pub col_widths: HashMap<usize, u32>,
    #[serde(default)]
    pub row_heights: HashMap<usize, u32>,
    #[serde(default)]
    pub freeze_header: bool,
    #[serde(default)]
    pub freeze_col: bool,
    #[serde(default)]
    pub merges: Vec<String>, // e.g. ["A1:D1", "B2:B4"]
}

impl SheetData {
    pub fn new(name: &str) -> Self {
        Self {
            name: name.to_string(),
            rows: 50,
            cols: 20,
            cells: HashMap::new(),
            col_widths: HashMap::new(),
            row_heights: HashMap::new(),
            freeze_header: true,
            freeze_col: false,
            merges: Vec::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct WorkbookData {
    pub path: Option<String>,
    pub title: String,
    pub format: String,
    pub sheets: Vec<SheetData>,
}

pub fn col_index_to_letters(mut col: usize) -> String {
    let mut s = String::new();
    loop {
        let rem = col % 26;
        s.insert(0, (b'A' + rem as u8) as char);
        if col < 26 {
            break;
        }
        col = col / 26 - 1;
    }
    s
}

pub fn letters_to_col_index(letters: &str) -> Option<usize> {
    if letters.is_empty() {
        return None;
    }
    let mut col = 0usize;
    for ch in letters.chars() {
        if !ch.is_ascii_alphabetic() {
            return None;
        }
        col = col * 26 + ((ch.to_ascii_uppercase() as u8 - b'A') as usize + 1);
    }
    Some(col - 1)
}

pub fn make_cell_key(row: usize, col: usize) -> String {
    format!("{}{}", col_index_to_letters(col), row + 1)
}

pub fn parse_cell_key(key: &str) -> Option<(usize, usize)> {
    let clean = key.replace('$', "");
    let split = clean.find(|c: char| c.is_ascii_digit())?;
    let col_part = &clean[..split];
    let row_part = &clean[split..];
    let col = letters_to_col_index(col_part)?;
    let row_1based: usize = row_part.parse().ok()?;
    if row_1based == 0 {
        return None;
    }
    Some((row_1based - 1, col))
}
