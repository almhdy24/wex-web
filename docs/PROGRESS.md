# WEX release-v1 progress (hub for web, api, app; branch feat/release-v1 in all three repos)

Resume: read this file, continue from the first unchecked item. Append what was done and what is next after every step.
Reality notes: web+admin = Vite/React (not Next); API = CodeIgniter 4 (~/projects/wex-api); app = Flutter (~/projects/wex-app). Builds/UI proof = CI only.

- [x] Setup: branches feat/release-v1 in 3 repos; 14 agents in .claude/agents; COPY-GUIDE + glossary copied from wex-app/docs
- [x] Phase 0 recon (done): API-INVENTORY.md, DATA-MAP.md, OWNER-INPUT.md, legacy-report.json, reviews/phase0-admin-error.md
- [ ] Phase 1 API (1.1 error contract, 1.2 spec engine v2, 1.3 catalog, 1.4 store features, 1.5 deletion, 1.6 perf/safety, 1.7 docs/tests)
- [ ] Phase 2 Web store
- [ ] Phase 3 Admin
- [ ] Phase 4 Flutter app
- [ ] Phase 5 Release and policies
- [ ] Phase 6 Final verification (verify_all.sh, meta-verification, QA-RELEASE.md, versions, CI green)

## Log
- Setup done. Next: Phase 0 recon agents.
- Legacy baseline done (docs/legacy-report.json, 16 findings): old teal/indigo = 0; remaining royal blue #0B3FBF #061A55 #EAF3FF #D5E2F7 #4B5B85 in vite.config.js manifest (overrides Navy manifest), offline.html, maintenance.html, token names royal/vivid (173 refs), admin Tailwind blues, scripts; runtime SW caches unversioned. Pending: API-INVENTORY/DATA-MAP agent, admin-error agent.
- Admin-error root cause done (docs/reviews/phase0-admin-error.md): masked 500 in ApiExceptionHandler (no request_id); likely prod DB behind migrations (2026-11-28 columns), unconfirmed; connection spec is single-choice (schema gap); isVisible array->string latent 500; toast z-index 600 covers save bar (350). Fix in Ph1/Ph3. Pending: API-INVENTORY/DATA-MAP agent.
- Phase 0 complete. API-INVENTORY.md (175 routes) + DATA-MAP.md (26 items). Gaps: app has no deletion call (DELETE /me web-only); DELETE /me leaves order address/phone, receipts, push tokens, notifications, refresh_tokens, otp/email_outbox, audit; no purge job; OTP in email subject + plaintext in log mail driver; no analytics/crash SDK; manifest only INTERNET+POST_NOTIFICATIONS. NEXT: Phase 1.1 error contract (api-engineer), characterization tests first.
- Phase 1.1 built in wex-api (5 commits, unpushed): ErrorCode enum, ErrorBody/ErrorResponder, RequestIdFilter, SchemaDrift (SCHEMA_OUTDATED), SpecSchema.isVisible hardened; legacy keys kept. Review round 1 running (api-reviewer). NEXT: fix high/medium -> save docs/reviews/phase1-1.json -> 1.2 spec engine v2. Prod DB still needs 'php spark migrate --all' (owner action).
- Phase 1.1 review: r1 (16 findings) fixed in a32e072; r2 left R2-01/R2-03 medium + 4 low -> final round 3 running.
- [x] Phase 1.1 DONE (3 review rounds; wex-api commits unpushed, push at end of Phase 1). Single error path ApiExceptionHandler::render; RuntimeEnv::override test hook. Clients: web/app need adopt error.code/fields/request_id (Ph2/3/4). NEXT: 1.2 spec schema engine v2 (product_types, spec_fields, spec_options; multiselect; admin inline option add; keep normalizer).
- Phase 1.2 built (wex-api a99a3b6,bf96f85,e6eca3f,465fe09 unpushed): product_types/spec_fields/spec_options, 97 fields seeded, GET /spec-schema, admin CRUD+inline option, private fields hidden, legacy fallback. Note: agent migrated+rolled back LOCAL dev sqlite (gitignored) - dev only. Deferred: cost field, gallery-order endpoint, status in admin list, catalog filter by spec (-> 1.3). Review r1 running.
- Phase 1.2 review r1 (16) fixed in 159de8a,d1da3fa,4b48c5a (unpushed); added migration ...000004 type_scope unique + sku unique. Known: no FKs; legacy accessories w/o subcategory+connection get unknown-field error unless draft. Round 2 re-check running. NEXT: 1.3 catalog API (facets, cursor pagination, Arabic search normalization, suggestions, compare, image variants, ETag).
- [x] Phase 1.2 DONE (3 rounds; final commit 2c97833, unpushed). Open: order-response leak test not built (cart quote + recent purchases covered); no FKs. NEXT: 1.3 catalog API.
- Phase 1.3 catalog built in wex-api (unpushed): GET /products (cursor: cursor/limit<=50, spec[key]=, sort newest|price_asc|price_desc|featured; page/per_page still works), /products/facets, /products/compare?ids=, /products/{slug}/related, /search/suggestions?q=; spec_index + search_text backfill (migrations 2026-12-01-000001..3; spark catalog:reindex, images:variants); WebP variants + focal card; weak ETag/Cache-Control. Tests CatalogApiTest, ArabicNormalizationTest, ImageVariantsTest. Owner: run migrate + catalog:reindex + images:variants on prod. NEXT: 1.4 store features.
- Phase 1.3 built+round1 fixed (wex-api 2b12d93..0f6b975+65f9218, unpushed): cursor pagination, /products/facets, /products/compare, related, /search/suggestions, spec_index, image variants (spark images:variants), ETag. Prod: migrate --all; catalog:reindex; images:variants. Search no longer matches description. Pre-existing failing test InternalEndpointsTest::testOrdersStayClosedUntilSetupComplete. DEVIATION: round-2 re-check of 1.3 folded into a combined api+security review of 1.3-1.6 at end of Phase 1. NEXT: 1.4 store features.
