# Quy ước làm việc trong dự án

## Tạo commit sau mỗi yêu cầu thay đổi

- Sau mỗi yêu cầu thêm, sửa, fix hoặc xóa, hãy tự tạo một commit khi hoàn thành, kể cả thay đổi nhỏ nhất. Không cần hỏi lại người dùng trước khi commit.
- Mỗi yêu cầu có thay đổi được ghi nhận bằng commit riêng. Nếu người dùng yêu cầu tách nhiều phần thành các commit riêng, làm theo cách tách đó.
- Dùng chuẩn Conventional Commits: `type(scope): mô tả`. Dùng `feat` cho tính năng mới, `fix` cho sửa lỗi; chọn `refactor`, `docs`, `style`, `test` hoặc `chore` khi phù hợp.
- Viết mô tả bằng tiếng Việt tự nhiên, ngắn gọn và nêu rõ việc đã làm. Scope đặt theo trang hoặc chức năng, theo cách đang dùng trong lịch sử Git của dự án.
- Ví dụ: `fix(ds_giao_vien): sửa bộ lọc trạng thái giáo viên` hoặc `feat(dang_ky): thêm xác nhận mật khẩu khi tạo tài khoản`.
- Chỉ đưa các thay đổi thuộc yêu cầu vào commit; giữ nguyên những thay đổi không liên quan của người dùng.
- Chạy các kiểm tra phù hợp trước khi commit và báo mã commit trong câu trả lời khi hoàn thành.
- Chỉ push lên remote khi người dùng yêu cầu.
