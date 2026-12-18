import { AnimationKind, DeckData, nextId, SlideData, SlideElement, TransitionKind } from "./slideApi";

export type TemplateCategory =
  | "business"
  | "marketing"
  | "education"
  | "tech"
  | "vngov"
  | "creative"
  | "health"
  | "realestate"
  | "events"
  | "personal";

export interface SlideTemplateMeta {
  id: string;
  category: TemplateCategory;
  nameVi: string;
  nameEn: string;
  descVi: string;
  descEn: string;
  palette: {
    coverBg: string;
    slideBg: string;
    accent: string;
    accentSoft: string;
    textDark: string;
    textLight: string;
  };
  transition: TransitionKind;
  animation: AnimationKind;
  tag: string;
  bullets: [string, string, string];
  stats: Array<{ val: string; label: string }>;
  closing: string;
}

export const TEMPLATE_CATEGORIES: Array<{ id: TemplateCategory | "all"; vi: string; en: string }> = [
  { id: "all", vi: "Tất cả (100)", en: "All (100)" },
  { id: "business", vi: "Kinh doanh (10)", en: "Business (10)" },
  { id: "marketing", vi: "Marketing (10)", en: "Marketing (10)" },
  { id: "education", vi: "Giáo dục (10)", en: "Education (10)" },
  { id: "tech", vi: "Công nghệ & AI (10)", en: "Tech & AI (10)" },
  { id: "vngov", vi: "Hành chính VN (10)", en: "VN Corporate/Gov (10)" },
  { id: "creative", vi: "Sáng tạo (10)", en: "Creative (10)" },
  { id: "health", vi: "Y tế & Sức khỏe (10)", en: "Health (10)" },
  { id: "realestate", vi: "BĐS & Xây dựng (10)", en: "Real Estate (10)" },
  { id: "events", vi: "Sự kiện & Du lịch (10)", en: "Events & Travel (10)" },
  { id: "personal", vi: "Cá nhân (10)", en: "Personal (10)" },
];

const PALETTES = [
  { coverBg: "linear-gradient(135deg,#0f172a 0%,#1e3a8a 100%)", slideBg: "#f8fafc", accent: "#2563eb", accentSoft: "#dbeafe", textDark: "#0f172a", textLight: "#ffffff" },
  { coverBg: "linear-gradient(135deg,#ea580c 0%,#f59e0b 100%)", slideBg: "#fffbeb", accent: "#ea580c", accentSoft: "#ffedd5", textDark: "#1c1917", textLight: "#ffffff" },
  { coverBg: "linear-gradient(135deg,#065f46 0%,#10b981 100%)", slideBg: "#f0fdf4", accent: "#059669", accentSoft: "#d1fae5", textDark: "#064e3b", textLight: "#ffffff" },
  { coverBg: "linear-gradient(135deg,#312e81 0%,#7c3aed 100%)", slideBg: "#faf5ff", accent: "#7c3aed", accentSoft: "#ede9fe", textDark: "#1e1b4b", textLight: "#ffffff" },
  { coverBg: "linear-gradient(135deg,#7f1d1d 0%,#dc2626 100%)", slideBg: "#fef2f2", accent: "#dc2626", accentSoft: "#fee2e2", textDark: "#450a0a", textLight: "#ffffff" },
  { coverBg: "linear-gradient(135deg,#0c4a6e 0%,#0284c7 100%)", slideBg: "#f0f9ff", accent: "#0284c7", accentSoft: "#e0f2fe", textDark: "#0c4a6e", textLight: "#ffffff" },
  { coverBg: "linear-gradient(135deg,#18181b 0%,#3f3f46 100%)", slideBg: "#fafafa", accent: "#18181b", accentSoft: "#e4e4e7", textDark: "#18181b", textLight: "#ffffff" },
  { coverBg: "linear-gradient(135deg,#831843 0%,#db2777 100%)", slideBg: "#fdf2f8", accent: "#db2777", accentSoft: "#fce7f3", textDark: "#500724", textLight: "#ffffff" },
  { coverBg: "linear-gradient(135deg,#134e4a 0%,#0d9488 100%)", slideBg: "#f0fdfa", accent: "#0d9488", accentSoft: "#ccfbf1", textDark: "#134e4a", textLight: "#ffffff" },
  { coverBg: "linear-gradient(135deg,#451a03 0%,#b45309 100%)", slideBg: "#fefce8", accent: "#b45309", accentSoft: "#fef3c7", textDark: "#451a03", textLight: "#ffffff" },
];

const TRANS_CYCLE: TransitionKind[] = ["fade", "slideLeft", "zoomIn", "slideUp", "flip", "blur", "slideRight", "zoomOut"];
const ANIM_CYCLE: AnimationKind[] = ["flyUp", "flyLeft", "zoomPop", "fadeIn", "bounce", "flyRight", "rotateIn"];

type RawSpec = [
  TemplateCategory,
  string, // nameVi
  string, // nameEn
  string, // descVi
  string, // descEn
  string, // tag
  [string, string, string], // bullets
  [string, string, string], // stat values
  [string, string, string]  // stat labels
];

const RAW_SPECS: RawSpec[] = [
  // 1. BUSINESS (10)
  ["business", "Báo cáo Kết quả Kinh doanh Quý", "Quarterly Business Review", "Tổng hợp doanh thu, lợi nhuận và mục tiêu quý tới.", "Revenue, profit, and next-quarter goals.", "QBR 2026", ["Tăng trưởng doanh thu vượt kế hoạch", "Tối ưu chi phí vận hành & nhân sự", "Kế hoạch bứt phá quý tiếp theo"], ["+28%", "14.5 Tỷ", "94%"], ["Tăng trưởng YoY", "Doanh thu Quý", "Hoàn thành KPI"]],
  ["business", "Kế hoạch Kinh doanh Năm 2026", "Annual Business Plan 2026", "Tầm nhìn, chiến lược và phân bổ ngân sách cả năm.", "Vision, strategy, and annual budget.", "PLAN 2026", ["Định vị thị trường & mục tiêu chiến lược", "Phân bổ nguồn lực theo 4 quý", "Quản trị rủi ro & chỉ số đo lường"], ["45 Tỷ", "120%", "4 Quý"], ["Mục tiêu Doanh thu", "Chỉ tiêu Tăng trưởng", "Lộ trình Triển khai"]],
  ["business", "Pitch Deck Gọi Vốn Startup", "Startup Investor Pitch Deck", "Cấu trúc chuẩn thuyết phục nhà đầu tư: Vấn đề, Giải pháp, Thị trường.", "Investor-ready Problem, Solution, Market deck.", "SEED / SERIES A", ["Nỗi đau thị trường & cơ hội tỷ đô", "Giải pháp công nghệ & lợi thế cạnh tranh", "Mô hình doanh thu & nhu cầu gọi vốn"], ["$1.2M", "3.4x", "18 Tháng"], ["Vòng gọi vốn", "Tăng trưởng MRR", "Runway dự kiến"]],
  ["business", "Báo cáo KPI & OKR Toàn Công Ty", "Company KPI & OKR Dashboard", "Theo dõi tiến độ mục tiêu từng phòng ban rõ ràng.", "Track department objectives & key results.", "OKR TRACKER", ["Tổng quan mức độ hoàn thành OKR", "Điểm sáng & hạng mục cần hỗ trợ", "Điều chỉnh trọng tâm chu kỳ mới"], ["87%", "18/20", "4.7/5"], ["Điểm OKR chung", "KR hoàn thành", "Hài lòng nội bộ"]],
  ["business", "Phân tích Chiến lược SWOT", "Strategic SWOT Analysis", "Đánh giá Điểm mạnh, Điểm yếu, Cơ hội, Thách thức.", "Strengths, Weaknesses, Opportunities, Threats.", "SWOT MATRIX", ["Điểm mạnh cốt lõi & năng lực cạnh tranh", "Điểm yếu nội tại cần khắc phục sớm", "Cơ hội mở rộng & phòng ngừa rủi ro"], ["4 Trụ cột", "12 Hành động", "90 Ngày"], ["Khung phân tích", "Sáng kiến ưu tiên", "Thời gian thực thi"]],
  ["business", "Chiến lược Mở rộng Thị trường", "Market Expansion Strategy", "Kế hoạch thâm nhập khu vực và phân khúc khách hàng mới.", "Go-to-market plan for new regions.", "EXPANSION", ["Nghiên cứu dung lượng thị trường mới", "Kênh phân phối & đối tác chiến lược", "Dự phóng điểm hòa vốn & ROI"], ["3 Khu vực", "50+ Đại lý", "14 Tháng"], ["Thị trường mục tiêu", "Mạng lưới phân phối", "Hoàn vốn dự kiến"]],
  ["business", "Tổng kết Cuối năm (Year-End)", "Year-End Review Presentation", "Nhìn lại cột mốc đáng nhớ và vinh danh tập thể.", "Celebrate annual milestones and achievements.", "YEAR END", ["Những dấu ấn nổi bật trong 12 tháng", "Thành tích cá nhân & tập thể xuất sắc", "Định hướng bứt phá năm mới"], ["150+", "36%", "100%"], ["Dự án hoàn thành", "Tăng trưởng lợi nhuận", "Tinh thần đồng đội"]],
  ["business", "Đề xuất Dự án Đầu tư (Proposal)", "Project Proposal Deck", "Trình bày phạm vi, tiến độ, ngân sách và hiệu quả dự án.", "Scope, timeline, budget, and expected ROI.", "PROPOSAL", ["Bối cảnh & mục tiêu cốt lõi dự án", "Phạm vi công việc & mốc bàn giao", "Dự toán chi phí & hiệu quả đầu tư"], ["6 Tháng", "2.4 Tỷ", "185%"], ["Thời gian thực hiện", "Tổng mức đầu tư", "ROI kỳ vọng"]],
  ["business", "Báo cáo Tài chính & Dòng tiền", "Financial & Cashflow Report", "Phân tích P&L, biên lợi nhuận và cấu trúc chi phí.", "P&L breakdown, margins, and cashflow.", "FINANCE", ["Cơ cấu doanh thu theo mảng kinh doanh", "Kiểm soát chi phí cố định & biến đổi", "Dự báo dòng tiền 6 tháng tới"], ["22.4%", "8.9 Tỷ", "1.8x"], ["Biên lợi nhuận ròng", "Dòng tiền dương", "Hệ số thanh toán"]],
  ["business", "Hồ sơ Năng lực Doanh nghiệp", "Company Profile Presentation", "Giới thiệu công ty, đội ngũ, sản phẩm và khách hàng tiêu biểu.", "Company overview, team, products, clients.", "PROFILE", ["Lịch sử hình thành & giá trị cốt lõi", "Hệ sinh thái sản phẩm & dịch vụ chủ lực", "Khách hàng tiêu biểu & chứng nhận"], ["10+ Năm", "500+", "98%"], ["Kinh nghiệm", "Khách hàng tin dùng", "Tỷ lệ tái ký"]],

  // 2. MARKETING (10)
  ["marketing", "Kế hoạch Ra mắt Sản phẩm Mới", "Product Launch Plan", "Chiến dịch truyền thông đa kênh trước, trong và sau ra mắt.", "Multi-channel launch strategy.", "LAUNCH", ["Thông điệp chủ đạo & điểm khác biệt", "Lộ trình Teasing – Launch – Sustain", "Ngân sách & KPI từng kênh truyền thông"], ["500K", "12,000", "4.2x"], ["Lượt tiếp cận", "Đơn đặt trước", "ROAS mục tiêu"]],
  ["marketing", "Chiến dịch Social Media Tổng thể", "Social Media Campaign Deck", "Kế hoạch nội dung Facebook, TikTok, YouTube & KOLs.", "Facebook, TikTok, YouTube & KOL plan.", "SOCIAL", ["Định hướng nội dung & lịch đăng tải", "Hợp tác KOLs / KOCs & Viral Challenge", "Đo lường tương tác & chuyển đổi"], ["2.5M", "8.4%", "35 KOLs"], ["Lượt xem video", "Tỷ lệ tương tác", "Đối tác sáng tạo"]],
  ["marketing", "Báo cáo Hiệu quả Quảng cáo (Ads)", "Performance Ads Report", "Phân tích CPC, CPM, CPA, ROAS và tối ưu ngân sách.", "CPC, CPM, CPA & ROAS optimization.", "PERFORMANCE", ["Hiệu suất từng kênh Google / Meta / TikTok", "Nhóm quảng cáo & Creative thắng lợi", "Đề xuất tối ưu chi phí chuyển đổi"], ["3.8x", "-24%", "1,450"], ["ROAS trung bình", "Giảm CPA", "Khách hàng mới"]],
  ["marketing", "Phễu Chuyển đổi Khách hàng", "Customer Conversion Funnel", "Tối ưu từng bước từ Nhận biết → Quan tâm → Mua hàng.", "Optimize Awareness to Purchase stages.", "FUNNEL", ["Thu hút lưu lượng chất lượng đầu phễu", "Nuôi dưỡng Lead qua Email & Retargeting", "Tăng tỷ lệ chốt đơn & giá trị đơn hàng"], ["100K", "18%", "4.5%"], ["Traffic tháng", "Tỷ lệ Lead", "Chốt đơn thành công"]],
  ["marketing", "Chân dung Khách hàng (Persona)", "Customer Persona Research", "Phân tích nhân khẩu học, hành vi và động lực mua hàng.", "Demographics, behavior, and buying triggers.", "PERSONA", ["Đặc điểm nhân khẩu & thói quen số", "Nỗi đau, rào cản & kỳ vọng sản phẩm", "Điểm chạm truyền thông hiệu quả nhất"], ["25-38", "72%", "3 Kênh"], ["Độ tuổi trọng tâm", "Mua qua di động", "Điểm chạm chính"]],
  ["marketing", "Kế hoạch Content Marketing 90 Ngày", "90-Day Content Strategy", "Chiến lược SEO, Blog, Video ngắn và bản tin định kỳ.", "SEO, Blog, short video & newsletter plan.", "CONTENT", ["Trụ cột nội dung (Content Pillars)", "Lịch xuất bản đa định dạng hàng tuần", "Kế hoạch tăng trưởng Organic Traffic"], ["90 Bài", "+140%", "Top 3"], ["Nội dung chất lượng", "Organic Traffic", "Từ khóa mục tiêu"]],
  ["marketing", "Đề xuất Hợp tác Tài trợ", "Sponsorship Proposal Deck", "Hồ sơ mời tài trợ sự kiện với các gói quyền lợi rõ ràng.", "Event sponsorship tiers & brand benefits.", "SPONSORSHIP", ["Quy mô sự kiện & tệp khách tham dự", "Các gói tài trợ Kim Cương / Vàng / Bạc", "Cam kết truyền thông & đo lường quyền lợi"], ["5,000+", "3 Gói", "1.2M+"], ["Khách tham dự", "Hạng mục tài trợ", "Độ phủ truyền thông"]],
  ["marketing", "Báo cáo Doanh số Bán hàng Tháng", "Monthly Sales Report", "Theo dõi doanh số theo khu vực, sản phẩm và nhân viên.", "Sales by region, product, and rep.", "SALES", ["Top sản phẩm bán chạy nhất tháng", "Hiệu suất đội ngũ kinh doanh", "Kế hoạch thúc đẩy doanh số tháng sau"], ["6.8 Tỷ", "112%", "320"], ["Doanh số tháng", "Đạt chỉ tiêu", "Đơn hàng B2B"]],
  ["marketing", "Chiến lược Định vị Thương hiệu", "Brand Positioning Strategy", "Xây dựng câu chuyện, tính cách và lời hứa thương hiệu.", "Brand story, voice, and promise.", "BRANDING", ["Tuyên ngôn sứ mệnh & giá trị thương hiệu", "Bản đồ định vị so với đối thủ", "Hệ thống thông điệp nhất quán"], ["Top 3", "85%", "100%"], ["Nhận diện ngành", "Điểm tin cậy", "Đồng bộ nhận diện"]],
  ["marketing", "Trình bày Giải pháp & Sản phẩm", "Product Sales Pitch", "Slide giới thiệu tính năng, lợi ích và bảng giá cho khách.", "Features, benefits, and pricing pitch.", "SALES PITCH", ["Thách thức khách hàng đang gặp phải", "3 tính năng đột phá của sản phẩm", "Bảng giá linh hoạt & ưu đãi triển khai"], ["3x", "-40%", "24/7"], ["Tăng hiệu suất", "Tiết kiệm chi phí", "Hỗ trợ kỹ thuật"]],

  // 3. EDUCATION (10)
  ["education", "Bài giảng Đại học Hiện đại", "Modern University Lecture", "Cấu trúc bài giảng rõ ràng: Mục tiêu, Lý thuyết, Ví dụ, Bài tập.", "Clear lecture flow with examples & quiz.", "LECTURE", ["Mục tiêu chuẩn đầu ra của buổi học", "Khái niệm cốt lõi & ví dụ trực quan", "Thảo luận nhóm & câu hỏi ôn tập"], ["45 Phút", "3 Phần", "10 Câu"], ["Thời lượng", "Nội dung chính", "Bài tập thực hành"]],
  ["education", "Giáo án Trung học Sinh động", "Interactive School Lesson", "Màu sắc tươi sáng, dễ hiểu cho học sinh cấp 2 – cấp 3.", "Vibrant lesson deck for high school.", "EDUCATION", ["Khởi động tư duy & đặt vấn đề", "Kiến thức trọng tâm dễ nhớ", "Trò chơi củng cố kiến thức cuối giờ"], ["5 Bước", "100%", "9.5+"], ["Tiến trình bài học", "Học sinh tham gia", "Mục tiêu điểm số"]],
  ["education", "Bảo vệ Khóa luận Tốt nghiệp", "Thesis Defense Presentation", "Bố cục chuẩn học thuật: Tổng quan, Phương pháp, Kết quả.", "Academic thesis defense structure.", "THESIS 2026", ["Lý do chọn đề tài & mục tiêu nghiên cứu", "Phương pháp nghiên cứu & dữ liệu thực nghiệm", "Kết quả đạt được & hướng phát triển"], ["96.4%", "1,200", "3 Đóng góp"], ["Độ chính xác mô hình", "Mẫu khảo sát", "Giá trị học thuật"]],
  ["education", "Seminar Nghiên cứu Khoa học", "Scientific Research Seminar", "Trình bày giả thuyết, thí nghiệm và phân tích số liệu.", "Hypothesis, experiment, and findings.", "RESEARCH", ["Tổng quan các công trình liên quan", "Thiết kế thực nghiệm & thu thập dữ liệu", "Thảo luận kết quả & hạn chế"], ["p < 0.01", "5 Thử nghiệm", "2026"], ["Ý nghĩa thống kê", "Chuỗi thí nghiệm", "Công bố mới"]],
  ["education", "Khóa học Kỹ năng Mềm & Giao tiếp", "Soft Skills Training Deck", "Đào tạo giao tiếp, thuyết trình và làm việc nhóm hiệu quả.", "Communication & teamwork workshop.", "TRAINING", ["Nguyên tắc giao tiếp chủ động & lắng nghe", "Kỹ thuật thuyết trình tự tin trước đám đông", "Bài tập tình huống thực tế (Role-play)"], ["6 Kỹ năng", "80%", "4.9/5"], ["Chuyên đề cốt lõi", "Thực hành tại lớp", "Đánh giá học viên"]],
  ["education", "Hướng dẫn Onboarding Nhân viên Mới", "New Employee Onboarding", "Chào đón nhân sự mới: Văn hóa, Quy trình, Công cụ làm việc.", "Culture, workflow, and tools for new hires.", "ONBOARDING", ["Văn hóa doanh nghiệp & giá trị cốt lõi", "Sơ đồ tổ chức & quy trình làm việc", "Lộ trình hòa nhập 30 – 60 – 90 ngày"], ["30-60-90", "100%", "1-1"], ["Lộ trình thử việc", "Tài liệu đầy đủ", "Mentor đồng hành"]],
  ["education", "Workshop Thực hành Chuyên sâu", "Hands-On Workshop Deck", "Hướng dẫn từng bước thực hành theo nhóm tại lớp.", "Step-by-step practical workshop.", "WORKSHOP", ["Giới thiệu công cụ & cài đặt môi trường", "Thực hành dự án mẫu theo 3 chặng", "Tổng kết, hỏi đáp & trao chứng nhận"], ["3 Giờ", "4 Bài Lab", "1 Sản phẩm"], ["Thời lượng", "Thực hành trực tiếp", "Đầu ra sau lớp"]],
  ["education", "Ôn tập & Trắc nghiệm Tương tác", "Quiz & Review Deck", "Trình bày câu hỏi trắc nghiệm, đáp án và giải thích chi tiết.", "Interactive Q&A and exam prep.", "QUIZ", ["Hệ thống hóa công thức & kiến thức vàng", "Bộ câu hỏi trắc nghiệm phân mức độ", "Giải đáp lỗi sai thường gặp khi thi"], ["20 Câu", "4 Mức độ", "100%"], ["Ngân hàng đề", "Nhận biết → Vận dụng", "Tự tin đạt điểm cao"]],
  ["education", "Giới thiệu Trường học / Khoa Đào tạo", "School & Faculty Introduction", "Quảng bá chương trình đào tạo, cơ sở vật chất và học bổng.", "Programs, campus facilities, scholarships.", "ADMISSION", ["Chương trình đào tạo chuẩn quốc tế", "Đội ngũ giảng viên & phòng Lab hiện đại", "Cơ hội học bổng & việc làm sau tốt nghiệp"], ["96%", "40+", "50 Suất"], ["Có việc làm ngay", "Đối tác doanh nghiệp", "Học bổng mỗi năm"]],
  ["education", "Tổng kết Năm học & Khen thưởng", "School Year Summary", "Báo cáo thành tích học tập, phong trào và khen thưởng.", "Academic achievements & awards ceremony.", "ACADEMIC YEAR", ["Kết quả học lực & hạnh kiểm toàn trường", "Giải thưởng học sinh giỏi các cấp", "Phương hướng nâng cao chất lượng năm tới"], ["98.5%", "42 Giải", "100%"], ["Tỷ lệ tốt nghiệp", "Học sinh giỏi", "Hoàn thành kế hoạch"]],

  // 4. TECH & AI (10)
  ["tech", "Giới thiệu Sản phẩm AI & LLM", "AI & LLM Product Showcase", "Trình bày kiến trúc AI, độ chính xác, tốc độ và ứng dụng thực tế.", "AI architecture, benchmarks, and use cases.", "AI & LLM", ["Bài toán tự động hóa bằng AI thế hệ mới", "Kiến trúc RAG & Agent an toàn dữ liệu", "Demo trực tiếp & hiệu quả tiết kiệm giờ công"], ["10x", "99.2%", "< 0.8s"], ["Tốc độ xử lý", "Độ chính xác", "Độ trễ phản hồi"]],
  ["tech", "Kiến trúc Hệ thống Cloud Native", "Cloud System Architecture", "Sơ đồ Microservices, cân bằng tải, bảo mật và khả năng mở rộng.", "Microservices, scaling, and reliability.", "CLOUD ARCH", ["Kiến trúc phân tầng & High Availability", "Tự động mở rộng (Auto-scaling) & CDN", "Giám sát Observability & Disaster Recovery"], ["99.99%", "50K RPS", "3 Regions"], ["Cam kết Uptime", "Tải tối đa", "Cụm máy chủ"]],
  ["tech", "Lộ trình Phát triển Sản phẩm (Roadmap)", "Product Tech Roadmap", "Kế hoạch tính năng theo Q1 – Q4 rõ ràng cho team & khách hàng.", "Quarterly feature milestones Q1–Q4.", "ROADMAP", ["Q1–Q2: Hoàn thiện lõi & hiệu năng", "Q3: Tích hợp AI & hệ sinh thái plugin", "Q4: Mở rộng doanh nghiệp & bảo mật"], ["4 Giai đoạn", "24 Tính năng", "v2.0"], ["Phát hành định kỳ", "Hạng mục chính", "Phiên bản lớn"]],
  ["tech", "Báo cáo An ninh Mạng & Bảo mật", "Cybersecurity Audit Report", "Đánh giá lỗ hổng, tuân thủ ISO 27001 và kế hoạch phòng thủ.", "Vulnerability assessment & defense plan.", "SECURITY", ["Tổng quan hiện trạng an toàn thông tin", "Phân loại rủi ro & vá lỗ hổng ưu tiên", "Kiến trúc Zero-Trust & sao lưu bất biến"], ["0 Sự cố", "100%", "ISO 27001"], ["Rò rỉ dữ liệu", "Lỗ hổng đã vá", "Chuẩn tuân thủ"]],
  ["tech", "Demo Ứng dụng Di động (Mobile App)", "Mobile App Showcase", "Trình diễn trải nghiệm người dùng, tính năng nổi bật iOS/Android.", "iOS & Android app UX showcase.", "MOBILE APP", ["Giao diện mượt mà 60fps trên iOS & Android", "Đồng bộ đám mây & làm việc ngoại tuyến", "Kế hoạch phát hành App Store & Play Store"], ["4.9 ★", "120K+", "< 25MB"], ["Đánh giá người dùng", "Lượt tải xuống", "Dung lượng gọn"]],
  ["tech", "Phân tích Dữ liệu Big Data & BI", "Big Data & BI Analytics", "Trực quan hóa kho dữ liệu, xu hướng hành vi và dự báo.", "Data warehouse insights & forecasting.", "DATA & BI", ["Hợp nhất dữ liệu đa nguồn theo thời gian thực", "Phát hiện mẫu hành vi & dự báo nhu cầu", "Dashboard điều hành tự động cho lãnh đạo"], ["1.5 TB", "Real-time", "+32%"], ["Dữ liệu xử lý", "Cập nhật trực tiếp", "Hiệu quả ra quyết định"]],
  ["tech", "Chuyển đổi Số Doanh nghiệp", "Digital Transformation Plan", "Số hóa quy trình, ERP, chữ ký số và văn phòng không giấy.", "Process digitization, ERP, paperless office.", "DIGITAL DX", ["Đánh giá mức độ trưởng thành số hiện tại", "Lộ trình số hóa quy trình cốt lõi", "Đào tạo nhân sự & đo lường hiệu quả DX"], ["-60%", "100%", "3 Bước"], ["Thời gian phê duyệt", "Văn bản điện tử", "Lộ trình triển khai"]],
  ["tech", "Báo cáo Đánh giá Hiệu năng (Benchmark)", "Performance Benchmark Report", "So sánh tốc độ, bộ nhớ, thông lượng trước và sau tối ưu.", "Latency, memory, and throughput benchmarks.", "BENCHMARK", ["Môi trường đo kiểm & kịch bản chịu tải", "So sánh kiến trúc Native hiệu năng cao với giải pháp cũ", "Kết luận tối ưu chi phí hạ tầng máy chủ"], ["5.2x", "-68%", "12ms"], ["Tốc độ nhanh hơn", "Giảm RAM tiêu thụ", "P99 Latency"]],
  ["tech", "Quy trình DevOps & CI/CD Pipeline", "DevOps & CI/CD Pipeline", "Tự động hóa build, test, bảo mật và triển khai không gián đoạn.", "Automated build, test, and zero-downtime deploy.", "DEVOPS", ["Kiểm thử tự động & quét mã nguồn tĩnh", "Triển khai Blue-Green / Canary an toàn", "Cảnh báo sự cố & khôi phục trong 1 phút"], ["15/Tuần", "99.5%", "< 3 Phút"], ["Tần suất Deploy", "Tỷ lệ thành công", "Thời gian build"]],
  ["tech", "Báo cáo Sprint Agile & Retrospective", "Agile Sprint Review", "Tổng kết Velocity, hạng mục hoàn thành và cải tiến Sprint tới.", "Velocity, completed stories, retrospective.", "AGILE SPRINT", ["Các tính năng đã hoàn thiện & Demo", "Biểu đồ tiến độ & trở ngại đã gỡ bỏ", "Bài học kinh nghiệm cho Sprint tiếp theo"], ["48 Pts", "95%", "0 Bug P0"], ["Sprint Velocity", "Cam kết đạt được", "Chất lượng bàn giao"]],

  // 5. VN GOV & CORPORATE (10)
  ["vngov", "Báo cáo Tổng kết Công tác Năm", "Annual Operations Summary", "Mẫu trang trọng chuẩn cơ quan, đoàn thể Việt Nam.", "Formal annual report presentation.", "TỔNG KẾT NĂM", ["Kết quả thực hiện nhiệm vụ trọng tâm", "Đánh giá ưu điểm, tồn tại & nguyên nhân", "Phương hướng, nhiệm vụ trọng tâm năm mới"], ["100%", "15/15", "Xuất sắc"], ["Hoàn thành chỉ tiêu", "Đề án đúng hạn", "Xếp loại tập thể"]],
  ["vngov", "Kế hoạch Triển khai Nghị quyết", "Resolution Action Plan", "Cụ thể hóa mục tiêu, giải pháp và phân công trách nhiệm.", "Action plan with clear ownership.", "KẾ HOẠCH", ["Mục tiêu tổng quát & chỉ tiêu cụ thể", "Nhóm nhiệm vụ, giải pháp đột phá", "Phân công đơn vị chủ trì & tiến độ"], ["5 Nhóm", "2026-2030", "100%"], ["Giải pháp trọng tâm", "Giai đoạn thực hiện", "Đơn vị cam kết"]],
  ["vngov", "Hội nghị Cán bộ Công chức / NLĐ", "Annual Staff Conference", "Trình bày báo cáo hoạt động, quy chế và chăm lo đời sống.", "Staff conference report & policies.", "HỘI NGHỊ", ["Kết quả thực hiện quy chế dân chủ", "Chính sách phúc lợi & thi đua khen thưởng", "Giải đáp kiến nghị & ký giao ước thi đua"], ["250+", "+12%", "100%"], ["Đại biểu tham dự", "Cải thiện thu nhập", "Đồng thuận cao"]],
  ["vngov", "Báo cáo Thi đua & Khen thưởng", "Emulation & Awards Report", "Vinh danh tập thể, cá nhân tiêu biểu xuất sắc.", "Recognize top teams and individuals.", "THI ĐUA", ["Phong trào thi đua sáng kiến cải tiến", "Danh sách tập thể & cá nhân điển hình", "Phát động phong trào thi đua giai đoạn mới"], ["18 Tập thể", "65 Cá nhân", "30 Sáng kiến"], ["Cờ thi đua", "Chiến sĩ thi đua", "Áp dụng hiệu quả"]],
  ["vngov", "Tờ trình Đề án Đầu tư Công / Dự án", "Investment Project Brief", "Trình bày sự cần thiết, quy mô, nguồn vốn và hiệu quả kinh tế-xã hội.", "Feasibility, scale, funding, and impact.", "ĐỀ ÁN", ["Căn cứ pháp lý & sự cần thiết đầu tư", "Quy mô hạng mục & tổng mức đầu tư", "Hiệu quả kinh tế - xã hội & kiến nghị"], ["2026-2028", "Đạt chuẩn", "Khả thi cao"], ["Thời gian thực hiện", "Hồ sơ pháp lý", "Đánh giá thẩm định"]],
  ["vngov", "Hội thảo Khoa học & Chuyên đề", "Thematic Symposium Deck", "Dành cho diễn giả trình bày tham luận tại hội thảo.", "Keynote speech & panel symposium.", "HỘI THẢO", ["Đặt vấn đề & thực trạng hiện nay", "Kinh nghiệm thực tiễn & mô hình hay", "Kiến nghị chính sách & giải pháp triển khai"], ["3 Tham luận", "200+ Khách", "5 Kiến nghị"], ["Chuyên đề chính", "Đại biểu tham dự", "Đề xuất trọng tâm"]],
  ["vngov", "Báo cáo Sơ kết 6 Tháng Đầu Năm", "Mid-Year Review Report", "Đánh giá tiến độ nửa năm và giải pháp tăng tốc 6 tháng cuối.", "H1 progress review & H2 acceleration.", "SƠ KẾT 6 THÁNG", ["Kết quả nổi bật 6 tháng đầu năm", "Các nhiệm vụ chậm tiến độ cần tháo gỡ", "Giải pháp hoàn thành vượt mức kế hoạch năm"], ["54%", "100%", "6 Tháng"], ["Tiến độ cả năm", "Đảm bảo chất lượng", "Chặng nước rút"]],
  ["vngov", "Tập huấn An toàn Lao động & PCCC", "Safety & Fire Prevention Training", "Hướng dẫn quy tắc an toàn, phòng cháy và xử lý khẩn cấp.", "Workplace safety & fire drill training.", "AN TOÀN PCCC", ["Nhận diện nguy cơ mất an toàn & cháy nổ", "Quy trình xử lý sự cố 4 bước tại chỗ", "Thực hành sử dụng phương tiện PCCC"], ["0 Tai nạn", "4 Tại chỗ", "100%"], ["Mục tiêu an toàn", "Phương châm PCCC", "Nhân sự được tập huấn"]],
  ["vngov", "Báo cáo Kiểm tra & Giám sát", "Inspection & Compliance Report", "Trình bày kết quả kiểm tra định kỳ, phát hiện và khắc phục.", "Audit findings and corrective actions.", "GIÁM SÁT", ["Phạm vi, đối tượng & nội dung kiểm tra", "Kết quả đạt được & hạn chế cần chấn chỉnh", "Thời hạn khắc phục & theo dõi sau kiểm tra"], ["12 Đơn vị", "96%", "30 Ngày"], ["Được kiểm tra", "Tuân thủ quy định", "Hoàn tất khắc phục"]],
  ["vngov", "Lễ Kỷ niệm & Vinh danh Truyền thống", "Anniversary & Celebration", "Slide trình chiếu trang trọng cho lễ kỷ niệm thành lập.", "Formal anniversary celebration deck.", "KỶ NIỆM", ["Chặng đường lịch sử hình thành & phát triển", "Những thành tựu tự hào qua các thời kỳ", "Tri ân các thế hệ & khát vọng tương lai"], ["20 Năm", "50+ Giải", "Vững bước"], ["Hành trình phát triển", "Danh hiệu cao quý", "Tầm nhìn mới"]],

  // 6. CREATIVE & DESIGN (10)
  ["creative", "Portfolio Cá nhân Sáng tạo", "Creative Personal Portfolio", "Trưng bày dự án nổi bật, kỹ năng và thông tin liên hệ.", "Showcase projects, skills, and contact.", "PORTFOLIO", ["Giới thiệu bản thân & phong cách thiết kế", "3 dự án tiêu biểu nhất & vai trò thực hiện", "Kỹ năng chuyên môn & thông tin hợp tác"], ["40+ Dự án", "6 Năm", "100%"], ["Đã hoàn thành", "Kinh nghiệm thiết kế", "Khách hàng hài lòng"]],
  ["creative", "Bộ Nhận diện Thương hiệu (Brand Book)", "Brand Guidelines Book", "Quy chuẩn Logo, bảng màu, Typography và ứng dụng thực tế.", "Logo, colors, typography & usage rules.", "BRAND BOOK", ["Cấu trúc Logo, khoảng cách an toàn & cấm kỵ", "Bảng màu chính, màu phụ & hệ thống font", "Ứng dụng trên ấn phẩm văn phòng & số"], ["4 Màu chuẩn", "2 Font", "100%"], ["Hệ màu thương hiệu", "Bộ chữ đồng bộ", "Quy chuẩn áp dụng"]],
  ["creative", "Moodboard & Ý tưởng Thiết kế", "Design Moodboard Concept", "Trình bày cảm hứng thị giác, chất liệu và phong cách.", "Visual inspiration, textures, and tone.", "MOODBOARD", ["Từ khóa cảm xúc & phong cách chủ đạo", "Bảng màu & chất liệu gợi ý", "Định hướng mỹ thuật cho giai đoạn triển khai"], ["3 Concept", "Minimal", "2026"], ["Phương án đề xuất", "Phong cách chủ đạo", "Xu hướng thiết kế"]],
  ["creative", "Concept Sự kiện & Triển lãm", "Event & Exhibition Concept", "Ý tưởng không gian, sân khấu, ánh sáng và trải nghiệm khách.", "Stage, lighting, and visitor experience.", "EXHIBITION", ["Chủ đề sáng tạo & câu chuyện không gian", "Phân khu trải nghiệm tương tác đa giác quan", "Sơ đồ luồng di chuyển & điểm check-in"], ["1,500 m²", "5 Phân khu", "10,000+"], ["Không gian trưng bày", "Trải nghiệm chủ đề", "Lượt khách dự kiến"]],
  ["creative", "Kịch bản Video / TVC Quảng cáo", "Video & TVC Storyboard", "Tóm tắt ý tưởng, phân cảnh (Storyboard) và kế hoạch quay.", "Concept, storyboard, and shoot schedule.", "STORYBOARD", ["Big Idea & thông điệp 30 giây ấn tượng", "Phân cảnh chi tiết: Mở đầu – Cao trào – CTA", "Lịch sản xuất, bối cảnh & hậu kỳ"], ["30 Giây", "12 Cảnh", "4K HDR"], ["Thời lượng TVC", "Khung hình chính", "Chuẩn phát hành"]],
  ["creative", "UI/UX Design Case Study", "UI/UX Case Study Deck", "Trình bày quy trình nghiên cứu người dùng, Wireframe và kết quả.", "User research, wireframe, prototype & impact.", "UX CASE STUDY", ["Phát hiện vấn đề qua phỏng vấn người dùng", "Giải pháp Wireframe, Design System & Prototype", "Kết quả Usability Testing sau khi ra mắt"], ["+45%", "-38%", "4.8/5"], ["Tỷ lệ hoàn tất tác vụ", "Giảm lỗi thao tác", "Điểm SUS hài lòng"]],
  ["creative", "Lookbook Bộ sưu tập Thời trang", "Fashion Collection Lookbook", "Phong cách tối giản sang trọng làm nổi bật sản phẩm.", "Editorial minimalist fashion lookbook.", "LOOKBOOK", ["Cảm hứng mùa mốt & chất liệu bền vững", "Điểm nhấn phom dáng & bảng màu chủ đạo", "Bộ sưu tập ứng dụng & đặt hàng"], ["24 Mẫu", "100%", "SS 2026"], ["Thiết kế mới", "Vải tự nhiên", "Bộ sưu tập"]],
  ["creative", "Ý tưởng Kiến trúc & Nội thất", "Architecture & Interior Pitch", "Trình bày công năng, ánh sáng tự nhiên và vật liệu.", "Space planning, lighting, and materials.", "INTERIOR", ["Phân tích hiện trạng & yêu cầu gia chủ", "Giải pháp mặt bằng công năng & thông gió", "Bảng vật liệu hoàn thiện & dự toán"], ["120 m²", "Hiện đại", "45 Ngày"], ["Diện tích thiết kế", "Phong cách chủ đạo", "Tiến độ thi công"]],
  ["creative", "Trình bày Nhiếp ảnh Nghệ thuật", "Photography Showcase Deck", "Nền tối tôn vinh hình ảnh và câu chuyện đằng sau ống kính.", "Dark gallery deck for photography.", "PHOTOGRAPHY", ["Câu chuyện thị giác & ánh sáng tự nhiên", "Bộ ảnh chọn lọc theo chủ đề", "Thông số kỹ thuật & bản quyền sử dụng"], ["36 Ảnh", "RAW 16-bit", "Gallery"], ["Tuyển tập chính", "Chất lượng in ấn", "Trưng bày triển lãm"]],
  ["creative", "Tạp chí Số & Ấn phẩm Editorial", "Digital Magazine Editorial", "Bố cục tạp chí thanh lịch, nhấn mạnh chữ và khoảng trắng.", "Clean editorial magazine layout.", "EDITORIAL", ["Câu chuyện trang bìa & góc nhìn chuyên sâu", "Phỏng vấn nhân vật truyền cảm hứng", "Xu hướng văn hóa & phong cách sống"], ["Số 12", "68 Trang", "2026"], ["Ấn phẩm đặc biệt", "Nội dung biên tập", "Phát hành định kỳ"]],

  // 7. HEALTH & WELLNESS (10)
  ["health", "Báo cáo Y khoa & Ca Lâm sàng", "Clinical Case Presentation", "Trình bày bệnh sử, chẩn đoán, phác đồ điều trị và theo dõi.", "History, diagnosis, treatment & follow-up.", "MEDICAL CASE", ["Thông tin ca bệnh & triệu chứng lâm sàng", "Kết quả cận lâm sàng & chẩn đoán phân biệt", "Phác đồ điều trị & đánh giá hồi phục"], ["100%", "14 Ngày", "Ổn định"], ["Tuân thủ phác đồ", "Thời gian điều trị", "Tiên lượng bệnh nhân"]],
  ["health", "Truyền thông Sức khỏe Cộng đồng", "Public Health Awareness", "Trình bày dễ hiểu về phòng bệnh, tiêm chủng và lối sống lành mạnh.", "Disease prevention & healthy habits.", "HEALTHCARE", ["Thực trạng & dấu hiệu nhận biết sớm", "5 nguyên tắc phòng ngừa hiệu quả tại nhà", "Địa chỉ tư vấn & hỗ trợ y tế tin cậy"], ["5 Bước", "100%", "24/7"], ["Phòng ngừa chủ động", "Khuyến cáo chuẩn", "Đường dây nóng"]],
  ["health", "Kế hoạch Dinh dưỡng & Fitness", "Nutrition & Fitness Plan", "Lịch tập luyện, thực đơn cân bằng calo và theo dõi chỉ số.", "Workout schedule & macro nutrition plan.", "WELLNESS", ["Đánh giá chỉ số cơ thể (BMI, TDEE)", "Thực đơn khoa học giàu đạm & chất xơ", "Lịch tập 4 buổi/tuần & theo dõi tiến bộ"], ["12 Tuần", "1,800 kcal", "4 Buổi"], ["Lộ trình mục tiêu", "Năng lượng/ngày", "Tập luyện mỗi tuần"]],
  ["health", "Giới thiệu Bệnh viện / Phòng khám", "Clinic & Hospital Profile", "Giới thiệu chuyên khoa, đội ngũ bác sĩ và trang thiết bị.", "Specialties, doctors & medical equipment.", "CLINIC", ["Đội ngũ bác sĩ chuyên khoa giàu kinh nghiệm", "Hệ thống máy móc chẩn đoán hiện đại", "Quy trình đặt khám nhanh & chăm sóc tận tâm"], ["15 Khoa", "50+ Bác sĩ", "4.9 ★"], ["Chuyên khoa mũi nhọn", "Chuyên gia đầu ngành", "Đánh giá bệnh nhân"]],
  ["health", "Nghiên cứu Dược phẩm & Thử nghiệm", "Pharmaceutical Research Deck", "Trình bày cơ chế tác dụng, độ an toàn và hiệu quả lâm sàng.", "Mechanism, safety, and trial outcomes.", "PHARMA", ["Cơ chế tác động & điểm ưu việt hoạt chất", "Dữ liệu an toàn qua các pha thử nghiệm", "Hướng dẫn chỉ định & bảo quản chuẩn"], ["Pha III", "94.5%", "GMP-WHO"], ["Giai đoạn thử nghiệm", "Hiệu quả đáp ứng", "Chuẩn sản xuất"]],
  ["health", "Chăm sóc Sức khỏe Tinh thần", "Mental Health & Mindfulness", "Quản lý căng thẳng, cân bằng công việc và giấc ngủ ngon.", "Stress management & work-life balance.", "MINDFULNESS", ["Nhận diện dấu hiệu kiệt sức (Burnout)", "Kỹ thuật hít thở & thiền 10 phút mỗi ngày", "Xây dựng thói quen ngủ sâu & tích cực"], ["10 Phút", "7-8 Giờ", "+40%"], ["Thư giãn mỗi ngày", "Giấc ngủ chuẩn", "Cải thiện tập trung"]],
  ["health", "An toàn Vệ sinh Thực phẩm", "Food Safety & Hygiene", "Quy chuẩn HACCP, kiểm soát nguồn nguyên liệu và bảo quản.", "HACCP standards & kitchen hygiene.", "FOOD SAFETY", ["Nguyên tắc 1 chiều từ sơ chế đến thành phẩm", "Kiểm soát nhiệt độ bảo quản & hạn sử dụng", "Kiểm tra định kỳ & lưu mẫu thực phẩm"], ["100%", "HACCP", "0 Vi phạm"], ["Nguyên liệu sạch", "Tiêu chuẩn quốc tế", "Cam kết an toàn"]],
  ["health", "Hội thảo Y tế Dự phòng", "Preventive Medicine Forum", "Cập nhật kiến thức tầm soát sớm và vaccine bảo vệ.", "Early screening & vaccination updates.", "PREVENTIVE", ["Tầm quan trọng của khám tầm soát định kỳ", "Lịch tiêm chủng khuyến nghị theo độ tuổi", "Thảo luận chuyên gia & giải đáp thắc mắc"], ["2 Lần/Năm", "90%+", "Chủ động"], ["Khám định kỳ", "Hiệu quả phòng ngừa", "Bảo vệ gia đình"]],
  ["health", "Giới thiệu Thiết bị Y tế Công nghệ cao", "Medical Device Showcase", "Trình bày thông số kỹ thuật, chứng nhận FDA/CE và bảo hành.", "Specs, FDA/CE certification & warranty.", "MEDTECH", ["Công nghệ chẩn đoán hình ảnh độ phân giải cao", "Tích hợp AI hỗ trợ bác sĩ đọc kết quả nhanh", "Chứng nhận quốc tế & bảo trì tận nơi"], ["CE / FDA", "-50%", "36 Tháng"], ["Chứng nhận an toàn", "Giảm thời gian chụp", "Bảo hành chính hãng"]],
  ["health", "Chương trình Khám Sức khỏe Doanh nghiệp", "Corporate Health Checkup", "Gói khám định kỳ cho nhân viên, quy trình lấy mẫu và báo cáo.", "Employee checkup packages & reporting.", "CORP HEALTH", ["Danh mục khám tổng quát & tầm soát chuyên sâu", "Tổ chức lấy mẫu tận nơi tiết kiệm thời gian", "Báo cáo sức khỏe tổng thể & tư vấn bác sĩ"], ["3 Gói", "24 Giờ", "100%"], ["Linh hoạt ngân sách", "Trả kết quả online", "Bảo mật hồ sơ"]],

  // 8. REAL ESTATE & CONSTRUCTION (10)
  ["realestate", "Giới thiệu Dự án Bất động sản", "Real Estate Project Pitch", "Vị trí vàng, tiện ích đẳng cấp, pháp lý và tiềm năng tăng giá.", "Prime location, amenities & ROI.", "REAL ESTATE", ["Vị trí kết nối trung tâm & hạ tầng đồng bộ", "Hệ sinh thái tiện ích nội khu chuẩn 5 sao", "Pháp lý minh bạch & chính sách ưu đãi"], ["3.2 Ha", "35+ Tiện ích", "Sổ hồng"], ["Quy mô dự án", "Chuẩn sống xanh", "Pháp lý lâu dài"]],
  ["realestate", "Báo cáo Tiến độ Thi công Công trình", "Construction Progress Report", "Cập nhật khối lượng hoàn thành, nhân lực, vật tư và an toàn.", "Milestones, labor, materials & safety.", "CONSTRUCTION", ["Tiến độ các hạng mục kết cấu & hoàn thiện", "Kiểm soát chất lượng vật tư & nghiệm thu", "Kế hoạch đẩy nhanh tiến độ tháng tới"], ["78%", "120 Công nhân", "Đúng hạn"], ["Khối lượng hoàn thành", "Nhân lực công trường", "Cam kết bàn giao"]],
  ["realestate", "Mặt bằng & Tiện ích Căn hộ Mẫu", "Apartment Floorplan Showcase", "Giới thiệu các loại căn 1PN–3PN, hướng nhìn và nội thất bàn giao.", "1BR–3BR floorplans & interior specs.", "FLOORPLAN", ["Thiết kế tối ưu ánh sáng & đón gió tự nhiên", "Đa dạng diện tích từ 52m² đến 115m²", "Danh mục vật liệu bàn giao cao cấp"], ["52-115 m²", "100%", "Q4/2026"], ["Diện tích linh hoạt", "Căn hộ có ban công", "Dự kiến bàn giao"]],
  ["realestate", "Phân tích Cơ hội Đầu tư Địa ốc", "Property Investment Analysis", "So sánh giá khu vực, tỷ suất cho thuê và biên độ tăng trưởng.", "Market comps, rental yield & growth.", "INVESTMENT", ["Động lực tăng trưởng hạ tầng khu vực", "Dòng tiền cho thuê ổn định hàng năm", "Kịch bản thanh khoản & lợi nhuận 3–5 năm"], ["7.5%/Năm", "+18%", "3-5 Năm"], ["Tỷ suất cho thuê", "Tăng giá kỳ vọng", "Chu kỳ đầu tư"]],
  ["realestate", "Đề xuất Thiết kế Kiến trúc Công trình", "Architectural Design Proposal", "Ý tưởng hình khối, cảnh quan xanh và giải pháp tiết kiệm năng lượng.", "Form, green landscape & energy efficiency.", "ARCHITECTURE", ["Ngôn ngữ kiến trúc hiện đại hài hòa cảnh quan", "Giải pháp chống nóng & chiếu sáng tự nhiên", "Phối cảnh 3D mặt đứng & không gian chung"], ["EDGE", "45%", "2026"], ["Chuẩn công trình xanh", "Mật độ cây xanh", "Thiết kế mới"]],
  ["realestate", "Hồ sơ Đấu thầu Xây dựng", "Construction Bid Proposal", "Năng lực nhà thầu, biện pháp thi công và cam kết chất lượng.", "Contractor profile, methodology & QA.", "BIDDING", ["Năng lực tài chính & máy móc thiết bị", "Biện pháp thi công an toàn & tối ưu chi phí", "Các công trình tương tự đã hoàn thành"], ["25+ Dự án", "ISO 9001", "100%"], ["Công trình tiêu biểu", "Quản lý chất lượng", "Đúng tiến độ"]],
  ["realestate", "Báo cáo Nghiệm thu & Bàn giao", "Handover & Inspection Report", "Danh mục kiểm tra kỹ thuật, hoàn công và bảo hành công trình.", "Checklist, as-built docs & warranty.", "HANDOVER", ["Kết quả nghiệm thu kỹ thuật từng hạng mục", "Hồ sơ hoàn công & hướng dẫn vận hành", "Cam kết bảo hành kết cấu & thiết bị"], ["100%", "0 Lỗi nặng", "24 Tháng"], ["Hạng mục đạt chuẩn", "Kiểm định kỹ thuật", "Bảo hành bảo trì"]],
  ["realestate", "Quy hoạch Đô thị Xanh & Thông minh", "Smart Green Urban Planning", "Phân khu chức năng, giao thông công cộng và không gian mở.", "Zoning, transit, and open green spaces.", "URBAN PLAN", ["Quy hoạch tích hợp Sống – Làm việc – Giải trí", "Hạ tầng giao thông thông minh & xe điện", "Công viên trung tâm & hồ điều hòa sinh thái"], ["120 Ha", "40% Xanh", "Smart City"], ["Tổng diện tích", "Không gian mặt nước", "Đô thị thông minh"]],
  ["realestate", "Bảng giá & Chính sách Bán hàng", "Pricing & Sales Policy", "Tiến độ thanh toán, hỗ trợ lãi suất và chiết khấu thanh toán sớm.", "Payment schedule, loans & discounts.", "SALES POLICY", ["Khung giá bán cạnh tranh theo từng phân khu", "Tiến độ thanh toán giãn nhẹ 12 đợt", "Chiết khấu lên đến 8% & hỗ trợ vay 70%"], ["8%", "70%", "18 Tháng"], ["Chiết khấu sớm", "Hỗ trợ vay NH", "Ân hạn nợ gốc"]],
  ["realestate", "Quản lý Vận hành Tòa nhà", "Building Operations Report", "Báo cáo vận hành kỹ thuật, an ninh, vệ sinh và phí dịch vụ.", "MEP, security, housekeeping & budget.", "OPERATIONS", ["Vận hành hệ thống điện, nước, thang máy 24/7", "An ninh đa lớp & kiểm soát ra vào thông minh", "Minh bạch quỹ bảo trì & tiếp nhận phản hồi"], ["99.8%", "24/7", "4.8/5"], ["Hệ thống ổn định", "An ninh trực chiến", "Hài lòng cư dân"]],

  // 9. EVENTS & TRAVEL (10)
  ["events", "Lịch trình Du lịch 3 Ngày 2 Đêm", "3D2N Travel Itinerary", "Lịch trình chi tiết từng ngày, điểm tham quan, ẩm thực và chi phí.", "Day-by-day itinerary, food & budget.", "TRAVEL 3D2N", ["Ngày 1: Di chuyển, nhận phòng & khám phá phố cổ", "Ngày 2: Tour biển đảo, trải nghiệm đặc sản địa phương", "Ngày 3: Check-in bình minh, mua quà & trở về"], ["3N2Đ", "8 Điểm đến", "4.5 Triệu"], ["Thời gian", "Lịch trình chọn lọc", "Chi phí dự kiến/người"]],
  ["events", "Kế hoạch Tổ chức Sự kiện & Gala", "Event & Gala Dinner Plan", "Chủ đề, kịch bản chương trình, âm thanh ánh sáng và phân công.", "Theme, rundown, AV & logistics.", "GALA NIGHT", ["Ý tưởng chủ đề & trang trí sân khấu", "Kịch bản chi tiết từ đón khách đến bế mạc", "Checklist hậu cần, MC & nghệ sĩ biểu diễn"], ["300 Khách", "4 Giờ", "100%"], ["Quy mô tiệc", "Thời lượng chương trình", "Kịch bản chặt chẽ"]],
  ["events", "Kịch bản Hội nghị Khách hàng", "Customer Summit Agenda", "Lịch trình hội nghị, diễn giả, tiệc tri ân và quà tặng.", "Summit agenda, speakers & appreciation.", "SUMMIT", ["Đón tiếp, triển lãm sản phẩm & kết nối", "Phiên thảo luận xu hướng & ra mắt tính năng", "Vinh danh đối tác & tiệc giao lưu thân mật"], ["500 Khách", "6 Diễn giả", "1 Ngày"], ["Đối tác tham dự", "Chuyên gia chia sẻ", "Chương trình trọn vẹn"]],
  ["events", "Chương trình Team Building Công ty", "Company Team Building", "Các trò chơi gắn kết, chia đội và lịch trình nghỉ dưỡng.", "Team games, squads & resort schedule.", "TEAM BUILDING", ["Khởi động chia đội & khẩu hiệu tinh thần", "Chuỗi thử thách liên hoàn bãi biển", "Gala lửa trại & trao giải đội chiến thắng"], ["4 Đội", "6 Trò chơi", "100%"], ["Thi đấu sôi nổi", "Gắn kết đồng đội", "Năng lượng tích cực"]],
  ["events", "Lễ Ra mắt Thương hiệu / Khai trương", "Grand Opening & Launch", "Nghi thức cắt băng, trải nghiệm sản phẩm và truyền thông báo chí.", "Ribbon cutting, demo & PR coverage.", "GRAND OPENING", ["Nghi thức khai trương & phát biểu lãnh đạo", "Tham quan trải nghiệm không gian mới", "Ưu đãi ngày vàng & giao lưu báo chí"], ["200+ Khách", "20 Báo chí", "30% OFF"], ["Khách mời VIP", "Đơn vị truyền thông", "Ưu đãi khai trương"]],
  ["events", "Festival Âm nhạc & Văn hóa", "Music & Culture Festival", "Lineup nghệ sĩ, sơ đồ sân khấu, bán vé và an ninh.", "Artist lineup, map, tickets & safety.", "FESTIVAL", ["Dàn nghệ sĩ khách mời & khung giờ biểu diễn", "Khu ẩm thực, gian hàng nghệ thuật & check-in", "Sơ đồ cổng vào, bãi xe & y tế trực chiến"], ["10,000+", "12 Nghệ sĩ", "2 Đêm"], ["Khán giả tham dự", "Biểu diễn bùng nổ", "Lễ hội âm nhạc"]],
  ["events", "Giới thiệu Điểm đến Du lịch", "Destination Showcase", "Quảng bá cảnh đẹp, văn hóa, mùa đẹp nhất và lưu trú.", "Attractions, culture, best season & stays.", "DESTINATION", ["Vẻ đẹp thiên nhiên & di sản văn hóa đặc sắc", "Ẩm thực địa phương không thể bỏ lỡ", "Gợi ý khách sạn, di chuyển & thời điểm đẹp"], ["Tháng 3-8", "Top 10", "5 Sao"], ["Mùa đẹp nhất", "Điểm đến yêu thích", "Trải nghiệm nghỉ dưỡng"]],
  ["events", "Đề xuất Tour Du lịch Doanh nghiệp", "Corporate Tour Proposal", "Trọn gói vận chuyển, khách sạn, hướng dẫn viên và báo giá.", "All-inclusive corporate tour package.", "MICE TOUR", ["Lịch trình kết hợp hội nghị & tham quan", "Tiêu chuẩn khách sạn 4-5 sao & thực đơn riêng", "Báo giá trọn gói & chính sách bảo hiểm"], ["Trọn gói", "4-5 Sao", "100%"], ["Không phát sinh", "Chuẩn lưu trú", "Bảo hiểm du lịch"]],
  ["events", "Chương trình & Kỷ niệm Lễ cưới", "Wedding Program & Memories", "Slide câu chuyện tình yêu và lịch trình lễ thành hôn lãng mạn.", "Love story & wedding ceremony rundown.", "WEDDING", ["Hành trình gặp gỡ & khoảnh khắc đáng nhớ", "Nghi thức lễ thành hôn & lời cảm ơn", "Tiệc mừng, âm nhạc & lưu giữ kỷ niệm"], ["17:30", "18:30", "Forever"], ["Đón khách", "Khai tiệc", "Hạnh phúc trọn đời"]],
  ["events", "Workshop & Meetup Cộng đồng", "Community Meetup Deck", "Giới thiệu cộng đồng, chia sẻ kinh nghiệm và Networking.", "Community intro, lightning talks & networking.", "COMMUNITY", ["Chào mừng thành viên mới & tin tức cộng đồng", "3 bài chia sẻ nhanh (Lightning Talks)", "Giao lưu mở (Open Networking) & chụp ảnh"], ["100+ Thành viên", "3 Talks", "Miễn phí"], ["Tham gia trực tiếp", "Chia sẻ thực chiến", "Cộng đồng mở"]],

  // 10. PERSONAL & PRODUCTIVITY (10)
  ["personal", "CV / Hồ sơ Xin việc Trực quan", "Visual Resume / CV Deck", "Gây ấn tượng với nhà tuyển dụng bằng slide kinh nghiệm & thành tựu.", "Stand out with a visual resume deck.", "RESUME / CV", ["Tóm tắt chuyên môn & giá trị mang lại", "Kinh nghiệm làm việc & dự án đạt kết quả cao", "Học vấn, chứng chỉ & thông tin liên hệ"], ["5+ Năm", "15 Dự án", "Sẵn sàng"], ["Kinh nghiệm", "Thành tích nổi bật", "Nhận việc ngay"]],
  ["personal", "Mục tiêu Cá nhân Năm 2026", "2026 Personal Goals & Vision", "Bảng mục tiêu Sự nghiệp, Tài chính, Sức khỏe và Học tập.", "Career, finance, health & learning goals.", "GOALS 2026", ["3 mục tiêu đột phá về sự nghiệp & thu nhập", "Thói quen sức khỏe & đọc sách mỗi ngày", "Lịch rà soát tiến độ hàng tháng"], ["4 Khía cạnh", "24 Cuốn sách", "100%"], ["Cân bằng cuộc sống", "Mục tiêu đọc sách", "Kỷ luật bản thân"]],
  ["personal", "Quản lý Tài chính Cá nhân", "Personal Finance Blueprint", "Quy tắc 50/30/20, quỹ dự phòng và kế hoạch đầu tư dài hạn.", "50/30/20 rule, emergency fund & investing.", "FINANCE", ["Phân bổ thu nhập thông minh 50 / 30 / 20", "Xây dựng quỹ dự phòng 6 tháng chi tiêu", "Đa dạng hóa kênh tiết kiệm & đầu tư"], ["50/30/20", "6 Tháng", "+15%/Năm"], ["Nguyên tắc phân bổ", "Quỹ dự phòng", "Mục tiêu tích lũy"]],
  ["personal", "Tóm tắt Sách Hay (Book Summary)", "Book Summary Presentation", "Trình bày ý tưởng cốt lõi, trích dẫn đắt giá và bài học ứng dụng.", "Key takeaways, quotes & action items.", "BOOK NOTES", ["Bối cảnh cuốn sách & thông điệp trung tâm", "3 bài học giá trị nhất từ tác giả", "Kế hoạch áp dụng ngay vào công việc"], ["3 Bài học", "5 Trích dẫn", "5/5 ★"], ["Đúc kết ngắn gọn", "Câu nói ấn tượng", "Đánh giá cá nhân"]],
  ["personal", "Kế hoạch Học Ngoại ngữ 6 Tháng", "6-Month Language Learning Plan", "Lộ trình Nghe – Nói – Đọc – Viết và mục tiêu IELTS/TOEIC.", "Structured 6-month language roadmap.", "LANGUAGE", ["Xây dựng nền tảng từ vựng & phát âm chuẩn", "Luyện nghe nói thực chiến 45 phút mỗi ngày", "Thi thử định kỳ & đạt chứng chỉ mục tiêu"], ["6 Tháng", "45 Phút/Ngày", "IELTS 7.0+"], ["Thời gian cam kết", "Thói quen hàng ngày", "Mục tiêu đầu ra"]],
  ["personal", "Nhật ký Dự án Cá nhân (Side Project)", "Side Project Showcase", "Trình bày ý tưởng, quá trình tự xây dựng và bài học rút ra.", "Idea, build journey, and lessons learned.", "SIDE PROJECT", ["Từ ý tưởng cá nhân đến sản phẩm chạy thật", "Công nghệ sử dụng & thách thức kỹ thuật", "Kết quả ban đầu & kế hoạch nâng cấp"], ["v1.0", "100%", "Open"], ["Phiên bản đầu tiên", "Tự tay xây dựng", "Tiếp tục phát triển"]],
  ["personal", "Thuyết trình Phong cách TED Talk", "TED-Style Storytelling Deck", "Tối giản chữ, hình khối mạnh mẽ, tập trung vào câu chuyện.", "Minimalist big-idea storytelling deck.", "STORYTELLING", ["Một câu hỏi lớn khơi gợi tò mò khán giả", "Câu chuyện cá nhân & bước ngoặt nhận thức", "Thông điệp hành động đọng lại sau bài nói"], ["1 Ý tưởng", "18 Phút", "Truyền cảm hứng"], ["Trọng tâm duy nhất", "Thời lượng chuẩn", "Tác động cảm xúc"]],
  ["personal", "Bản đồ Tư duy (Mindmap Slide)", "Visual Mindmap Presentation", "Hệ thống hóa ý tưởng theo nhánh rõ ràng, trực quan dễ nhớ.", "Structured visual mindmap overview.", "MINDMAP", ["Chủ đề trung tâm & 3 nhánh tư duy chính", "Phân rã chi tiết giải pháp theo từng nhánh", "Tổng hợp ưu tiên hành động ngay"], ["1 Trọng tâm", "3 Nhánh lớn", "9 Hành động"], ["Cấu trúc tư duy", "Phân loại rõ ràng", "Dễ dàng thực thi"]],
  ["personal", "Đánh giá Bản thân (Self-Review)", "Annual Self-Review Deck", "Chuẩn bị cho buổi đánh giá hiệu suất & đề xuất thăng tiến.", "Performance self-review & promotion pitch.", "SELF REVIEW", ["Thành tựu định lượng đã đóng góp trong năm", "Kỹ năng mới đã trau dồi & hỗ trợ đồng đội", "Mục tiêu phát triển & kỳ vọng vai trò mới"], ["120%", "5 Dự án", "Senior+"], ["Vượt chỉ tiêu giao", "Đóng góp nổi bật", "Mục tiêu thăng tiến"]],
  ["personal", "Kế hoạch Khởi nghiệp Cá nhân (Solo)", "Solopreneur Launch Plan", "Xây dựng sản phẩm số, thương hiệu cá nhân và thu nhập bền vững.", "Digital product & solo business plan.", "SOLOPRENEUR", ["Chọn thị trường ngách & sản phẩm MVP gọn", "Xây dựng kênh nội dung thu hút khách tự nhiên", "Tự động hóa bán hàng & chăm sóc khách hàng"], ["30 Ngày", "MVP", "Tự do"], ["Ra mắt bản đầu", "Tinh gọn chi phí", "Phát triển bền vững"]],
];

export const SLIDE_TEMPLATES: SlideTemplateMeta[] = RAW_SPECS.map((spec, idx) => ({
  id: `tpl_${String(idx + 1).padStart(3, "0")}_${spec[0]}`,
  category: spec[0],
  nameVi: spec[1],
  nameEn: spec[2],
  descVi: spec[3],
  descEn: spec[4],
  palette: PALETTES[idx % PALETTES.length],
  transition: TRANS_CYCLE[idx % TRANS_CYCLE.length],
  animation: ANIM_CYCLE[idx % ANIM_CYCLE.length],
  tag: spec[5],
  bullets: spec[6],
  stats: [
    { val: spec[7][0], label: spec[8][0] },
    { val: spec[7][1], label: spec[8][1] },
    { val: spec[7][2], label: spec[8][2] },
  ],
  closing: "Cảm ơn đã lắng nghe! • Thank You!",
}));

function makeEl(partial: Partial<SlideElement> & Pick<SlideElement, "type" | "x" | "y" | "w" | "h" | "text">): SlideElement {
  return {
    id: nextId("el"),
    src: null,
    shape: "rounded",
    font_size: 20,
    bold: false,
    italic: false,
    underline: false,
    align: "left",
    color: "#111827",
    bg: null,
    border_color: null,
    border_radius: 10,
    opacity: 1,
    animation: "none",
    anim_delay: 0,
    anim_duration: 0.55,
    ...partial,
  };
}

export function buildDeckFromTemplate(tpl: SlideTemplateMeta, lang: "vi" | "en" = "vi"): DeckData {
  const p = tpl.palette;
  const title = lang === "en" ? tpl.nameEn : tpl.nameVi;
  const subtitle = lang === "en" ? tpl.descEn : tpl.descVi;
  const anim = tpl.animation;

  const slides: SlideData[] = [
    // Slide 1: Cover
    {
      id: nextId("s"),
      background: p.coverBg,
      transition: tpl.transition,
      transition_duration: 0.5,
      notes: `${title} — ${subtitle}`,
      elements: [
        makeEl({
          type: "shape",
          shape: "pill",
          x: 7,
          y: 14,
          w: 26,
          h: 9,
          text: tpl.tag,
          font_size: 14,
          bold: true,
          align: "center",
          color: p.textLight,
          bg: "rgba(255,255,255,0.18)",
          border_radius: 999,
          animation: "fadeIn",
          anim_delay: 0.05,
        }),
        makeEl({
          type: "text",
          x: 7,
          y: 28,
          w: 86,
          h: 28,
          text: title,
          font_size: 42,
          bold: true,
          color: p.textLight,
          animation: anim,
          anim_delay: 0.15,
        }),
        makeEl({
          type: "text",
          x: 7,
          y: 57,
          w: 78,
          h: 16,
          text: subtitle,
          font_size: 20,
          color: "rgba(255,255,255,0.88)",
          animation: "flyUp",
          anim_delay: 0.3,
        }),
        makeEl({
          type: "text",
          x: 7,
          y: 82,
          w: 86,
          h: 9,
          text: lang === "en" ? "MrOffice Slide • Developed by Nguyễn Thanh" : "MrOffice Slide • Phát triển bởi Nguyễn Thanh",
          font_size: 13,
          color: "rgba(255,255,255,0.72)",
          animation: "fadeIn",
          anim_delay: 0.45,
        }),
      ],
    },
    // Slide 2: 3 Key Pillars
    {
      id: nextId("s"),
      background: p.slideBg,
      transition: tpl.transition,
      transition_duration: 0.45,
      notes: lang === "en" ? "Key agenda and 3 core pillars." : "Nội dung trọng tâm gồm 3 trụ cột chính.",
      elements: [
        makeEl({
          type: "text",
          x: 6,
          y: 7,
          w: 88,
          h: 14,
          text: lang === "en" ? "01. Key Highlights & Agenda" : "01. Nội dung trọng tâm",
          font_size: 30,
          bold: true,
          color: p.textDark,
          animation: "flyLeft",
          anim_delay: 0.05,
        }),
        ...tpl.bullets.map((b, i) =>
          makeEl({
            type: "shape",
            shape: "rounded",
            x: 6 + i * 30.5,
            y: 28,
            w: 27.5,
            h: 56,
            text: `0${i + 1}\n\n${b}`,
            font_size: 18,
            bold: true,
            color: p.textDark,
            bg: i === 0 ? p.accentSoft : "#ffffff",
            border_color: p.accent,
            border_radius: 14,
            animation: anim,
            anim_delay: 0.15 + i * 0.14,
          })
        ),
      ],
    },
    // Slide 3: KPI & Key Metrics
    {
      id: nextId("s"),
      background: p.slideBg,
      transition: tpl.transition,
      transition_duration: 0.45,
      notes: lang === "en" ? "Highlight key numbers and KPIs." : "Trình bày các con số nổi bật & chỉ số chính.",
      elements: [
        makeEl({
          type: "text",
          x: 6,
          y: 7,
          w: 88,
          h: 14,
          text: lang === "en" ? "02. Key Numbers & Impact" : "02. Chỉ số & Kết quả nổi bật",
          font_size: 30,
          bold: true,
          color: p.textDark,
          animation: "flyLeft",
          anim_delay: 0.05,
        }),
        ...tpl.stats.map((st, i) =>
          makeEl({
            type: "stat",
            shape: "rounded",
            x: 6 + i * 30.5,
            y: 29,
            w: 27.5,
            h: 48,
            text: `${st.val}\n${st.label}`,
            font_size: 28,
            bold: true,
            align: "center",
            color: p.textLight,
            bg: i === 1 ? p.coverBg : p.accent,
            border_radius: 16,
            animation: "zoomPop",
            anim_delay: 0.15 + i * 0.15,
          })
        ),
      ],
    },
    // Slide 4: 2-Column Action Plan
    {
      id: nextId("s"),
      background: p.slideBg,
      transition: tpl.transition,
      transition_duration: 0.45,
      notes: lang === "en" ? "Current status vs Next steps." : "Hiện trạng và kế hoạch hành động tiếp theo.",
      elements: [
        makeEl({
          type: "text",
          x: 6,
          y: 7,
          w: 88,
          h: 14,
          text: lang === "en" ? "03. Strategy & Action Plan" : "03. Giải pháp & Kế hoạch hành động",
          font_size: 30,
          bold: true,
          color: p.textDark,
          animation: "fadeIn",
          anim_delay: 0.05,
        }),
        makeEl({
          type: "shape",
          shape: "rounded",
          x: 6,
          y: 26,
          w: 42,
          h: 60,
          text: lang === "en"
            ? "CURRENT SITUATION\n\n• Clear assessment of baseline\n• Key challenges identified\n• Resources & team aligned"
            : `HIỆN TRẠNG & CƠ HỘI\n\n• ${tpl.bullets[0]}\n• ${tpl.bullets[1]}\n• Sẵn sàng nguồn lực triển khai`,
          font_size: 17,
          color: p.textDark,
          bg: "#ffffff",
          border_color: p.accent,
          border_radius: 14,
          animation: "flyLeft",
          anim_delay: 0.15,
        }),
        makeEl({
          type: "shape",
          shape: "rounded",
          x: 52,
          y: 26,
          w: 42,
          h: 60,
          text: lang === "en"
            ? "NEXT ACTIONS\n\n• Execute priority milestones\n• Track weekly KPIs\n• Review & scale results"
            : `HÀNH ĐỘNG TIẾP THEO\n\n• ${tpl.bullets[2]}\n• Theo dõi tiến độ & đo lường KPI\n• Tổng kết & nhân rộng kết quả`,
          font_size: 17,
          color: p.textDark,
          bg: p.accentSoft,
          border_color: p.accent,
          border_radius: 14,
          animation: "flyRight",
          anim_delay: 0.28,
        }),
      ],
    },
    // Slide 5: Closing
    {
      id: nextId("s"),
      background: p.coverBg,
      transition: "zoomIn",
      transition_duration: 0.55,
      notes: lang === "en" ? "Thank you and Q&A." : "Cảm ơn và mời đặt câu hỏi thảo luận.",
      elements: [
        makeEl({
          type: "text",
          x: 8,
          y: 30,
          w: 84,
          h: 22,
          text: lang === "en" ? "Thank You & Q&A" : "Trân trọng cảm ơn!",
          font_size: 46,
          bold: true,
          align: "center",
          color: p.textLight,
          animation: "zoomPop",
          anim_delay: 0.1,
        }),
        makeEl({
          type: "text",
          x: 12,
          y: 54,
          w: 76,
          h: 14,
          text: title,
          font_size: 20,
          align: "center",
          color: "rgba(255,255,255,0.88)",
          animation: "fadeIn",
          anim_delay: 0.28,
        }),
        makeEl({
          type: "shape",
          shape: "pill",
          x: 32,
          y: 72,
          w: 36,
          h: 10,
          text: "MrOffice Slide • Nguyễn Thanh",
          font_size: 14,
          bold: true,
          align: "center",
          color: p.textLight,
          bg: "rgba(255,255,255,0.2)",
          border_radius: 999,
          animation: "flyUp",
          anim_delay: 0.4,
        }),
      ],
    },
  ];

  return {
    path: null,
    title,
    format: "roslide",
    slides,
  };
}

export function createBlankDeck(lang: "vi" | "en" = "vi"): DeckData {
  return buildDeckFromTemplate(SLIDE_TEMPLATES[0], lang);
}
