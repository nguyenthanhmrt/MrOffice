export interface FormulaDoc {
  name: string;
  category: "math" | "stat" | "logic" | "lookup" | "text" | "date" | "finance";
  syntax: string;
  descVi: string;
  descEn: string;
}

export const FORMULA_CATEGORIES: Array<{ id: FormulaDoc["category"] | "all"; vi: string; en: string }> = [
  { id: "all", vi: "Tất cả (58)", en: "All (58)" },
  { id: "math", vi: "Toán học", en: "Math" },
  { id: "stat", vi: "Thống kê", en: "Statistics" },
  { id: "logic", vi: "Logic", en: "Logic" },
  { id: "lookup", vi: "Tra cứu", en: "Lookup" },
  { id: "text", vi: "Văn bản", en: "Text" },
  { id: "date", vi: "Ngày giờ", en: "Date & Time" },
  { id: "finance", vi: "Tài chính", en: "Financial" },
];

export const FORMULA_CATALOG: FormulaDoc[] = [
  // Math
  { name: "SUM", category: "math", syntax: "=SUM(C2:C10)", descVi: "Tính tổng các ô số trong vùng.", descEn: "Sums all numbers in a range." },
  { name: "SUMIF", category: "math", syntax: '=SUMIF(B2:B10, "Sinh hoạt", C2:C10)', descVi: "Tính tổng các ô thỏa mãn điều kiện.", descEn: "Sums cells that meet a criterion." },
  { name: "SUMPRODUCT", category: "math", syntax: "=SUMPRODUCT(B2:B10, C2:C10)", descVi: "Tổng tích các phần tử tương ứng giữa các mảng.", descEn: "Sum of products of corresponding ranges." },
  { name: "PRODUCT", category: "math", syntax: "=PRODUCT(B2:B5)", descVi: "Nhân tất cả các số trong vùng.", descEn: "Multiplies all numbers in a range." },
  { name: "ROUND", category: "math", syntax: "=ROUND(C2, 0)", descVi: "Làm tròn số đến chữ số thập phân chỉ định.", descEn: "Rounds a number to specified digits." },
  { name: "ROUNDUP", category: "math", syntax: "=ROUNDUP(C2, -3)", descVi: "Làm tròn lên (vd -3 là hàng nghìn).", descEn: "Rounds a number up away from zero." },
  { name: "ROUNDDOWN", category: "math", syntax: "=ROUNDDOWN(C2, 0)", descVi: "Làm tròn xuống về phía 0.", descEn: "Rounds a number down toward zero." },
  { name: "INT", category: "math", syntax: "=INT(C2)", descVi: "Lấy phần nguyên làm tròn xuống.", descEn: "Rounds down to nearest integer." },
  { name: "MOD", category: "math", syntax: "=MOD(A2, 2)", descVi: "Lấy số dư của phép chia.", descEn: "Returns the remainder after division." },
  { name: "ABS", category: "math", syntax: "=ABS(C2)", descVi: "Trị tuyệt đối của một số.", descEn: "Returns the absolute value." },
  { name: "SQRT", category: "math", syntax: "=SQRT(A2)", descVi: "Căn bậc hai của số không âm.", descEn: "Returns the square root." },
  { name: "POWER", category: "math", syntax: "=POWER(A2, 2)", descVi: "Tính lũy thừa a^b.", descEn: "Raises a number to a power." },
  { name: "PI", category: "math", syntax: "=PI()", descVi: "Hằng số Pi (3.14159265...).", descEn: "Returns the value of Pi." },
  { name: "SIGN", category: "math", syntax: "=SIGN(C2)", descVi: "Trả về dấu của số (-1, 0, 1).", descEn: "Returns sign of a number (-1, 0, 1)." },
  { name: "LOG", category: "math", syntax: "=LOG(A2, 10)", descVi: "Logarit cơ số tùy chọn (mặc định 10).", descEn: "Logarithm to a specified base." },
  { name: "LN", category: "math", syntax: "=LN(A2)", descVi: "Logarit tự nhiên cơ số e.", descEn: "Natural logarithm (base e)." },
  { name: "EXP", category: "math", syntax: "=EXP(A2)", descVi: "Tính e mũ x.", descEn: "Returns e raised to a power." },
  { name: "RAND", category: "math", syntax: "=RAND()", descVi: "Số ngẫu nhiên từ 0 đến 1.", descEn: "Random number between 0 and 1." },
  { name: "RANDBETWEEN", category: "math", syntax: "=RANDBETWEEN(1, 100)", descVi: "Số nguyên ngẫu nhiên trong khoảng.", descEn: "Random integer between two bounds." },
  // Stat
  { name: "AVERAGE", category: "stat", syntax: "=AVERAGE(C2:C10)", descVi: "Trung bình cộng các số trong vùng.", descEn: "Average of numbers in a range." },
  { name: "AVERAGEIF", category: "stat", syntax: '=AVERAGEIF(B2:B10, "Sinh hoạt", C2:C10)', descVi: "Trung bình cộng theo điều kiện.", descEn: "Average of cells meeting a criterion." },
  { name: "MEDIAN", category: "stat", syntax: "=MEDIAN(C2:C10)", descVi: "Giá trị trung vị của dãy số.", descEn: "Median of the given numbers." },
  { name: "COUNT", category: "stat", syntax: "=COUNT(C2:C10)", descVi: "Đếm số ô chứa giá trị số.", descEn: "Counts cells containing numbers." },
  { name: "COUNTA", category: "stat", syntax: "=COUNTA(A2:A10)", descVi: "Đếm số ô không trống.", descEn: "Counts non-empty cells." },
  { name: "COUNTBLANK", category: "stat", syntax: "=COUNTBLANK(A2:A10)", descVi: "Đếm số ô trống trong vùng.", descEn: "Counts empty cells in a range." },
  { name: "COUNTIF", category: "stat", syntax: '=COUNTIF(D2:D10, "Xong")', descVi: "Đếm số ô thỏa mãn điều kiện.", descEn: "Counts cells meeting a criterion." },
  { name: "MIN", category: "stat", syntax: "=MIN(C2:C10)", descVi: "Giá trị nhỏ nhất trong vùng.", descEn: "Smallest number in a range." },
  { name: "MAX", category: "stat", syntax: "=MAX(C2:C10)", descVi: "Giá trị lớn nhất trong vùng.", descEn: "Largest number in a range." },
  { name: "LARGE", category: "stat", syntax: "=LARGE(C2:C10, 2)", descVi: "Giá trị lớn thứ k trong vùng.", descEn: "k-th largest value in a range." },
  { name: "SMALL", category: "stat", syntax: "=SMALL(C2:C10, 2)", descVi: "Giá trị nhỏ thứ k trong vùng.", descEn: "k-th smallest value in a range." },
  { name: "RANK", category: "stat", syntax: "=RANK(C2, C2:C10, 0)", descVi: "Xếp hạng của một số trong danh sách.", descEn: "Rank of a number in a list." },
  // Logic
  { name: "IF", category: "logic", syntax: '=IF(C2>3000000, "Cao", "Bình thường")', descVi: "Kiểm tra điều kiện đúng/sai.", descEn: "Checks a condition and returns one of two values." },
  { name: "IFS", category: "logic", syntax: '=IFS(C2>=8, "Giỏi", C2>=6.5, "Khá", TRUE, "TB")', descVi: "Kiểm tra nhiều điều kiện nối tiếp.", descEn: "Evaluates multiple conditions in order." },
  { name: "IFERROR", category: "logic", syntax: "=IFERROR(A2/B2, 0)", descVi: "Trả về giá trị dự phòng nếu công thức lỗi.", descEn: "Returns fallback value if formula errors." },
  { name: "AND", category: "logic", syntax: "=AND(A2>0, B2<100)", descVi: "Đúng khi tất cả điều kiện đều đúng.", descEn: "TRUE if all arguments are TRUE." },
  { name: "OR", category: "logic", syntax: '=OR(B2="A", B2="B")', descVi: "Đúng khi có ít nhất 1 điều kiện đúng.", descEn: "TRUE if any argument is TRUE." },
  { name: "NOT", category: "logic", syntax: "=NOT(A2=0)", descVi: "Đảo ngược giá trị đúng/sai.", descEn: "Reverses the logic of its argument." },
  { name: "XOR", category: "logic", syntax: "=XOR(A2>0, B2>0)", descVi: "Đúng khi số điều kiện đúng là lẻ.", descEn: "Exclusive OR of all arguments." },
  { name: "ISBLANK", category: "logic", syntax: "=ISBLANK(A2)", descVi: "Kiểm tra ô có trống không.", descEn: "Checks whether a cell is empty." },
  { name: "ISNUMBER", category: "logic", syntax: "=ISNUMBER(C2)", descVi: "Kiểm tra ô có phải số không.", descEn: "Checks whether a value is a number." },
  { name: "ISTEXT", category: "logic", syntax: "=ISTEXT(A2)", descVi: "Kiểm tra ô có phải văn bản không.", descEn: "Checks whether a value is text." },
  // Lookup
  { name: "VLOOKUP", category: "lookup", syntax: "=VLOOKUP(A2, A1:D10, 3)", descVi: "Dò tìm theo cột đầu tiên từ trên xuống.", descEn: "Vertical lookup in first column of table." },
  { name: "HLOOKUP", category: "lookup", syntax: "=HLOOKUP(A2, A1:F4, 2)", descVi: "Dò tìm theo dòng đầu tiên từ trái sang phải.", descEn: "Horizontal lookup in top row of table." },
  { name: "XLOOKUP", category: "lookup", syntax: '=XLOOKUP(A2, A1:A10, C1:C10, "Không thấy")', descVi: "Dò tìm hiện đại thay thế VLOOKUP.", descEn: "Modern lookup returning matched item or fallback." },
  { name: "INDEX", category: "lookup", syntax: "=INDEX(A1:C10, 2, 3)", descVi: "Lấy giá trị tại dòng r, cột c trong vùng.", descEn: "Returns value at row & column in a range." },
  { name: "MATCH", category: "lookup", syntax: '=MATCH("Ăn uống", A1:A10)', descVi: "Tìm vị trí (1-based) của giá trị trong dãy.", descEn: "Returns 1-based position of a value." },
  // Text
  { name: "CONCAT", category: "text", syntax: '=CONCAT(A2, " - ", B2)', descVi: "Ghép nhiều chuỗi hoặc vùng thành 1.", descEn: "Concatenates multiple text values." },
  { name: "TEXTJOIN", category: "text", syntax: '=TEXTJOIN(", ", TRUE, A2:A5)', descVi: "Ghép chuỗi có dấu phân cách, bỏ ô trống.", descEn: "Joins text with delimiter, ignoring blanks." },
  { name: "LEFT", category: "text", syntax: "=LEFT(A2, 4)", descVi: "Cắt n ký tự từ bên trái.", descEn: "Extracts leftmost n characters." },
  { name: "RIGHT", category: "text", syntax: "=RIGHT(A2, 4)", descVi: "Cắt n ký tự từ bên phải.", descEn: "Extracts rightmost n characters." },
  { name: "MID", category: "text", syntax: "=MID(A2, 2, 5)", descVi: "Cắt chuỗi từ vị trí bắt đầu với độ dài.", descEn: "Extracts characters from middle of text." },
  { name: "LEN", category: "text", syntax: "=LEN(A2)", descVi: "Đếm số ký tự trong chuỗi.", descEn: "Returns character length of text." },
  { name: "TRIM", category: "text", syntax: "=TRIM(A2)", descVi: "Xóa khoảng trắng thừa đầu/cuối và giữa.", descEn: "Removes extra spaces from text." },
  { name: "UPPER", category: "text", syntax: "=UPPER(A2)", descVi: "Chuyển toàn bộ thành CHỮ HOA.", descEn: "Converts text to uppercase." },
  { name: "LOWER", category: "text", syntax: "=LOWER(A2)", descVi: "Chuyển toàn bộ thành chữ thường.", descEn: "Converts text to lowercase." },
  { name: "PROPER", category: "text", syntax: "=PROPER(A2)", descVi: "Viết Hoa Chữ Cái Đầu Mỗi Từ.", descEn: "Capitalizes the first letter of each word." },
  { name: "FIND", category: "text", syntax: '=FIND(" ", A2)', descVi: "Tìm vị trí chuỗi con (phân biệt hoa/thường).", descEn: "Finds substring position (case-sensitive)." },
  { name: "SEARCH", category: "text", syntax: '=SEARCH("nhà", A2)', descVi: "Tìm vị trí chuỗi con (không phân biệt hoa/thường).", descEn: "Finds substring position (case-insensitive)." },
  { name: "SUBSTITUTE", category: "text", syntax: '=SUBSTITUTE(A2, "cũ", "mới")', descVi: "Thay thế chuỗi con trong văn bản.", descEn: "Replaces occurrences of old text with new." },
  { name: "REPLACE", category: "text", syntax: '=REPLACE(A2, 1, 3, "VN")', descVi: "Thay thế đoạn ký tự theo vị trí & độ dài.", descEn: "Replaces characters by position and length." },
  { name: "REPT", category: "text", syntax: '=REPT("★", 5)', descVi: "Lặp lại chuỗi n lần.", descEn: "Repeats text a given number of times." },
  { name: "VALUE", category: "text", syntax: "=VALUE(A2)", descVi: "Chuyển chuỗi số thành số thực.", descEn: "Converts a text string to a number." },
  // Date
  { name: "TODAY", category: "date", syntax: "=TODAY()", descVi: "Ngày hiện tại (dd/mm/yyyy).", descEn: "Current date (dd/mm/yyyy)." },
  { name: "NOW", category: "date", syntax: "=NOW()", descVi: "Ngày và giờ hiện tại.", descEn: "Current date and time." },
  { name: "YEAR", category: "date", syntax: "=YEAR(A2)", descVi: "Lấy năm từ chuỗi ngày.", descEn: "Extracts the year from a date." },
  { name: "MONTH", category: "date", syntax: "=MONTH(A2)", descVi: "Lấy tháng (1-12) từ chuỗi ngày.", descEn: "Extracts the month (1-12) from a date." },
  { name: "DAY", category: "date", syntax: "=DAY(A2)", descVi: "Lấy ngày trong tháng từ chuỗi ngày.", descEn: "Extracts the day of month." },
  { name: "WEEKDAY", category: "date", syntax: "=WEEKDAY(A2)", descVi: "Thứ trong tuần (1=CN, 2=T2...7=T7).", descEn: "Day of week (1=Sun..7=Sat)." },
  { name: "DATEDIF", category: "date", syntax: '=DATEDIF("01/01/2026", TODAY(), "D")', descVi: "Khoảng cách giữa 2 ngày (D/M/Y).", descEn: "Difference between two dates (D/M/Y)." },
  // Financial
  { name: "PMT", category: "finance", syntax: "=PMT(0.08/12, 60, -500000000)", descVi: "Tính tiền trả góp định kỳ (lãi suất, kỳ, vốn).", descEn: "Periodic loan payment (rate, nper, pv)." },
  { name: "FV", category: "finance", syntax: "=FV(0.06/12, 12, -2000000, 0)", descVi: "Giá trị tương lai của khoản tiết kiệm.", descEn: "Future value of an investment." },
  { name: "PV", category: "finance", syntax: "=PV(0.08/12, 24, -5000000)", descVi: "Giá trị hiện tại của dòng tiền.", descEn: "Present value of an investment." },
];

export const FORMULA_PARAMS: Record<string, { vi: string[]; en: string[] }> = {
  SUM: { vi: ["vùng_hoặc_số_1", "[vùng_2...]"], en: ["number_or_range1", "[range2...]"] },
  SUMIF: { vi: ["vùng_điều_kiện", "điều_kiện", "[vùng_tính_tổng]"], en: ["range", "criteria", "[sum_range]"] },
  SUMPRODUCT: { vi: ["mảng_1", "mảng_2", "[mảng_3...]"], en: ["array1", "array2", "[array3...]"] },
  PRODUCT: { vi: ["vùng_hoặc_số_1", "[số_2...]"], en: ["number1", "[number2...]"] },
  ROUND: { vi: ["số_cần_làm_tròn", "số_chữ_số_thập_phân"], en: ["number", "num_digits"] },
  ROUNDUP: { vi: ["số_cần_làm_tròn", "số_chữ_số (-3 = hàng nghìn)"], en: ["number", "num_digits"] },
  ROUNDDOWN: { vi: ["số_cần_làm_tròn", "số_chữ_số"], en: ["number", "num_digits"] },
  MOD: { vi: ["số_bị_chia", "số_chia"], en: ["number", "divisor"] },
  POWER: { vi: ["cơ_số", "số_mũ"], en: ["number", "power"] },
  LOG: { vi: ["số_dương", "[cơ_số (mặc định 10)]"], en: ["number", "[base]"] },
  RANDBETWEEN: { vi: ["giá_trị_nhỏ_nhất", "giá_trị_lớn_nhất"], en: ["bottom", "top"] },
  AVERAGE: { vi: ["vùng_hoặc_số_1", "[vùng_2...]"], en: ["range1", "[range2...]"] },
  AVERAGEIF: { vi: ["vùng_điều_kiện", "điều_kiện", "[vùng_tính_TB]"], en: ["range", "criteria", "[average_range]"] },
  MEDIAN: { vi: ["vùng_số_1", "[vùng_2...]"], en: ["range1", "[range2...]"] },
  COUNT: { vi: ["vùng_đếm_số"], en: ["value1", "[value2...]"] },
  COUNTA: { vi: ["vùng_đếm_ô_khác_trống"], en: ["value1", "[value2...]"] },
  COUNTBLANK: { vi: ["vùng_đếm_ô_trống"], en: ["range"] },
  COUNTIF: { vi: ["vùng_kiểm_tra", "điều_kiện (vd \">100\" hoặc \"Xong\")"], en: ["range", "criteria"] },
  MIN: { vi: ["vùng_số"], en: ["range1", "[range2...]"] },
  MAX: { vi: ["vùng_số"], en: ["range1", "[range2...]"] },
  LARGE: { vi: ["vùng_số", "thứ_hạng_k (1 = lớn nhất)"], en: ["array", "k"] },
  SMALL: { vi: ["vùng_số", "thứ_hạng_k (1 = nhỏ nhất)"], en: ["array", "k"] },
  RANK: { vi: ["số_cần_xếp_hạng", "vùng_so_sánh", "[0=giảm dần, 1=tăng dần]"], en: ["number", "ref", "[order]"] },
  IF: { vi: ["điều_kiện", "giá_trị_nếu_ĐÚNG", "[giá_trị_nếu_SAI]"], en: ["logical_test", "value_if_true", "[value_if_false]"] },
  IFS: { vi: ["điều_kiện_1", "kết_quả_1", "điều_kiện_2", "kết_quả_2..."], en: ["test1", "val1", "test2", "val2..."] },
  IFERROR: { vi: ["biểu_thức_cần_tính", "giá_trị_dự_phòng_khi_lỗi"], en: ["value", "value_if_error"] },
  AND: { vi: ["điều_kiện_1", "điều_kiện_2", "..."], en: ["logical1", "logical2", "..."] },
  OR: { vi: ["điều_kiện_1", "điều_kiện_2", "..."], en: ["logical1", "logical2", "..."] },
  VLOOKUP: { vi: ["giá_trị_tìm", "bảng_dò (vd A1:D10)", "số_thứ_tự_cột_lấy (1,2,3...)"], en: ["lookup_value", "table_array", "col_index_num"] },
  HLOOKUP: { vi: ["giá_trị_tìm", "bảng_dò", "số_thứ_tự_dòng_lấy"], en: ["lookup_value", "table_array", "row_index_num"] },
  XLOOKUP: { vi: ["giá_trị_tìm", "vùng_dò", "vùng_kết_quả", "[giá_trị_nếu_không_thấy]"], en: ["lookup_value", "lookup_array", "return_array", "[if_not_found]"] },
  INDEX: { vi: ["vùng_dữ_liệu", "số_dòng", "[số_cột]"], en: ["array", "row_num", "[col_num]"] },
  MATCH: { vi: ["giá_trị_tìm", "vùng_tìm_1_cột_hoặc_1_dòng"], en: ["lookup_value", "lookup_array"] },
  CONCAT: { vi: ["chuỗi_1", "chuỗi_2", "..."], en: ["text1", "text2", "..."] },
  TEXTJOIN: { vi: ["dấu_phân_cách", "bỏ_ô_trống (TRUE/FALSE)", "vùng_hoặc_chuỗi"], en: ["delimiter", "ignore_empty", "text_or_range"] },
  LEFT: { vi: ["chuỗi_văn_bản", "[số_ký_tự_bên_trái]"], en: ["text", "[num_chars]"] },
  RIGHT: { vi: ["chuỗi_văn_bản", "[số_ký_tự_bên_phải]"], en: ["text", "[num_chars]"] },
  MID: { vi: ["chuỗi_văn_bản", "vị_trí_bắt_đầu (từ 1)", "số_ký_tự_cần_cắt"], en: ["text", "start_num", "num_chars"] },
  FIND: { vi: ["chuỗi_cần_tìm", "trong_chuỗi", "[vị_trí_bắt_đầu]"], en: ["find_text", "within_text", "[start_num]"] },
  SEARCH: { vi: ["chuỗi_cần_tìm", "trong_chuỗi", "[vị_trí_bắt_đầu]"], en: ["find_text", "within_text", "[start_num]"] },
  SUBSTITUTE: { vi: ["chuỗi_gốc", "đoạn_cũ", "đoạn_mới"], en: ["text", "old_text", "new_text"] },
  REPLACE: { vi: ["chuỗi_gốc", "vị_trí_bắt_đầu", "số_ký_tự_thay", "chuỗi_mới"], en: ["old_text", "start_num", "num_chars", "new_text"] },
  REPT: { vi: ["chuỗi_lặp", "số_lần_lặp"], en: ["text", "number_times"] },
  DATEDIF: { vi: ["ngày_bắt_đầu", "ngày_kết_thúc", "đơn_vị (\"D\"/\"M\"/\"Y\")"], en: ["start_date", "end_date", "unit (\"D\"/\"M\"/\"Y\")"] },
  PMT: { vi: ["lãi_suất_mỗi_kỳ (vd 0.08/12)", "tổng_số_kỳ (tháng)", "số_tiền_vay (âm)"], en: ["rate", "nper", "pv"] },
  FV: { vi: ["lãi_suất_mỗi_kỳ", "số_kỳ", "tiền_gửi_mỗi_kỳ", "[vốn_ban_đầu]"], en: ["rate", "nper", "pmt", "[pv]"] },
  PV: { vi: ["lãi_suất_mỗi_kỳ", "số_kỳ", "tiền_mỗi_kỳ", "[giá_trị_tương_lai]"], en: ["rate", "nper", "pmt", "[fv]"] },
};

export function getFormulaParams(fn: FormulaDoc, lang: "vi" | "en"): string[] {
  const custom = FORMULA_PARAMS[fn.name];
  if (custom) return lang === "en" ? custom.en : custom.vi;
  const inside = fn.syntax.match(/\((.*)\)/)?.[1]?.trim() ?? "";
  if (!inside) return [];
  return inside.split(",").map((s) => s.trim());
}
