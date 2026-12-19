use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SlideElement {
    pub id: String,
    #[serde(rename = "type")]
    pub kind: String, // "text" | "shape" | "image" | "stat"
    pub x: f64,       // percentage 0..100
    pub y: f64,       // percentage 0..100
    pub w: f64,       // percentage 0..100
    pub h: f64,       // percentage 0..100
    #[serde(default)]
    pub text: String,
    #[serde(default)]
    pub src: Option<String>,
    #[serde(default)]
    pub shape: Option<String>, // "rect" | "rounded" | "circle" | "pill" | "line"
    #[serde(default = "default_font_size")]
    pub font_size: f64,
    #[serde(default)]
    pub bold: bool,
    #[serde(default)]
    pub italic: bool,
    #[serde(default)]
    pub underline: bool,
    #[serde(default = "default_align")]
    pub align: String, // "left" | "center" | "right"
    #[serde(default = "default_color")]
    pub color: String,
    #[serde(default)]
    pub bg: Option<String>,
    #[serde(default)]
    pub border_color: Option<String>,
    #[serde(default)]
    pub border_radius: Option<f64>,
    #[serde(default)]
    pub opacity: Option<f64>,
    #[serde(default)]
    pub rotation: Option<f64>,
    #[serde(default)]
    pub shadow: Option<bool>,
    #[serde(default)]
    pub locked: Option<bool>,
    #[serde(default = "default_anim")]
    pub animation: String, // "none" | "fadeIn" | "flyLeft" | "flyRight" | "flyUp" | "zoomPop" | "bounce" | "rotateIn" | "pulse"
    #[serde(default)]
    pub anim_delay: f64, // seconds
    #[serde(default = "default_anim_dur")]
    pub anim_duration: f64, // seconds
}

fn default_font_size() -> f64 {
    24.0
}
fn default_align() -> String {
    "left".to_string()
}
fn default_color() -> String {
    "#111827".to_string()
}
fn default_anim() -> String {
    "none".to_string()
}
fn default_anim_dur() -> f64 {
    0.55
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SlideData {
    pub id: String,
    #[serde(default = "default_bg")]
    pub background: String, // solid hex or CSS gradient
    #[serde(default = "default_transition")]
    pub transition: String, // "none" | "fade" | "slideLeft" | "slideRight" | "slideUp" | "zoomIn" | "zoomOut" | "flip" | "blur"
    #[serde(default = "default_trans_dur")]
    pub transition_duration: f64,
    #[serde(default)]
    pub notes: String,
    #[serde(default)]
    pub elements: Vec<SlideElement>,
}

fn default_bg() -> String {
    "#ffffff".to_string()
}
fn default_transition() -> String {
    "fade".to_string()
}
fn default_trans_dur() -> f64 {
    0.45
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DeckData {
    #[serde(default)]
    pub path: Option<String>,
    pub title: String,
    #[serde(default = "default_format")]
    pub format: String,
    #[serde(default)]
    pub slides: Vec<SlideData>,
}

fn default_format() -> String {
    "roslide".to_string()
}
