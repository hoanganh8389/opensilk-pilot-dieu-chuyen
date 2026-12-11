// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-11 10:16 PM Johnny Chu - Chu Hoàng Anh] BAS-05 — nghiệp vụ điều chuyển (thuần, không CSDL): trạng thái phiếu, số lượng từng dòng, chứng từ gửi kế toán.
/**
 * Phiếu điều chuyển đi qua: nhap → da_xuat → (nhận một phần, có thể nhiều lần) → dong (nhận đủ, hoặc trả phần còn lại về nơi xuất).
 * Mỗi dòng: xuat = số đã xuất; nhan = số nơi nhận đã nhận; tra = số trả về nơi xuất; dangDi = xuat − nhan − tra (hàng đi đường, không âm).
 * Chứng từ gửi Open-Kế toán theo hợp đồng `transfer` của lõi (mỗi đầu một chứng từ, `leg`):
 *   xuất ⇒ leg 'out' ở nơi xuất, status 'shipped';  nhận ⇒ leg 'in' ở nơi nhận;  trả ⇒ leg 'in' ở nơi xuất (hàng chưa tới, quay về).
 * Module KHÔNG ghi tồn kho hay sổ: Open-Kế toán là chủ (BUSINESS-SPEC §6, CAPABILITY-MAP).
 */

export const TRANG_THAI = Object.freeze(['nhap', 'da_xuat', 'dong']);

/** Lỗi nghiệp vụ: `code` ổn định để kiểm, `message` tiếng Việt cho người dùng. */
export class LoiNghiepVu extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

const so = (x) => Number(x);

/** Hàng đi đường của một dòng. */
export const dangDi = (d) => so(d.xuat) - so(d.nhan) - so(d.tra);

/** Xuất phiếu nháp: mọi dòng xuất đủ số đã lập. */
export function xuat(phieu) {
  if (phieu.trangThai !== 'nhap') throw new LoiNghiepVu('SAI_TRANG_THAI', `Phiếu ${phieu.so} không ở trạng thái nháp, không xuất được.`);
  return { ...phieu, trangThai: 'da_xuat', dong: phieu.dong.map((d) => ({ ...d, xuat: so(d.sl), nhan: 0, tra: 0 })) };
}

/** Nhận một phần / đủ: `nhan` = [{ lineKey, sl }]. Không nhận quá số đang đi đường. Nhận hết ⇒ đóng phiếu. */
export function nhan(phieu, nhanDong) {
  if (phieu.trangThai !== 'da_xuat') throw new LoiNghiepVu('SAI_TRANG_THAI', `Phiếu ${phieu.so} chưa xuất hoặc đã đóng, không nhận được.`);
  const theo = new Map(nhanDong.map((x) => [x.lineKey, so(x.sl)]));
  for (const k of theo.keys()) if (!phieu.dong.some((d) => d.lineKey === k)) throw new LoiNghiepVu('DONG_KHONG_CO', `Phiếu ${phieu.so} không có dòng ${k}.`);
  const dong = phieu.dong.map((d) => {
    const sl = theo.get(d.lineKey) ?? 0;
    if (!(sl >= 0)) throw new LoiNghiepVu('SO_LUONG_SAI', `Dòng ${d.lineKey}: số nhận phải ≥ 0.`);
    if (sl > dangDi(d)) throw new LoiNghiepVu('NHAN_QUA_SO_DI', `Dòng ${d.lineKey}: nhận ${sl} nhưng chỉ còn ${dangDi(d)} đang đi đường.`);
    return { ...d, nhan: so(d.nhan) + sl };
  });
  const xong = dong.every((d) => dangDi(d) === 0);
  return { ...phieu, trangThai: xong ? 'dong' : 'da_xuat', dong };
}

/** Trả toàn bộ phần còn đi đường về nơi xuất, rồi đóng phiếu. */
export function tra(phieu) {
  if (phieu.trangThai !== 'da_xuat') throw new LoiNghiepVu('SAI_TRANG_THAI', `Phiếu ${phieu.so} chưa xuất hoặc đã đóng, không trả được.`);
  if (phieu.dong.every((d) => dangDi(d) === 0)) throw new LoiNghiepVu('KHONG_CON_DI_DUONG', `Phiếu ${phieu.so} không còn hàng đi đường.`);
  return { ...phieu, trangThai: 'dong', dong: phieu.dong.map((d) => ({ ...d, tra: so(d.tra) + dangDi(d) })) };
}

/**
 * Chứng từ `transfer` (hợp đồng lõi, mỗi đầu một chứng từ) cho một bước. `dongSl` = [{ dong, sl }] — chỉ dòng có số > 0.
 * `buoc`: 'xuat' | 'nhan' | 'tra'; `lan` = số thứ tự của bước cùng loại trên phiếu (docKey ổn định ⇒ gửi lại không ghi trùng ở kế toán).
 */
export function chungTu(phieu, buoc, dongSl, { ngay, lan = 1 } = {}) {
  const leg = buoc === 'xuat' ? 'out' : 'in';
  const noi = buoc === 'nhan' ? phieu.denChiNhanh : phieu.tuChiNhanh;
  const lines = dongSl.filter((x) => so(x.sl) > 0).map(({ dong: d, sl }) => ({
    lineKey: d.lineKey, sku: d.sku, name: d.ten ?? '', unit: d.dvt ?? '', qty: so(sl),
    ...(d.lotNo ? { lotNo: d.lotNo } : {}), ...(d.expDate ? { expDate: d.expDate } : {}),
  }));
  return {
    docType: 'transfer',
    docKey: `dieu-chuyen:${phieu.so}:${buoc}:${lan}`,
    branchCode: noi,
    docNo: `${phieu.so}-${buoc.toUpperCase()}${lan > 1 ? `-${lan}` : ''}`,
    docDate: ngay,
    leg,
    ...(leg === 'out' ? { toBranchCode: phieu.denChiNhanh, status: 'shipped' } : { fromBranchCode: buoc === 'nhan' ? phieu.tuChiNhanh : phieu.denChiNhanh, status: 'received' }),
    description: buoc === 'tra' ? `Trả hàng đi đường của phiếu ${phieu.so} về ${phieu.tuChiNhanh}` : `Điều chuyển ${phieu.so}: ${buoc === 'xuat' ? 'xuất' : 'nhận'}`,
    sourceSystem: 'dieu-chuyen',
    sourceRef: { type: 'stock_transfer', id: phieu.so },
    lines,
    totals: { total: 0 }, // số lượng; giá trị do Open-Kế toán định giá (giá vốn) — BUSINESS-SPEC §6
  };
}
