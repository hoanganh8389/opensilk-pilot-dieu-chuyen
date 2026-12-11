// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-11 10:19 PM Johnny Chu - Chu Hoàng Anh] BAS-05 — module dieu-chuyen: action trên Runner, chỉ import @bizcity/module-sdk (REUSE defineModule / defineAction / branchOf / idempotency của lõi).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineModule, defineAction, Errors, sql, z } from '@bizcity/module-sdk';
import { xuat, nhan, tra, chungTu, dangDi, LoiNghiepVu } from './nghiep-vu.mjs';

const manifest = JSON.parse(readFileSync(new URL('./bizcity.module.json', import.meta.url), 'utf8'));
const ngay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày dạng YYYY-MM-DD');
const soPhieu = z.string().trim().regex(/^[A-Z0-9-]{3,40}$/, 'Số phiếu: chữ in hoa, số, gạch nối');
const any = z.any();
const T = 'mod_dieu_chuyen';

const toApp = (r) => ({ so: r.so, tuChiNhanh: r.tu_chi_nhanh, denChiNhanh: r.den_chi_nhanh, trangThai: r.trang_thai, ngay: String(r.ngay).slice(0, 10), dong: r.dong, lanNhan: r.lan_nhan });
const xem = (p) => ({ ...p, dong: p.dong.map((d) => ({ ...d, dangDi: d.xuat === undefined ? 0 : dangDi(d) })) });

/** Đọc phiếu (khoá dòng khi ghi). Không có ⇒ NOT_FOUND. */
async function docPhieu(tx, tenantId, so, khoa) {
  const r = await sql`SELECT * FROM ${sql.table(`${T}.phieu`)} WHERE tenant_id = ${tenantId} AND so = ${so} ${khoa ? sql`FOR UPDATE` : sql``}`.execute(tx);
  if (!r.rows[0]) throw Errors.notFound(`Không có phiếu điều chuyển ${so}`);
  return toApp(r.rows[0]);
}

// [2026-12-12 12:03 AM Johnny Chu - Chu Hoàng Anh] BAS-05 — LCQ max-params: chứng từ của bước đi cùng một đối tượng { doc, buoc }
async function luu(tx, tenantId, p, { doc, buoc }) {
  await sql`UPDATE ${sql.table(`${T}.phieu`)} SET trang_thai = ${p.trangThai}, dong = ${JSON.stringify(p.dong)}::jsonb, lan_nhan = ${p.lanNhan}, updated_at = now()
            WHERE tenant_id = ${tenantId} AND so = ${p.so}`.execute(tx);
  if (doc) await sql`INSERT INTO ${sql.table(`${T}.chung_tu`)} (tenant_id, doc_key, phieu_so, buoc, doc) VALUES (${tenantId}, ${doc.docKey}, ${p.so}, ${buoc}, ${JSON.stringify(doc)}::jsonb)`.execute(tx);
}

/** Lỗi nghiệp vụ ⇒ lỗi kiểm dữ liệu của lõi (400, mã ổn định trong details). */
const bao = (fn) => async (ctx, input) => {
  try { return await fn(ctx, input); } catch (e) {
    if (e instanceof LoiNghiepVu) throw Errors.validation(e.message, { code: e.code });
    throw e;
  }
};

/** Phạm vi chi nhánh do lõi kiểm (`branchOf`): lập / xuất / trả thuộc nơi xuất; nhận thuộc nơi nhận. */
const chiNhanhCua = (vai) => async (ctx, input) => {
  if (input.tuChiNhanh) return input.tuChiNhanh;
  const p = await ctx.data.module((tx) => docPhieu(tx, ctx.tenant.id, input.so, false));
  return vai === 'nhan' ? p.denChiNhanh : p.tuChiNhanh;
};

const dongInput = z.object({
  lineKey: z.string().trim().min(1).max(64), sku: z.string().trim().min(1).max(64), ten: z.string().trim().max(500).optional(), dvt: z.string().trim().max(32).optional(),
  sl: z.number().positive(), lotNo: z.string().trim().max(64).optional(), expDate: ngay.optional(),
});

const create = defineAction({
  id: 'dieu-chuyen.phieu.create', title: 'Lập phiếu điều chuyển', permission: 'documents:write', effect: 'write', sideEffects: ['documents'], idempotency: 'required',
  input: z.object({ so: soPhieu, tuChiNhanh: z.string().trim().min(1).max(32), denChiNhanh: z.string().trim().min(1).max(32), ngay, dong: z.array(dongInput).min(1).max(500) }),
  output: any, expose: { http: { method: 'POST', path: '/api/v1/m/dieu-chuyen/phieu', status: 201 } },
  branchOf: chiNhanhCua('xuat'),
  handler: bao(async (ctx, i) => {
    if (i.tuChiNhanh === i.denChiNhanh) throw new LoiNghiepVu('CUNG_CHI_NHANH', 'Nơi xuất và nơi nhận phải khác nhau.');
    if (new Set(i.dong.map((d) => d.lineKey)).size !== i.dong.length) throw new LoiNghiepVu('TRUNG_DONG', 'Mỗi dòng một lineKey.');
    return ctx.data.module(async (tx) => {
      const co = await sql`SELECT 1 FROM ${sql.table(`${T}.phieu`)} WHERE tenant_id = ${ctx.tenant.id} AND so = ${i.so}`.execute(tx);
      if (co.rows.length) throw Errors.conflict(`Phiếu ${i.so} đã có`);
      await sql`INSERT INTO ${sql.table(`${T}.phieu`)} (tenant_id, so, tu_chi_nhanh, den_chi_nhanh, trang_thai, ngay, dong, created_by)
                VALUES (${ctx.tenant.id}, ${i.so}, ${i.tuChiNhanh}, ${i.denChiNhanh}, 'nhap', ${i.ngay}, ${JSON.stringify(i.dong)}::jsonb, ${ctx.actor.id})`.execute(tx);
      return xem(await docPhieu(tx, ctx.tenant.id, i.so, false));
    });
  }),
});

const ship = defineAction({
  id: 'dieu-chuyen.phieu.ship', title: 'Xuất phiếu điều chuyển', permission: 'documents:write', effect: 'write', sideEffects: ['documents'], idempotency: 'required',
  input: z.object({ so: soPhieu, ngay }), output: any, expose: { http: { method: 'POST', path: '/api/v1/m/dieu-chuyen/phieu/:so/xuat' } },
  branchOf: chiNhanhCua('xuat'),
  handler: bao(async (ctx, i) => ctx.data.module(async (tx) => {
    const p = xuat(await docPhieu(tx, ctx.tenant.id, i.so, true));
    const doc = chungTu(p, 'xuat', p.dong.map((d) => ({ dong: d, sl: d.xuat })), { ngay: i.ngay });
    await luu(tx, ctx.tenant.id, p, { doc, buoc: 'xuat' });
    return { phieu: xem(p), chungTu: doc };
  })),
});

const receive = defineAction({
  id: 'dieu-chuyen.phieu.receive', title: 'Nhận hàng điều chuyển', permission: 'documents:write', effect: 'write', sideEffects: ['documents'], idempotency: 'required',
  input: z.object({ so: soPhieu, ngay, dong: z.array(z.object({ lineKey: z.string().trim().min(1).max(64), sl: z.number().nonnegative() })).min(1) }),
  output: any, expose: { http: { method: 'POST', path: '/api/v1/m/dieu-chuyen/phieu/:so/nhan' } },
  branchOf: chiNhanhCua('nhan'),
  handler: bao(async (ctx, i) => ctx.data.module(async (tx) => {
    const truoc = await docPhieu(tx, ctx.tenant.id, i.so, true);
    const p = { ...nhan(truoc, i.dong), lanNhan: truoc.lanNhan + 1 };
    const theo = new Map(i.dong.map((x) => [x.lineKey, x.sl]));
    const doc = chungTu(p, 'nhan', p.dong.map((d) => ({ dong: d, sl: theo.get(d.lineKey) ?? 0 })), { ngay: i.ngay, lan: p.lanNhan });
    await luu(tx, ctx.tenant.id, p, { doc: doc.lines.length ? doc : null, buoc: 'nhan' });
    return { phieu: xem(p), chungTu: doc.lines.length ? doc : null };
  })),
});

const ret = defineAction({
  id: 'dieu-chuyen.phieu.return', title: 'Trả hàng đi đường về nơi xuất', permission: 'documents:write', effect: 'write', sideEffects: ['documents'], idempotency: 'required',
  input: z.object({ so: soPhieu, ngay }), output: any, expose: { http: { method: 'POST', path: '/api/v1/m/dieu-chuyen/phieu/:so/tra' } },
  branchOf: chiNhanhCua('xuat'),
  handler: bao(async (ctx, i) => ctx.data.module(async (tx) => {
    const truoc = await docPhieu(tx, ctx.tenant.id, i.so, true);
    const conDi = new Map(truoc.dong.map((d) => [d.lineKey, d.xuat === undefined ? 0 : dangDi(d)]));
    const p = tra(truoc);
    const doc = chungTu(p, 'tra', p.dong.map((d) => ({ dong: d, sl: conDi.get(d.lineKey) })), { ngay: i.ngay });
    await luu(tx, ctx.tenant.id, p, { doc, buoc: 'tra' });
    return { phieu: xem(p), chungTu: doc };
  })),
});

const get = defineAction({
  id: 'dieu-chuyen.phieu.get', title: 'Xem phiếu điều chuyển', permission: 'documents:read', effect: 'read', idempotency: 'natural',
  input: z.object({ so: soPhieu }), output: any, expose: { http: { method: 'GET', path: '/api/v1/m/dieu-chuyen/phieu/:so' } },
  branchOf: chiNhanhCua('xuat'),
  handler: async (ctx, i) => ctx.data.module(async (tx) => xem(await docPhieu(tx, ctx.tenant.id, i.so, false))),
});

const outbox = defineAction({
  id: 'dieu-chuyen.outbox.list', title: 'Chứng từ chờ gửi kế toán', permission: 'documents:read', effect: 'read', idempotency: 'natural',
  input: z.object({ so: soPhieu }), output: any, expose: { http: { method: 'GET', path: '/api/v1/m/dieu-chuyen/chung-tu' } },
  handler: async (ctx, i) => ctx.data.module(async (tx) => (await sql`SELECT doc FROM ${sql.table(`${T}.chung_tu`)} WHERE tenant_id = ${ctx.tenant.id} AND phieu_so = ${i.so} ORDER BY created_at, doc_key`.execute(tx)).rows.map((r) => r.doc)),
});

export default {
  ...defineModule({ manifest, actions: [create, ship, receive, ret, get, outbox] }),
  dir: fileURLToPath(new URL('.', import.meta.url)),
  migrations: new URL('./migrations/', import.meta.url),
};
