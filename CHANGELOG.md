# Changelog

## Unreleased

- Skeleton from open-silk `templates/tarball-app`, core `0.8.0-beta.20` (`@bizcity/server`, `@bizcity/module-sdk`, peers `fastify`, `kysely`, `pg`, `zod`): migrate, install and start run on an empty database.
- Business App Starter docs installed with `opensilk-erp-kit` (`opensilk.mjs starter --need inventory,accounting-integration`).
- Transfer module `dieu-chuyen` on the Runner: create / ship / receive (several times) / return, transfer documents queued for accounting (`@bizcity/contracts` transferDocumentSchema), idempotency required, tenant RLS. Acceptance run `20261211T154035615Z-0c31d447216c51dd` PASS 6/6; smoke READY with `APP_RUNTIME_ROLE` + `DB_SET_ROLE`.
- Three capability-learning observations (`docs/learning/obs-0001…0003`).
