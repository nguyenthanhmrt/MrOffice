import { AnimationKind, DeckData, nextId, SlideData, SlideElement, TransitionKind } from "./slideApi";

export type SlideMacroCategory = "effect" | "design" | "insert" | "text" | "util";

export interface SlideMacroTemplate {
  id: string;
  category: SlideMacroCategory;
  nameVi: string;
  nameEn: string;
  descVi: string;
  descEn: string;
  code: string;
}

export interface SlideMacroResult {
  deck: DeckData;
  logs: string[];
  error?: string;
}

export function runSlideMacro(
  deck: DeckData,
  activeIndex: number,
  code: string
): SlideMacroResult {
  const next: DeckData = JSON.parse(JSON.stringify(deck));
  const logs: string[] = [];

  const api = {
    slides: next.slides,
    activeIndex,
    currentSlide: () => next.slides[activeIndex] ?? next.slides[0],
    nextId,
    addSlide: (slide: Partial<SlideData>) => {
      const s: SlideData = {
        id: nextId("s"),
        background: slide.background ?? "#ffffff",
        transition: slide.transition ?? "fade",
        transition_duration: slide.transition_duration ?? 0.45,
        notes: slide.notes ?? "",
        elements: slide.elements ?? [],
      };
      next.slides.push(s);
      return s;
    },
    makeEl: (el: Partial<SlideElement>): SlideElement => ({
      id: nextId("el"),
      type: el.type ?? "text",
      x: el.x ?? 10,
      y: el.y ?? 15,
      w: el.w ?? 80,
      h: el.h ?? 18,
      text: el.text ?? "",
      src: el.src ?? null,
      shape: el.shape ?? "rounded",
      font_size: el.font_size ?? 22,
      bold: el.bold ?? false,
      italic: el.italic ?? false,
      underline: el.underline ?? false,
      align: el.align ?? "left",
      color: el.color ?? "#111827",
      bg: el.bg ?? null,
      border_color: el.border_color ?? null,
      border_radius: el.border_radius ?? 10,
      opacity: el.opacity ?? 1,
      animation: el.animation ?? "fadeIn",
      anim_delay: el.anim_delay ?? 0.1,
      anim_duration: el.anim_duration ?? 0.55,
    }),
    setAllTransitions: (tr: TransitionKind, duration = 0.5) => {
      next.slides.forEach((s) => {
        s.transition = tr;
        s.transition_duration = duration;
      });
    },
    setAllAnimations: (anim: AnimationKind, stepDelay = 0.12) => {
      next.slides.forEach((s) => {
        s.elements.forEach((el, i) => {
          el.animation = anim;
          el.anim_delay = Number((i * stepDelay).toFixed(2));
        });
      });
    },
    log: (...args: unknown[]) => logs.push(args.map((a) => String(a)).join(" ")),
  };

  try {
    const fn = new Function("deck", `"use strict";\n${code}`);
    fn(api);
    if (logs.length === 0) logs.push("OK");
    return { deck: next, logs };
  } catch (err) {
    return { deck, logs, error: String(err) };
  }
}

export const SLIDE_MACRO_CATEGORIES: Array<{ id: SlideMacroCategory | "all"; vi: string; en: string }> = [
  { id: "all", vi: "Tất cả (30)", en: "All (30)" },
  { id: "effect", vi: "Hiệu ứng", en: "Effects" },
  { id: "design", vi: "Thiết kế", en: "Design" },
  { id: "insert", vi: "Chèn Slide", en: "Insert Slide" },
  { id: "text", vi: "Chữ & Bố cục", en: "Text & Layout" },
  { id: "util", vi: "Tiện ích", en: "Utilities" },
];

export const SLIDE_MACROS: SlideMacroTemplate[] = [
  // EFFECTS (6)
  {
    id: "ef-stagger-flyup",
    category: "effect",
    nameVi: "Hiệu ứng bay lên nối tiếp toàn bộ bài",
    nameEn: "Staggered Fly-Up Animation (All Slides)",
    descVi: "Áp dụng hiệu ứng Fly Up lần lượt từng khối (cách nhau 0.15s).",
    descEn: "Applies Fly Up sequentially to every element across all slides.",
    code: `deck.setAllAnimations("flyUp", 0.15);
deck.setAllTransitions("slideLeft", 0.45);
deck.log("Đã áp dụng hiệu ứng Fly Up nối tiếp cho " + deck.slides.length + " slide.");`,
  },
  {
    id: "ef-zoom-cinematic",
    category: "effect",
    nameVi: "Chuyển cảnh Zoom điện ảnh + Zoom Pop",
    nameEn: "Cinematic Zoom Transition + Pop",
    descVi: "Tạo cảm giác trình chiếu hiện đại kiểu Apple Keynote.",
    descEn: "Modern Keynote-style zoom transitions and pop animations.",
    code: `deck.setAllTransitions("zoomIn", 0.55);
deck.setAllAnimations("zoomPop", 0.14);
deck.log("Đã bật phong cách Zoom điện ảnh toàn bài.");`,
  },
  {
    id: "ef-flip-3d",
    category: "effect",
    nameVi: "Hiệu ứng Lật 3D (Flip) toàn bộ Slide",
    nameEn: "3D Flip Transitions (All Slides)",
    descVi: "Chuyển trang lật 3D kết hợp hiện dần mượt mà.",
    descEn: "Applies 3D Flip transitions with smooth Fade In.",
    code: `deck.setAllTransitions("flip", 0.6);
deck.setAllAnimations("fadeIn", 0.12);
deck.log("Đã bật chuyển cảnh Lật 3D.");`,
  },
  {
    id: "ef-blur-morph",
    category: "effect",
    nameVi: "Chuyển cảnh Blur Morph sang trọng",
    nameEn: "Luxury Blur Morph Transitions",
    descVi: "Làm mờ chuyển cảnh tinh tế cho bài thuyết trình cao cấp.",
    descEn: "Smooth blur morph transitions for executive decks.",
    code: `deck.setAllTransitions("blur", 0.55);
deck.setAllAnimations("flyLeft", 0.12);
deck.log("Đã bật Blur Morph toàn bộ deck.");`,
  },
  {
    id: "ef-bounce-fun",
    category: "effect",
    nameVi: "Hiệu ứng Nảy mềm (Bounce) sinh động",
    nameEn: "Playful Bounce Animations",
    descVi: "Phù hợp cho bài giảng, sự kiện và thuyết trình sáng tạo.",
    descEn: "Great for lectures, events, and creative decks.",
    code: `deck.setAllTransitions("slideUp", 0.45);
deck.setAllAnimations("bounce", 0.15);
deck.log("Đã áp dụng hiệu ứng Bounce sinh động.");`,
  },
  {
    id: "ef-clear-all",
    category: "effect",
    nameVi: "Tắt toàn bộ hiệu ứng (Trình chiếu nhanh)",
    nameEn: "Remove All Animations & Transitions",
    descVi: "Đưa toàn bộ chuyển cảnh và hiệu ứng về None.",
    descEn: "Resets all transitions and element animations to None.",
    code: `deck.setAllTransitions("none", 0.2);
deck.setAllAnimations("none", 0);
deck.log("Đã tắt toàn bộ hiệu ứng.");`,
  },

  // DESIGN (6)
  {
    id: "ds-dark-navy",
    category: "design",
    nameVi: "Đổi toàn bộ bài sang Giao diện Đêm Navy",
    nameEn: "Apply Dark Navy Theme to Entire Deck",
    descVi: "Nền xanh Navy sang trọng và tự động chuyển chữ sang màu sáng.",
    descEn: "Applies dark navy gradient background with bright text.",
    code: `deck.slides.forEach(s => {
  s.background = "linear-gradient(135deg,#0f172a 0%,#1e3a8a 100%)";
  s.elements.forEach(el => {
    if (!el.bg || el.bg === "#ffffff" || el.bg.startsWith("#f")) {
      el.color = "#ffffff";
      if (el.bg) el.bg = "rgba(255,255,255,0.12)";
    }
  });
});
deck.log("Đã áp dụng chủ đề Đêm Navy cho " + deck.slides.length + " slide.");`,
  },
  {
    id: "ds-clean-white",
    category: "design",
    nameVi: "Đổi nền Sáng Tối Giản (Trắng tinh)",
    nameEn: "Apply Clean Minimal White Theme",
    descVi: "Nền trắng sạch sẽ, chữ đen đậm phù hợp in ấn & phòng sáng.",
    descEn: "Clean white background for bright rooms and printing.",
    code: `deck.slides.forEach((s, idx) => {
  if (idx > 0) {
    s.background = "#ffffff";
    s.elements.forEach(el => { if (!el.bg) el.color = "#111827"; });
  }
});
deck.log("Đã chuyển các slide nội dung sang nền trắng tối giản.");`,
  },
  {
    id: "ds-orange-brand",
    category: "design",
    nameVi: "Đổi màu chủ đạo Cam PowerPoint",
    nameEn: "Apply PowerPoint Orange Accent",
    descVi: "Cập nhật trang bìa & trang cuối sang gradient Cam rực rỡ.",
    descEn: "Updates cover and closing slides to vibrant orange gradient.",
    code: `const grad = "linear-gradient(135deg,#ea580c 0%,#f59e0b 100%)";
if (deck.slides[0]) deck.slides[0].background = grad;
if (deck.slides.length > 1) deck.slides[deck.slides.length - 1].background = grad;
deck.log("Đã đổi màu chủ đạo Cam PowerPoint cho trang bìa & kết.");`,
  },
  {
    id: "ds-emerald-brand",
    category: "design",
    nameVi: "Đổi màu chủ đạo Xanh Ngọc Lục Bảo",
    nameEn: "Apply Emerald Green Accent",
    descVi: "Áp dụng sắc xanh ngọc thanh lịch cho trang bìa & trang cuối.",
    descEn: "Applies emerald green gradient to cover & closing slides.",
    code: `const grad = "linear-gradient(135deg,#065f46 0%,#10b981 100%)";
if (deck.slides[0]) deck.slides[0].background = grad;
if (deck.slides.length > 1) deck.slides[deck.slides.length - 1].background = grad;
deck.log("Đã đổi màu chủ đạo Ngọc Lục Bảo.");`,
  },
  {
    id: "ds-round-cards",
    category: "design",
    nameVi: "Bo tròn mềm mọi khung hình (16px)",
    nameEn: "Round All Shapes & Cards (16px)",
    descVi: "Bo góc 16px hiện đại cho toàn bộ các khung trên mọi slide.",
    descEn: "Sets 16px border radius on all shapes and stat cards.",
    code: `let n = 0;
deck.slides.forEach(s => s.elements.forEach(el => {
  if (el.bg) { el.border_radius = 16; n++; }
}));
deck.log("Đã bo tròn 16px cho " + n + " khung.");`,
  },
  {
    id: "ds-add-footer",
    category: "design",
    nameVi: "Chèn Footer tác giả & số trang toàn bài",
    nameEn: "Add Author Footer & Page Numbers",
    descVi: "Tự động thêm dòng bản quyền & số trang ở góc dưới mọi slide.",
    descEn: "Adds author footer and slide numbers to every slide.",
    code: `deck.slides.forEach((s, idx) => {
  s.elements = s.elements.filter(e => !e.id.startsWith("auto_footer_"));
  s.elements.push(deck.makeEl({
    id: "auto_footer_" + idx,
    type: "text", x: 5, y: 91, w: 90, h: 7,
    text: "MrOffice Slide • Nguyễn Thanh   |   " + (idx + 1) + " / " + deck.slides.length,
    font_size: 11, align: "right", color: idx === 0 ? "rgba(255,255,255,0.7)" : "#64748b",
    animation: "none"
  }));
});
deck.log("Đã chèn Footer & số trang cho " + deck.slides.length + " slide.");`,
  },

  // INSERT SLIDES (6)
  {
    id: "ins-toc",
    category: "insert",
    nameVi: "Tự động tạo Slide Mục Lục (Agenda)",
    nameEn: "Auto-Generate Table of Contents Slide",
    descVi: "Quét tiêu đề các slide hiện có và chèn slide Mục lục vào vị trí 2.",
    descEn: "Scans slide titles and inserts an Agenda slide at position 2.",
    code: `const titles = deck.slides.map((s, i) => (i + 1) + ". " + ((s.elements[0]?.text || "Slide " + (i + 1)).split("\\n")[0]));
const toc = {
  id: deck.nextId("s"),
  background: "#f8fafc",
  transition: "slideLeft",
  transition_duration: 0.45,
  notes: "Mục lục tự động",
  elements: [
    deck.makeEl({ x: 7, y: 8, w: 86, h: 14, text: "MỤC LỤC TRÌNH BÀY", font_size: 32, bold: true, color: "#ea580c", animation: "flyLeft" }),
    deck.makeEl({ x: 7, y: 26, w: 86, h: 62, text: titles.join("\\n"), font_size: 20, color: "#1e293b", bg: "#ffffff", border_radius: 12, animation: "flyUp", anim_delay: 0.15 }),
  ]
};
deck.slides.splice(Math.min(1, deck.slides.length), 0, toc);
deck.log("Đã chèn Slide Mục lục tự động.");`,
  },
  {
    id: "ins-kpi3",
    category: "insert",
    nameVi: "Chèn Slide 3 Chỉ số KPI Nổi bật",
    nameEn: "Insert 3-Card KPI Metrics Slide",
    descVi: "Thêm slide 3 thẻ số liệu lớn có hiệu ứng Zoom Pop.",
    descEn: "Appends a 3-column KPI highlight slide with Zoom Pop.",
    code: `deck.addSlide({
  background: "#f8fafc", transition: "zoomIn",
  elements: [
    deck.makeEl({ x: 6, y: 7, w: 88, h: 13, text: "CHỈ SỐ HIỆU SUẤT CHÍNH (KPI)", font_size: 30, bold: true, color: "#0f172a" }),
    deck.makeEl({ type: "stat", x: 6, y: 28, w: 27, h: 46, text: "+35%\\nTăng trưởng", font_size: 28, bold: true, align: "center", color: "#fff", bg: "#2563eb", animation: "zoomPop", anim_delay: 0.1 }),
    deck.makeEl({ type: "stat", x: 36.5, y: 28, w: 27, h: 46, text: "12.8 Tỷ\\nDoanh thu", font_size: 28, bold: true, align: "center", color: "#fff", bg: "#ea580c", animation: "zoomPop", anim_delay: 0.25 }),
    deck.makeEl({ type: "stat", x: 67, y: 28, w: 27, h: 46, text: "98%\\nHài lòng", font_size: 28, bold: true, align: "center", color: "#fff", bg: "#059669", animation: "zoomPop", anim_delay: 0.4 }),
  ]
});
deck.log("Đã chèn Slide 3 chỉ số KPI.");`,
  },
  {
    id: "ins-timeline",
    category: "insert",
    nameVi: "Chèn Slide Lộ trình 4 Giai đoạn (Timeline)",
    nameEn: "Insert 4-Step Timeline Slide",
    descVi: "Thêm slide lộ trình Q1 → Q4 chuyên nghiệp có hiệu ứng nối tiếp.",
    descEn: "Appends a 4-stage horizontal timeline slide.",
    code: `const steps = [["Q1","Khởi tạo & Nghiên cứu","#2563eb"],["Q2","Phát triển & Thử nghiệm","#7c3aed"],["Q3","Ra mắt & Mở rộng","#ea580c"],["Q4","Tối ưu & Tăng trưởng","#059669"]];
const els = [deck.makeEl({ x: 6, y: 7, w: 88, h: 13, text: "LỘ TRÌNH TRIỂN KHAI 4 GIAI ĐOẠN", font_size: 29, bold: true, color: "#0f172a" })];
steps.forEach((st, i) => {
  els.push(deck.makeEl({ type: "shape", x: 5 + i * 23, y: 30, w: 21, h: 48, text: st[0] + "\\n\\n" + st[1], font_size: 17, bold: true, align: "center", color: "#fff", bg: st[2], border_radius: 14, animation: "flyUp", anim_delay: 0.12 * (i + 1) }));
});
deck.addSlide({ background: "#f8fafc", transition: "slideLeft", elements: els });
deck.log("Đã chèn Slide Lộ trình 4 giai đoạn.");`,
  },
  {
    id: "ins-compare",
    category: "insert",
    nameVi: "Chèn Slide So sánh 2 Cột (Trước / Sau)",
    nameEn: "Insert 2-Column Comparison Slide",
    descVi: "Thêm slide đối chiếu 2 phương án hoặc Trước / Sau.",
    descEn: "Appends a clean side-by-side comparison slide.",
    code: `deck.addSlide({
  background: "#f8fafc", transition: "fade",
  elements: [
    deck.makeEl({ x: 6, y: 7, w: 88, h: 13, text: "SO SÁNH PHƯƠNG ÁN", font_size: 30, bold: true, color: "#0f172a" }),
    deck.makeEl({ type: "shape", x: 6, y: 25, w: 42, h: 60, text: "PHƯƠNG ÁN A\\n\\n• Chi phí đầu tư thấp\\n• Triển khai nhanh\\n• Phù hợp giai đoạn đầu", font_size: 18, color: "#1e293b", bg: "#e2e8f0", border_radius: 14, animation: "flyLeft", anim_delay: 0.1 }),
    deck.makeEl({ type: "shape", x: 52, y: 25, w: 42, h: 60, text: "PHƯƠNG ÁN B (Đề xuất)\\n\\n• Hiệu suất gấp 3 lần\\n• Tự động hóa toàn diện\\n• Tối ưu chi phí dài hạn", font_size: 18, color: "#ffffff", bg: "#ea580c", border_radius: 14, animation: "flyRight", anim_delay: 0.25 }),
  ]
});
deck.log("Đã chèn Slide So sánh 2 cột.");`,
  },
  {
    id: "ins-quote",
    category: "insert",
    nameVi: "Chèn Slide Trích dẫn Ấn tượng (Quote)",
    nameEn: "Insert Inspirational Quote Slide",
    descVi: "Tạo slide trích dẫn nổi bật trên nền chuyển sắc trang trọng.",
    descEn: "Appends a high-impact quote slide on gradient background.",
    code: `deck.addSlide({
  background: "linear-gradient(135deg,#1e1b4b 0%,#4338ca 100%)", transition: "blur",
  elements: [
    deck.makeEl({ x: 10, y: 26, w: 80, h: 36, text: "“Cách tốt nhất để dự đoán tương lai là tự tay kiến tạo ra nó.”", font_size: 34, bold: true, italic: true, align: "center", color: "#ffffff", animation: "zoomPop", anim_delay: 0.1 }),
    deck.makeEl({ x: 20, y: 66, w: 60, h: 10, text: "— Peter Drucker", font_size: 18, align: "center", color: "rgba(255,255,255,0.8)", animation: "fadeIn", anim_delay: 0.3 }),
  ]
});
deck.log("Đã chèn Slide Trích dẫn.");`,
  },
  {
    id: "ins-thankyou",
    category: "insert",
    nameVi: "Chèn Slide Cảm ơn & Hỏi đáp (Q&A)",
    nameEn: "Insert Thank You & Q&A Slide",
    descVi: "Thêm trang kết thúc chuyên nghiệp vào cuối bài thuyết trình.",
    descEn: "Appends a closing Thank You & Q&A slide.",
    code: `deck.addSlide({
  background: "linear-gradient(135deg,#0f172a 0%,#ea580c 100%)", transition: "zoomIn",
  elements: [
    deck.makeEl({ x: 10, y: 30, w: 80, h: 24, text: "XIN CHÂN THÀNH CẢM ƠN!", font_size: 44, bold: true, align: "center", color: "#ffffff", animation: "zoomPop", anim_delay: 0.1 }),
    deck.makeEl({ x: 15, y: 58, w: 70, h: 12, text: "Mời quý vị đặt câu hỏi & trao đổi (Q&A)", font_size: 20, align: "center", color: "rgba(255,255,255,0.88)", animation: "flyUp", anim_delay: 0.28 }),
  ]
});
deck.log("Đã chèn Slide Cảm ơn vào cuối bài.");`,
  },

  // TEXT & LAYOUT (6)
  {
    id: "txt-upper-titles",
    category: "text",
    nameVi: "Viết IN HOA tất cả Tiêu đề Slide",
    nameEn: "Convert All Slide Titles to UPPERCASE",
    descVi: "Đổi chữ phần tử đầu tiên (tiêu đề) của mọi slide sang IN HOA.",
    descEn: "Uppercases the main title element on every slide.",
    code: `let c = 0;
deck.slides.forEach(s => {
  const titleEl = s.elements.find(e => e.font_size >= 26);
  if (titleEl) { titleEl.text = titleEl.text.toUpperCase(); c++; }
});
deck.log("Đã chuyển IN HOA tiêu đề trên " + c + " slide.");`,
  },
  {
    id: "txt-scale-up",
    category: "text",
    nameVi: "Tăng cỡ chữ toàn bài (+2pt)",
    nameEn: "Increase Font Size Across Deck (+2pt)",
    descVi: "Tăng cỡ chữ mọi khối văn bản để dễ nhìn trong hội trường lớn.",
    descEn: "Increases font size by 2pt on all elements for large rooms.",
    code: `deck.slides.forEach(s => s.elements.forEach(e => { e.font_size = Math.min(72, (e.font_size || 20) + 2); }));
deck.log("Đã tăng cỡ chữ toàn bài thêm +2pt.");`,
  },
  {
    id: "txt-scale-down",
    category: "text",
    nameVi: "Giảm cỡ chữ toàn bài (-2pt)",
    nameEn: "Decrease Font Size Across Deck (-2pt)",
    descVi: "Thu gọn cỡ chữ để tránh tràn khung khi nội dung dài.",
    descEn: "Reduces font size by 2pt across all elements.",
    code: `deck.slides.forEach(s => s.elements.forEach(e => { e.font_size = Math.max(10, (e.font_size || 20) - 2); }));
deck.log("Đã giảm cỡ chữ toàn bài -2pt.");`,
  },
  {
    id: "txt-center-cur",
    category: "text",
    nameVi: "Căn giữa toàn bộ nội dung Slide đang chọn",
    nameEn: "Center-Align All Elements on Current Slide",
    descVi: "Đưa toàn bộ văn bản trên slide hiện tại về căn giữa.",
    descEn: "Sets text alignment to center on the active slide.",
    code: `const s = deck.currentSlide();
s.elements.forEach(e => { e.align = "center"; });
deck.log("Đã căn giữa " + s.elements.length + " phần tử trên slide hiện tại.");`,
  },
  {
    id: "txt-trim-all",
    category: "text",
    nameVi: "Làm sạch khoảng trắng thừa toàn bài",
    nameEn: "Trim Extra Whitespace Across All Slides",
    descVi: "Xóa khoảng trắng đầu/cuối dư thừa trên tất cả các hộp văn bản.",
    descEn: "Trims leading and trailing spaces in all text boxes.",
    code: `let n = 0;
deck.slides.forEach(s => s.elements.forEach(e => {
  const t = (e.text || "").trim();
  if (t !== e.text) { e.text = t; n++; }
}));
deck.log("Đã dọn sạch khoảng trắng ở " + n + " phần tử.");`,
  },
  {
    id: "txt-bold-headers",
    category: "text",
    nameVi: "In đậm mọi tiêu đề (>= 24pt)",
    nameEn: "Bold All Headings (>= 24pt)",
    descVi: "Đảm bảo mọi tiêu đề lớn trên toàn bộ bài đều được in đậm rõ nét.",
    descEn: "Ensures every heading (>= 24pt) is bold.",
    code: `let n = 0;
deck.slides.forEach(s => s.elements.forEach(e => {
  if (e.font_size >= 24) { e.bold = true; n++; }
}));
deck.log("Đã in đậm " + n + " tiêu đề.");`,
  },

  // UTILITIES (6)
  {
    id: "ut-dup-cur",
    category: "util",
    nameVi: "Nhân đôi Slide đang chọn",
    nameEn: "Duplicate Active Slide",
    descVi: "Tạo bản sao của slide hiện tại ngay phía sau.",
    descEn: "Clones the current slide right after it.",
    code: `const copy = JSON.parse(JSON.stringify(deck.currentSlide()));
copy.id = deck.nextId("s");
copy.elements.forEach(e => e.id = deck.nextId("el"));
deck.slides.splice(deck.activeIndex + 1, 0, copy);
deck.log("Đã nhân đôi slide " + (deck.activeIndex + 1));`,
  },
  {
    id: "ut-reverse",
    category: "util",
    nameVi: "Đảo ngược thứ tự các Slide nội dung",
    nameEn: "Reverse Content Slides Order",
    descVi: "Giữ nguyên trang bìa và đảo ngược các slide còn lại.",
    descEn: "Keeps cover slide and reverses all remaining slides.",
    code: `if (deck.slides.length > 2) {
  const rest = deck.slides.slice(1).reverse();
  deck.slides.splice(1, rest.length, ...rest);
}
deck.log("Đã đảo ngược thứ tự các slide nội dung.");`,
  },
  {
    id: "ut-remove-empty",
    category: "util",
    nameVi: "Xóa các Slide trống không có nội dung",
    nameEn: "Remove Empty Slides",
    descVi: "Tự động dọn dẹp các slide không chứa phần tử nào.",
    descEn: "Deletes slides that contain zero elements.",
    code: `const before = deck.slides.length;
const kept = deck.slides.filter(s => s.elements.length > 0);
if (kept.length > 0) deck.slides.splice(0, deck.slides.length, ...kept);
deck.log("Đã xóa " + (before - deck.slides.length) + " slide trống.");`,
  },
  {
    id: "ut-auto-notes",
    category: "util",
    nameVi: "Tự tạo Ghi chú Diễn giả từ nội dung Slide",
    nameEn: "Auto-Fill Speaker Notes from Slide Text",
    descVi: "Tự động điền gợi ý thuyết trình cho các slide đang trống ghi chú.",
    descEn: "Populates blank speaker notes using slide text.",
    code: `let n = 0;
deck.slides.forEach((s, i) => {
  if (!s.notes.trim()) {
    s.notes = "Slide " + (i + 1) + ": " + s.elements.map(e => e.text).filter(Boolean).join(" — ").slice(0, 220);
    n++;
  }
});
deck.log("Đã tự động tạo ghi chú cho " + n + " slide.");`,
  },
  {
    id: "ut-fast-trans",
    category: "util",
    nameVi: "Tăng tốc toàn bộ chuyển cảnh (0.3s)",
    nameEn: "Speed Up All Transitions (0.3s)",
    descVi: "Giúp chuyển slide cực nhanh, gọn khi thuyết trình giới hạn giờ.",
    descEn: "Sets snappy 0.3s transitions across the entire deck.",
    code: `deck.slides.forEach(s => { s.transition_duration = 0.3; });
deck.log("Đã đặt tốc độ chuyển cảnh 0.3s cho toàn bộ bài.");`,
  },
  {
    id: "ut-stats",
    category: "util",
    nameVi: "Thống kê nhanh Bài thuyết trình (Log)",
    nameEn: "Presentation Statistics (Log)",
    descVi: "Đếm số slide, tổng số phần tử, số từ và ước tính thời gian nói.",
    descEn: "Counts slides, elements, words, and estimated speaking time.",
    code: `let els = 0, words = 0;
deck.slides.forEach(s => {
  els += s.elements.length;
  s.elements.forEach(e => { words += (e.text || "").trim().split(/\\s+/).filter(Boolean).length; });
});
const mins = Math.max(1, Math.round(deck.slides.length * 1.5));
deck.log("Tổng Slide: " + deck.slides.length + " | Phần tử: " + els + " | Từ: " + words);
deck.log("Thời lượng thuyết trình ước tính: ~" + mins + " phút.");`,
  },
];
