// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-11 10:16 PM Johnny Chu - Chu Hoàng Anh] BAS-05 — lớp nối ở mức app (ADAPT): kiểm chứng từ điều chuyển theo hợp đồng `transfer` của lõi trước khi gửi Open-Kế toán.
/**
 * Vì sao ở đây, không ở module: module chỉ được import @bizcity/module-sdk, mà module-sdk (0.8.0-beta.20) không xuất lại hợp đồng chứng từ kế toán
 * (`transferDocumentSchema` ở @bizcity/contracts) — quan sát CLL obs-0001 của repo này. Module ghi chứng từ vào hàng đợi riêng; lớp này kiểm và gửi.
 */
import { transferDocumentSchema } from '@bizcity/contracts';

/** Kiểm một chứng từ theo hợp đồng lõi; trả bản đã chuẩn hoá (mặc định của hợp đồng đã điền). Sai ⇒ ném lỗi nêu trường sai. */
export function kiemChungTu(doc) {
  const r = transferDocumentSchema.safeParse(doc);
  if (!r.success) {
    const chi = r.error.issues.map((i) => `${i.path.join('.') || '(gốc)'}: ${i.message}`).join('; ');
    throw new Error(`Chứng từ ${doc?.docKey ?? '?'} sai hợp đồng transfer: ${chi}`);
  }
  return r.data;
}

/**
 * Gửi chứng từ tới Open-Kế toán (POST /api/v1/documents của app kế toán — năng lực `ledger-intake`). `post` do người gọi cấp (fetch có khoá API,
 * hoặc bản giả trong test). Kế toán chống ghi trùng theo `docKey` + `version`, nên gửi lại an toàn.
 */
export async function guiKeToan(doc, post) {
  return post('/api/v1/documents', kiemChungTu(doc));
}
