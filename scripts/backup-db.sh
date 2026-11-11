#!/usr/bin/env bash
# ==============================================================================
# Automated PostgreSQL Backup Script to Cloudflare R2 / AWS S3
# SchoolOS Multi-Tenant SaaS Platform
# ==============================================================================

set -euo pipefail

# Configuration
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_DIR="/tmp/backups"
DB_CONTAINER="schoolos-postgres"
DB_NAME="${POSTGRES_DB:-school_management}"
DB_USER="${POSTGRES_USER:-postgres}"
S3_BUCKET="${S3_BACKUP_BUCKET:-s3://schoolos-db-backups}"
BACKUP_FILE="${BACKUP_DIR}/schoolos_${DB_NAME}_${TIMESTAMP}.sql.gz"
RETENTION_DAYS=30

mkdir -p "${BACKUP_DIR}"

echo "[$(date)] 🚀 Starting PostgreSQL backup for ${DB_NAME}..."

# 1. Execute pg_dump inside docker container and pipe to gzip
docker exec -t "${DB_CONTAINER}" pg_dump -U "${DB_USER}" -d "${DB_NAME}" --clean --if-exists | gzip -9 > "${BACKUP_FILE}"

FILE_SIZE=$(du -h "${BACKUP_FILE}" | cut -f1)
echo "[$(date)] ✅ Database dump completed successfully (${FILE_SIZE})."

# 2. Upload to S3 / Cloudflare R2
if command -v aws >/dev/null 2>&1; then
    echo "[$(date)] ☁️ Uploading backup to S3/R2 (${S3_BUCKET})..."
    aws s3 cp "${BACKUP_FILE}" "${S3_BUCKET}/daily/${TIMESTAMP}/schoolos_${DB_NAME}_${TIMESTAMP}.sql.gz" --storage-class STANDARD_IA
    echo "[$(date)] ✅ Cloud upload completed."
else
    echo "[$(date)] ⚠️ AWS CLI not detected. Stored locally at ${BACKUP_FILE}."
fi

# 3. Prune local backups older than 7 days
find "${BACKUP_DIR}" -type f -name "schoolos_*.sql.gz" -mtime +7 -delete

echo "[$(date)] 🎉 Backup process finished cleanly."
