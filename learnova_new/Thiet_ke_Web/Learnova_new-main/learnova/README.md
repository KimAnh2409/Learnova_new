# Learnova – giao diện giáo viên tiểu học (lớp 1–5, 3 môn: Toán, Tiếng Việt, Tiếng Anh)

Chạy bằng máy chủ cục bộ (trang nạp partial bằng fetch/import nên không mở trực tiếp file:// được):

    cd learnova
    python -m http.server 8000      # rồi mở http://localhost:8000
    # hoặc dùng VS Code → Live Server

Trang giới thiệu: mở `landing_page/landing_page.html` bằng Live Server, hoặc vào
`http://localhost:8000/landing_page/` nếu chạy máy chủ bằng lệnh trên.
Nút **Đăng nhập** ở đầu và cuối landing page dẫn đến `login/login.html`.
Sau khi đăng nhập với vai trò giáo viên, trang mở `index.html#/overview`.
Nếu chưa có phiên đăng nhập, giao diện giáo viên chuyển về trang đăng nhập.

## Đăng nhập dùng thử

- Vai trò: **Giáo viên**.
- Email: `thulan@learnova.vn` hoặc tên đăng nhập `giaovien`.
- Mật khẩu: `Learnova123!`.
- Có thể mở mục **Tài khoản giáo viên dùng thử** trên form rồi bấm **Điền tài khoản dùng thử**.
- Vai trò **Học sinh** hiện thông báo đang hoàn thiện, chưa chuyển vào giao diện giáo viên.
- **Ghi nhớ đăng nhập** lưu phiên trong localStorage; nếu không chọn thì dùng sessionStorage.
  Phiên chỉ chứa vai trò và email, không lưu mật khẩu. Nút **Đăng xuất** xóa cả hai nơi lưu.
- Đây là luồng minh họa cho website frontend tĩnh. Trước khi dùng tài khoản thật,
  cần thay phần xác thực mẫu bằng API và kiểm tra quyền trên máy chủ.
- Biểu đồ ở trang đăng nhập tự tăng dần theo chu kỳ; trình duyệt bật giảm chuyển động sẽ hiển thị biểu đồ tĩnh.

## Đăng ký tài khoản

- Mở `register/register.html`, hoặc bấm **Đăng ký ngay** ở trang đăng nhập.
  Các nút **Bắt đầu ngay**, **Bắt đầu hành trình**, **Tạo tài khoản** trên landing page cũng dẫn tới trang này.
- Nhập họ tên, email, mật khẩu (8–128 ký tự) và xác nhận mật khẩu.
  Đăng ký thành công rồi bấm **Đăng nhập ngay** để dùng email và mật khẩu vừa tạo.
- Hiện hỗ trợ tài khoản **Giáo viên**; **Học sinh** vẫn hiển thị trạng thái đang hoàn thiện.
- Tài khoản được lưu trong localStorage của cùng trình duyệt và địa chỉ website.
  Mật khẩu mới được băm bằng PBKDF2-SHA-256 với salt ngẫu nhiên, không lưu bản rõ.
  Không dùng đăng ký này cho tài khoản thật trước khi có xác thực máy chủ.
- Mở bằng Live Server tại localhost hoặc HTTPS để trình duyệt hỗ trợ Web Crypto.
- Giáo viên mới vào Tổng quan với tên/email vừa đăng ký; dữ liệu lớp và học sinh hiện vẫn là dữ liệu minh họa dùng chung.

Kiểm tra luồng đăng ký/đăng nhập bằng `node --test tests/auth.test.mjs`.

## Cấu trúc
- landing_page/          : trang giới thiệu độc lập, CSS và JavaScript tương tác riêng
- login/                 : form đăng nhập, chọn vai trò, hiệu ứng biểu đồ
- register/              : form đăng ký và xác nhận tạo tài khoản
- assets/js/auth.js      : tài khoản và phiên đăng nhập minh họa
- index.html             : khung chung (sidebar + topbar + vùng nội dung + footer)
- assets/css/main.css    : biến màu (kể cả màu theo môn), font, cỡ chữ, layout, component dùng chung
- assets/js/main.js      : nạp partial + router hash (#/overview, #/analytics, ...)
- assets/js/data.js      : **CƠ SỞ DỮ LIỆU DUY NHẤT** – tài khoản, gói dịch vụ, môn học, lớp, học sinh + phụ huynh,
                           bài, kết quả, ngân hàng câu hỏi và toàn bộ hàm thống kê. Mọi trang đều đọc từ đây.
- assets/js/reports.js   : lịch sử gửi kết quả cho phụ huynh (lưu localStorage)
- assets/js/legal.js     : mục lục cho trang Chính sách / Điều khoản
- partials/{topbar,sidebar,footer}/ : mỗi phần có .html .css .js
- teacher/<trang>/       : overview, classes, students, question-bank, assignments, analytics, profile, billing, policy, terms

## Dữ liệu minh họa
- 5 lớp (1A, 2B, 3A, 4C, 5A), 165 học sinh, 18 bài, ~560 lượt nộp bài sinh tự động (cố định, lần nào mở cũng giống nhau).
- "Hôm nay" của bản demo là 28/11/2026 (DEMO_NOW trong data.js).
- Đổi `ACCOUNT.plan` thành "free" để thử khóa tính năng gửi kết quả cho phụ huynh (gói Pro).
- Ngưỡng mức đánh giá: RESULT_LEVELS; ngưỡng cây khỏe/nở hoa: HEALTHY_THRESHOLD, BLOOM_THRESHOLD.
- Thông tin phụ huynh chỉnh sửa trong trang Học sinh được lưu trong trình duyệt (localStorage).
