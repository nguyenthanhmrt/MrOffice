import { nextId, SlideData, SlideElement } from "./slideApi";

function mkEl(partial: Partial<SlideElement> & Pick<SlideElement, "type" | "x" | "y" | "w" | "h" | "text">): SlideElement {
  return {
    id: nextId("el"),
    src: null,
    shape: "rounded",
    font_size: 20,
    bold: false,
    italic: false,
    underline: false,
    align: "left",
    color: "#0f172a",
    bg: null,
    border_color: null,
    border_radius: 10,
    opacity: 1,
    rotation: 0,
    shadow: false,
    locked: false,
    animation: "fadeIn",
    anim_delay: 0.05,
    anim_duration: 0.45,
    ...partial,
  };
}

export interface SlideLayoutDef {
  id: string;
  nameVi: string;
  nameEn: string;
  build: (lang: "vi" | "en") => SlideData;
}

export const SLIDE_LAYOUTS: SlideLayoutDef[] = [
  {
    id: "cover",
    nameVi: "Trang bìa",
    nameEn: "Cover Slide",
    build: (lang) => ({
      id: nextId("s"),
      background: "linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)",
      transition: "fade",
      transition_duration: 0.45,
      notes: "",
      elements: [
        mkEl({ type: "shape", x: 7, y: 18, w: 12, h: 1.5, text: "", bg: "#38bdf8", border_radius: 99, animation: "flyLeft" }),
        mkEl({ type: "text", x: 7, y: 24, w: 86, h: 24, text: lang === "en" ? "PRESENTATION TITLE" : "TIÊU ĐỀ BÀI TRÌNH CHIẾU", font_size: 42, bold: true, color: "#ffffff", animation: "flyUp" }),
        mkEl({ type: "text", x: 7, y: 50, w: 78, h: 14, text: lang === "en" ? "Subtitle • Presenter Name • Date 2026" : "Phụ đề ngắn gọn • Người trình bày • Năm 2026", font_size: 20, color: "#cbd5e1", animation: "flyUp", anim_delay: 0.16 }),
      ],
    }),
  },
  {
    id: "title_body",
    nameVi: "Tiêu đề + Nội dung",
    nameEn: "Title & Content",
    build: (lang) => ({
      id: nextId("s"),
      background: "#ffffff",
      transition: "slideLeft",
      transition_duration: 0.45,
      notes: "",
      elements: [
        mkEl({ type: "text", x: 6, y: 8, w: 88, h: 14, text: lang === "en" ? "Slide Title" : "Tiêu đề nội dung chính", font_size: 32, bold: true, color: "#0f172a", animation: "flyLeft" }),
        mkEl({ type: "shape", x: 6, y: 22, w: 16, h: 1, text: "", bg: "#2563eb", border_radius: 99 }),
        mkEl({ type: "text", x: 6, y: 27, w: 88, h: 60, text: lang === "en" ? "• Key point 1\n• Key point 2\n• Key point 3" : "• Luận điểm trọng tâm thứ nhất\n• Luận điểm trọng tâm thứ hai\n• Ví dụ minh họa & kết luận", font_size: 21, color: "#334155", animation: "flyUp", anim_delay: 0.14 }),
      ],
    }),
  },
  {
    id: "two_col",
    nameVi: "So sánh 2 cột",
    nameEn: "Two Columns",
    build: (lang) => ({
      id: nextId("s"),
      background: "#f8fafc",
      transition: "slideLeft",
      transition_duration: 0.45,
      notes: "",
      elements: [
        mkEl({ type: "text", x: 6, y: 7, w: 88, h: 12, text: lang === "en" ? "Two-Column Comparison" : "So sánh hai phương án / Nội dung", font_size: 30, bold: true, color: "#0f172a" }),
        mkEl({ type: "shape", x: 6, y: 23, w: 42, h: 66, text: lang === "en" ? "COLUMN A\n\n• Point 1\n• Point 2\n• Point 3" : "NHÓM A / ƯU ĐIỂM\n\n• Nội dung nổi bật 1\n• Nội dung nổi bật 2\n• Nội dung nổi bật 3", font_size: 19, color: "#1e3a8a", bg: "#dbeafe", border_color: "#93c5fd", border_radius: 14, shadow: true, animation: "flyLeft" }),
        mkEl({ type: "shape", x: 52, y: 23, w: 42, h: 66, text: lang === "en" ? "COLUMN B\n\n• Point 1\n• Point 2\n• Point 3" : "NHÓM B / GIẢI PHÁP\n\n• Nội dung đối chiếu 1\n• Nội dung đối chiếu 2\n• Nội dung đối chiếu 3", font_size: 19, color: "#065f46", bg: "#d1fae5", border_color: "#6ee7b7", border_radius: 14, shadow: true, animation: "flyRight", anim_delay: 0.12 }),
      ],
    }),
  },
  {
    id: "image_caption",
    nameVi: "Ảnh + Chú thích",
    nameEn: "Visual & Caption",
    build: (lang) => ({
      id: nextId("s"),
      background: "#ffffff",
      transition: "fade",
      transition_duration: 0.45,
      notes: "",
      elements: [
        mkEl({ type: "shape", x: 6, y: 12, w: 46, h: 76, text: lang === "en" ? "🖼️ Image Placeholder\n(Click 'Image' to insert)" : "🖼️ Khung Hình Ảnh Minh Họa\n(Bấm nút 'Ảnh' để chèn hình)", font_size: 18, align: "center", color: "#475569", bg: "#f1f5f9", border_color: "#cbd5e1", border_radius: 16, shadow: true }),
        mkEl({ type: "text", x: 56, y: 16, w: 38, h: 16, text: lang === "en" ? "Visual Highlight" : "Tiêu đề minh họa", font_size: 30, bold: true, color: "#0f172a" }),
        mkEl({ type: "text", x: 56, y: 36, w: 38, h: 48, text: lang === "en" ? "Describe the visual, key takeaways, or classroom explanation here." : "Mô tả chi tiết hình ảnh, biểu đồ hoặc lời giảng ngắn gọn giúp người xem nắm bắt ý chính ngay lập tức.", font_size: 19, color: "#334155" }),
      ],
    }),
  },
  {
    id: "three_kpi",
    nameVi: "3 Thẻ KPI / Điểm nhấn",
    nameEn: "3 KPI Cards",
    build: (lang) => ({
      id: nextId("s"),
      background: "#f8fafc",
      transition: "zoomIn",
      transition_duration: 0.45,
      notes: "",
      elements: [
        mkEl({ type: "text", x: 6, y: 8, w: 88, h: 12, text: lang === "en" ? "Key Metrics & Highlights" : "3 Chỉ số & Điểm nhấn Nổi bật", font_size: 30, bold: true, align: "center", color: "#0f172a" }),
        mkEl({ type: "stat", x: 6, y: 28, w: 27, h: 52, text: "98.5%\n\n" + (lang === "en" ? "Completion Rate" : "Tỷ lệ hoàn thành"), font_size: 26, bold: true, align: "center", color: "#1d4ed8", bg: "#ffffff", border_color: "#bfdbfe", border_radius: 16, shadow: true, animation: "zoomPop" }),
        mkEl({ type: "stat", x: 36.5, y: 28, w: 27, h: 52, text: "3.4x\n\n" + (lang === "en" ? "Efficiency Gain" : "Tăng hiệu suất"), font_size: 26, bold: true, align: "center", color: "#047857", bg: "#ffffff", border_color: "#a7f3d0", border_radius: 16, shadow: true, animation: "zoomPop", anim_delay: 0.12 }),
        mkEl({ type: "stat", x: 67, y: 28, w: 27, h: 52, text: "120+\n\n" + (lang === "en" ? "Active Projects" : "Học viên / Dự án"), font_size: 26, bold: true, align: "center", color: "#c2410c", bg: "#ffffff", border_color: "#fed7aa", border_radius: 16, shadow: true, animation: "zoomPop", anim_delay: 0.24 }),
      ],
    }),
  },
  {
    id: "quote",
    nameVi: "Trích dẫn lớn",
    nameEn: "Big Quote",
    build: (lang) => ({
      id: nextId("s"),
      background: "linear-gradient(135deg, #1e293b 0%, #0f172a 100%)",
      transition: "fade",
      transition_duration: 0.5,
      notes: "",
      elements: [
        mkEl({ type: "text", x: 10, y: 22, w: 80, h: 42, text: lang === "en" ? "“Good design is as little design as possible — clarity makes ideas unforgettable.”" : "“Thiết kế tốt không chỉ để đẹp, mà để người nghe hiểu sâu và nhớ lâu ngay từ cái nhìn đầu tiên.”", font_size: 32, italic: true, align: "center", color: "#f8fafc", animation: "fadeIn" }),
        mkEl({ type: "text", x: 20, y: 68, w: 60, h: 10, text: lang === "en" ? "— Key Takeaway" : "— Thông điệp cốt lõi", font_size: 18, bold: true, align: "center", color: "#38bdf8", animation: "flyUp", anim_delay: 0.2 }),
      ],
    }),
  },
  {
    id: "blank",
    nameVi: "Slide trắng",
    nameEn: "Blank Slide",
    build: () => ({
      id: nextId("s"),
      background: "#ffffff",
      transition: "fade",
      transition_duration: 0.4,
      notes: "",
      elements: [],
    }),
  },
];

export interface DesignThemeDef {
  id: string;
  nameVi: string;
  nameEn: string;
  swatch: string;
  coverBg: string;
  slideBg: string;
  titleColor: string;
  bodyColor: string;
  accentBg: string;
  accentText: string;
}

export const DESIGN_THEMES: DesignThemeDef[] = [
  { id: "corp_blue", nameVi: "Doanh nghiệp Xanh", nameEn: "Corporate Blue", swatch: "#1e3a8a", coverBg: "linear-gradient(135deg,#0f172a 0%,#1e3a8a 100%)", slideBg: "#f8fafc", titleColor: "#0f172a", bodyColor: "#334155", accentBg: "#dbeafe", accentText: "#1e3a8a" },
  { id: "edu_bright", nameVi: "Giáo dục Tươi sáng", nameEn: "Bright Education", swatch: "#0284c7", coverBg: "linear-gradient(135deg,#0369a1 0%,#0ea5e9 100%)", slideBg: "#f0f9ff", titleColor: "#0c4a6e", bodyColor: "#334155", accentBg: "#e0f2fe", accentText: "#0369a1" },
  { id: "minimal_light", nameVi: "Tối giản Sáng", nameEn: "Clean Minimal", swatch: "#18181b", coverBg: "linear-gradient(135deg,#18181b 0%,#3f3f46 100%)", slideBg: "#ffffff", titleColor: "#18181b", bodyColor: "#52525b", accentBg: "#f4f4f5", accentText: "#18181b" },
  { id: "dark_luxe", nameVi: "Tối Sang trọng", nameEn: "Dark Luxe", swatch: "#7c3aed", coverBg: "linear-gradient(135deg,#1e1b4b 0%,#4c1d95 100%)", slideBg: "#0f172a", titleColor: "#f8fafc", bodyColor: "#cbd5e1", accentBg: "#1e293b", accentText: "#a78bfa" },
  { id: "academic_warm", nameVi: "Ấm áp Học thuật", nameEn: "Warm Academic", swatch: "#b45309", coverBg: "linear-gradient(135deg,#78350f 0%,#d97706 100%)", slideBg: "#fffbeb", titleColor: "#451a03", bodyColor: "#57534e", accentBg: "#fef3c7", accentText: "#92400e" },
  { id: "modern_green", nameVi: "Xanh Lá Hiện Đại", nameEn: "Modern Emerald", swatch: "#059669", coverBg: "linear-gradient(135deg,#064e3b 0%,#10b981 100%)", slideBg: "#f0fdf4", titleColor: "#064e3b", bodyColor: "#334155", accentBg: "#d1fae5", accentText: "#065f46" },
];

export interface LessonBlockDef {
  id: string;
  nameVi: string;
  nameEn: string;
  build: (lang: "vi" | "en") => SlideElement[];
}

export const LESSON_BLOCKS: LessonBlockDef[] = [
  {
    id: "lesson_goals",
    nameVi: "Mục tiêu bài học",
    nameEn: "Lesson Objectives",
    build: (lang) => [
      mkEl({ type: "shape", x: 6, y: 20, w: 88, h: 12, text: lang === "en" ? "🎯 LESSON OBJECTIVES" : "🎯 MỤC TIÊU BÀI HỌC", font_size: 20, bold: true, color: "#ffffff", bg: "#2563eb", border_radius: 10, shadow: true }),
      mkEl({ type: "shape", x: 6, y: 34, w: 88, h: 48, text: lang === "en" ? "1. Understand the core concept and principles.\n2. Apply knowledge to solve practical exercises.\n3. Analyze and present group conclusions." : "1. Hiểu rõ khái niệm cốt lõi và nguyên lý vận hành.\n2. Vận dụng kiến thức giải bài tập thực hành.\n3. Thảo luận nhóm và trình bày kết quả rõ ràng.", font_size: 19, color: "#1e293b", bg: "#eff6ff", border_color: "#93c5fd", border_radius: 12, shadow: true, anim_delay: 0.12 }),
    ],
  },
  {
    id: "quiz_abcd",
    nameVi: "Trắc nghiệm A/B/C/D",
    nameEn: "Multiple Choice A/B/C/D",
    build: (lang) => [
      mkEl({ type: "shape", x: 6, y: 12, w: 88, h: 20, text: lang === "en" ? "❓ Question: Enter your quiz question here?" : "❓ Câu hỏi: Nhập nội dung câu hỏi trắc nghiệm tại đây?", font_size: 22, bold: true, color: "#0f172a", bg: "#fef9c3", border_color: "#facc15", border_radius: 12, shadow: true }),
      mkEl({ type: "shape", x: 6, y: 37, w: 42, h: 20, text: lang === "en" ? "A. Option A" : "A. Phương án thứ nhất", font_size: 18, bold: true, color: "#1e3a8a", bg: "#dbeafe", border_color: "#93c5fd", border_radius: 12, shadow: true, anim_delay: 0.1 }),
      mkEl({ type: "shape", x: 52, y: 37, w: 42, h: 20, text: lang === "en" ? "B. Option B" : "B. Phương án thứ hai", font_size: 18, bold: true, color: "#065f46", bg: "#d1fae5", border_color: "#6ee7b7", border_radius: 12, shadow: true, anim_delay: 0.18 }),
      mkEl({ type: "shape", x: 6, y: 62, w: 42, h: 20, text: lang === "en" ? "C. Option C" : "C. Phương án thứ ba", font_size: 18, bold: true, color: "#9a3412", bg: "#ffedd5", border_color: "#fdba74", border_radius: 12, shadow: true, anim_delay: 0.26 }),
      mkEl({ type: "shape", x: 52, y: 62, w: 42, h: 20, text: lang === "en" ? "D. Option D" : "D. Phương án thứ tư", font_size: 18, bold: true, color: "#5b21b6", bg: "#ede9fe", border_color: "#c4b5fd", border_radius: 12, shadow: true, anim_delay: 0.34 }),
    ],
  },
  {
    id: "callout_note",
    nameVi: "Hộp Ghi nhớ / Định nghĩa",
    nameEn: "Definition Callout",
    build: (lang) => [
      mkEl({ type: "shape", x: 10, y: 32, w: 80, h: 34, text: lang === "en" ? "💡 KEY DEFINITION / NOTE\nWrite the formula, rule, or key takeaway students must remember." : "💡 GHI NHỚ / ĐỊNH NGHĨA QUAN TRỌNG\nNhập công thức, quy tắc hoặc kiến thức cốt lõi cần học sinh lưu ý.", font_size: 20, bold: false, color: "#78350f", bg: "#fef3c7", border_color: "#f59e0b", border_radius: 14, shadow: true }),
    ],
  },
  {
    id: "compare_2col",
    nameVi: "Bảng So sánh 2 bên",
    nameEn: "Pros / Cons 2-Col",
    build: (lang) => [
      mkEl({ type: "shape", x: 6, y: 24, w: 42, h: 62, text: lang === "en" ? "✅ PROS / STRENGTHS\n\n• Fast and clear\n• Easy to apply" : "✅ ƯU ĐIỂM / LÝ THUYẾT\n\n• Rõ ràng, dễ nắm bắt\n• Ứng dụng thực tế cao", font_size: 19, color: "#065f46", bg: "#ecfdf5", border_color: "#34d399", border_radius: 14, shadow: true }),
      mkEl({ type: "shape", x: 52, y: 24, w: 42, h: 62, text: lang === "en" ? "⚠️ CONS / CAUTIONS\n\n• Watch edge cases\n• Double-check steps" : "⚠️ LƯU Ý / HẠN CHẾ\n\n• Tránh nhầm lẫn điều kiện\n• Cần kiểm tra lại kết quả", font_size: 19, color: "#991b1b", bg: "#fef2f2", border_color: "#f87171", border_radius: 14, shadow: true, anim_delay: 0.14 }),
    ],
  },
  {
    id: "steps_3",
    nameVi: "Tiến trình 3 bước",
    nameEn: "3-Step Process",
    build: (lang) => [
      mkEl({ type: "shape", x: 5, y: 30, w: 28, h: 46, text: lang === "en" ? "STEP 1\n\nPrepare & Observe" : "BƯỚC 1\n\nKhởi động & Quan sát", font_size: 19, bold: true, align: "center", color: "#1e3a8a", bg: "#dbeafe", border_color: "#60a5fa", border_radius: 16, shadow: true }),
      mkEl({ type: "shape", x: 36, y: 30, w: 28, h: 46, text: lang === "en" ? "STEP 2\n\nAnalyze & Practice" : "BƯỚC 2\n\nPhân tích & Thực hành", font_size: 19, bold: true, align: "center", color: "#065f46", bg: "#d1fae5", border_color: "#34d399", border_radius: 16, shadow: true, anim_delay: 0.14 }),
      mkEl({ type: "shape", x: 67, y: 30, w: 28, h: 46, text: lang === "en" ? "STEP 3\n\nSummary & Apply" : "BƯỚC 3\n\nTổng kết & Vận dụng", font_size: 19, bold: true, align: "center", color: "#9a3412", bg: "#ffedd5", border_color: "#fb923c", border_radius: 16, shadow: true, anim_delay: 0.28 }),
    ],
  },
];
