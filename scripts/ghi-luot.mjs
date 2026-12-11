// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-11 10:39 PM Johnny Chu - Chu Hoàng Anh] BAS-05 — chạy bộ thử và ghi một lượt bizcity_verification_run@1 vào evidence/runs/ (không có bộ ghi chung trong kit ⇒ ứng viên CLL).
//   TEST_DATABASE_URL=… node scripts/ghi-luot.mjs        # thoát bằng mã của node --test
import { spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import os from 'node:os';

const git = (...a) => spawnSync('git', a, { encoding: 'utf8' }).stdout.trim();
const bam = (files) => 'sha256:' + createHash('sha256').update(files.map((f) => readFileSync(f)).reduce((a, b) => Buffer.concat([a, b]), Buffer.alloc(0))).digest('hex');
const tests = readdirSync('test').filter((f) => f.endsWith('.test.mjs')).sort().map((f) => 'test/' + f);

const bd = new Date();
const runId = bd.toISOString().replace(/[-:]/g, '').replace('.', '') + '-' + randomBytes(8).toString('hex');
const t0 = performance.now();
const r = spawnSync(process.execPath, ['--test', ...tests], { encoding: 'utf8', env: process.env });
const ms = Math.round(performance.now() - t0);
const out = r.stdout + r.stderr;
process.stdout.write(out);
const dem = (k) => Number((out.match(new RegExp('^ℹ ' + k + ' (\\d+)', 'm')) ?? [])[1] ?? NaN);
const counts = { level: 'case', total: dem('tests'), passed: dem('pass'), failed: dem('fail'), skipped: dem('skipped'), todo: dem('todo'), cancelled: dem('cancelled') };
const coDb = Boolean(process.env.TEST_DATABASE_URL);
const ok = r.status === 0 && counts.failed === 0 && counts.skipped === 0 && coDb;
const ver = JSON.parse(readFileSync('node_modules/@bizcity/server/package.json', 'utf8')).version;

const luot = {
  schema: 'bizcity_verification_run@1', run_id: runId, repo: 'opensilk-pilot-dieu-chuyen', app_id: 'opensilk-pilot-dieu-chuyen',
  scope: { mode: 'full', name: 'acceptance', checks: tests, filter: null },
  kind: 'acceptance', runner: 'node:test', runner_version: process.version,
  source: { commit: git('rev-parse', 'HEAD'), dirty: git('status', '--porcelain', '--', '.', ':!evidence') !== '', source_digest: null,
    lock_digest: bam(['pnpm-lock.yaml']), artifact_digest: null, core_version: ver, app_version: null },
  recipe: { command: ['node', '--test', ...tests], config_digest: bam(['package.json']), test_digest: bam(tests), fixture_digest: null, missing: ['source_digest'] },
  environment: { type: 'local', os: process.platform, arch: process.arch, runtime: 'node ' + process.versions.node,
    db_engine: coDb ? 'postgres' : null, db_version: null, profile: null, machine_class: null, workload: null },
  started_at: bd.toISOString(), finished_at: new Date(bd.getTime() + ms).toISOString(), duration_ms: ms,
  status: ok ? 'PASS' : 'FAIL', exit_code: r.status,
  reason: ok ? null : { code: coDb ? 'TEST_FAILED' : 'NO_TEST_DB', message: coDb ? 'có ca hỏng hoặc bỏ qua' : 'thiếu TEST_DATABASE_URL — ca CSDL bị bỏ qua' },
  counts, metrics: [], artifacts: [], relations: { parent_run_id: null, retry_of: null, comparison_run_id: null, supersedes: null, failure_refs: [], capability_refs: [] },
  provenance: { type: 'machine', tool: 'scripts/ghi-luot.mjs', tool_version: "1", ci_run_ref: null },
};
mkdirSync('evidence/runs', { recursive: true });
writeFileSync('evidence/runs/' + runId + '.json', JSON.stringify(luot, null, 2) + '\n');
console.log('\nrun_id ' + runId + ' ' + luot.status);
process.exit(r.status ?? 1);
