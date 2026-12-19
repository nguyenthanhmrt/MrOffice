export interface DocTemplate {
  id: string;
  name: string;
  category:
    | "Công chức & Nhà nước"
    | "Hành chính"
    | "Hợp đồng & Biên bản"
    | "Kinh doanh & Tài chính"
    | "Đơn từ"
    | "Nhân sự & Tổ chức"
    | "Công việc & Cá nhân";
  description: string;
  html: string;
}

const QH = `<p style="text-align: center"><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong></p>
<p style="text-align: center"><u><strong>Độc lập - Tự do - Hạnh phúc</strong></u></p>`;

export const VIETNAMESE_TEMPLATES: DocTemplate[] = [
  // === 1. HÀNH CHÍNH & CÔNG VĂN (5 mẫu) ===
  {
    id: "bien-ban-cuoc-hop",
    name: "01. Biên bản cuộc họp",
    category: "Hành chính",
    description: "Quốc hiệu tiêu ngữ chuẩn, thành phần tham dự, nội dung, bảng phân công và chữ ký.",
    html: `${QH}
<p style="text-align: right"><em>……, ngày … tháng … năm 2026</em></p>
<h1 style="text-align: center">BIÊN BẢN CUỘC HỌP</h1>
<p><strong>1. Thời gian &amp; Địa điểm:</strong> … giờ …, ngày …/…/2026 tại ………</p>
<p><strong>2. Thành phần tham dự:</strong></p>
<ul>
  <li>Chủ trì: ………………………………</li>
  <li>Thư ký: ………………………………</li>
  <li>Thành viên tham dự: ………………………………</li>
</ul>
<p><strong>3. Nội dung cuộc họp:</strong></p>
<p>…………………………………………………………………………………………</p>
<p><strong>4. Kết luận &amp; Phân công công việc:</strong></p>
<table><tbody>
  <tr><th>STT</th><th>Hạng mục công việc</th><th>Người phụ trách</th><th>Hạn hoàn thành</th></tr>
  <tr><td>1</td><td></td><td></td><td></td></tr>
  <tr><td>2</td><td></td><td></td><td></td></tr>
</tbody></table>
<p>Cuộc họp kết thúc vào lúc … giờ … cùng ngày.</p>
<table><tbody><tr>
  <td style="text-align: center"><strong>THƯ KÝ</strong><br /><em>(Ký và ghi rõ họ tên)</em><br /><br /><br /></td>
  <td style="text-align: center"><strong>CHỦ TRÌ</strong><br /><em>(Ký và ghi rõ họ tên)</em><br /><br /><br /></td>
</tr></tbody></table>`,
  },
  {
    id: "cong-van-hanh-chinh",
    name: "02. Công văn hành chính (NĐ 30/2020)",
    category: "Hành chính",
    description: "Bố cục đầu trang 2 cột chuẩn Nghị định 30, số hiệu, trích yếu, nội dung và nơi nhận.",
    html: `<table data-borderless="true"><tbody><tr>
  <td style="text-align: center"><p>TÊN CƠ QUAN CHỦ QUẢN</p><p><strong>TÊN CƠ QUAN BAN HÀNH</strong></p><p>──────────</p><p>Số: …/CV-…</p><p><em>V/v: ……………………………</em></p></td>
  <td style="text-align: center"><p><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong></p><p><strong>Độc lập - Tự do - Hạnh phúc</strong></p><p>─────────────────</p><p><em>……, ngày … tháng … năm 2026</em></p></td>
</tr></tbody></table>
<p style="text-align: center"><strong>Kính gửi:</strong> ………………………………………………………</p>
<p style="text-indent: 1.27cm; text-align: justify">Căn cứ ………………………………………………………………………………………</p>
<p style="text-indent: 1.27cm; text-align: justify">Cơ quan / Đơn vị …………………… trân trọng thông báo và đề nghị Quý đơn vị nội dung sau:</p>
<p style="text-indent: 1.27cm; text-align: justify">1. ……………………………………………………………………………………………</p>
<p style="text-indent: 1.27cm; text-align: justify">2. ……………………………………………………………………………………………</p>
<p style="text-indent: 1.27cm; text-align: justify">Rất mong nhận được sự phối hợp của Quý đơn vị trước ngày …/…/2026. Trân trọng cảm ơn!</p>
<table data-borderless="true"><tbody><tr>
  <td><p><strong><em>Nơi nhận:</em></strong></p><p><span style="font-size: 11pt">- Như trên;<br />- Lãnh đạo cơ quan (để b/c);<br />- Lưu: VT, HC.</span></p></td>
  <td style="text-align: center"><p><strong>KT. THỦ TRƯỞNG ĐƠN VỊ</strong></p><p><strong>PHÓ THỦ TRƯỞNG</strong></p><p><em>(Ký, ghi rõ họ tên và đóng dấu)</em></p><p></p><p></p></td>
</tr></tbody></table>`,
  },
  {
    id: "to-trinh-phe-duyet",
    name: "03. Tờ trình xin phê duyệt",
    category: "Hành chính",
    description: "Trình bày lý do, phương án đề xuất, dự toán kinh phí và phần phê duyệt của lãnh đạo.",
    html: `${QH}
<p style="text-align: right"><em>……, ngày … tháng … năm 2026</em></p>
<h1 style="text-align: center">TỜ TRÌNH</h1>
<p style="text-align: center"><em>V/v: Xin phê duyệt ………………………………………………</em></p>
<p><strong>Kính gửi:</strong> Ban Giám đốc / Lãnh đạo đơn vị</p>
<p><strong>I. Sự cần thiết &amp; Căn cứ đề xuất:</strong></p>
<p>…………………………………………………………………………………………………</p>
<p><strong>II. Nội dung phương án đề xuất:</strong></p>
<ul>
  <li>Hạng mục thực hiện: ………………………………………………</li>
  <li>Thời gian dự kiến: Từ …/…/2026 đến …/…/2026</li>
  <li>Dự toán kinh phí: ………………………… VNĐ</li>
</ul>
<p><strong>III. Kiến nghị:</strong></p>
<p>Kính trình Ban Giám đốc xem xét và phê duyệt phương án trên để bộ phận kịp thời triển khai.</p>
<table><tbody><tr>
  <td style="text-align: center"><strong>NGƯỜI TRÌNH</strong><br /><em>(Ký và ghi rõ họ tên)</em><br /><br /><br /></td>
  <td style="text-align: center"><strong>PHÊ DUYỆT CỦA LÃNH ĐẠO</strong><br /><em>(Ký duyệt và ghi rõ ý kiến)</em><br /><br /><br /></td>
</tr></tbody></table>`,
  },
  {
    id: "quyet-dinh-hanh-chinh",
    name: "04. Quyết định (Ban hành / Bổ nhiệm)",
    category: "Hành chính",
    description: "Mẫu Quyết định chuẩn với các điều khoản Điều 1, Điều 2, Điều 3 và hiệu lực thi hành.",
    html: `<table><tbody><tr>
  <td style="text-align: center"><strong>TÊN CÔNG TY / ĐƠN VỊ</strong><br />Số: …/QĐ-…</td>
  <td style="text-align: center"><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><br /><u><strong>Độc lập - Tự do - Hạnh phúc</strong></u><br /><em>……, ngày … tháng … năm 2026</em></td>
</tr></tbody></table>
<h1 style="text-align: center">QUYẾT ĐỊNH</h1>
<p style="text-align: center"><strong>Về việc …………………………………………………………</strong></p>
<p style="text-align: center"><strong>GIÁM ĐỐC CÔNG TY ………………………………</strong></p>
<p><em>- Căn cứ Điều lệ tổ chức và hoạt động của Công ty;</em></p>
<p><em>- Căn cứ yêu cầu công việc và đề nghị của Phòng Hành chính - Nhân sự;</em></p>
<p style="text-align: center"><strong>QUYẾT ĐỊNH:</strong></p>
<p><strong>Điều 1.</strong> ………………………………………………………………………………………</p>
<p><strong>Điều 2.</strong> Quyết định này có hiệu lực kể từ ngày … tháng … năm 2026.</p>
<p><strong>Điều 3.</strong> Các phòng ban liên quan và cá nhân có tên tại Điều 1 chịu trách nhiệm thi hành Quyết định này.</p>
<p style="text-align: right"><strong>GIÁM ĐỐC</strong><br /><em>(Ký, ghi rõ họ tên và đóng dấu)</em><br /><br /><br /></p>`,
  },
  {
    id: "thong-bao-chinh-thuc",
    name: "05. Thông báo (Nội bộ / Khách hàng)",
    category: "Hành chính",
    description: "Mẫu thông báo lịch nghỉ lễ, thay đổi chính sách hoặc thông báo chung chuyên nghiệp.",
    html: `${QH}
<p style="text-align: right"><em>……, ngày … tháng … năm 2026</em></p>
<h1 style="text-align: center">THÔNG BÁO</h1>
<p style="text-align: center"><em>(V/v: …………………………………………………………)</em></p>
<p><strong>Kính gửi:</strong> Toàn thể Cán bộ Nhân viên / Quý Khách hàng &amp; Đối tác,</p>
<p>Ban Lãnh đạo xin trân trọng thông báo nội dung sau:</p>
<ul>
  <li><strong>Thời gian áp dụng:</strong> Từ ngày …/…/2026 đến hết ngày …/…/2026.</li>
  <li><strong>Nội dung chi tiết:</strong> ……………………………………………………………</li>
  <li><strong>Đầu mối liên hệ hỗ trợ:</strong> ……………………… (SĐT: …………………)</li>
</ul>
<p>Đề nghị các bộ phận liên quan chủ động sắp xếp công việc để đảm bảo tiến độ chung. Trân trọng thông báo!</p>
<p style="text-align: right"><strong>TM. BAN LÃNH ĐẠO</strong><br /><em>(Ký tên và đóng dấu)</em><br /><br /><br /></p>`,
  },

  // === 2. HỢP ĐỒNG & BIÊN BẢN (5 mẫu) ===
  {
    id: "hop-dong-dich-vu",
    name: "06. Hợp đồng dịch vụ / Hợp tác",
    category: "Hợp đồng & Biên bản",
    description: "Đầy đủ thông tin Bên A, Bên B, phạm vi dịch vụ, giá trị, thanh toán và cam kết.",
    html: `${QH}
<h1 style="text-align: center">HỢP ĐỒNG CUNG CẤP DỊCH VỤ</h1>
<p style="text-align: center"><em>Số: …/2026/HĐDV</em></p>
<p><em>Hôm nay, ngày … tháng … năm 2026, tại ………………, chúng tôi gồm:</em></p>
<p><strong>BÊN A (Bên sử dụng dịch vụ):</strong> …………………………………………………</p>
<p>Địa chỉ: …………………………… | MST: ………………… | Đại diện: …………………</p>
<p><strong>BÊN B (Bên cung cấp dịch vụ):</strong> …………………………………………………</p>
<p>Địa chỉ: …………………………… | MST: ………………… | Đại diện: …………………</p>
<p><strong>Điều 1. Nội dung dịch vụ:</strong> Bên B cung cấp cho Bên A dịch vụ ………………………………</p>
<p><strong>Điều 2. Giá trị hợp đồng &amp; Thanh toán:</strong> Tổng giá trị là ……………… VNĐ (đã/chưa gồm VAT). Thanh toán chuyển khoản trong vòng 07 ngày kể từ ngày nghiệm thu.</p>
<p><strong>Điều 3. Quyền và nghĩa vụ hai bên:</strong> Hai bên cam kết thực hiện đúng tiến độ, bảo mật thông tin và phối hợp giải quyết phát sinh trên tinh thần thiện chí.</p>
<p><strong>Điều 4. Điều khoản chung:</strong> Hợp đồng lập thành 02 bản có giá trị pháp lý như nhau, mỗi bên giữ 01 bản.</p>
<table><tbody><tr>
  <td style="text-align: center"><strong>ĐẠI DIỆN BÊN A</strong><br /><em>(Ký, ghi rõ họ tên)</em><br /><br /><br /></td>
  <td style="text-align: center"><strong>ĐẠI DIỆN BÊN B</strong><br /><em>(Ký, ghi rõ họ tên)</em><br /><br /><br /></td>
</tr></tbody></table>`,
  },
  {
    id: "hop-dong-lao-dong",
    name: "07. Hợp đồng lao động (Chuẩn VN)",
    category: "Hợp đồng & Biên bản",
    description: "Mẫu hợp đồng lao động với vị trí, thời hạn, lương, phụ cấp, BHXH và quyền lợi.",
    html: `${QH}
<h1 style="text-align: center">HỢP ĐỒNG LAO ĐỘNG</h1>
<p style="text-align: center"><em>Số: …/2026/HĐLĐ</em></p>
<p><strong>Người sử dụng lao động (Bên A):</strong> Công ty ………………………………………</p>
<p><strong>Người lao động (Bên B):</strong> Ông/Bà …………………………… — CCCD: …………………</p>
<p><strong>Điều 1. Công việc &amp; Thời hạn:</strong> Vị trí ………………………, thời hạn … tháng kể từ ngày …/…/2026.</p>
<p><strong>Điều 2. Thời giờ làm việc:</strong> 08 giờ/ngày, từ thứ Hai đến thứ Sáu (hoặc sáng thứ Bảy).</p>
<p><strong>Điều 3. Mức lương &amp; Quyền lợi:</strong></p>
<ul>
  <li>Lương cơ bản: …………………… VNĐ/tháng; Phụ cấp: …………………… VNĐ/tháng.</li>
  <li>Ngày trả lương: Ngày … hàng tháng qua tài khoản ngân hàng.</li>
  <li>BHXH, BHYT, BHTN: Theo đúng quy định pháp luật lao động hiện hành.</li>
</ul>
<table><tbody><tr>
  <td style="text-align: center"><strong>NGƯỜI LAO ĐỘNG</strong><br /><em>(Ký và ghi rõ họ tên)</em><br /><br /><br /></td>
  <td style="text-align: center"><strong>NGƯỜI SỬ DỤNG LAO ĐỘNG</strong><br /><em>(Ký tên và đóng dấu)</em><br /><br /><br /></td>
</tr></tbody></table>`,
  },
  {
    id: "hop-dong-thue-nha",
    name: "08. Hợp đồng thuê nhà / mặt bằng",
    category: "Hợp đồng & Biên bản",
    description: "Gồm thông tin tài sản thuê, giá thuê, tiền cọc, điện nước và điều kiện chấm dứt.",
    html: `${QH}
<h1 style="text-align: center">HỢP ĐỒNG THUÊ NHÀ / MẶT BẰNG</h1>
<p><strong>Bên cho thuê (Bên A):</strong> Ông/Bà ……………………… — CCCD: ……………… — SĐT: ……………</p>
<p><strong>Bên thuê (Bên B):</strong> Ông/Bà ……………………… — CCCD: ……………… — SĐT: ……………</p>
<p><strong>Điều 1. Tài sản cho thuê:</strong> Nhà/Phòng tại địa chỉ ………………………………, diện tích … m².</p>
<p><strong>Điều 2. Thời hạn &amp; Giá thuê:</strong> Thời hạn … tháng (từ …/…/2026). Giá thuê: …………… VNĐ/tháng. Tiền đặt cọc: …………… VNĐ.</p>
<p><strong>Điều 3. Chi phí điện, nước, internet:</strong> Bên B thanh toán theo chỉ số thực tế hàng tháng.</p>
<p><strong>Điều 4. Cam kết chung:</strong> Bên B giữ gìn tài sản, không tự ý sửa chữa kết cấu; thông báo trước 30 ngày nếu chấm dứt trước hạn.</p>
<table><tbody><tr>
  <td style="text-align: center"><strong>BÊN CHO THUÊ (BÊN A)</strong><br /><br /><br /></td>
  <td style="text-align: center"><strong>BÊN THUÊ (BÊN B)</strong><br /><br /><br /></td>
</tr></tbody></table>`,
  },
  {
    id: "bien-ban-ban-giao",
    name: "09. Biên bản bàn giao tài sản / hồ sơ",
    category: "Hợp đồng & Biên bản",
    description: "Bảng kê danh mục tài sản, số lượng, tình trạng thực tế và xác nhận 2 bên.",
    html: `${QH}
<h1 style="text-align: center">BIÊN BẢN BÀN GIAO</h1>
<p><em>Hôm nay, ngày … tháng … năm 2026, tại ……………………, chúng tôi gồm:</em></p>
<p><strong>Bên giao:</strong> ……………………………………… — Chức vụ: ………………………</p>
<p><strong>Bên nhận:</strong> ……………………………………… — Chức vụ: ………………………</p>
<p>Hai bên tiến hành bàn giao các hạng mục sau:</p>
<table><tbody>
  <tr><th>STT</th><th>Tên tài sản / Hồ sơ / Thiết bị</th><th>ĐVT</th><th>SL</th><th>Tình trạng</th></tr>
  <tr><td>1</td><td></td><td>Cái</td><td>1</td><td>Hoạt động tốt</td></tr>
  <tr><td>2</td><td></td><td>Bộ</td><td>1</td><td>Đầy đủ</td></tr>
</tbody></table>
<p>Biên bản được lập thành 02 bản có giá trị như nhau, mỗi bên giữ 01 bản.</p>
<table><tbody><tr>
  <td style="text-align: center"><strong>BÊN GIAO</strong><br /><em>(Ký và ghi rõ họ tên)</em><br /><br /><br /></td>
  <td style="text-align: center"><strong>BÊN NHẬN</strong><br /><em>(Ký và ghi rõ họ tên)</em><br /><br /><br /></td>
</tr></tbody></table>`,
  },
  {
    id: "bien-ban-nghiem-thu-thanh-ly",
    name: "10. Biên bản nghiệm thu & Thanh lý HĐ",
    category: "Hợp đồng & Biên bản",
    description: "Xác nhận hoàn thành khối lượng, chốt giá trị quyết toán và thanh lý hợp đồng.",
    html: `${QH}
<h1 style="text-align: center">BIÊN BẢN NGHIỆM THU VÀ THANH LÝ HỢP ĐỒNG</h1>
<p><em>Căn cứ Hợp đồng số …/2026 ký ngày …/…/2026 giữa Bên A và Bên B.</em></p>
<p><strong>1. Kết quả nghiệm thu:</strong> Bên B đã hoàn thành đầy đủ hạng mục theo đúng yêu cầu kỹ thuật và tiến độ cam kết.</p>
<p><strong>2. Giá trị quyết toán:</strong></p>
<ul>
  <li>Tổng giá trị hợp đồng: …………………… VNĐ</li>
  <li>Đã tạm ứng: …………………… VNĐ</li>
  <li>Số tiền còn phải thanh toán: …………………… VNĐ</li>
</ul>
<p><strong>3. Thanh lý:</strong> Sau khi Bên A thanh toán đủ số tiền còn lại, Hợp đồng coi như được thanh lý hoàn toàn.</p>
<table><tbody><tr>
  <td style="text-align: center"><strong>ĐẠI DIỆN BÊN A</strong><br /><br /><br /></td>
  <td style="text-align: center"><strong>ĐẠI DIỆN BÊN B</strong><br /><br /><br /></td>
</tr></tbody></table>`,
  },

  // === 3. KINH DOANH & TÀI CHÍNH (4 mẫu) ===
  {
    id: "bang-bao-gia-vnd",
    name: "11. Bảng báo giá sản phẩm / dịch vụ",
    category: "Kinh doanh & Tài chính",
    description: "Mẫu báo giá chuyên nghiệp kèm bảng đơn giá VNĐ, VAT, điều khoản bảo hành & hiệu lực.",
    html: `<h1 style="text-align: center">BẢNG BÁO GIÁ</h1>
<p style="text-align: center"><em>Ngày … tháng … năm 2026</em></p>
<p><strong>Kính gửi:</strong> Quý Công ty / Anh/Chị ……………………………………</p>
<p>Chúng tôi xin trân trọng gửi tới Quý khách bảng báo giá chi tiết như sau:</p>
<table><tbody>
  <tr><th>STT</th><th>Tên hàng hóa / Dịch vụ</th><th>ĐVT</th><th>SL</th><th>Đơn giá (VNĐ)</th><th>Thành tiền</th></tr>
  <tr><td>1</td><td></td><td>Gói</td><td>1</td><td>0</td><td>0</td></tr>
  <tr><td>2</td><td></td><td>Gói</td><td>1</td><td>0</td><td>0</td></tr>
  <tr><td colspan="5"><strong>Tổng cộng trước thuế</strong></td><td><strong>0</strong></td></tr>
  <tr><td colspan="5"><strong>Thuế VAT (8% / 10%)</strong></td><td><strong>0</strong></td></tr>
  <tr><td colspan="5"><strong>TỔNG THANH TOÁN</strong></td><td><strong>0</strong></td></tr>
</tbody></table>
<p><strong>Ghi chú:</strong> Báo giá có hiệu lực trong vòng 15 ngày. Thời gian giao hàng/triển khai: … ngày làm việc.</p>
<p style="text-align: right"><strong>ĐẠI DIỆN KINH DOANH</strong><br /><em>(Ký và ghi rõ họ tên)</em><br /><br /><br /></p>`,
  },
  {
    id: "de-nghi-thanh-toan",
    name: "12. Giấy đề nghị thanh toán / Tạm ứng",
    category: "Kinh doanh & Tài chính",
    description: "Mẫu chứng từ nội bộ gồm bảng kê khoản chi, thông tin tài khoản nhận và 3 chữ ký duyệt.",
    html: `${QH}
<h1 style="text-align: center">GIẤY ĐỀ NGHỊ THANH TOÁN</h1>
<p><strong>Kính gửi:</strong> Ban Giám đốc &amp; Phòng Kế toán</p>
<p>Người đề nghị: ………………………… | Bộ phận: …………………………</p>
<table><tbody>
  <tr><th>STT</th><th>Nội dung chi phí</th><th>Chứng từ kèm theo</th><th>Số tiền (VNĐ)</th></tr>
  <tr><td>1</td><td></td><td>Hóa đơn GTGT</td><td></td></tr>
  <tr><td>2</td><td></td><td>Phiếu thu</td><td></td></tr>
  <tr><td colspan="3"><strong>TỔNG CỘNG</strong></td><td><strong></strong></td></tr>
</tbody></table>
<p><strong>Số tiền bằng chữ:</strong> …………………………………………………………………</p>
<p><strong>Thông tin chuyển khoản:</strong> STK ………………… — Ngân hàng ……………… — Chủ TK: ………………</p>
<table><tbody><tr>
  <td style="text-align: center"><strong>NGƯỜI ĐỀ NGHỊ</strong><br /><br /><br /></td>
  <td style="text-align: center"><strong>KẾ TOÁN TRƯỞNG</strong><br /><br /><br /></td>
  <td style="text-align: center"><strong>GIÁM ĐỐC DUYỆT</strong><br /><br /><br /></td>
</tr></tbody></table>`,
  },
  {
    id: "giay-uy-quyen",
    name: "13. Giấy ủy quyền",
    category: "Kinh doanh & Tài chính",
    description: "Mẫu ủy quyền giao dịch, ký nhận hồ sơ hoặc làm thủ tục hành chính đúng quy chuẩn.",
    html: `${QH}
<h1 style="text-align: center">GIẤY ỦY QUYỀN</h1>
<p><strong>I. BÊN ỦY QUYỀN:</strong></p>
<p>Họ và tên: …………………………… — CCCD số: ………………… cấp ngày …/…/……</p>
<p>Địa chỉ thường trú: ……………………………………………………………………</p>
<p><strong>II. BÊN ĐƯỢC ỦY QUYỀN:</strong></p>
<p>Họ và tên: …………………………… — CCCD số: ………………… cấp ngày …/…/……</p>
<p><strong>III. NỘI DUNG &amp; THỜI HẠN ỦY QUYỀN:</strong></p>
<p>Bên ủy quyền đồng ý ủy quyền cho Bên được ủy quyền thay mặt thực hiện công việc sau: ……………………………………………………………………</p>
<p>Thời hạn ủy quyền: Từ ngày …/…/2026 đến ngày …/…/2026 (hoặc đến khi hoàn thành công việc).</p>
<table><tbody><tr>
  <td style="text-align: center"><strong>BÊN ĐƯỢC ỦY QUYỀN</strong><br /><em>(Ký và ghi rõ họ tên)</em><br /><br /><br /></td>
  <td style="text-align: center"><strong>BÊN ỦY QUYỀN</strong><br /><em>(Ký và ghi rõ họ tên)</em><br /><br /><br /></td>
</tr></tbody></table>`,
  },
  {
    id: "ke-hoach-du-an",
    name: "14. Kế hoạch triển khai dự án (KPI)",
    category: "Kinh doanh & Tài chính",
    description: "Mục tiêu, phạm vi, bảng mốc tiến độ (Milestone), ngân sách và quản trị rủi ro.",
    html: `<h1 style="text-align: center">KẾ HOẠCH TRIỂN KHAI DỰ ÁN</h1>
<p><strong>Tên dự án:</strong> ………………………………… | <strong>Người phụ trách:</strong> …………………………</p>
<h2>1. Mục tiêu &amp; Kết quả kỳ vọng (KPI)</h2>
<ul>
  <li>Mục tiêu 1: ……………………………………………………</li>
  <li>Mục tiêu 2: ……………………………………………………</li>
</ul>
<h2>2. Lộ trình thực hiện (Milestones)</h2>
<table><tbody>
  <tr><th>Giai đoạn</th><th>Hạng mục chính</th><th>Phụ trách</th><th>Bắt đầu</th><th>Kết thúc</th></tr>
  <tr><td>Giai đoạn 1</td><td>Khảo sát &amp; Thiết kế</td><td></td><td></td><td></td></tr>
  <tr><td>Giai đoạn 2</td><td>Thực thi &amp; Kiểm thử</td><td></td><td></td><td></td></tr>
  <tr><td>Giai đoạn 3</td><td>Nghiệm thu &amp; Bàn giao</td><td></td><td></td><td></td></tr>
</tbody></table>
<h2>3. Rủi ro &amp; Phương án dự phòng</h2>
<p>…………………………………………………………………………………………………</p>`,
  },

  // === 4. ĐƠN TỪ & NHÂN SỰ (4 mẫu) ===
  {
    id: "don-xin-nghi-phep",
    name: "15. Đơn xin nghỉ phép",
    category: "Đơn từ",
    description: "Ghi rõ thời gian nghỉ, lý do, người nhận bàn giao công việc trong thời gian vắng mặt.",
    html: `${QH}
<p style="text-align: right"><em>……, ngày … tháng … năm 2026</em></p>
<h1 style="text-align: center">ĐƠN XIN NGHỈ PHÉP</h1>
<p><strong>Kính gửi:</strong> Ban Giám đốc &amp; Trưởng bộ phận …………………………</p>
<p>Tôi tên là: ……………………………… — Bộ phận: …………………………</p>
<p>Tôi làm đơn này kính xin được nghỉ phép <strong>… ngày</strong>, từ ngày …/…/2026 đến hết ngày …/…/2026.</p>
<p><strong>Lý do nghỉ:</strong> …………………………………………………………………………</p>
<p>Trong thời gian nghỉ, công việc của tôi được bàn giao cho Anh/Chị ……………………… hỗ trợ xử lý. SĐT liên hệ khẩn cấp: ………………………</p>
<p>Kính mong Ban Giám đốc và Trưởng bộ phận xem xét chấp thuận. Xin chân thành cảm ơn!</p>
<table><tbody><tr>
  <td style="text-align: center"><strong>TRƯỞNG BỘ PHẬN</strong><br /><br /><br /></td>
  <td style="text-align: center"><strong>NGƯỜI LÀM ĐƠN</strong><br /><br /><br /></td>
</tr></tbody></table>`,
  },
  {
    id: "don-hanh-chinh",
    name: "16. Đơn đề nghị / Kiến nghị chung",
    category: "Đơn từ",
    description: "Mẫu đơn hành chính đa dụng gửi cơ quan, tổ chức hoặc ban lãnh đạo.",
    html: `${QH}
<p style="text-align: right"><em>……, ngày … tháng … năm 2026</em></p>
<h1 style="text-align: center">ĐƠN ĐỀ NGHỊ</h1>
<p><strong>Kính gửi:</strong> ……………………………………………………………</p>
<p>Tôi tên là: ……………………………………………………………</p>
<p>Ngày sinh: …/…/…… &nbsp;&nbsp; CCCD số: …………………………</p>
<p>Địa chỉ / Đơn vị công tác: ……………………………………………………………</p>
<p>Tôi làm đơn này kính đề nghị Quý cơ quan xem xét giải quyết nội dung sau:</p>
<p>…………………………………………………………………………………………</p>
<p>Tôi xin cam đoan những thông tin trên là đúng sự thật. Xin trân trọng cảm ơn!</p>
<p style="text-align: right"><strong>Người làm đơn</strong><br /><em>(Ký và ghi rõ họ tên)</em><br /><br /><br /></p>`,
  },
  {
    id: "don-xin-viec",
    name: "17. Đơn xin việc (Cover Letter)",
    category: "Đơn từ",
    description: "Thư ứng tuyển chuyên nghiệp nhấn mạnh kinh nghiệm, giá trị đóng góp và mong muốn phỏng vấn.",
    html: `${QH}
<h1 style="text-align: center">ĐƠN XIN VIỆC</h1>
<p><strong>Kính gửi:</strong> Ban Giám đốc &amp; Phòng Tuyển dụng Công ty …………………………</p>
<p>Tôi tên là: …………………………… — SĐT: ………………… — Email: …………………</p>
<p>Qua thông tin tuyển dụng, tôi được biết Quý Công ty đang tìm kiếm ứng viên cho vị trí <strong>…………………………</strong>. Với kinh nghiệm thực tế trong lĩnh vực ……………………, tôi tin tưởng có thể nhanh chóng đóng góp giá trị thiết thực cho đội ngũ.</p>
<ul>
  <li>Điểm mạnh nổi bật 1: ……………………………………………………</li>
  <li>Điểm mạnh nổi bật 2: ……………………………………………………</li>
</ul>
<p>Rất mong có cơ hội được trao đổi trực tiếp trong buổi phỏng vấn gần nhất. Trân trọng cảm ơn!</p>
<p style="text-align: right"><strong>Người làm đơn</strong><br /><em>(Ký và ghi rõ họ tên)</em><br /><br /><br /></p>`,
  },
  {
    id: "don-xin-nghi-viec",
    name: "18. Đơn xin nghỉ việc & Bàn giao",
    category: "Đơn từ",
    description: "Mẫu đơn xin thôi việc lịch sự, đúng luật báo trước và cam kết bàn giao đầy đủ.",
    html: `${QH}
<p style="text-align: right"><em>……, ngày … tháng … năm 2026</em></p>
<h1 style="text-align: center">ĐƠN XIN NGHỈ VIỆC</h1>
<p><strong>Kính gửi:</strong> Ban Giám đốc &amp; Phòng Nhân sự Công ty …………………………</p>
<p>Tôi tên là: ……………………………… — Chức vụ / Bộ phận: …………………………</p>
<p>Vì lý do cá nhân / định hướng công việc mới, tôi làm đơn này xin chấm dứt Hợp đồng lao động kể từ ngày …/…/2026.</p>
<p>Từ nay đến ngày nghỉ chính thức, tôi cam kết hoàn tất các đầu việc đang phụ trách và bàn giao đầy đủ hồ sơ, tài sản cho người tiếp nhận theo quy định của Công ty.</p>
<p>Xin chân thành cảm ơn Ban Giám đốc và đồng nghiệp đã hỗ trợ tôi trong thời gian qua!</p>
<p style="text-align: right"><strong>Người làm đơn</strong><br /><em>(Ký và ghi rõ họ tên)</em><br /><br /><br /></p>`,
  },

  // === 5. CÔNG VIỆC & CÁ NHÂN (2 mẫu) ===
  {
    id: "bao-cao-cong-viec",
    name: "19. Báo cáo công việc Tuần / Tháng",
    category: "Công việc & Cá nhân",
    description: "Tổng hợp bảng tiến độ công việc, khó khăn, đề xuất và checklist mục tiêu kỳ tới.",
    html: `<h1 style="text-align: center">BÁO CÁO CÔNG VIỆC TUẦN / THÁNG</h1>
<p><strong>Người báo cáo:</strong> ………………………… &nbsp;|&nbsp; <strong>Bộ phận:</strong> …………………………</p>
<p><strong>Kỳ báo cáo:</strong> Từ ngày …/…/2026 đến ngày …/…/2026</p>
<h2>I. Công việc đã hoàn thành</h2>
<table><tbody>
  <tr><th>STT</th><th>Nội dung công việc</th><th>Trạng thái</th><th>Ghi chú</th></tr>
  <tr><td>1</td><td></td><td>Hoàn thành</td><td></td></tr>
  <tr><td>2</td><td></td><td>Đang thực hiện</td><td></td></tr>
</tbody></table>
<h2>II. Khó khăn &amp; Đề xuất</h2>
<ul>
  <li>Khó khăn: ………………………………………………</li>
  <li>Đề xuất giải pháp: ………………………………………………</li>
</ul>
<h2>III. Kế hoạch kỳ tới</h2>
<ul data-type="taskList">
  <li data-type="taskItem" data-checked="false"><p>Mục tiêu ưu tiên 1</p></li>
  <li data-type="taskItem" data-checked="false"><p>Mục tiêu ưu tiên 2</p></li>
</ul>`,
  },
  {
    id: "cv-ca-nhan",
    name: "20. CV Cá nhân hiện đại",
    category: "Công việc & Cá nhân",
    description: "Bố cục sơ yếu lý lịch gọn đẹp: Thông tin, Mục tiêu, Kinh nghiệm, Kỹ năng, Học vấn.",
    html: `<h1>NGUYỄN VĂN A</h1>
<p><strong>Vị trí ứng tuyển:</strong> Kỹ sư phần mềm &nbsp;|&nbsp; <strong>SĐT:</strong> 09xx xxx xxx &nbsp;|&nbsp; <strong>Email:</strong> email@example.com</p>
<hr />
<h2>Mục tiêu nghề nghiệp</h2>
<p>Tóm tắt ngắn gọn 2–3 câu về định hướng chuyên môn và giá trị bạn mang lại cho doanh nghiệp.</p>
<h2>Kinh nghiệm làm việc</h2>
<h3>Công ty ABC — Kỹ sư phần mềm (2024 – Nay)</h3>
<ul>
  <li>Thiết kế và xây dựng hệ thống ứng dụng hiệu năng cao bằng Rust &amp; TypeScript.</li>
  <li>Tối ưu tốc độ xử lý dữ liệu và nâng cao độ ổn định sản phẩm.</li>
</ul>
<h2>Kỹ năng chuyên môn</h2>
<ul>
  <li><strong>Ngôn ngữ:</strong> Rust, TypeScript, Python, SQL</li>
  <li><strong>Công cụ:</strong> Git, Docker, Tauri, React</li>
</ul>
<h2>Học vấn</h2>
<p><strong>Đại học Bách Khoa</strong> — Cử nhân Công nghệ Thông tin (2020 – 2024)</p>`,
  },

  // === 6. BỔ SUNG +20 MẪU CHUYÊN SÂU (21 - 40) ===
  {
    id: "xac-nhan-cong-tac-thu-nhap",
    name: "21. Giấy xác nhận công tác & Thu nhập",
    category: "Nhân sự & Tổ chức",
    description: "Dùng làm hồ sơ vay ngân hàng, mở thẻ tín dụng hoặc xin visa du lịch/công tác.",
    html: `${QH}
<h1 style="text-align: center">GIẤY XÁC NHẬN CÔNG TÁC &amp; THU NHẬP</h1>
<p><strong>Công ty:</strong> …………………………………………… | <strong>MST:</strong> ……………………</p>
<p><strong>Địa chỉ:</strong> ………………………………………………………………………………</p>
<p>Xác nhận Ông/Bà: <strong>……………………………………</strong> — CCCD: ………………………</p>
<ul>
  <li>Chức vụ / Bộ phận: ……………………………………………………</li>
  <li>Thời gian công tác: Từ ngày …/…/…… đến nay (Hợp đồng không/có xác định thời hạn).</li>
  <li>Mức thu nhập bình quân hàng tháng: ………………………… VNĐ (chuyển khoản qua ngân hàng).</li>
</ul>
<p>Giấy này được cấp theo đề nghị của cá nhân để làm thủ tục ………………………………</p>
<p style="text-align: right"><strong>ĐẠI DIỆN CÔNG TY</strong><br /><em>(Ký tên và đóng dấu)</em><br /><br /><br /></p>`,
  },
  {
    id: "giay-gioi-thieu",
    name: "22. Giấy giới thiệu công tác",
    category: "Hành chính",
    description: "Giới thiệu nhân sự đi liên hệ công tác, làm việc với cơ quan/đối tác có thời hạn hiệu lực.",
    html: `<table><tbody><tr>
  <td style="text-align: center"><strong>TÊN CƠ QUAN / CÔNG TY</strong><br />Số: …/GGT-…</td>
  <td style="text-align: center"><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><br /><u><strong>Độc lập - Tự do - Hạnh phúc</strong></u><br /><em>……, ngày … tháng … năm 2026</em></td>
</tr></tbody></table>
<h1 style="text-align: center">GIẤY GIỚI THIỆU</h1>
<p><strong>Kính gửi:</strong> …………………………………………………………………………</p>
<p>Trân trọng giới thiệu Ông/Bà: <strong>……………………………………</strong> — Chức vụ: …………………</p>
<p>CCCD số: ………………………… đến liên hệ công tác về việc: ……………………………………</p>
<p>Giấy giới thiệu này có giá trị đến hết ngày …/…/2026. Rất mong Quý đơn vị tạo điều kiện giúp đỡ!</p>
<p style="text-align: right"><strong>THỦ TRƯỞNG ĐƠN VỊ</strong><br /><em>(Ký tên và đóng dấu)</em><br /><br /><br /></p>`,
  },
  {
    id: "bien-ban-vi-pham",
    name: "23. Biên bản ghi nhận sự việc / Vi phạm",
    category: "Nhân sự & Tổ chức",
    description: "Ghi nhận sự cố, vi phạm nội quy lao động có người chứng kiến và ý kiến giải trình.",
    html: `${QH}
<h1 style="text-align: center">BIÊN BẢN GHI NHẬN SỰ VIỆC</h1>
<p><strong>Thời gian:</strong> … giờ …, ngày …/…/2026 | <strong>Địa điểm:</strong> ……………………</p>
<p><strong>Người lập biên bản:</strong> ……………………………… — Chức vụ: ……………………</p>
<p><strong>Người liên quan:</strong> ………………………………… — Bộ phận: ……………………</p>
<p><strong>Người chứng kiến:</strong> …………………………………</p>
<p><strong>Nội dung sự việc:</strong> …………………………………………………………………………</p>
<p><strong>Ý kiến giải trình của người liên quan:</strong> ……………………………………………………</p>
<table><tbody><tr>
  <td style="text-align: center"><strong>NGƯỜI LIÊN QUAN</strong><br /><br /><br /></td>
  <td style="text-align: center"><strong>NGƯỜI CHỨNG KIẾN</strong><br /><br /><br /></td>
  <td style="text-align: center"><strong>NGƯỜI LẬP BIÊN BẢN</strong><br /><br /><br /></td>
</tr></tbody></table>`,
  },
  {
    id: "bien-ban-kiem-ke-kho",
    name: "24. Biên bản kiểm kê tài sản / Kho hàng",
    category: "Kinh doanh & Tài chính",
    description: "Bảng đối chiếu sổ sách vs thực tế, chênh lệch thừa/thiếu và kiến nghị xử lý.",
    html: `${QH}
<h1 style="text-align: center">BIÊN BẢN KIỂM KÊ TÀI SẢN / KHO HÀNG</h1>
<p><strong>Thời điểm kiểm kê:</strong> Ngày …/…/2026 | <strong>Ban kiểm kê:</strong> …………………………</p>
<table><tbody>
  <tr><th>STT</th><th>Mã hàng / Tài sản</th><th>Tên tài sản</th><th>Sổ sách</th><th>Thực tế</th><th>Chênh lệch</th><th>Ghi chú</th></tr>
  <tr><td>1</td><td></td><td></td><td>0</td><td>0</td><td>0</td><td></td></tr>
  <tr><td>2</td><td></td><td></td><td>0</td><td>0</td><td>0</td><td></td></tr>
</tbody></table>
<p><strong>Kết luận &amp; Đề xuất xử lý chênh lệch:</strong> ……………………………………………………</p>
<table><tbody><tr>
  <td style="text-align: center"><strong>THỦ KHO / QUẢN LÝ</strong><br /><br /><br /></td>
  <td style="text-align: center"><strong>KẾ TOÁN</strong><br /><br /><br /></td>
  <td style="text-align: center"><strong>GIÁM ĐỐC</strong><br /><br /><br /></td>
</tr></tbody></table>`,
  },
  {
    id: "doi-chieu-cong-no",
    name: "25. Biên bản đối chiếu công nợ",
    category: "Kinh doanh & Tài chính",
    description: "Chốt số dư đầu kỳ, phát sinh trong kỳ, đã thanh toán và dư nợ cuối kỳ giữa 2 doanh nghiệp.",
    html: `${QH}
<h1 style="text-align: center">BIÊN BẢN ĐỐI CHIẾU CÔNG NỢ</h1>
<p style="text-align: center"><em>Tính đến hết ngày …/…/2026</em></p>
<p><strong>Bên A (Bên bán):</strong> …………………………………………… | MST: …………………</p>
<p><strong>Bên B (Bên mua):</strong> …………………………………………… | MST: …………………</p>
<table><tbody>
  <tr><th>STT</th><th>Chỉ tiêu đối chiếu</th><th>Số tiền (VNĐ)</th></tr>
  <tr><td>1</td><td>Số dư nợ đầu kỳ</td><td>0</td></tr>
  <tr><td>2</td><td>Phát sinh mua hàng trong kỳ</td><td>0</td></tr>
  <tr><td>3</td><td>Đã thanh toán trong kỳ</td><td>0</td></tr>
  <tr><td>4</td><td><strong>Số dư nợ cuối kỳ Bên B còn phải thanh toán cho Bên A</strong></td><td><strong>0</strong></td></tr>
</tbody></table>
<p><strong>Bằng chữ:</strong> ……………………………………………………………………………</p>
<table><tbody><tr>
  <td style="text-align: center"><strong>ĐẠI DIỆN BÊN A</strong><br /><br /><br /></td>
  <td style="text-align: center"><strong>ĐẠI DIỆN BÊN B</strong><br /><br /><br /></td>
</tr></tbody></table>`,
  },
  {
    id: "hop-dong-vay-tien",
    name: "26. Hợp đồng vay tiền cá nhân",
    category: "Hợp đồng & Biên bản",
    description: "Ghi rõ số tiền vay, mục đích, lãi suất, thời hạn trả và cam kết pháp lý giữa 2 cá nhân.",
    html: `${QH}
<h1 style="text-align: center">HỢP ĐỒNG VAY TIỀN</h1>
<p><strong>Bên cho vay (Bên A):</strong> Ông/Bà ………………………… — CCCD: …………………</p>
<p><strong>Bên vay (Bên B):</strong> Ông/Bà …………………………… — CCCD: …………………</p>
<p><strong>Điều 1. Số tiền vay:</strong> Bên A cho Bên B vay số tiền <strong>……………… VNĐ</strong> (Bằng chữ: ………………………).</p>
<p><strong>Điều 2. Thời hạn &amp; Lãi suất:</strong> Thời hạn vay … tháng, hạn trả cuối cùng ngày …/…/2026. Lãi suất: … %/tháng (hoặc không tính lãi).</p>
<p><strong>Điều 3. Phương thức giao nhận &amp; Hoàn trả:</strong> Giao nhận bằng chuyển khoản / tiền mặt có biên nhận. Bên B cam kết hoàn trả đúng hạn và chịu trách nhiệm trước pháp luật.</p>
<table><tbody><tr>
  <td style="text-align: center"><strong>BÊN CHO VAY (BÊN A)</strong><br /><br /><br /></td>
  <td style="text-align: center"><strong>BÊN VAY (BÊN B)</strong><br /><br /><br /></td>
</tr></tbody></table>`,
  },
  {
    id: "hop-dong-mua-ban",
    name: "27. Hợp đồng mua bán hàng hóa / thiết bị",
    category: "Hợp đồng & Biên bản",
    description: "Bảng danh mục hàng hóa, quy cách, giao hàng, bảo hành và phương thức thanh toán.",
    html: `${QH}
<h1 style="text-align: center">HỢP ĐỒNG MUA BÁN HÀNG HÓA</h1>
<p style="text-align: center"><em>Số: …/2026/HĐMB</em></p>
<p><strong>Bên mua (Bên A):</strong> …………………………………………… | MST: …………………</p>
<p><strong>Bên bán (Bên B):</strong> …………………………………………… | MST: …………………</p>
<p><strong>Điều 1. Hàng hóa &amp; Giá trị:</strong></p>
<table><tbody>
  <tr><th>STT</th><th>Tên hàng hóa / Quy cách</th><th>ĐVT</th><th>SL</th><th>Đơn giá</th><th>Thành tiền</th></tr>
  <tr><td>1</td><td></td><td>Cái</td><td>1</td><td>0</td><td>0</td></tr>
  <tr><td colspan="5"><strong>TỔNG GIÁ TRỊ HỢP ĐỒNG (đã gồm VAT)</strong></td><td><strong>0</strong></td></tr>
</tbody></table>
<p><strong>Điều 2. Giao hàng &amp; Bảo hành:</strong> Giao hàng tại …………………… trong vòng … ngày. Bảo hành chính hãng … tháng.</p>
<p><strong>Điều 3. Thanh toán:</strong> Tạm ứng 50% khi ký hợp đồng, thanh toán 50% còn lại sau khi nghiệm thu bàn giao.</p>
<table><tbody><tr>
  <td style="text-align: center"><strong>ĐẠI DIỆN BÊN A</strong><br /><br /><br /></td>
  <td style="text-align: center"><strong>ĐẠI DIỆN BÊN B</strong><br /><br /><br /></td>
</tr></tbody></table>`,
  },
  {
    id: "phu-luc-hop-dong",
    name: "28. Phụ lục hợp đồng (Điều chỉnh / Gia hạn)",
    category: "Hợp đồng & Biên bản",
    description: "Bổ sung hạng mục, điều chỉnh đơn giá hoặc gia hạn thời gian thực hiện hợp đồng gốc.",
    html: `${QH}
<h1 style="text-align: center">PHỤ LỤC HỢP ĐỒNG SỐ 01</h1>
<p style="text-align: center"><em>(Đính kèm Hợp đồng số …/2026 ký ngày …/…/2026)</em></p>
<p><strong>Bên A:</strong> ………………………………………………………</p>
<p><strong>Bên B:</strong> ………………………………………………………</p>
<p>Hai bên thống nhất bổ sung và điều chỉnh một số nội dung của Hợp đồng gốc như sau:</p>
<p><strong>Điều 1. Nội dung điều chỉnh:</strong> ……………………………………………………………</p>
<p><strong>Điều 2. Giá trị &amp; Thời hạn điều chỉnh:</strong> ……………………………………………………</p>
<p><strong>Điều 3. Hiệu lực:</strong> Các điều khoản khác của Hợp đồng gốc giữ nguyên hiệu lực. Phụ lục là một phần không tách rời của Hợp đồng.</p>
<table><tbody><tr>
  <td style="text-align: center"><strong>ĐẠI DIỆN BÊN A</strong><br /><br /><br /></td>
  <td style="text-align: center"><strong>ĐẠI DIỆN BÊN B</strong><br /><br /><br /></td>
</tr></tbody></table>`,
  },
  {
    id: "thoa-thuan-bao-mat-nda",
    name: "29. Thỏa thuận bảo mật thông tin (NDA)",
    category: "Hợp đồng & Biên bản",
    description: "Cam kết bảo mật dữ liệu, mã nguồn, thông tin khách hàng và bí mật kinh doanh.",
    html: `${QH}
<h1 style="text-align: center">THỎA THUẬN BẢO MẬT THÔNG TIN (NDA)</h1>
<p><strong>Bên tiết lộ (Bên A):</strong> ………………………………………………………</p>
<p><strong>Bên tiếp nhận (Bên B):</strong> ………………………………………………………</p>
<p><strong>Điều 1. Phạm vi thông tin mật:</strong> Bao gồm toàn bộ tài liệu kỹ thuật, mã nguồn, danh sách khách hàng, chính sách giá và dữ liệu nội bộ do Bên A cung cấp.</p>
<p><strong>Điều 2. Nghĩa vụ bảo mật:</strong> Bên B cam kết chỉ sử dụng thông tin cho mục đích hợp tác, không sao chép, tiết lộ cho bên thứ ba nếu chưa có sự đồng ý bằng văn bản của Bên A.</p>
<p><strong>Điều 3. Thời hạn bảo mật:</strong> Có hiệu lực 03 năm kể từ ngày ký, kể cả khi quan hệ hợp tác đã chấm dứt.</p>
<table><tbody><tr>
  <td style="text-align: center"><strong>ĐẠI DIỆN BÊN A</strong><br /><br /><br /></td>
  <td style="text-align: center"><strong>ĐẠI DIỆN BÊN B</strong><br /><br /><br /></td>
</tr></tbody></table>`,
  },
  {
    id: "giay-cam-ket",
    name: "30. Giấy cam kết cá nhân",
    category: "Đơn từ",
    description: "Mẫu giấy cam kết chuẩn dùng cho thủ tục hành chính, bảo mật, hoàn trả hoặc chấp hành quy định.",
    html: `${QH}
<p style="text-align: right"><em>……, ngày … tháng … năm 2026</em></p>
<h1 style="text-align: center">GIẤY CAM KẾT</h1>
<p><strong>Kính gửi:</strong> …………………………………………………………………………</p>
<p>Tôi tên là: ……………………………… — Sinh ngày: …/…/…… — CCCD: …………………</p>
<p>Địa chỉ thường trú: ……………………………………………………………………</p>
<p>Bằng văn bản này, tôi xin cam kết thực hiện nghiêm túc các nội dung sau:</p>
<p>1. …………………………………………………………………………………………</p>
<p>2. …………………………………………………………………………………………</p>
<p>Nếu vi phạm cam kết trên, tôi xin hoàn toàn chịu trách nhiệm trước cơ quan và pháp luật.</p>
<p style="text-align: right"><strong>Người cam kết</strong><br /><em>(Ký và ghi rõ họ tên)</em><br /><br /><br /></p>`,
  },
  {
    id: "giay-bien-nhan-tien",
    name: "31. Giấy biên nhận tiền / Đặt cọc",
    category: "Kinh doanh & Tài chính",
    description: "Xác nhận giao nhận tiền mặt/chuyển khoản đặt cọc hoặc thanh toán giữa 2 bên.",
    html: `${QH}
<h1 style="text-align: center">GIẤY BIÊN NHẬN TIỀN</h1>
<p><em>Hôm nay, ngày … tháng … năm 2026, tại ………………………</em></p>
<p><strong>Bên giao tiền:</strong> Ông/Bà …………………………… — CCCD: …………………</p>
<p><strong>Bên nhận tiền:</strong> Ông/Bà …………………………… — CCCD: …………………</p>
<p><strong>Số tiền giao nhận:</strong> <strong>…………………… VNĐ</strong> (Bằng chữ: ………………………………)</p>
<p><strong>Lý do giao nhận:</strong> Đặt cọc / Thanh toán cho …………………………………………</p>
<p>Bên nhận xác nhận đã nhận đủ số tiền trên. Giấy biên nhận lập thành 02 bản mỗi bên giữ 01 bản.</p>
<table><tbody><tr>
  <td style="text-align: center"><strong>BÊN GIAO TIỀN</strong><br /><br /><br /></td>
  <td style="text-align: center"><strong>BÊN NHẬN TIỀN</strong><br /><br /><br /></td>
</tr></tbody></table>`,
  },
  {
    id: "de-xuat-mua-sam",
    name: "32. Phiếu đề xuất mua sắm vật tư / thiết bị",
    category: "Kinh doanh & Tài chính",
    description: "Bảng kê thiết bị cần mua, số lượng, đơn giá dự kiến, lý do và 3 cấp ký duyệt.",
    html: `<h1 style="text-align: center">PHIẾU ĐỀ XUẤT MUA SẮM</h1>
<p><strong>Bộ phận đề xuất:</strong> ………………………… | <strong>Ngày lập:</strong> …/…/2026</p>
<p><strong>Mục đích sử dụng:</strong> ……………………………………………………………………</p>
<table><tbody>
  <tr><th>STT</th><th>Tên vật tư / Thiết bị</th><th>Thông số kỹ thuật</th><th>SL</th><th>Đơn giá dự kiến</th><th>Thành tiền</th></tr>
  <tr><td>1</td><td></td><td></td><td>1</td><td>0</td><td>0</td></tr>
  <tr><td colspan="5"><strong>TỔNG DỰ TOÁN</strong></td><td><strong>0</strong></td></tr>
</tbody></table>
<table><tbody><tr>
  <td style="text-align: center"><strong>NGƯỜI ĐỀ XUẤT</strong><br /><br /><br /></td>
  <td style="text-align: center"><strong>TRƯỞNG BỘ PHẬN</strong><br /><br /><br /></td>
  <td style="text-align: center"><strong>BAN GIÁM ĐỐC</strong><br /><br /><br /></td>
</tr></tbody></table>`,
  },
  {
    id: "danh-gia-thu-viec-kpi",
    name: "33. Phiếu đánh giá thử việc / KPI nhân sự",
    category: "Nhân sự & Tổ chức",
    description: "Bảng chấm điểm 5 tiêu chí năng lực, nhận xét quản lý và kết luận tiếp nhận chính thức.",
    html: `<h1 style="text-align: center">PHIẾU ĐÁNH GIÁ THỬ VIỆC / KPI</h1>
<p><strong>Họ và tên nhân sự:</strong> ………………………… | <strong>Vị trí:</strong> …………………………</p>
<p><strong>Thời gian đánh giá:</strong> Từ …/…/2026 đến …/…/2026</p>
<table><tbody>
  <tr><th>STT</th><th>Tiêu chí đánh giá</th><th>Điểm tối đa</th><th>Tự chấm</th><th>Quản lý chấm</th></tr>
  <tr><td>1</td><td>Mức độ hoàn thành mục tiêu công việc</td><td>40</td><td></td><td></td></tr>
  <tr><td>2</td><td>Chất lượng &amp; độ chính xác</td><td>20</td><td></td><td></td></tr>
  <tr><td>3</td><td>Chủ động, tinh thần trách nhiệm</td><td>20</td><td></td><td></td></tr>
  <tr><td>4</td><td>Phối hợp đội nhóm &amp; Kỷ luật</td><td>20</td><td></td><td></td></tr>
  <tr><td colspan="2"><strong>TỔNG ĐIỂM</strong></td><td><strong>100</strong></td><td></td><td></td></tr>
</tbody></table>
<p><strong>Kết luận của Quản lý:</strong> ☐ Đạt — Ký HĐ chính thức &nbsp;&nbsp; ☐ Gia hạn thêm &nbsp;&nbsp; ☐ Không đạt</p>`,
  },
  {
    id: "thu-moi-hop",
    name: "34. Thông báo mời họp & Chương trình nghị sự",
    category: "Hành chính",
    description: "Mẫu giấy mời họp chuẩn gồm thời gian, địa điểm/link online, thành phần và nội dung chuẩn bị.",
    html: `${QH}
<h1 style="text-align: center">THÔNG BÁO MỜI HỌP</h1>
<p><strong>Kính gửi:</strong> …………………………………………………………………………</p>
<p>Ban Lãnh đạo trân trọng kính mời Quý Anh/Chị tham dự cuộc họp với thông tin sau:</p>
<ul>
  <li><strong>Chủ đề:</strong> ……………………………………………………………………</li>
  <li><strong>Thời gian:</strong> … giờ …, ngày …/…/2026</li>
  <li><strong>Địa điểm / Link họp Online:</strong> …………………………………………………</li>
  <li><strong>Tài liệu cần chuẩn bị:</strong> ………………………………………………………</li>
</ul>
<p>Đề nghị các thành viên tham dự đúng giờ. Trân trọng!</p>`,
  },
  {
    id: "thu-cam-on-khach-hang",
    name: "35. Thư cảm ơn Khách hàng / Đối tác",
    category: "Kinh doanh & Tài chính",
    description: "Thư tri ân trang trọng gửi đối tác sau khi hoàn tất dự án, sự kiện hoặc dịp cuối năm.",
    html: `<h1 style="text-align: center">THƯ CẢM ƠN</h1>
<p style="text-align: right"><em>……, ngày … tháng … năm 2026</em></p>
<p><strong>Kính gửi:</strong> Quý Khách hàng / Quý Đối tác ………………………………………</p>
<p>Lời đầu tiên, thay mặt toàn thể đội ngũ Công ty ……………………, chúng tôi xin gửi tới Quý Khách hàng lời chào trân trọng và lời chúc sức khỏe, thịnh vượng.</p>
<p>Chúng tôi vô cùng trân trọng sự tin tưởng và đồng hành của Quý vị trong suốt quá trình triển khai ………………………………. Sự ủng hộ của Quý vị là động lực để chúng tôi không ngừng nâng cao chất lượng dịch vụ.</p>
<p>Kính chúc Quý Công ty ngày càng phát triển và rất mong tiếp tục hợp tác bền vững trong thời gian tới!</p>
<p style="text-align: right"><strong>Trân trọng,</strong><br /><strong>Ban Giám đốc Công ty</strong></p>`,
  },
  {
    id: "thu-xin-loi-khach-hang",
    name: "36. Thư xin lỗi & Khắc phục sự cố",
    category: "Kinh doanh & Tài chính",
    description: "Cấu trúc xử lý khủng hoảng chuyên nghiệp: Xin lỗi thẳng thắn, nguyên nhân, phương án đền bù.",
    html: `<h1 style="text-align: center">THƯ XIN LỖI KHÁCH HÀNG</h1>
<p><strong>Kính gửi:</strong> Quý Khách hàng …………………………………………………</p>
<p>Chúng tôi thành thật xin lỗi Quý khách về sự cố …………………… xảy ra vào ngày …/…/2026 gây ảnh hưởng đến trải nghiệm của Quý vị.</p>
<p><strong>1. Nguyên nhân:</strong> ……………………………………………………………………</p>
<p><strong>2. Biện pháp khắc phục ngay lập tức:</strong> ……………………………………………</p>
<p><strong>3. Chính sách hỗ trợ / Bồi hoàn:</strong> ……………………………………………………</p>
<p>Chúng tôi cam kết rà soát quy trình để không lặp lại sự cố tương tự. Rất mong nhận được sự thông cảm của Quý khách!</p>`,
  },
  {
    id: "de-xuat-hop-tac-proposal",
    name: "37. Đề xuất hợp tác kinh doanh (Proposal)",
    category: "Kinh doanh & Tài chính",
    description: "Bố cục chào hàng/hợp tác B2B: Bối cảnh, Giải pháp, Lợi ích 2 bên, Chi phí & Bước tiếp theo.",
    html: `<h1 style="text-align: center">ĐỀ XUẤT HỢP TÁC KINH DOANH</h1>
<p style="text-align: center"><em>Gửi tới: Quý Công ty ……………………………</em></p>
<h2>1. Tổng quan &amp; Cơ hội hợp tác</h2>
<p>…………………………………………………………………………………………………</p>
<h2>2. Giải pháp &amp; Giá trị mang lại</h2>
<ul>
  <li>Lợi ích cho Quý đối tác: ……………………………………………………</li>
  <li>Năng lực triển khai của chúng tôi: …………………………………………</li>
</ul>
<h2>3. Mô hình chi phí &amp; Lộ trình</h2>
<p>…………………………………………………………………………………………………</p>
<h2>4. Bước tiếp theo</h2>
<p>Đề xuất sắp xếp 01 buổi trao đổi 30 phút trong tuần tới để thống nhất chi tiết.</p>`,
  },
  {
    id: "mo-ta-cong-viec-jd",
    name: "38. Mô tả công việc tuyển dụng (JD)",
    category: "Nhân sự & Tổ chức",
    description: "Mẫu JD chuẩn thu hút ứng viên: Trách nhiệm chính, Yêu cầu, Quyền lợi và Cách ứng tuyển.",
    html: `<h1 style="text-align: center">MÔ TẢ CÔNG VIỆC (JOB DESCRIPTION)</h1>
<p><strong>Vị trí tuyển dụng:</strong> ………………………… | <strong>Thu nhập:</strong> ……………… VNĐ</p>
<p><strong>Địa điểm làm việc:</strong> ………………………… | <strong>Hình thức:</strong> Toàn thời gian</p>
<h2>1. Trách nhiệm chính</h2>
<ul>
  <li>……………………………………………………………………………………</li>
  <li>……………………………………………………………………………………</li>
</ul>
<h2>2. Yêu cầu ứng viên</h2>
<ul>
  <li>Kinh nghiệm từ … năm ở vị trí tương đương.</li>
  <li>Kỹ năng chuyên môn: ……………………………………………………</li>
</ul>
<h2>3. Quyền lợi &amp; Chế độ</h2>
<ul>
  <li>Lương tháng 13, thưởng hiệu suất KPI, BHXH đầy đủ.</li>
  <li>Môi trường chuyên nghiệp, cơ hội thăng tiến rõ ràng.</li>
</ul>`,
  },
  {
    id: "kich-ban-su-kien-rundown",
    name: "39. Kịch bản sự kiện / Hội thảo (Rundown)",
    category: "Nhân sự & Tổ chức",
    description: "Bảng timeline chi tiết từng khung giờ, nội dung, âm thanh/ánh sáng và người phụ trách.",
    html: `<h1 style="text-align: center">KỊCH BẢN CHƯƠNG TRÌNH SỰ KIỆN</h1>
<p><strong>Tên sự kiện:</strong> …………………………… | <strong>Ngày:</strong> …/…/2026 | <strong>Địa điểm:</strong> ………………</p>
<table><tbody>
  <tr><th>Thời gian</th><th>Hạng mục / Nội dung</th><th>MC / Diễn giả</th><th>Kỹ thuật / Ghi chú</th></tr>
  <tr><td>08:00 - 08:30</td><td>Đón khách &amp; Check-in</td><td>Lễ tân</td><td>Nhạc nền nhẹ</td></tr>
  <tr><td>08:30 - 08:45</td><td>Khai mạc &amp; Giới thiệu đại biểu</td><td>MC</td><td>Slide mở màn</td></tr>
  <tr><td>08:45 - 10:00</td><td>Nội dung chính / Thảo luận</td><td>Diễn giả</td><td>Micro + Máy chiếu</td></tr>
  <tr><td>10:00 - 10:30</td><td>Hỏi đáp (Q&amp;A) &amp; Chụp ảnh lưu niệm</td><td>Tất cả</td><td></td></tr>
</tbody></table>`,
  },
  {
    id: "nhat-ky-cong-viec-daily",
    name: "40. Nhật ký công việc hàng ngày (Daily Log)",
    category: "Công việc & Cá nhân",
    description: "Ghi nhanh mục tiêu 3 việc quan trọng nhất trong ngày, ghi chú cuộc gọi và tổng kết cuối ngày.",
    html: `<h1>NHẬT KÝ CÔNG VIỆC — NGÀY …/…/2026</h1>
<h2>🎯 3 Việc quan trọng nhất hôm nay</h2>
<ul data-type="taskList">
  <li data-type="taskItem" data-checked="false"><p>Ưu tiên 1: …………………………………………</p></li>
  <li data-type="taskItem" data-checked="false"><p>Ưu tiên 2: …………………………………………</p></li>
  <li data-type="taskItem" data-checked="false"><p>Ưu tiên 3: …………………………………………</p></li>
</ul>
<h2>📝 Ghi chú nhanh / Cuộc gọi / Ý tưởng</h2>
<p>…………………………………………………………………………………………………</p>
<h2>✅ Tổng kết cuối ngày &amp; Việc dời sang ngày mai</h2>
<p>…………………………………………………………………………………………………</p>`,
  },

  // === 7. CÔNG CHỨC & CƠ QUAN NHÀ NƯỚC (CHUẨN NĐ 30/2020/NĐ-CP) ===
  {
    id: "nd30-cong-van-hoa-toc",
    name: "41. Công văn Hành chính (Hỏa tốc / Khẩn — NĐ30)",
    category: "Công chức & Nhà nước",
    description: "Chuẩn NĐ 30/2020/NĐ-CP: Bảng đầu trang không viền, Cơ quan chủ quản, dấu độ khẩn, thụt dòng 1.27cm, Nơi nhận 11pt & KT./TM.",
    html: `<table data-borderless="true"><tbody><tr>
  <td style="text-align: center"><p>ỦY BAN NHÂN DÂN TỈNH / SỞ ………</p><p><strong>PHÒNG / CƠ QUAN BAN HÀNH</strong></p><p>──────────</p><p>Số: …/………-………</p><p><em>V/v: …………………………………</em></p></td>
  <td style="text-align: center"><p><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong></p><p><strong>Độc lập - Tự do - Hạnh phúc</strong></p><p>─────────────────</p><p><em>……, ngày … tháng … năm 2026</em></p></td>
</tr></tbody></table>
<p style="text-align: right"><span style="color: #dc2626"><strong>[KHẨN / HỎA TỐC]</strong></span></p>
<p style="text-align: center"><strong>Kính gửi:</strong> ………………………………………………………</p>
<p style="text-indent: 1.27cm; text-align: justify">Thực hiện Công văn số …/… ngày …/…/2026 của …………………… về việc …………………………;</p>
<p style="text-indent: 1.27cm; text-align: justify">Cơ quan …………………… đề nghị các phòng, ban, đơn vị trực thuộc khẩn trương triển khai thực hiện các nội dung sau:</p>
<p style="text-indent: 1.27cm; text-align: justify">1. ……………………………………………………………………………………………</p>
<p style="text-indent: 1.27cm; text-align: justify">2. Báo cáo kết quả thực hiện gửi về Văn phòng trước … giờ …, ngày …/…/2026 để tổng hợp báo cáo Lãnh đạo.</p>
<p style="text-indent: 1.27cm; text-align: justify">Đề nghị các đơn vị nghiêm túc triển khai thực hiện./.</p>
<table data-borderless="true"><tbody><tr>
  <td><p><strong><em>Nơi nhận:</em></strong></p><p><span style="font-size: 11pt">- Như trên;<br />- Giám đốc, các PGĐ (để b/c);<br />- Lưu: VT, TH.</span></p></td>
  <td style="text-align: center"><p><strong>KT. GIÁM ĐỐC</strong></p><p><strong>PHÓ GIÁM ĐỐC</strong></p><p><em>(Ký, ghi rõ họ tên và đóng dấu)</em></p><p></p><p></p></td>
</tr></tbody></table>`,
  },
  {
    id: "nd90-phieu-danh-gia-cong-chuc",
    name: "42. Phiếu đánh giá, xếp loại Công chức / Viên chức (NĐ 90)",
    category: "Công chức & Nhà nước",
    description: "Mẫu phiếu tự đánh giá, xếp loại chất lượng cán bộ, công chức, viên chức cuối năm theo Nghị định 90/2020/NĐ-CP.",
    html: `<table data-borderless="true"><tbody><tr>
  <td style="text-align: center"><p>CƠ QUAN CHỦ QUẢN: …………………</p><p><strong>ĐƠN VỊ: ………………………………</strong></p></td>
  <td style="text-align: center"><p><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong></p><p><strong>Độc lập - Tự do - Hạnh phúc</strong></p><p>─────────────────</p></td>
</tr></tbody></table>
<h1 style="text-align: center">PHIẾU ĐÁNH GIÁ VÀ XẾP LOẠI CHẤT LƯỢNG CÔNG CHỨC</h1>
<p style="text-align: center"><strong>Năm 2026</strong></p>
<p><strong>Họ và tên:</strong> …………………………………………… <strong>Chức vụ / Ngạch:</strong> …………………………</p>
<p><strong>Đơn vị công tác:</strong> ………………………………………………………………………………………</p>
<p><strong>I. KẾT QUẢ TỰ ĐÁNH GIÁ</strong></p>
<p style="text-indent: 1.27cm; text-align: justify"><strong>1. Chính trị tư tưởng, đạo đức, lối sống, tác phong, lề lối làm việc:</strong> ……………………………………………</p>
<p style="text-indent: 1.27cm; text-align: justify"><strong>2. Ý thức tổ chức kỷ luật &amp; chấp hành nội quy cơ quan:</strong> ………………………………………………………</p>
<p style="text-indent: 1.27cm; text-align: justify"><strong>3. Kết quả thực hiện chức trách, nhiệm vụ được giao (tiến độ, chất lượng):</strong> ………………………………</p>
<p><strong>II. TỰ NHẬN XÉT, XẾP LOẠI CHẤT LƯỢNG</strong></p>
<p>1. Ưu điểm, hạn chế: ………………………………………………………………………………………</p>
<p>2. Tự xếp loại chất lượng: ☐ Hoàn thành xuất sắc nhiệm vụ &nbsp; ☐ Hoàn thành tốt &nbsp; ☐ Hoàn thành &nbsp; ☐ Không hoàn thành</p>
<table data-borderless="true"><tbody><tr>
  <td style="text-align: center"><p><strong>NGƯỜI TỰ ĐÁNH GIÁ</strong></p><p><em>(Ký, ghi rõ họ tên)</em></p><p></p><p></p></td>
  <td style="text-align: center"><p><strong>THỦ TRƯỞNG CƠ QUAN, ĐƠN VỊ</strong></p><p><em>(Nhận xét, ký tên và đóng dấu)</em></p><p></p><p></p></td>
</tr></tbody></table>`,
  },
  {
    id: "nd98-bao-cao-thanh-tich-khen-thuong",
    name: "43. Báo cáo thành tích đề nghị Khen thưởng (NĐ 98/2023)",
    category: "Công chức & Nhà nước",
    description: "Mẫu báo cáo thành tích cá nhân / tập thể đề nghị tặng Giấy khen, Bằng khen, Chiến sĩ thi đua cơ sở.",
    html: `<table data-borderless="true"><tbody><tr>
  <td style="text-align: center"><p>TÊN CƠ QUAN CHỦ QUẢN</p><p><strong>TÊN ĐƠN VỊ</strong></p><p>──────────</p></td>
  <td style="text-align: center"><p><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong></p><p><strong>Độc lập - Tự do - Hạnh phúc</strong></p><p>─────────────────</p><p><em>……, ngày … tháng … năm 2026</em></p></td>
</tr></tbody></table>
<h1 style="text-align: center">BÁO CÁO THÀNH TÍCH</h1>
<p style="text-align: center"><strong>Đề nghị tặng danh hiệu / hình thức khen thưởng: …………………………………………</strong></p>
<p><strong>I. SƠ LƯỢC LÝ LỊCH</strong></p>
<p>- Họ và tên: ……………………………………… Sinh ngày: …/…/…… Giới tính: …………</p>
<p>- Chức vụ, đơn vị công tác: …………………………………………………………………………</p>
<p><strong>II. THÀNH TÍCH ĐẠT ĐƯỢC</strong></p>
<p style="text-indent: 1.27cm; text-align: justify">1. Quyền hạn, nhiệm vụ được giao: ……………………………………………………………………</p>
<p style="text-indent: 1.27cm; text-align: justify">2. Thành tích đạt được &amp; Sáng kiến kinh nghiệm: …………………………………………………</p>
<p><strong>III. CÁC HÌNH THỨC ĐÃ ĐƯỢC KHEN THƯỞNG</strong></p>
<table><tbody>
  <tr><th>Năm</th><th>Danh hiệu thi đua / Hình thức khen thưởng</th><th>Số, ngày tháng Quyết định</th></tr>
  <tr><td>2024</td><td>Lao động tiên tiến</td><td>Số …/QĐ-… ngày …/…/2024</td></tr>
  <tr><td>2025</td><td>Chiến sĩ thi đua cơ sở</td><td>Số …/QĐ-… ngày …/…/2025</td></tr>
</tbody></table>
<table data-borderless="true"><tbody><tr>
  <td style="text-align: center"><p><strong>XÁC NHẬN CỦA THỦ TRƯỞNG ĐƠN VỊ</strong></p><p><em>(Ký, ghi rõ họ tên và đóng dấu)</em></p><p></p><p></p></td>
  <td style="text-align: center"><p><strong>NGƯỜI BÁO CÁO THÀNH TÍCH</strong></p><p><em>(Ký, ghi rõ họ tên)</em></p><p></p><p></p></td>
</tr></tbody></table>`,
  },
  {
    id: "mau-2c-so-yeu-ly-lich-cbcc",
    name: "44. Sơ yếu lý lịch Cán bộ, Công chức (Mẫu 2C-BNV)",
    category: "Công chức & Nhà nước",
    description: "Tóm tắt sơ yếu lý lịch cán bộ, công chức chuẩn Bộ Nội vụ với bảng quá trình đào tạo & công tác.",
    html: `<p>Cơ quan quản lý CBCC: …………………………… | Số hiệu CBCC: …………………</p>
<h1 style="text-align: center">SƠ YẾU LÝ LỊCH CÁN BỘ, CÔNG CHỨC</h1>
<p>1. Họ và tên khai sinh (viết chữ in hoa): <strong>………………………………………</strong> &nbsp; 2. Giới tính: …………</p>
<p>3. Sinh ngày: … tháng … năm …… &nbsp; 4. Nơi sinh: ………………………………………</p>
<p>5. Quê quán: ……………………………………………… &nbsp; 6. Dân tộc: ………… &nbsp; 7. Tôn giáo: …………</p>
<p>8. Số CCCD: …………………………… &nbsp; Ngày cấp: …/…/…… &nbsp; 9. Ngày vào Đảng CSVN: …/…/……</p>
<p>10. Trình độ giáo dục phổ thông: 12/12 &nbsp; | &nbsp; Trình độ chuyên môn cao nhất: …………………………</p>
<p>11. Lý luận chính trị: ……………… &nbsp; | &nbsp; Quản lý nhà nước: ……………… &nbsp; | &nbsp; Ngoại ngữ / Tin học: …………</p>
<p><strong>12. Quá trình đào tạo, bồi dưỡng:</strong></p>
<table><tbody>
  <tr><th>Tên trường</th><th>Chuyên ngành đào tạo</th><th>Từ tháng/năm - Đến tháng/năm</th><th>Hình thức</th><th>Văn bằng</th></tr>
  <tr><td>…………………</td><td>…………………</td><td>…… - ……</td><td>Chính quy</td><td>Cử nhân</td></tr>
</tbody></table>
<p><strong>13. Tóm tắt quá trình công tác:</strong></p>
<table><tbody>
  <tr><th>Từ tháng/năm đến tháng/năm</th><th>Chức danh, chức vụ, đơn vị công tác</th></tr>
  <tr><td>…/…… - Nay</td><td>Chuyên viên, Phòng ……………………………</td></tr>
</tbody></table>
<table data-borderless="true"><tbody><tr>
  <td style="text-align: center"><p><strong>XÁC NHẬN CỦA CƠ QUAN QUẢN LÝ</strong></p><p><em>(Ký tên, đóng dấu)</em></p><p></p><p></p></td>
  <td style="text-align: center"><p><em>……, ngày … tháng … năm 2026</em></p><p><strong>NGƯỜI KHAI</strong></p><p><em>(Ký và ghi rõ họ tên)</em></p><p></p><p></p></td>
</tr></tbody></table>`,
  },
  {
    id: "quyet-dinh-bo-nhiem-nang-luong",
    name: "45. Quyết định Bổ nhiệm / Điều động / Nâng bậc lương",
    category: "Công chức & Nhà nước",
    description: "Quyết định nhân sự cơ quan nhà nước chuẩn NĐ30 đầy đủ Căn cứ, Điều 1–3, Nơi nhận 11pt và chữ ký.",
    html: `<table data-borderless="true"><tbody><tr>
  <td style="text-align: center"><p>ỦY BAN NHÂN DÂN / CƠ QUAN CHỦ QUẢN</p><p><strong>SỞ / ĐƠN VỊ BAN HÀNH</strong></p><p>──────────</p><p>Số: …/QĐ-………</p></td>
  <td style="text-align: center"><p><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong></p><p><strong>Độc lập - Tự do - Hạnh phúc</strong></p><p>─────────────────</p><p><em>……, ngày … tháng … năm 2026</em></p></td>
</tr></tbody></table>
<h1 style="text-align: center">QUYẾT ĐỊNH</h1>
<p style="text-align: center"><strong>Về việc bổ nhiệm / nâng bậc lương thường xuyên đối với công chức, viên chức</strong></p>
<p style="text-align: center"><strong>GIÁM ĐỐC SỞ / THỦ TRƯỞNG CƠ QUAN …………………</strong></p>
<p style="text-indent: 1.27cm; text-align: justify"><em>Căn cứ Luật Cán bộ, công chức và các văn bản hướng dẫn thi hành;</em></p>
<p style="text-indent: 1.27cm; text-align: justify"><em>Căn cứ chức năng, nhiệm vụ, quyền hạn và cơ cấu tổ chức của đơn vị;</em></p>
<p style="text-indent: 1.27cm; text-align: justify"><em>Theo đề nghị của Trưởng phòng Tổ chức - Hành chính.</em></p>
<p style="text-align: center"><strong>QUYẾT ĐỊNH:</strong></p>
<p style="text-indent: 1.27cm; text-align: justify"><strong>Điều 1.</strong> Bổ nhiệm / Nâng bậc lương đối với ông (bà): <strong>……………………………</strong>, chức vụ hiện tại: …………………, mã ngạch: …………, hệ số lương từ …… lên …… kể từ ngày …/…/2026.</p>
<p style="text-indent: 1.27cm; text-align: justify"><strong>Điều 2.</strong> Ông (bà) có tên tại Điều 1 được hưởng phụ cấp và các chế độ theo quy định hiện hành của Nhà nước.</p>
<p style="text-indent: 1.27cm; text-align: justify"><strong>Điều 3.</strong> Chánh Văn phòng, Trưởng phòng Tổ chức - Kế toán và ông (bà) có tên tại Điều 1 chịu trách nhiệm thi hành Quyết định này./.</p>
<table data-borderless="true"><tbody><tr>
  <td><p><strong><em>Nơi nhận:</em></strong></p><p><span style="font-size: 11pt">- Như Điều 3;<br />- Sở Nội vụ (để b/c);<br />- Lưu: VT, TCCB.</span></p></td>
  <td style="text-align: center"><p><strong>GIÁM ĐỐC</strong></p><p><em>(Ký, ghi rõ họ tên và đóng dấu)</em></p><p></p><p></p></td>
</tr></tbody></table>`,
  },
  {
    id: "bien-ban-hop-chi-bo-co-quan",
    name: "46. Biên bản họp Chi bộ / Hội nghị cơ quan",
    category: "Công chức & Nhà nước",
    description: "Biên bản sinh hoạt định kỳ, hội nghị cán bộ công chức có biểu quyết, kết luận và chữ ký Chủ tọa / Thư ký.",
    html: `<table data-borderless="true"><tbody><tr>
  <td style="text-align: center"><p>ĐẢNG BỘ / CƠ QUAN ………………</p><p><strong>CHI BỘ / PHÒNG ………………</strong></p><p>──────────</p><p>Số: …-BB/CB</p></td>
  <td style="text-align: center"><p><strong>ĐẢNG CỘNG SẢN VIỆT NAM</strong></p><p><em>……, ngày … tháng … năm 2026</em></p></td>
</tr></tbody></table>
<h1 style="text-align: center">BIÊN BẢN HỌP ĐỊNH KỲ THÁNG …/2026</h1>
<p><strong>1. Thời gian, địa điểm:</strong> Hồi … giờ …, ngày …/…/2026 tại Phòng họp ………</p>
<p><strong>2. Thành phần dự họp:</strong> Tổng số triệu tập: … đ/c; Có mặt: … đ/c; Vắng mặt: … đ/c (có lý do: …).</p>
<p><strong>3. Chủ tọa:</strong> Đ/c ………………………………… | <strong>Thư ký:</strong> Đ/c …………………………………</p>
<p><strong>4. Nội dung cuộc họp:</strong></p>
<p style="text-indent: 1.27cm; text-align: justify">- Đánh giá kết quả công tác tháng trước: ……………………………………………………………</p>
<p style="text-indent: 1.27cm; text-align: justify">- Ý kiến thảo luận, đóng góp: …………………………………………………………………………</p>
<p style="text-indent: 1.27cm; text-align: justify">- Phương hướng, nhiệm vụ trọng tâm tháng tới &amp; Biểu quyết thông qua (…/… tán thành, đạt 100%).</p>
<p>Cuộc họp kết thúc hồi … giờ … cùng ngày. Biên bản đã được thông qua trước cuộc họp./.</p>
<table data-borderless="true"><tbody><tr>
  <td style="text-align: center"><p><strong>THƯ KÝ</strong></p><p><em>(Ký, ghi rõ họ tên)</em></p><p></p><p></p></td>
  <td style="text-align: center"><p><strong>CHỦ TỌA</strong></p><p><em>(Ký, ghi rõ họ tên)</em></p><p></p><p></p></td>
</tr></tbody></table>`,
  },
  {
    id: "giay-moi-hop-chuong-trinh",
    name: "47. Giấy mời họp & Chương trình làm việc",
    category: "Công chức & Nhà nước",
    description: "Giấy mời họp cơ quan chuẩn NĐ30 kèm bảng chương trình, thời gian, địa điểm và đầu mối liên hệ.",
    html: `<table data-borderless="true"><tbody><tr>
  <td style="text-align: center"><p>TÊN CƠ QUAN CHỦ QUẢN</p><p><strong>TÊN CƠ QUAN BAN HÀNH</strong></p><p>──────────</p><p>Số: …/GM-………</p></td>
  <td style="text-align: center"><p><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong></p><p><strong>Độc lập - Tự do - Hạnh phúc</strong></p><p>─────────────────</p><p><em>……, ngày … tháng … năm 2026</em></p></td>
</tr></tbody></table>
<h1 style="text-align: center">GIẤY MỜI</h1>
<p style="text-align: center"><strong>Kính gửi:</strong> ………………………………………………………</p>
<p style="text-indent: 1.27cm; text-align: justify">Cơ quan …………………… trân trọng kính mời Quý cơ quan / Đồng chí tham dự cuộc họp với nội dung sau:</p>
<p><strong>1. Nội dung:</strong> ……………………………………………………………………………………………</p>
<p><strong>2. Thành phần:</strong> …………………………………………………………………………………………</p>
<p><strong>3. Thời gian:</strong> Vào lúc … giờ …, ngày … tháng … năm 2026.</p>
<p><strong>4. Địa điểm:</strong> Phòng họp …………………………, số …… đường …………………………………</p>
<p><strong>5. Tài liệu &amp; Liên hệ:</strong> Đ/c …………………… (SĐT: …………………).</p>
<p style="text-indent: 1.27cm; text-align: justify">Rất mong Quý cơ quan / Đồng chí sắp xếp thời gian tham dự đầy đủ, đúng giờ./.</p>
<table data-borderless="true"><tbody><tr>
  <td><p><strong><em>Nơi nhận:</em></strong></p><p><span style="font-size: 11pt">- Như trên;<br />- Lưu: VT.</span></p></td>
  <td style="text-align: center"><p><strong>TL. THỦ TRƯỞNG CƠ QUAN</strong></p><p><strong>CHÁNH VĂN PHÒNG</strong></p><p><em>(Ký, ghi rõ họ tên và đóng dấu)</em></p><p></p><p></p></td>
</tr></tbody></table>`,
  },
  {
    id: "giay-di-duong-cong-tac-phi",
    name: "48. Giấy đi đường & Thanh toán công tác phí",
    category: "Công chức & Nhà nước",
    description: "Mẫu Giấy đi đường chuẩn Thông tư 40/2017/TT-BTC có bảng xác nhận nơi đi, nơi đến và ngày lưu trú.",
    html: `<table data-borderless="true"><tbody><tr>
  <td style="text-align: center"><p>Đơn vị: …………………………</p><p>Bộ phận: …………………………</p></td>
  <td style="text-align: center"><p><strong>Mẫu số C13-HD</strong></p><p><em>(Ban hành kèm theo TT số 107/2017/TT-BTC)</em></p></td>
</tr></tbody></table>
<h1 style="text-align: center">GIẤY ĐI ĐƯỜNG</h1>
<p style="text-align: center">Số: ……/GĐĐ</p>
<p>Cấp cho ông (bà): ……………………………………… Chức vụ: …………………………………</p>
<p>Được cử đi công tác tại: ………………………………………………………………………………</p>
<p>Theo công văn / giấy mời số: ………………… Về việc: …………………………………………</p>
<p>Thời gian công tác: Từ ngày …/…/2026 đến ngày …/…/2026. Phương tiện: ……………………</p>
<table><tbody>
  <tr><th>Nơi đi / Nơi đến</th><th>Ngày đi</th><th>Ngày đến</th><th>Xác nhận của cơ quan nơi đến (Ký, đóng dấu)</th></tr>
  <tr><td>Cơ quan cử đi</td><td>…/…/2026</td><td></td><td></td></tr>
  <tr><td>Cơ quan nơi đến</td><td></td><td>…/…/2026</td><td></td></tr>
  <tr><td>Trở về cơ quan</td><td>…/…/2026</td><td>…/…/2026</td><td></td></tr>
</tbody></table>
<table data-borderless="true"><tbody><tr>
  <td style="text-align: center"><p><strong>NGƯỜI ĐI CÔNG TÁC</strong></p><p><em>(Ký, ghi rõ họ tên)</em></p><p></p><p></p></td>
  <td style="text-align: center"><p><em>……, ngày … tháng … năm 2026</em></p><p><strong>THỦ TRƯỞNG ĐƠN VỊ</strong></p><p><em>(Ký, ghi rõ họ tên và đóng dấu)</em></p><p></p><p></p></td>
</tr></tbody></table>`,
  },
];
