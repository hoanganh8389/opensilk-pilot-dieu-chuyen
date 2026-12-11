-- [2026-12-11 10:19 PM Johnny Chu - Chu Hoàng Anh] BAS-05 — bảng của module dieu-chuyen (schema mod_dieu_chuyen; lõi từ chối tệp nếu bảng thiếu tenant_id + RLS + FORCE + chính sách).
-- Module không giữ tồn kho: Open-Kế toán là chủ. Ở đây chỉ có phiếu (quy trình + số đi đường) và hàng đợi chứng từ gửi kế toán.
CREATE TABLE IF NOT EXISTS phieu (
  tenant_id     bigint NOT NULL,
  so            text NOT NULL CHECK (so ~ '^[A-Z0-9-]{3,40}$'),
  tu_chi_nhanh  text NOT NULL CHECK (length(tu_chi_nhanh) BETWEEN 1 AND 32),
  den_chi_nhanh text NOT NULL CHECK (length(den_chi_nhanh) BETWEEN 1 AND 32 AND den_chi_nhanh <> tu_chi_nhanh),
  trang_thai    text NOT NULL CHECK (trang_thai IN ('nhap', 'da_xuat', 'dong')),
  ngay          date NOT NULL,
  dong          jsonb NOT NULL,
  lan_nhan      integer NOT NULL DEFAULT 0,
  created_by    text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, so)
);
ALTER TABLE phieu ENABLE ROW LEVEL SECURITY;
ALTER TABLE phieu FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON phieu;
CREATE POLICY tenant_isolation ON phieu USING (public.bizcity_tenant_visible(tenant_id)) WITH CHECK (public.bizcity_tenant_visible(tenant_id));
COMMENT ON TABLE phieu IS 'dieu-chuyen: phiếu điều chuyển hàng giữa hai chi nhánh; dong = [{lineKey, sku, ten, dvt, sl, lotNo, expDate, xuat, nhan, tra}].';

CREATE TABLE IF NOT EXISTS chung_tu (
  tenant_id  bigint NOT NULL,
  doc_key    text NOT NULL,
  phieu_so   text NOT NULL,
  buoc       text NOT NULL CHECK (buoc IN ('xuat', 'nhan', 'tra')),
  doc        jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, doc_key)
);
ALTER TABLE chung_tu ENABLE ROW LEVEL SECURITY;
ALTER TABLE chung_tu FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON chung_tu;
CREATE POLICY tenant_isolation ON chung_tu USING (public.bizcity_tenant_visible(tenant_id)) WITH CHECK (public.bizcity_tenant_visible(tenant_id));
COMMENT ON TABLE chung_tu IS 'dieu-chuyen: hàng đợi chứng từ transfer gửi Open-Kế toán (chỉ thêm; docKey ổn định ⇒ gửi lại không ghi trùng).';
