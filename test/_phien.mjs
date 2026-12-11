// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-11 10:35 PM Johnny Chu - Chu Hoàng Anh] BAS-05 — @bizcity-core-candidate: phiên đăng nhập cho test của app trên Runner.
/**
 * Khoảng trống của lõi (quan sát CLL obs-0002 của repo này): @bizcity/testing 0.8.0-beta.20 có freshDb / addTenant / testServer nhưng KHÔNG có cách công khai
 * để test của app gọi action cần quyền. Test của chính lõi và ví dụ personal-assets dùng API nội bộ @bizcity/platform. Tệp này là ứng viên lõi (B):
 * chỉ dùng trong test (devDependencies), không vào mã chạy; bỏ khi @bizcity/testing có helper tương đương.
 */
import pg from 'pg';

/** Tạo một người dùng của đơn vị và trả header Authorization (phiên ký bằng khoá của lõi). */
export async function phienDangNhap(url, tenantId, { role = 'owner', name = 'Người thử' } = {}) {
  const c = new pg.Client({ connectionString: url });
  await c.connect();
  let uid;
  try {
    uid = String((await c.query("INSERT INTO users (tenant_id, email, full_name, password_hash, role) VALUES ($1, $2, $3, 'x', $4) RETURNING id",
      [tenantId, `u${Date.now()}${Math.random().toString(36).slice(2, 6)}@thu.invalid`, name, role])).rows[0].id);
  } finally { await c.end(); }
  const { signSession } = await import('@bizcity/platform/core/security/tokens');
  return { authorization: `Bearer ${await signSession({ sub: uid, tid: String(tenantId), role, name })}` };
}
