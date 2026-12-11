# 00-CANON — Điều chuyển hàng giữa hai cửa hàng

<!-- [2026-12-11 09:35 PM Johnny Chu - Chu Hoàng Anh] BAS-02 — mẫu tài liệu Business App Starter cho repo nghiệp vụ -->
<!-- [2026-12-11 10:43 PM Johnny Chu - Chu Hoàng Anh] BAS-05 — điền cho pilot -->

> Riêng của app. Không chép canon chung; chỉ trỏ tới chuẩn đang ghim.

## 1. Mục đích

Chuyển hàng giữa hai cửa hàng cùng công ty, theo dõi hàng đi đường, nhận thiếu thì trả về, phát chứng từ điều chuyển cho Open-Kế toán ghi sổ — app không ghi sổ (BUSINESS-SPEC §1).

## 2. Năm câu trục / sổ (BIZCITY-APP-SKELETON-v1 §1)

| # | Câu hỏi | Trả lời |
|---|---|---|
| 1 | Sổ chỉ thêm của app | `mod_dieu_chuyen.chung_tu` — mỗi bước một dòng, không sửa; phiếu (`phieu`) là trạng thái hiện tại |
| 2 | ID trục, ai mint, dạng gì | số phiếu `so` (người lập đặt, duy nhất trong đơn vị); dòng theo `lineKey` |
| 3 | Trục của app khác đang dùng | mã hàng `sku`, mã chi nhánh — tham chiếu theo mã, không giữ bản sao danh mục |
| 4 | Chứng từ phát hành | `transfer` (`@bizcity/contracts`), `docKey = dieu-chuyen:<so>:<buoc>:<lan>` |
| 5 | Cửa nạp duy nhất vào sổ | Open-Kế toán nhận chứng từ `transfer` (ledger-intake); app chỉ đưa vào hàng chờ |

## 3. Chủ dữ liệu và ranh giới

| Dữ liệu | Chủ | App này làm gì với nó |
|---|---|---|
| Sổ kế toán, thẻ kho, giá vốn | Open-Kế toán | gửi chứng từ `transfer`; không ghi trực tiếp |
| Danh mục hàng (item master) | app danh mục (Open-Kế toán / kiot) | dùng `sku`, lô, hạn theo hợp đồng |
| Phiếu điều chuyển, hàng chờ chứng từ | app này | ghi qua action của Runner, RLS theo đơn vị |

## 4. Đang ghim

| Thứ | Bản / SHA |
|---|---|
| Lõi open-silk (`@bizcity/*`) | 0.8.0-beta.20 (tarball GitHub Release) |
| `bizcity.lock.json` | chưa có (khung tarball-app chưa sinh) |
| bizcity-platform (chuẩn, khối chung) | ac67df9059efb02650ec9465e6831523a05bff3b |
