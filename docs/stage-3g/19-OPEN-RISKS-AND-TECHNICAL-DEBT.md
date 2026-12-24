# 19 — Open Risks & Technical Debt Register

| ID | Category | Description | Mitigation / Next Action |
|---|---|---|---|
| DEBT-001 | Legal | Algerian legal counsel review & ANPDP filings not completed. | Engage specialist before any real patient data. |
| DEBT-002 | Infra | Staging & production hosting providers not yet provisioned. | Evaluate local sovereign Algeria vs authorized EU hosting. |
| DEBT-003 | DR | Live isolated restore drill has not been executed yet. | Run `scripts/restore-drill.sh` on a clean PG 16 instance. |
| DEBT-004 | Perf | Load & concurrency tests not executed yet. | Run staging load suite and record actual p95/p99 metrics. |
| DEBT-005 | Security | Rate limiter is in-memory; needs Redis (`REDIS_URL`) for multi-instance prod. | Provision Redis before horizontal scaling. |
| DEBT-006 | Security | Upload malware scanning (ClamAV/provider) not integrated. | Add scan step before storing real clinical attachments. |
| DEBT-007 | Product | Meta WhatsApp/Instagram/Messenger & PDF invoice export remain simulated/pending. | Wire only after legal/API verification. |
| DEBT-008 | Supply chain | GitHub Actions pinned to major tags (`@v4`); pin to commit SHAs after first CI run. | Update workflow pins post-run. |
| DEBT-009 | Security | Codespaces `Private` tunnel cookie returns `401` on mobile browser; unrelated to prod. | Test browser UI on desktop or staging HTTPS domain. |
