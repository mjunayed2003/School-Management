# SchoolOS — Production Deployment & DevOps Runbook

This document describes how to deploy and operate **SchoolOS**, the complete multi-tenant SaaS School Management System for Bangladesh, onto a production Linux VPS (e.g. Hetzner, DigitalOcean, AWS EC2, or Linode).

---

## 1. System Requirements

- **Operating System:** Ubuntu 22.04 LTS or 24.04 LTS
- **Compute:** Minimum 2 vCPU, 4GB RAM (8GB recommended for production with Redis & BullMQ)
- **Disk:** 40GB+ NVMe SSD
- **Network:** Static Public IPv4 with Cloudflare DNS

---

## 2. Cloudflare DNS & Wildcard Setup

To enable automatic multi-tenant subdomain resolution (`ideal.schoolos.app`, `viqarunnisa.schoolos.app`):

1. **A Record (Apex):**
   - **Type:** `A`
   - **Name:** `@` (or `schoolos.app`)
   - **IPv4 address:** `YOUR_SERVER_IP`
   - **Proxy status:** Proxied (Orange cloud) or DNS-only (Grey cloud)

2. **A Record (Wildcard Subdomains):**
   - **Type:** `A`
   - **Name:** `*`
   - **IPv4 address:** `YOUR_SERVER_IP`
   - **Proxy status:** Proxied (Orange cloud)

---

## 3. VPS Initial Setup

```bash
# 1. Update system packages
sudo apt update && sudo apt upgrade -y

# 2. Install Docker & Docker Compose
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
sudo usermod -aG docker $USER

# 3. Clone Repository
git clone https://github.com/your-org/School_Management_System.git /var/www/schoolos
cd /var/www/schoolos
```

---

## 4. Production Environment Configuration

Create `.env` in the root directory:

```bash
# Database
POSTGRES_USER=schoolos_admin
POSTGRES_PASSWORD=YOUR_STRONG_DATABASE_PASSWORD_2026
POSTGRES_DB=schoolos_production

# Redis
REDIS_PASSWORD=YOUR_STRONG_REDIS_PASSWORD_2026

# JWT Authentication
JWT_SECRET=super_secret_jwt_access_key_schoolos_bangladesh_2026
JWT_REFRESH_SECRET=super_secret_jwt_refresh_key_schoolos_bangladesh_2026

# Google Gemini API
GEMINI_API_KEY=AIzaSy...YOUR_GEMINI_KEY

# Cloud Backups
S3_BACKUP_BUCKET=s3://schoolos-db-backups
AWS_ACCESS_KEY_ID=YOUR_R2_ACCESS_KEY
AWS_SECRET_ACCESS_KEY=YOUR_R2_SECRET_KEY
```

---

## 5. Wildcard SSL Certificate (Let's Encrypt / Certbot)

For wildcard domains (`*.schoolos.app`), run Certbot with the Cloudflare DNS plugin:

```bash
sudo apt install -y certbot python3-certbot-dns-cloudflare

# Create Cloudflare credentials file:
cat <<EOF > ~/.secrets/cloudflare.ini
dns_cloudflare_api_token = YOUR_CLOUDFLARE_API_TOKEN
EOF
chmod 600 ~/.secrets/cloudflare.ini

# Issue certificate:
sudo certbot certonly \
  --dns-cloudflare \
  --dns-cloudflare-credentials ~/.secrets/cloudflare.ini \
  -d schoolos.app \
  -d *.schoolos.app \
  --agree-tos \
  -m admin@schoolos.app \
  --non-interactive
```

---

## 6. Starting the Stack

```bash
# Build and run containers in detached mode:
docker compose up -d --build

# Verify all services are healthy:
docker compose ps
```

---

## 7. Daily Database Backup Automation

Install a daily cron job at 3:00 AM BDT:

```bash
chmod +x scripts/backup-db.sh
(crontab -l 2>/dev/null; echo "0 3 * * * /var/www/schoolos/scripts/backup-db.sh >> /var/log/schoolos_backup.log 2>&1") | crontab -
```

---

## 8. Continuous Updates

To deploy code updates seamlessly with zero downtime:

```bash
chmod +x scripts/deploy.sh
./scripts/deploy.sh
```
