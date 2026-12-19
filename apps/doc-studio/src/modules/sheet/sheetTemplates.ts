import { CellData, CellStyle, SheetData } from "./sheetApi";

export interface SheetTemplateItem {
  id: string;
  nameVi: string;
  nameEn: string;
  badge: string;
  build: () => SheetData;
}

const hdrStyle: CellStyle = { bold: true, italic: false, align: "center", bg: "#dbeafe", color: "#1e3a8a", border: "all" };
const subHdrStyle: CellStyle = { bold: true, italic: false, align: "left", bg: "#f1f5f9", color: "#0f172a", border: "all" };
const vndStyle: CellStyle = { bold: false, italic: false, align: "right", num_format: "accounting_vnd", border: "all" };
const vndBold: CellStyle = { bold: true, italic: false, align: "right", num_format: "accounting_vnd", bg: "#fef9c3", color: "#0f172a", border: "bottom_double" };
const txtStyle: CellStyle = { bold: false, italic: false, border: "all" };
const ctrStyle: CellStyle = { bold: false, italic: false, align: "center", border: "all" };

function c(raw: string, style: CellStyle = txtStyle): CellData {
  return { raw, display: raw, style: { ...style } };
}

export const SHEET_TEMPLATES: SheetTemplateItem[] = [
  {
    id: "bank-loan-schedule",
    nameVi: "Lịch trả nợ vay NH (PMT/IPMT/PPMT)",
    nameEn: "Bank Loan Amortization Schedule",
    badge: "Ngân hàng",
    build: () => {
      const cells: Record<string, CellData> = {
        A1: c("LỊCH TRẢ NỢ VAY NGÂN HÀNG (DƯ NỢ GIẢM DẦN)", { bold: true, italic: false, font_size: 14, color: "#1e3a8a" }),
        A2: c("Số tiền vay (VNĐ):", subHdrStyle),
        B2: c("500000000", { ...vndStyle, bold: true }),
        C2: c("Lãi suất/năm:", subHdrStyle),
        D2: c("9%", { bold: true, italic: false, align: "right", num_format: "percent", border: "all" }),
        E2: c("Số kỳ (tháng):", subHdrStyle),
        F2: c("12", { ...ctrStyle, bold: true }),
        A4: c("Kỳ", hdrStyle),
        B4: c("Trả góp hàng tháng (PMT)", hdrStyle),
        C4: c("Tiền gốc (PPMT)", hdrStyle),
        D4: c("Tiền lãi (IPMT)", hdrStyle),
        E4: c("Dư nợ cuối kỳ", hdrStyle),
        F4: c("Ghi chú", hdrStyle),
      };
      for (let k = 1; k <= 12; k++) {
        const r = 4 + k;
        cells[`A${r}`] = c(String(k), ctrStyle);
        cells[`B${r}`] = c(`=ROUND(PMT($D$2/12, $F$2, -$B$2), 0)`, vndStyle);
        cells[`C${r}`] = c(`=ROUND(PPMT($D$2/12, A${r}, $F$2, -$B$2), 0)`, vndStyle);
        cells[`D${r}`] = c(`=ROUND(IPMT($D$2/12, A${r}, $F$2, -$B$2), 0)`, vndStyle);
        cells[`E${r}`] = c(k === 1 ? `=$B$2-C${r}` : `=MAX(0, E${r - 1}-C${r})`, vndStyle);
        cells[`F${r}`] = c(k === 12 ? "Tất toán khoản vay" : "", txtStyle);
      }
      cells["A17"] = c("TỔNG CỘNG", { ...vndBold, align: "center" });
      cells["B17"] = c("=SUM(B5:B16)", vndBold);
      cells["C17"] = c("=SUM(C5:C16)", vndBold);
      cells["D17"] = c("=SUM(D5:D16)", vndBold);
      cells["E17"] = c("=E16", vndBold);
      cells["A18"] = c("Tổng trả bằng chữ:", subHdrStyle);
      cells["B18"] = c("=VND(B17)", { bold: true, italic: true, color: "#15803d" });
      return {
        name: "LichTraNoNH",
        rows: 35,
        cols: 12,
        cells,
        col_widths: { 0: 140, 1: 180, 2: 155, 3: 150, 4: 165, 5: 160 },
        freeze_header: false,
        freeze_col: true,
        merges: ["A1:F1", "B18:F18"],
      };
    },
  },
  {
    id: "bank-ledger",
    nameVi: "Sổ phụ Ngân hàng & Đối chiếu số dư",
    nameEn: "Bank Ledger & Running Balance",
    badge: "Ngân hàng",
    build: () => {
      const cells: Record<string, CellData> = {
        A1: c("Ngày CT", hdrStyle),
        B1: c("Số chứng từ", hdrStyle),
        C1: c("Diễn giải giao dịch", hdrStyle),
        D1: c("TK Đối ứng", hdrStyle),
        E1: c("Phát sinh Nợ (Thu)", hdrStyle),
        F1: c("Phát sinh Có (Chi)", hdrStyle),
        G1: c("Số dư lũy kế", hdrStyle),
        A2: c("01/12/2026", { ...ctrStyle, num_format: "date_vn" }),
        B2: c("SDDK", ctrStyle),
        C2: c("Số dư đầu kỳ tài khoản TGNH (1121)", { ...txtStyle, bold: true }),
        D2: c("1121", ctrStyle),
        E2: c("0", vndStyle),
        F2: c("0", vndStyle),
        G2: c("250000000", { ...vndStyle, bold: true }),
        A3: c("03/12/2026", { ...ctrStyle, num_format: "date_vn" }),
        B3: c("BC-001", ctrStyle),
        C3: c("Khách hàng Công ty ABC thanh toán HĐ 102", txtStyle),
        D3: c("131", ctrStyle),
        E3: c("85000000", vndStyle),
        F3: c("0", vndStyle),
        G3: c("=G2+E3-F3", vndStyle),
        A4: c("05/12/2026", { ...ctrStyle, num_format: "date_vn" }),
        B4: c("UNC-012", ctrStyle),
        C4: c("Chuyển khoản thanh toán tiền điện & thuê VP", txtStyle),
        D4: c("331", ctrStyle),
        E4: c("0", vndStyle),
        F4: c("32500000", vndStyle),
        G4: c("=G3+E4-F4", vndStyle),
        A5: c("10/12/2026", { ...ctrStyle, num_format: "date_vn" }),
        B5: c("UNC-015", ctrStyle),
        C5: c("Chi lương cán bộ nhân viên kỳ 1 tháng 12", txtStyle),
        D5: c("334", ctrStyle),
        E5: c("0", vndStyle),
        F5: c("115000000", vndStyle),
        G5: c("=G4+E5-F5", vndStyle),
        A6: c("TỔNG PHÁT SINH & SỐ DƯ CUỐI KỲ", { ...vndBold, align: "center" }),
        E6: c("=SUM(E3:E5)", vndBold),
        F6: c("=SUM(F3:F5)", vndBold),
        G6: c("=G5", vndBold),
        A7: c("Số dư cuối kỳ bằng chữ:", subHdrStyle),
        C7: c("=VND(G6)", { bold: true, italic: true, color: "#15803d" }),
      };
      return {
        name: "SoPhuNH",
        rows: 40,
        cols: 12,
        cells,
        col_widths: { 0: 105, 1: 100, 2: 280, 3: 95, 4: 145, 5: 145, 6: 155 },
        freeze_header: true,
        freeze_col: true,
        merges: ["A6:D6", "C7:G7"],
      };
    },
  },
  {
    id: "trial-balance",
    nameVi: "Cân đối Phát sinh TK (Nợ / Có)",
    nameEn: "Trial Balance (Debit / Credit Check)",
    badge: "Tổng hợp",
    build: () => {
      const cells: Record<string, CellData> = {
        A1: c("Mã TK", hdrStyle),
        B1: c("Tên Tài khoản", hdrStyle),
        C1: c("PS Nợ trong kỳ", hdrStyle),
        D1: c("PS Có trong kỳ", hdrStyle),
        E1: c("Số dư Nợ CK", hdrStyle),
        F1: c("Số dư Có CK", hdrStyle),
        A2: c("111", ctrStyle), B2: c("Tiền mặt", txtStyle), C2: c("45000000", vndStyle), D2: c("20000000", vndStyle), E2: c("=MAX(0, C2-D2)", vndStyle), F2: c("=MAX(0, D2-C2)", vndStyle),
        A3: c("112", ctrStyle), B3: c("Tiền gửi Ngân hàng", txtStyle), C3: c("180000000", vndStyle), D3: c("95000000", vndStyle), E3: c("=MAX(0, C3-D3)", vndStyle), F3: c("=MAX(0, D3-C3)", vndStyle),
        A4: c("131", ctrStyle), B4: c("Phải thu khách hàng", txtStyle), C4: c("120000000", vndStyle), D4: c("80000000", vndStyle), E4: c("=MAX(0, C4-D4)", vndStyle), F4: c("=MAX(0, D4-C4)", vndStyle),
        A5: c("331", ctrStyle), B5: c("Phải trả người bán", txtStyle), C5: c("55000000", vndStyle), D5: c("105000000", vndStyle), E5: c("=MAX(0, C5-D5)", vndStyle), F5: c("=MAX(0, D5-C5)", vndStyle),
        A6: c("511", ctrStyle), B6: c("Doanh thu bán hàng", txtStyle), C6: c("0", vndStyle), D6: c("100000000", vndStyle), E6: c("=MAX(0, C6-D6)", vndStyle), F6: c("=MAX(0, D6-C6)", vndStyle),
        A7: c("TỔNG CỘNG", { ...vndBold, align: "center" }),
        B7: c('=IF(C7=D7, "✅ CÂN ĐỐI NỢ - CÓ", "⚠️ LỆCH SỐ LIỆU!")', { ...vndBold, align: "center", color: "#15803d" }),
        C7: c("=SUM(C2:C6)", vndBold),
        D7: c("=SUM(D2:D6)", vndBold),
        E7: c("=SUM(E2:E6)", vndBold),
        F7: c("=SUM(F2:F6)", vndBold),
      };
      return {
        name: "CanDoiPhatSinh",
        rows: 40,
        cols: 12,
        cells,
        col_widths: { 0: 85, 1: 230, 2: 150, 3: 150, 4: 150, 5: 150 },
        freeze_header: true,
        freeze_col: true,
      };
    },
  },
  {
    id: "payroll-pit",
    nameVi: "Bảng Lương, BHXH & Thuế TNCN",
    nameEn: "Payroll, Insurance & PIT Tax",
    badge: "Nhân sự",
    build: () => {
      const cells: Record<string, CellData> = {
        A1: c("STT", hdrStyle),
        B1: c("Họ và tên", hdrStyle),
        C1: c("Lương cơ bản", hdrStyle),
        D1: c("Phụ cấp", hdrStyle),
        E1: c("Tổng thu nhập", hdrStyle),
        F1: c("BHXH/YT/TN (10.5%)", hdrStyle),
        G1: c("Thuế TNCN tạm tính", hdrStyle),
        H1: c("Thực lĩnh", hdrStyle),
        A2: c("=ROW()-1", ctrStyle), B2: c("Nguyễn Văn An", txtStyle), C2: c("18000000", vndStyle), D2: c("2000000", vndStyle), E2: c("=C2+D2", vndStyle), F2: c("=ROUND(C2*10.5%, 0)", vndStyle), G2: c("=MAX(0, ROUND((E2-F2-11000000)*5%, 0))", vndStyle), H2: c("=E2-F2-G2", { ...vndStyle, bold: true }),
        A3: c("=ROW()-1", ctrStyle), B3: c("Trần Thị Bình", txtStyle), C3: c("14000000", vndStyle), D3: c("1500000", vndStyle), E3: c("=C3+D3", vndStyle), F3: c("=ROUND(C3*10.5%, 0)", vndStyle), G3: c("=MAX(0, ROUND((E3-F3-11000000)*5%, 0))", vndStyle), H3: c("=E3-F3-G3", { ...vndStyle, bold: true }),
        A4: c("=ROW()-1", ctrStyle), B4: c("Lê Hoàng Minh", txtStyle), C4: c("25000000", vndStyle), D4: c("3000000", vndStyle), E4: c("=C4+D4", vndStyle), F4: c("=ROUND(C4*10.5%, 0)", vndStyle), G4: c("=MAX(0, ROUND((E4-F4-11000000)*10%-250000, 0))", vndStyle), H4: c("=E4-F4-G4", { ...vndStyle, bold: true }),
        A5: c("TỔNG QUỸ LƯƠNG", { ...vndBold, align: "center" }),
        C5: c("=SUM(C2:C4)", vndBold),
        D5: c("=SUM(D2:D4)", vndBold),
        E5: c("=SUM(E2:E4)", vndBold),
        F5: c("=SUM(F2:F4)", vndBold),
        G5: c("=SUM(G2:G4)", vndBold),
        H5: c("=SUM(H2:H4)", vndBold),
        A6: c("Tổng thực lĩnh bằng chữ:", subHdrStyle),
        C6: c("=VND(H5)", { bold: true, italic: true, color: "#15803d" }),
      };
      return {
        name: "BangLuong",
        rows: 40,
        cols: 12,
        cells,
        col_widths: { 0: 55, 1: 170, 2: 135, 3: 115, 4: 140, 5: 145, 6: 140, 7: 145 },
        freeze_header: true,
        freeze_col: true,
        merges: ["A5:B5", "C6:H6"],
      };
    },
  },
  {
    id: "asset-depreciation",
    nameVi: "Khấu hao TSCĐ (Hàm SLN)",
    nameEn: "Fixed Asset Depreciation (SLN)",
    badge: "Tài sản",
    build: () => {
      const cells: Record<string, CellData> = {
        A1: c("Mã TS", hdrStyle),
        B1: c("Tên Tài sản cố định", hdrStyle),
        C1: c("Nguyên giá (VNĐ)", hdrStyle),
        D1: c("Giá trị thu hồi", hdrStyle),
        E1: c("Số năm KH", hdrStyle),
        F1: c("Khấu hao / năm (SLN)", hdrStyle),
        G1: c("Khấu hao / tháng", hdrStyle),
        A2: c("TS01", ctrStyle), B2: c("Máy chủ Dell PowerEdge", txtStyle), C2: c("120000000", vndStyle), D2: c("0", vndStyle), E2: c("5", ctrStyle), F2: c("=ROUND(SLN(C2, D2, E2), 0)", vndStyle), G2: c("=ROUND(F2/12, 0)", vndStyle),
        A3: c("TS02", ctrStyle), B3: c("Xe ô tô công vụ 7 chỗ", txtStyle), C3: c("960000000", vndStyle), D3: c("120000000", vndStyle), E3: c("8", ctrStyle), F3: c("=ROUND(SLN(C3, D3, E3), 0)", vndStyle), G3: c("=ROUND(F3/12, 0)", vndStyle),
        A4: c("TS03", ctrStyle), B4: c("Hệ thống máy chiếu hội trường", txtStyle), C4: c("60000000", vndStyle), D4: c("0", vndStyle), E4: c("4", ctrStyle), F4: c("=ROUND(SLN(C4, D4, E4), 0)", vndStyle), G4: c("=ROUND(F4/12, 0)", vndStyle),
        A5: c("TỔNG KHẤU HAO", { ...vndBold, align: "center" }),
        C5: c("=SUM(C2:C4)", vndBold),
        F5: c("=SUM(F2:F4)", vndBold),
        G5: c("=SUM(G2:G4)", vndBold),
      };
      return {
        name: "KhauHaoTSCD",
        rows: 35,
        cols: 12,
        cells,
        col_widths: { 0: 75, 1: 240, 2: 145, 3: 130, 4: 95, 5: 155, 6: 145 },
        freeze_header: true,
        freeze_col: true,
        merges: ["A5:B5"],
      };
    },
  },
  {
    id: "cashbook-sumifs",
    nameVi: "Sổ Thu Chi & Tổng hợp SUMIFS",
    nameEn: "Cashbook & SUMIFS Summary",
    badge: "Văn phòng",
    build: () => {
      const cells: Record<string, CellData> = {
        A1: c("Ngày", hdrStyle),
        B1: c("Loại", hdrStyle),
        C1: c("Khoản mục", hdrStyle),
        D1: c("Phòng ban", hdrStyle),
        E1: c("Số tiền (VNĐ)", hdrStyle),
        A2: c("02/12/2026", { ...ctrStyle, num_format: "date_vn" }), B2: c("Thu", ctrStyle), C2: c("Tạm ứng kinh phí hoạt động Q4", txtStyle), D2: c("Hành chính", ctrStyle), E2: c("50000000", vndStyle),
        A3: c("05/12/2026", { ...ctrStyle, num_format: "date_vn" }), B3: c("Chi", ctrStyle), C3: c("Văn phòng phẩm & in ấn NĐ30", txtStyle), D3: c("Hành chính", ctrStyle), E3: c("4500000", vndStyle),
        A4: c("08/12/2026", { ...ctrStyle, num_format: "date_vn" }), B4: c("Chi", ctrStyle), C4: c("Công tác phí hội nghị tỉnh", txtStyle), D4: c("Kế hoạch", ctrStyle), E4: c("6200000", vndStyle),
        A5: c("12/12/2026", { ...ctrStyle, num_format: "date_vn" }), B5: c("Chi", ctrStyle), C5: c("Tiếp khách & nước uống", txtStyle), D5: c("Hành chính", ctrStyle), E5: c("2800000", vndStyle),
        A7: c("Tổng Thu:", subHdrStyle), B7: c('=SUMIFS(E2:E5, B2:B5, "Thu")', vndBold),
        A8: c("Tổng Chi:", subHdrStyle), B8: c('=SUMIFS(E2:E5, B2:B5, "Chi")', vndBold),
        A9: c("Tồn quỹ:", subHdrStyle), B9: c("=B7-B8", vndBold),
        A10: c("Tồn quỹ bằng chữ:", subHdrStyle), B10: c("=VND(B9)", { bold: true, italic: true, color: "#15803d" }),
      };
      return {
        name: "SoThuChi",
        rows: 40,
        cols: 12,
        cells,
        col_widths: { 0: 110, 1: 140, 2: 260, 3: 120, 4: 150 },
        freeze_header: true,
        freeze_col: false,
        merges: ["B10:E10"],
      };
    },
  },
];
