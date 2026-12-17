export interface DocTemplate {
  id: string;
  name: string;
  category: string;
  description: string;
  html: string;
}

export const VIETNAMESE_TEMPLATES: DocTemplate[] = [
  {
    id: "bien-ban-cuoc-hop",
    name: "Biên bản cuộc họp",
    category: "Hành chính",
    description: "Quốc hiệu tiêu ngữ chuẩn, thời gian, thành phần tham dự, nội dung và kết luận.",
    html: `
      <p style="text-align: center"><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong></p>
      <p style="text-align: center"><u><strong>Độc lập - Tự do - Hạnh phúc</strong></u></p>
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
      <table>
        <tbody>
          <tr><th>STT</th><th>Hạng mục công việc</th><th>Người phụ trách</th><th>Hạn hoàn thành</th></tr>
          <tr><td>1</td><td></td><td></td><td></td></tr>
          <tr><td>2</td><td></td><td></td><td></td></tr>
        </tbody>
      </table>
      <p>Cuộc họp kết thúc vào lúc … giờ … cùng ngày.</p>
      <table>
        <tbody>
          <tr>
            <td style="text-align: center"><strong>THƯ KÝ</strong><br /><em>(Ký và ghi rõ họ tên)</em><br /><br /><br /></td>
            <td style="text-align: center"><strong>CHỦ TRÌ</strong><br /><em>(Ký và ghi rõ họ tên)</em><br /><br /><br /></td>
          </tr>
        </tbody>
      </table>
    `,
  },
  {
    id: "bao-cao-cong-viec",
    name: "Báo cáo công việc",
    category: "Công việc",
    description: "Tổng hợp tiến độ, bảng kết quả công việc, khó khăn và kế hoạch tiếp theo.",
    html: `
      <h1 style="text-align: center">BÁO CÁO CÔNG VIỆC TUẦN / THÁNG</h1>
      <p><strong>Người báo cáo:</strong> ………………………… &nbsp;&nbsp;|&nbsp;&nbsp; <strong>Bộ phận:</strong> …………………………</p>
      <p><strong>Kỳ báo cáo:</strong> Từ ngày …/…/2026 đến ngày …/…/2026</p>
      <h2>I. Công việc đã hoàn thành</h2>
      <table>
        <tbody>
          <tr><th>STT</th><th>Nội dung công việc</th><th>Trạng thái</th><th>Ghi chú</th></tr>
          <tr><td>1</td><td></td><td>Hoàn thành</td><td></td></tr>
          <tr><td>2</td><td></td><td>Đang thực hiện</td><td></td></tr>
        </tbody>
      </table>
      <h2>II. Khó khăn &amp; Đề xuất</h2>
      <ul>
        <li>Khó khăn: ………………………………………………</li>
        <li>Đề xuất giải pháp: ………………………………………………</li>
      </ul>
      <h2>III. Kế hoạch kỳ tới</h2>
      <ul data-type="taskList">
        <li data-type="taskItem" data-checked="false"><p>Mục tiêu ưu tiên 1</p></li>
        <li data-type="taskItem" data-checked="false"><p>Mục tiêu ưu tiên 2</p></li>
      </ul>
    `,
  },
  {
    id: "don-hanh-chinh",
    name: "Đơn từ hành chính",
    category: "Hành chính",
    description: "Mẫu đơn chuẩn (xin nghỉ phép, đề nghị, xác nhận...) với Quốc hiệu tiêu ngữ.",
    html: `
      <p style="text-align: center"><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong></p>
      <p style="text-align: center"><u><strong>Độc lập - Tự do - Hạnh phúc</strong></u></p>
      <p style="text-align: right"><em>……, ngày … tháng … năm 2026</em></p>
      <h1 style="text-align: center">ĐƠN ĐỀ NGHỊ / XIN PHÉP</h1>
      <p><strong>Kính gửi:</strong> ……………………………………………………………</p>
      <p>Tôi tên là: ……………………………………………………………</p>
      <p>Ngày sinh: …/…/…… &nbsp;&nbsp; CCCD số: …………………………</p>
      <p>Chức vụ / Địa chỉ: ……………………………………………………………</p>
      <p>Tôi làm đơn này kính đề nghị Quý cơ quan / Ban lãnh đạo xem xét giải quyết việc sau:</p>
      <p>…………………………………………………………………………………………</p>
      <p>Lý do: …………………………………………………………………………………</p>
      <p>Tôi xin cam đoan những thông tin trên là đúng sự thật và chịu trách nhiệm trước pháp luật. Xin chân thành cảm ơn!</p>
      <p style="text-align: right"><strong>Người làm đơn</strong><br /><em>(Ký và ghi rõ họ tên)</em><br /><br /><br /></p>
    `,
  },
  {
    id: "cv-ca-nhan",
    name: "CV Cá nhân gọn gàng",
    category: "Cá nhân",
    description: "Bố cục sơ yếu lý lịch hiện đại: Thông tin, Mục tiêu, Kinh nghiệm, Kỹ năng, Học vấn.",
    html: `
      <h1>NGUYỄN VĂN A</h1>
      <p><strong>Vị trí ứng tuyển:</strong> Kỹ sư phần mềm &nbsp;|&nbsp; <strong>SĐT:</strong> 09xx xxx xxx &nbsp;|&nbsp; <strong>Email:</strong> email@example.com</p>
      <hr />
      <h2>Mục tiêu nghề nghiệp</h2>
      <p>Tóm tắt ngắn gọn 2–3 câu về định hướng chuyên môn và giá trị bạn mang lại.</p>
      <h2>Kinh nghiệm làm việc</h2>
      <h3>Công ty ABC — Kỹ sư phần mềm (2024 – Nay)</h3>
      <ul>
        <li>Thiết kế và xây dựng hệ thống ứng dụng bằng Rust &amp; TypeScript.</li>
        <li>Tối ưu hiệu năng xử lý dữ liệu và nâng cao độ ổn định sản phẩm.</li>
      </ul>
      <h2>Kỹ năng chuyên môn</h2>
      <ul>
        <li><strong>Ngôn ngữ:</strong> Rust, TypeScript, Python, SQL</li>
        <li><strong>Công cụ:</strong> Git, Docker, Tauri, React</li>
      </ul>
      <h2>Học vấn</h2>
      <p><strong>Đại học XYZ</strong> — Cử nhân Công nghệ Thông tin (2020 – 2024)</p>
    `,
  },
];
