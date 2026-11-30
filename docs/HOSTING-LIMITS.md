# Hosting budget: HelioHost Tommy (binding for api, web, admin)

Sources: HelioNet forum staff replies and the HelioHost wiki FAQ, searched 2026-11-30. NOT official guarantees. The owner must confirm in the HelioHost dashboard. Change the numbers here and in the settings, never in scattered code.

| Resource | Limit (assumed) | WEX budget (hard cap in code) | Enforcement |
|---|---|---|---|
| Email | 50/day, 10/hour; over limit = throttled to 1/hour; forwards and mail to self count | 40/day, 8/hour total; OTP reserve 20/day and 4/hour | MailService quota counter (task 1.9); non-OTP mail skipped, never retried past quota |
| Disk | about 1000 MB per account | 800 MB total managed (uploads + writable logs/cache/mail logs + sqlite/db export) | storage meter; refuse uploads above 90%; warn at 80% (task 1.8/1.9) |
| CPU | 10,000 per day quota (unit unclear, unverified); suspension if exceeded | keep every request cheap | see rules below |
| Memory | wiki states a memory cap (value unclear) | peak PHP memory under 128 MB per request | image cap 24 MP, decode once, chunked jobs |
| Cron | possibly 2 cPanel cron jobs per 24h (unverified) | ONE external pinger to /internal/cron every 5 to 15 min does all jobs | single cron entrypoint, each task time-boxed |
| Outbound SMTP | blocked per earlier finding, use sendmail | sendmail only | MAIL_DRIVER sendmail in production |

## Rules for every task (agents must follow)
1. No new background process, queue worker, daemon or websocket. Everything runs inside the single cron tick or a normal request.
2. Each cron tick has a wall-time budget (default 20 s) and per-task batch caps; a task stops and resumes next tick.
3. Fan-out is capped: push batches, alert sweeps, reindex (40 products inline max), image variants (backfill 10 per tick), mail flush (only up to the remaining quota).
4. Disk growth must have retention: mail logs 7 days, cache purge hourly, logs 14 days, outbox 30 days, orphan uploads sweep, media library soft-delete purged after 30 days, WebP variants only (no extra formats), max 3 widths (480/960/1600) plus one card crop per image.
5. Expensive public endpoints (facets, search, suggestions, compare) are cached (ETag + short server cache) and throttled; no unbounded LIKE scans on lists above the page cap.
6. Admin status page shows: email used today/limit, disk used/limit, last cron tick and duration, queue depth. Warn at 80%, block the growing action at 90%.
7. Any new feature that sends email, stores files or schedules work states its cost against this table in its PR/commit message.
