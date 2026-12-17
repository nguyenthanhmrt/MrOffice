use crate::core::model::{make_cell_key, parse_cell_key, CellStyle, SheetData};
use chrono::Local;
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

pub fn format_val_with_style(val: &Val, style: &CellStyle) -> String {
    match val {
        Val::Num(n) => match style.num_format.as_deref() {
            Some("currency_vnd") => format!("{} ₫", format_with_thousands(*n, 0, '.', ',')),
            Some("percent") => format!("{}%", format_plain_num(*n * 100.0)),
            Some("number") => format_with_thousands(*n, 2, ',', '.'),
            _ => format_plain_num(*n),
        },
        _ => val.as_text(),
    }
}

#[derive(Debug, Clone, PartialEq)]
enum Tok {
    Num(f64),
    Str(String),
    Ident(String),
    Cell(String),
    Range(String, String),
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
        if c.is_ascii_alphabetic() || c == '$' || c == '_' {
            let start = i;
            while i < chars.len()
                && (chars[i].is_ascii_alphanumeric() || chars[i] == '$' || chars[i] == '_')
            {
                i += 1;
            }
            let first: String = chars[start..i].iter().collect();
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
    cache: &'a mut HashMap<String, Val>,
    visiting: &'a mut HashSet<String>,
}

impl<'a> Evaluator<'a> {
    fn eval_cell(&mut self, key: &str) -> Val {
        let up = key.to_uppercase();
        if let Some(v) = self.cache.get(&up) {
            return v.clone();
        }
        if !self.visiting.insert(up.clone()) {
            return Val::Err("#CYCLE!".to_string());
        }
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
                } else if let Ok(n) = raw.replace(',', "").parse::<f64>() {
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
        self.visiting.remove(&up);
        self.cache.insert(up, val.clone());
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
                        (Err(e), _) | (_, Err(e)) => Val::Err(e),
                    };
                }
                Tok::Minus => {
                    *pos += 1;
                    let right = self.parse_mul_div(toks, pos);
                    left = match (left.as_num(), right.as_num()) {
                        (Ok(a), Ok(b)) => Val::Num(a - b),
                        (Err(e), _) | (_, Err(e)) => Val::Err(e),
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
                    .filter(|v| !matches!(v, Val::Empty))
                    .count();
                Val::Num(cnt as f64)
            }
            "MIN" => {
                let nums: Vec<f64> = flatten_vals(&args)
                    .into_iter()
                    .filter_map(|v| if let Val::Num(n) = v { Some(n) } else { None })
                    .collect();
                Val::Num(nums.into_iter().fold(f64::INFINITY, f64::min).min(f64::MAX))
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
            _ => Val::Err("#NAME?".to_string()),
        }
    }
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
            cache: &mut cache,
            visiting: &mut visiting,
        };
        for key in &keys {
            eval.eval_cell(key);
        }
    }

    for key in keys {
        if let Some(cell) = sheet.cells.get_mut(&key) {
            if let Some(val) = cache.get(&key.to_uppercase()) {
                cell.display = format_val_with_style(val, &cell.style);
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::core::model::CellData;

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
}
