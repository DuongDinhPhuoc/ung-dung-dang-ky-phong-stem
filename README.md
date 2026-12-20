# Ứng dụng đăng ký phòng thực hành STEM – Zalo Mini App

## Những gì đã có
- Lịch tuần từ thứ Hai đến thứ Bảy, 5 tiết buổi sáng.
- Tất cả tài khoản đã đăng nhập xem được lịch toàn tổ.
- Giáo viên tạo, sửa, hủy lịch của mình; quản trị viên có thể quản lý mọi lịch.
- Cơ sở dữ liệu ngăn đăng ký trùng bằng `UNIQUE (booking_date, period)` ở máy chủ.
- Xuất CSV UTF-8 (mở được bằng Excel) để tổng hợp/in lưu hồ sơ.
- Ràng buộc ngày không rơi vào Chủ nhật và tiết từ 1 đến 5.

## 1. Chuẩn bị Supabase
1. Tạo một dự án Supabase.
2. Mở SQL Editor, chạy toàn bộ `supabase/schema.sql`.
3. Vào Project Settings > API, sao chép Project URL và anon/public key.
4. Sao chép `.env.example` thành `.env`, điền hai giá trị trên.
5. Trong Authentication > Providers, bật Email; tắt đăng ký công khai (Disable signups) để chỉ quản trị viên cấp tài khoản.

## 2. Tạo tài khoản và phân quyền
1. Trong Supabase > Authentication > Users, tạo tài khoản email/mật khẩu cho tổ trưởng và từng giáo viên.
2. Sao chép UUID của từng tài khoản.
3. Trong SQL Editor, thêm hồ sơ tương ứng:
   `insert into public.profiles(id, full_name, role) values ('UUID', 'Họ và tên', 'admin');`
   Với giáo viên, thay `admin` bằng `teacher`.
4. Chỉ cấp vai trò `admin` cho người được tổ phân công quản trị. Giáo viên không tự sửa được vai trò của mình.

## 3. Chạy thử
Cài Node.js bản LTS, sau đó tại thư mục dự án:
```bash
npm install
npm run dev
```
Mở địa chỉ localhost do Vite hiển thị để kiểm tra. Để build:
```bash
npm run build
```

## 4. Đưa lên Zalo Mini App
1. Tạo Zalo App và Mini App trong Zalo For Developers / Mini App Center, lấy Mini App ID.
2. Cài VS Code và extension chính thức **Zalo Mini App**.
3. Khởi tạo một project Zalo Mini App bằng template Vite/React phù hợp với phiên bản CLI hiện hành (`npx create-zalo-mini-app ...` theo tài liệu Zalo).
4. Chuyển phần `src/` và các dependencies cần thiết của gói này vào project Zalo đã khởi tạo; cấu hình biến môi trường Supabase cho bản build.
5. Liên kết Mini App ID, đăng nhập quyền Developer/Admin bằng Zalo trong extension và deploy bản Development/Testing.
6. Kiểm thử trên Zalo thật, gửi xét duyệt và Publish sau khi hoàn tất yêu cầu xác thực của Zalo.

Tài liệu chính thức:
- https://miniapp.zaloplatforms.com/intro/getting-started/
- https://docs.zaloplatforms.com/docs/MA/intro/getting-started/dev-use-command-line
- https://docs.zaloplatforms.com/docs/MA/devtools/ide/deploy
- https://docs.zaloplatforms.com/docs/MA/intro/public-mini-program

## 5. Lưu ý trước khi dùng thật
- Gói này là **mã nguồn triển khai**, chưa phải Mini App đã được phát hành. Cần tài khoản Zalo Developer, Mini App ID, dự án Supabase và thao tác deploy/xét duyệt của chủ sở hữu.
- Phiên bản này dùng tài khoản email/mật khẩu riêng do tổ trưởng cấp để phân biệt người đăng ký. Giao diện chạy trong Zalo, nhưng chưa tích hợp đăng nhập một chạm bằng danh tính Zalo.
- Không đưa `service_role` key của Supabase vào ứng dụng. Chỉ dùng anon/public key; bật RLS như schema.
- Chỉ một phòng STEM được quản lý trong lịch này. Nếu sau này có nhiều phòng, cần bổ sung `room_id` vào bảng và khóa duy nhất `(room_id, booking_date, period)`.
- Xuất CSV có thể mở bằng Excel. Có thể dùng Excel để định dạng và in hoặc lưu PDF.
- Nên sao lưu dữ liệu Supabase định kỳ và kiểm tra quyền admin trước khi vận hành chính thức.
