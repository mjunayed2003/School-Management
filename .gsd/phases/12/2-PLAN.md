# Phase 12: Deployment & DevOps — Plan 2: Nginx, Wildcard SSL & Backup Automation

## 1. Goal

Configure production reverse proxy routing for multi-tenant wildcards (`*.yoursaas.com`), Let's Encrypt Certbot SSL renewal automation, Cloudflare DNS configuration guidelines, and automated off-site PostgreSQL backups to Cloudflare R2 / AWS S3 with encryption and 30-day retention.

## 2. Deliverables

1. `docker/nginx/nginx.conf`: High-performance Nginx configuration with gzip compression, security headers (HSTS, CSP, X-Frame-Options), WebSocket proxying for live GPS, and wildcard subdomain routing.
2. `scripts/backup-db.sh`: Automated shell script dumping PostgreSQL with `pg_dump`, gzip compressing, encrypting with GPG, uploading to S3/R2 via `awscli` / `rclone`, and pruning backups older than 30 days.
3. `docker/certbot/init-ssl.sh`: Certbot automated issuance for `yoursaas.com` and `*.yoursaas.com` using Cloudflare DNS-01 challenge.

## 3. Verification Criteria

- Nginx configuration syntax valid.
- Backup script includes exit-on-error, error traps, and retention cleanup.
