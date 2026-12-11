# Mô tả nghiệp vụ — Điều chuyển hàng giữa hai cửa hàng

<!-- [2026-12-11 09:35 PM Johnny Chu - Chu Hoàng Anh] BAS-02 — mẫu tài liệu Business App Starter cho repo nghiệp vụ -->
<!-- [2026-12-11 10:42 PM Johnny Chu - Chu Hoàng Anh] BAS-05 — điền cho pilot điều chuyển (ví dụ có số = phép thử tự động) -->

> **Ai điền:** người làm nghiệp vụ. Viết bằng lời thường, **bằng ví dụ có số**. Chỗ chưa biết: ghi "chưa rõ".

## 1. Bài toán trong một câu

Chuyển hàng giữa hai cửa hàng cùng công ty, biết hàng đang đi đường, nhận thiếu thì trả phần còn lại về nơi xuất, không ghi kế toán trùng.

## 2. Ai làm gì

| Người | Làm gì | Được xem / sửa gì |
|---|---|---|
| Thủ kho cửa hàng A (nơi xuất) | lập phiếu, xuất hàng, nhận hàng trả về | phiếu của đơn vị mình (chi nhánh xuất) |
| Thủ kho cửa hàng B (nơi nhận) | nhận hàng (một hay nhiều lần) | phiếu của đơn vị mình (chi nhánh nhận) |
| Kế toán (Open-Kế toán) | ghi sổ / thẻ kho từ chứng từ điều chuyển | không sửa phiếu; app không ghi sổ |

## 3. Diễn biến thường gặp

1. A lập phiếu DC-0001: 8 hộp sữa bột 900g, lô B02, hạn 31/12/2026, từ CH-A sang CH-B.
2. A xuất ⇒ hàng rời A, thành **đang đi đường**; sinh chứng từ xuất.
3. B nhận số thực nhận (có thể chia nhiều lần) ⇒ mỗi lần một chứng từ nhận.
4. Còn đi đường mà không đến ⇒ trả về A ⇒ chứng từ trả; phiếu **đóng** khi đi đường = 0.

## 4. Ví dụ có số

| # | Trước | Việc xảy ra | Sau (kết quả đúng) |
|---|---|---|---|
| 1 | A 20 hộp, B 0 | A chuyển 8 sang B | A 12, đang đi đường 8, B 0 |
| 2 | A 12, đi đường 8, B 0 | B nhận 6 | B 6, còn đi đường 2 |
| 3 | A 12, đi đường 2, B 6 | trả 2 về A | A 14, B 6, đi đường 0; tổng vẫn 20; phiếu đóng |
| 4 | phiếu 6 hộp đã xuất | B nhận 4 rồi nhận 2 | hai chứng từ nhận riêng (4 và 2), không trùng mã |

## 5. Ngoại lệ — khi nào phải TỪ CHỐI

| # | Trường hợp | Phải xảy ra gì |
|---|---|---|
| 1 | bấm gửi hai lần (cùng khoá) | chỉ ghi một lần, trả lại kết quả cũ |
| 2 | người đơn vị khác xem / sửa phiếu | không thấy (404), không đổi gì |
| 3 | nhận nhiều hơn số đang đi đường | từ chối (400), không đổi gì |
| 4 | gửi lệnh ghi không kèm khoá chống gửi lặp | từ chối (400) |
| 5 | chưa đăng nhập | từ chối (401) |

## 6. Quy định / chính sách

- Nhận thiếu thì trả phần đi đường còn lại về nơi xuất bằng một bước trả riêng.
- Lô / hạn dùng đi theo dòng; để trống thì kế toán tự chọn lô hạn sớm trước (theo hợp đồng chứng từ).
- Giá vốn / tiền: app **không** tính; chứng từ điều chuyển gửi số lượng, Open-Kế toán tính và ghi sổ.

## 7. Yêu cầu Việt Nam

Không áp dụng trong lần này (phiếu điều chuyển nội bộ; hoá đơn / phiếu xuất kiêm vận chuyển nội bộ là việc của kế toán).

## 8. Làm / chưa làm trong lần này

- Làm: lập / xuất / nhận (nhiều lần) / trả; hàng chờ chứng từ gửi kế toán; chống gửi lặp; tách đơn vị.
- Chưa làm: duyệt phiếu, màn hình, gửi thật sang Open-Kế toán (đang dùng "kế toán giả" trong phép thử).
