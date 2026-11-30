# Owner input needed

Placeholders for business facts. UI that depends on these stays hidden behind a settings flag until filled.

- [ ] Legal entity name, address, contact email, phone (policies)
- [ ] Return/refund window (days)
- [ ] Data retention for anonymized order records (days). Setting `order_retention_days`, code default 365 is a PLACEHOLDER (30-3650 allowed); after it, anonymised orders keep totals only. Confirm the legal minimum
- [ ] Account deletion grace period. Setting `account_deletion_grace_days`, default 14 (1-90 allowed); confirm
- [ ] Bank account details, delivery areas and fees, store hours, WhatsApp number
- [ ] Reviewer account credentials for Play review (enable only during review)
- [ ] Hosting email quota: assumed HelioHost Tommy 50/day, 10/hour (forum-sourced, unverified). Confirm in your HelioHost dashboard or request a raise on HelioNet Escalated Requests; then set email_daily_limit/email_hourly_limit.
- [ ] Hosting cron: confirm how many cron jobs you can run; the API has an external-pinger endpoint /internal/cron as fallback.
- [ ] Hosting storage: ~1000 MB assumed; media library will show a usage meter.
- [ ] Resend: create account, verify your sending domain, create API key; put RESEND_API_KEY, MAIL_FROM (address on the verified domain) in production .env.
- [ ] Create the mailbox or alias unsubscribe@<your domain> (the email footer tells customers to write there).
