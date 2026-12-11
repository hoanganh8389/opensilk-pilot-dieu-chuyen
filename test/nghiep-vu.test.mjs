// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-11 10:16 PM Johnny Chu - Chu Hoàng Anh] BAS-05 — oracle nghiệp vụ theo BUSINESS-SPEC §4 (số tính tay), không cần CSDL.
/**
 * Ví dụ: A 20 hộp, B 0. A chuyển 8 sang B ⇒ A 12, đi đường 8. B nhận 6 ⇒ B 6, đi đường 2. Trả 2 về A ⇒ A 14, B 6, đi đường 0; tổng 20.
 * Tồn kho là của Open-Kế toán: ở đây "kế toán giả" áp từng chứng từ đúng nghĩa hợp đồng transfer (leg out: trừ ở branchCode; leg in: cộng ở branchCode)
 * — chỉ để kiểm chứng từ module gửi ra đúng số, không phải nơi giữ tồn.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { xuat, nhan, tra, chungTu, dangDi } from '../modules/dieu-chuyen/nghiep-vu.mjs';
import { kiemChungTu } from '../ke-toan/chung-tu.mjs';

const PHIEU = {
  so: 'DC-0001', tuChiNhanh: 'CH-A', denChiNhanh: 'CH-B', trangThai: 'nhap',
  dong: [{ lineKey: '1', sku: 'SUA01', ten: 'Sữa bột 900g', dvt: 'Hộp', sl: 8, lotNo: 'B02', expDate: '2026-12-31' }],
};

/** Kế toán giả: áp chứng từ transfer lên tồn theo chi nhánh × mặt hàng × lô. */
function apDung(ton, doc) {
  const dau = doc.leg === 'out' ? -1 : 1;
  for (const l of doc.lines) {
    const k = `${doc.branchCode}|${l.sku}|${l.lotNo ?? ''}`;
    ton.set(k, (ton.get(k) ?? 0) + dau * l.qty);
  }
  return ton;
}

test('ví dụ BUSINESS-SPEC §4: 20 → chuyển 8 → nhận 6 → trả 2 ⇒ A 14, B 6, đi đường 0, tổng 20; mọi chứng từ đúng hợp đồng transfer của lõi', () => {
  const ton = new Map([['CH-A|SUA01|B02', 20]]);
  const docs = [];
  let p = xuat(PHIEU);
  docs.push(chungTu(p, 'xuat', p.dong.map((d) => ({ dong: d, sl: d.xuat })), { ngay: '2026-12-11' }));
  assert.equal(dangDi(p.dong[0]), 8);
  p = nhan(p, [{ lineKey: '1', sl: 6 }]);
  docs.push(chungTu(p, 'nhan', [{ dong: p.dong[0], sl: 6 }], { ngay: '2026-12-12' }));
  assert.equal(p.trangThai, 'da_xuat');
  assert.equal(dangDi(p.dong[0]), 2);
  const conDi = dangDi(p.dong[0]);
  p = tra(p);
  docs.push(chungTu(p, 'tra', [{ dong: p.dong[0], sl: conDi }], { ngay: '2026-12-13' }));
  assert.equal(p.trangThai, 'dong');
  assert.equal(dangDi(p.dong[0]), 0);

  for (const d of docs) apDung(ton, kiemChungTu(d));
  assert.equal(ton.get('CH-A|SUA01|B02'), 14);
  assert.equal(ton.get('CH-B|SUA01|B02'), 6);
  assert.equal([...ton.values()].reduce((a, b) => a + b, 0), 20, 'tổng không đổi');
  assert.deepEqual(docs.map((d) => [d.leg, d.branchCode, d.status]), [['out', 'CH-A', 'shipped'], ['in', 'CH-B', 'received'], ['in', 'CH-A', 'received']]);
  assert.ok(docs.every((d) => d.lines.every((l) => l.lotNo === 'B02' && l.expDate === '2026-12-31')), 'lô / hạn giữ theo phiếu gốc');
  assert.equal(new Set(docs.map((d) => d.docKey)).size, 3, 'docKey riêng từng bước ⇒ gửi lại không ghi trùng');
});

test('ngoại lệ BUSINESS-SPEC §5: nhận quá số đi đường, xuất hai lần, trả khi không còn hàng ⇒ bị từ chối, phiếu không đổi', () => {
  const p = xuat(PHIEU);
  assert.throws(() => nhan(p, [{ lineKey: '1', sl: 9 }]), { code: 'NHAN_QUA_SO_DI' });
  assert.throws(() => nhan(p, [{ lineKey: '9', sl: 1 }]), { code: 'DONG_KHONG_CO' });
  assert.throws(() => xuat(p), { code: 'SAI_TRANG_THAI' });
  const du = nhan(p, [{ lineKey: '1', sl: 8 }]);
  assert.equal(du.trangThai, 'dong', 'nhận đủ ⇒ đóng');
  assert.throws(() => tra(du), { code: 'SAI_TRANG_THAI' });
  assert.equal(dangDi(p.dong[0]), 8, 'phiếu gốc không bị sửa (thuần)');
});

test('chứng từ sai hợp đồng bị chặn ở lớp nối trước khi gửi kế toán', () => {
  const p = xuat(PHIEU);
  const doc = chungTu(p, 'xuat', p.dong.map((d) => ({ dong: d, sl: d.xuat })), { ngay: '2026-12-11' });
  assert.throws(() => kiemChungTu({ ...doc, lines: [] }), /sai hợp đồng transfer: lines/);
  assert.throws(() => kiemChungTu({ ...doc, docDate: '11/12/2026' }), /docDate/);
});
