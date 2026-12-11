// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-11 10:35 PM Johnny Chu - Chu Hoàng Anh] BAS-05 — nghiệm thu trên Runner thật (CSDL trống, module cài bằng installModules, gọi qua HTTP).
/**
 * ACCEPTANCE §1: ví dụ có số BUSINESS-SPEC §4 qua action thật; chứng từ trong hàng đợi đúng hợp đồng transfer; áp lên "kế toán giả" ra A 14, B 6, tổng 20.
 * ACCEPTANCE §2: gửi lặp cùng Idempotency-Key ⇒ một lần; đơn vị khác không thấy phiếu (RLS); nhận quá số đi đường ⇒ 400, không đổi gì.
 * Cần TEST_DATABASE_URL (máy chủ Postgres thử); không có ⇒ bỏ qua, không tính ĐẠT.
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { freshDb, addTenant, testServer, testDbSkip } from '@bizcity/testing';

const skip = testDbSkip();
let srv, url, A, B, tA, tB, ton;

const apDung = (doc) => {
  const dau = doc.leg === 'out' ? -1 : 1;
  for (const l of doc.lines) { const k = `${doc.branchCode}|${l.sku}|${l.lotNo ?? ''}`; ton.set(k, (ton.get(k) ?? 0) + dau * l.qty); }
};
const goi = (h, method, u, body, key) => srv.app.inject({ method, url: u, headers: { ...h, ...(key ? { 'idempotency-key': key } : {}) }, ...(body ? { payload: body } : {}) });

before(async () => {
  if (skip) return;
  process.env.JWT_SECRET ??= 'pilot-dieu-chuyen-0123456789abcdef';
  // freshDb TRƯỚC mọi import lõi / app (lõi đọc DATABASE_URL một lần lúc nạp) — nguồn migration của app tính thẳng từ đường dẫn
  const { fileURLToPath } = await import('node:url');
  const db = await freshDb('pilot_dc', { migrations: [{ name: 'tarball-app', dir: fileURLToPath(new URL('../migrations', import.meta.url)) }] });
  const { migrations, modules } = await import('../modules.mjs');
  url = db.url;
  const { installModules } = await import('@bizcity/server');
  const r = await installModules(modules, { by: 'test', policy: 'dev' });
  assert.deepEqual(r.errors, [], 'cài module');
  A = await addTenant(url, 'shop-a');
  B = await addTenant(url, 'shop-b');
  const { phienDangNhap } = await import('./_phien.mjs');
  tA = await phienDangNhap(url, A);
  tB = await phienDangNhap(url, B);
  srv = await testServer({ modules, migrations, root: new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1') });
  await srv.app.ready();
});
after(async () => { await srv?.close(); });

test('ví dụ BUSINESS-SPEC §4 trên Runner: lập → xuất 8 → nhận 6 → trả 2 ⇒ phiếu đóng, đi đường 0; 3 chứng từ đúng hợp đồng; áp lên kế toán giả ⇒ A 14, B 6, tổng 20', { skip }, async () => {
  const { kiemChungTu } = await import('../ke-toan/chung-tu.mjs');
  const tao = await goi(tA, 'POST', '/api/v1/m/dieu-chuyen/phieu', { so: 'DC-0001', tuChiNhanh: 'CH-A', denChiNhanh: 'CH-B', ngay: '2026-12-11',
    dong: [{ lineKey: '1', sku: 'SUA01', ten: 'Sữa bột 900g', dvt: 'Hộp', sl: 8, lotNo: 'B02', expDate: '2026-12-31' }] }, 'khoa-tao-1');
  assert.equal(tao.statusCode, 201, tao.body);
  const x1 = await goi(tA, 'POST', '/api/v1/m/dieu-chuyen/phieu/DC-0001/xuat', { ngay: '2026-12-11' }, 'khoa-xuat-1');
  assert.equal(x1.statusCode, 200, x1.body);
  const x2 = await goi(tA, 'POST', '/api/v1/m/dieu-chuyen/phieu/DC-0001/xuat', { ngay: '2026-12-11' }, 'khoa-xuat-1');
  assert.equal(x2.statusCode, 200, 'gửi lặp cùng khoá ⇒ trả lại kết quả cũ');
  assert.deepEqual(x2.json().data, x1.json().data);
  const n1 = await goi(tA, 'POST', '/api/v1/m/dieu-chuyen/phieu/DC-0001/nhan', { ngay: '2026-12-12', dong: [{ lineKey: '1', sl: 6 }] }, 'khoa-nhan-1');
  assert.equal(n1.statusCode, 200, n1.body);
  assert.equal(n1.json().data.phieu.dong[0].dangDi, 2);
  const qua = await goi(tA, 'POST', '/api/v1/m/dieu-chuyen/phieu/DC-0001/nhan', { ngay: '2026-12-12', dong: [{ lineKey: '1', sl: 3 }] }, 'khoa-nhan-qua');
  assert.equal(qua.statusCode, 400, 'nhận quá số đi đường bị từ chối');
  const t1 = await goi(tA, 'POST', '/api/v1/m/dieu-chuyen/phieu/DC-0001/tra', { ngay: '2026-12-13' }, 'khoa-tra-1');
  assert.equal(t1.statusCode, 200, t1.body);
  const xemP = (await goi(tA, 'GET', '/api/v1/m/dieu-chuyen/phieu/DC-0001')).json().data;
  assert.equal(xemP.trangThai, 'dong');
  assert.equal(xemP.dong[0].dangDi, 0);
  assert.deepEqual([xemP.dong[0].xuat, xemP.dong[0].nhan, xemP.dong[0].tra], [8, 6, 2]);

  const docs = (await goi(tA, 'GET', '/api/v1/m/dieu-chuyen/chung-tu?so=DC-0001')).json().data;
  assert.equal(docs.length, 3, 'xuất, nhận, trả — gửi lặp không thêm chứng từ');
  ton = new Map([['CH-A|SUA01|B02', 20]]);
  for (const d of docs) apDung(kiemChungTu(d));
  assert.equal(ton.get('CH-A|SUA01|B02'), 14);
  assert.equal(ton.get('CH-B|SUA01|B02'), 6);
  assert.equal([...ton.values()].reduce((a, b) => a + b, 0), 20);
});

test('đơn vị khác không thấy phiếu (RLS của lõi); thiếu đăng nhập ⇒ 401', { skip }, async () => {
  assert.equal((await goi(tB, 'GET', '/api/v1/m/dieu-chuyen/phieu/DC-0001')).statusCode, 404);
  assert.equal((await goi(tB, 'GET', '/api/v1/m/dieu-chuyen/chung-tu?so=DC-0001')).json().data.length, 0);
  assert.equal((await goi({}, 'GET', '/api/v1/m/dieu-chuyen/phieu/DC-0001')).statusCode, 401);
});

// [2026-12-11 10:38 PM Johnny Chu - Chu Hoàng Anh] BAS-05 — thêm sau đột biến: nhận nhiều lần phải ra chứng từ riêng (docKey theo lần), ghi không khoá ⇒ 400.
test('nhận làm hai lần ⇒ hai chứng từ nhận khác docKey; ghi thiếu Idempotency-Key ⇒ 400', { skip }, async () => {
  const thieu = await goi(tA, 'POST', '/api/v1/m/dieu-chuyen/phieu', { so: 'DC-0002', tuChiNhanh: 'CH-A', denChiNhanh: 'CH-B', ngay: '2026-12-11',
    dong: [{ lineKey: '1', sku: 'SUA01', ten: 'Sữa bột 900g', dvt: 'Hộp', sl: 6 }] });
  assert.equal(thieu.statusCode, 400, 'ghi phải có Idempotency-Key');
  const tao = await goi(tA, 'POST', '/api/v1/m/dieu-chuyen/phieu', { so: 'DC-0002', tuChiNhanh: 'CH-A', denChiNhanh: 'CH-B', ngay: '2026-12-11',
    dong: [{ lineKey: '1', sku: 'SUA01', ten: 'Sữa bột 900g', dvt: 'Hộp', sl: 6 }] }, 'khoa-tao-2');
  assert.equal(tao.statusCode, 201, tao.body);
  assert.equal((await goi(tA, 'POST', '/api/v1/m/dieu-chuyen/phieu/DC-0002/xuat', { ngay: '2026-12-11' }, 'khoa-xuat-2')).statusCode, 200);
  for (const [sl, k] of [[4, 'khoa-nhan-2a'], [2, 'khoa-nhan-2b']]) {
    const r = await goi(tA, 'POST', '/api/v1/m/dieu-chuyen/phieu/DC-0002/nhan', { ngay: '2026-12-12', dong: [{ lineKey: '1', sl }] }, k);
    assert.equal(r.statusCode, 200, r.body);
  }
  const docs = (await goi(tA, 'GET', '/api/v1/m/dieu-chuyen/chung-tu?so=DC-0002')).json().data;
  const nhan = docs.filter((d) => d.leg === 'in');
  assert.deepEqual(nhan.map((d) => d.lines[0].qty), [4, 2]);
  assert.equal(new Set(docs.map((d) => d.docKey)).size, docs.length, 'docKey không trùng');
});
