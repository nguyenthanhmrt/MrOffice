export interface DocTemplate {
  id: string;
  name: string;
  category: "Hành chính" | "Hợp đồng & Biên bản" | "Kinh doanh & Tài chính" | "Đơn từ" | "Công việc & Cá nhân";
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
    html: `<table><tbody><tr>
  <td style="text-align: center"><strong>TÊN CƠ QUAN / CÔNG TY</strong><br />Số: …/CV-…<br /><em>V/v: ……………………………</em></td>
  <td style="text-align: center"><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><br /><u><strong>Độc lập - Tự do - Hạnh phúc</strong></u><br /><em>……, ngày … tháng … năm 2026</em></td>
</tr></tbody></table>
<p style="text-align: center"><strong>Kính gửi:</strong> ………………………………………………………</p>
<p>Căn cứ ………………………………………………………………………………………</p>
<p>Công ty / Cơ quan …………………… trân trọng thông báo và đề nghị Quý đơn vị nội dung sau:</p>
<p>1. ……………………………………………………………………………………………</p>
<p>2. ……………………………………………………………………………………………</p>
<p>Rất mong nhận được sự phối hợp và phản hồi của Quý đơn vị trước ngày …/…/2026. Trân trọng cảm ơn!</p>
<table><tbody><tr>
  <td><strong><em>Nơi nhận:</em></strong><br />- Như trên;<br />- Ban Giám đốc (để b/c);<br />- Lưu: VT, HC.</td>
  <td style="text-align: center"><strong>THỦ TRƯỞNG ĐƠN VỊ</strong><br /><em>(Ký, ghi rõ họ tên và đóng dấu)</em><br /><br /><br /></td>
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
];
