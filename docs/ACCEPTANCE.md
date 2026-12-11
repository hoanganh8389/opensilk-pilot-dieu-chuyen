# Nghiệm thu — Điều chuyển hàng giữa hai cửa hàng

<!-- [2026-12-11 09:35 PM Johnny Chu - Chu Hoàng Anh] BAS-02 — mẫu tài liệu Business App Starter cho repo nghiệp vụ -->
<!-- [2026-12-11 10:43 PM Johnny Chu - Chu Hoàng Anh] BAS-05 — kết quả pilot trên lõi 0.8.0-beta.20 -->

> Xong = mọi dòng dưới **ĐẠT có bằng chứng**. `SKIP` / `UNKNOWN` / `PARTIAL` / `BLOCKED` không phải ĐẠT. Không sửa số mong đợi cho khớp kết quả phần mềm.

Lượt nghiệm thu: `20261211T154035615Z-0c31d447216c51dd` (`evidence/runs/20261211T154035615Z-0c31d447216c51dd.json`, `bizcity_verification_run@1`, PASS 6/6, commit d559251, cây sạch, Postgres cục bộ). Chạy lại: `TEST_DATABASE_URL=… npm run nghiem-thu`.
Lượt ghi bằng Evidence Ledger của lõi (`bizcity-evidence run`): `20261211T161720293Z-8f598d722db11896` PASS 6/6 — sổ cục bộ `.bizcity/evidence/`, bản sao `evidence/runs/` khi chốt.

## 1. Ví dụ có số (BUSINESS-SPEC §4)

| # | Ví dụ | Phép thử | Kết quả | Bằng chứng (run_id) |
|---|---|---|---|---|
| 1–3 | A 20 → chuyển 8 → B nhận 6 → trả 2 ⇒ A 14, B 6, đi đường 0, tổng 20, phiếu đóng | `test/dieu-chuyen.test.mjs` "ví dụ BUSINESS-SPEC §4" — gọi HTTP thật, áp 3 chứng từ (kiểm bằng `transferDocumentSchema`) lên kế toán giả | ✅ ĐẠT | 20261211T154035615Z-0c31d447216c51dd |
| 4 | nhận 4 rồi 2 ⇒ hai chứng từ nhận riêng | "nhận làm hai lần …" | ✅ ĐẠT | 20261211T154035615Z-0c31d447216c51dd |
| — | luật nghiệp vụ thuần (xuất / nhận / trả / đi đường) | `test/nghiep-vu.test.mjs` | ✅ ĐẠT | 20261211T154035615Z-0c31d447216c51dd |

## 2. Ca phải bị từ chối (BUSINESS-SPEC §5) và bất biến

| # | Ca | Phép thử | Kết quả |
|---|---|---|---|
| 1 | gửi lặp cùng khoá ⇒ ghi một lần | xuất hai lần cùng Idempotency-Key ⇒ cùng kết quả, hàng chờ vẫn 3 chứng từ | ✅ ĐẠT |
| 2 | khác đơn vị ⇒ không thấy, không tác dụng phụ | đơn vị B: phiếu 404, hàng chờ rỗng | ✅ ĐẠT |
| 3 | thử ghi sổ kế toán trực tiếp ⇒ bị chặn | NOT_APPLICABLE — module chỉ khai `sideEffects: ['documents']`, không có đường ghi sổ; chỉ phát chứng từ | — |
| 4 | nhận quá số đi đường ⇒ 400, không đổi gì | "nhận quá số đi đường bị từ chối" | ✅ ĐẠT |
| 5 | ghi thiếu Idempotency-Key ⇒ 400 | "… ghi thiếu Idempotency-Key ⇒ 400" | ✅ ĐẠT |
| 6 | chưa đăng nhập ⇒ 401 | "thiếu đăng nhập ⇒ 401" | ✅ ĐẠT |

**Đột biến đã thử** (sửa mã rồi chạy lại, rồi trả về):

| Đột biến | Kết quả |
|---|---|
| `tra` trong nghiệp vụ thuần sai số | đỏ (nghiep-vu.test) |
| lần nhận không tăng (`lanNhan`) ⇒ trùng docKey | đỏ — sau khi thêm ca 4 (trước đó sống sót) |
| action ghi đổi `idempotency: 'natural'` | đỏ — sau khi thêm ca §2.5 (trước đó sống sót) |
| hàng chờ bỏ lọc `tenant_id` | **sống sót — đúng**: RLS của lõi vẫn chặn đơn vị B (lớp bảo vệ thứ hai, có chứng cứ) |

## 3. Chạy thật

- Smoke (cục bộ, 2026-12-11): CSDL trống → `APP_RUNTIME_ROLE=pilot_app node ops.mjs migrate` → `node ops.mjs install` → `DB_SET_ROLE=pilot_app node main.mjs` ⇒ `READY READY`; `/api/v1/system/health/ready` database / role / schema / modules = pass. Chưa đặt `APP_RUNTIME_ROLE` lúc migrate ⇒ DEGRADED (role warn) — xem obs-0003.
- Bằng chứng: `20261211T154035615Z-0c31d447216c51dd` (cục bộ; CI chưa có CSDL).

## 4. Chất lượng mã

- LCQ: **ĐẠT** — `bizcity.code-quality.json` (phạm vi `modules/*`, `ke-toan`; ngưỡng như open-kiot: độ phức tạp 10, 4 tham số, 50 dòng / hàm, nhận thức 15, trùng 70 token), sổ nợ ban đầu 0 mục; lượt quét đầu có 1 phát hiện (`luu` 5 tham số) — đã sửa, không ghi nợ. `node .opensilk/bizcity-platform/tools/code-quality-check.mjs check --repo .` ⇒ 0 phát hiện · mới 0.
- LOC: nghiệp vụ `modules/dieu-chuyen` 241 (module 126, nghiệp vụ thuần 79, migration 36) + `ke-toan` 25; test 186. Ghi lượt dùng `bizcity-evidence` của lõi (bản tự viết 45 dòng đã xoá). Mã khung tarball-app (main / ops / modules) không đổi trừ 1 dòng import.

## 5. Không áp dụng / đang chặn

| Mục | NOT_APPLICABLE / BLOCKED | Lý do / chờ ai |
|---|---|---|
| Tách chi nhánh trong cùng đơn vị (`branchOf`) | BLOCKED (lõi) | action khai `branchOf`, nhưng lõi 0.8.0-beta.20 không đặt `ctx.branchScope` từ lần gán theo chi nhánh (lớp `core/authz/scope` chưa nối vào action — AUTHZ-16) ⇒ không tạo được phiên bị giới hạn để thử; obs-0005 (CAP-3, đề xuất A) |
| Gửi thật sang Open-Kế toán | NOT_APPLICABLE lần này | BUSINESS-SPEC §8 — dùng kế toán giả kiểm hợp đồng |
