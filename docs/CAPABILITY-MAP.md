# Bản đồ năng lực — <tên app>

<!-- [2026-12-11 09:35 PM Johnny Chu - Chu Hoàng Anh] BAS-02 — mẫu tài liệu Business App Starter cho repo nghiệp vụ -->

> Một dòng cho mỗi năng lực bài toán cần. Bảng tài liệu trong repo, **không** phải registry lúc chạy. Cập nhật dòng bị ảnh hưởng trong cùng PR. Học được gì thì ghi `docs/learning/obs-<NNNN>.json` theo `bizcity_capability_learning@1`; dòng này chỉ trỏ tới, không chép.

**Quyết định:** `REUSE` (dùng thẳng API công khai) · `ADAPT` (adapter tối thiểu qua extension point) · `A` (đề xuất lên lõi — Core Admission, không tự duyệt) · `B` (`src/core-candidate/`, dấu `@bizcity-core-candidate`) · `C` (nghiệp vụ riêng của app).
**Chỉ mục:** `OK` · `INDEX_STALE` (đã kiểm source tại tag) · `NOT_FOUND` (đã tra, không có — kèm câu tra). `BLOCKED` / `UNKNOWN` không tính là xong; `NOT_APPLICABLE` phải có lý do.

| Năng lực | Yêu cầu (BUSINESS-SPEC §) | Câu tra VI / EN | Bản ghim | Chỉ mục | Tìm thấy (symbol / hợp đồng / locator đã kiểm) | Quyết định | Lý do | PR | Bằng chứng (run_id) |
|---|---|---|---|---|---|---|---|---|---|
| Which business events become accounting documents, per app type (shop, CRM, purchasing, assets, ERP) (business-app-integration) |  | Which business events become accounting documents, per app type (shop, CRM, purchasing, assets, ERP) | 0.8.0-beta.20 | OK | .opensilk/open-ketoan/skills/build-business-app-with-open-ketoan/SKILL.md | chưa quyết — ứng viên REUSE (available) |  |  |  |
| Item master: immutable item_id, versioned codes, units (item-master) |  | Item master: immutable item_id, versioned codes, units | 0.8.0-beta.20 | OK | .opensilk/open-ketoan/docs/contracts/BIZCITY-ITEM-MASTER-v1.md, .opensilk/open-ketoan/docs/contracts/BIZCITY-MASTER-DATA-v1.md | chưa quyết — ứng viên REUSE (partial) |  |  |  |
| Lifecycle check: purchase → stock → sale → cost → P&L → period close (flow-check) |  | Lifecycle check: purchase → stock → sale → cost → P&L → period close | 0.8.0-beta.20 | OK | .opensilk/open-ketoan/skills/check-accounting-flow/SKILL.md | chưa quyết — ứng viên REUSE (partial) |  |  |  |
| Single posting gate: submit business documents, preflight and dry-run postings (ledger-intake) |  | Single posting gate: submit business documents, preflight and dry-run postings | 0.8.0-beta.20 | OK | .opensilk/open-ketoan/docs/contracts/BIZCITY-LEDGER-INTAKE-v1.md, .opensilk/open-ketoan/docs/api/README.md, .opensilk/open-ketoan/skills/validate-accounting-event/SKILL.md | chưa quyết — ứng viên REUSE (available) | Apps send docType, reasonCode and catalog codes; they never choose debit / credit accounts or write ledger tables. |  |  |
| Immutable identities (item_id ULID), versioned codes, smallest-unit quantities (master-data) |  | Immutable identities (item_id ULID), versioned codes, smallest-unit quantities | 0.8.0-beta.20 | OK | .opensilk/open-silk/docs/adr/ADR-0001-ranh-gioi-master-data.md, .opensilk/open-silk/docs/adr/ADR-0002-ba-lop-danh-muc.md | chưa quyết — ứng viên REUSE (partial) | The core holds the identity contract and invariants, not catalog tables. Catalog data is owned by one app; other apps keep a projection keyed by item_id. |  |  |
| HRM and payroll |  |  |  | — | — | C | nghiệp vụ của app (kit: outOfScope) |  |  |
| manufacturing / MRP and product costing (gate not open) |  |  |  | — | — | C | nghiệp vụ của app (kit: outOfScope) |  |  |
| project management |  |  |  | — | — | C | nghiệp vụ của app (kit: outOfScope) |  |  |
| non-Vietnamese tax and e-invoice rules |  |  |  | — | — | C | nghiệp vụ của app (kit: outOfScope) |  |  |
| warehouse robotics / WMS beyond stock documents |  |  |  | — | — | C | nghiệp vụ của app (kit: outOfScope) |  |  |
