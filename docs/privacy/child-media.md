# Child Media Privacy & Data Protection Policy (KG & Early Years)

## 1. Principle & Legal Context

The protection of minor children's images and videos in early childhood education (Kindergarten / Nursery / Daycare) is subject to strict privacy controls. Images of children disclose biometric features, locations, daily routines, and peer relationships. Smart Campus enforces zero-trust media controls to guarantee that no child's media is ever publicly exposed or accessible to unauthorized third parties.

---

## 2. Media Consent Lifecycle

### 2.1 Opt-In Requirement

- Media sharing operates on an **explicit opt-in** basis.
- A student cannot be tagged in or associated with any media item unless their primary guardian has executed an affirmative consent record (`consentGranted: true`) in `kg_media_consents`.
- If no consent record exists, or if `consentGranted: false`, the backend API actively rejects attempts by teachers or administrators to tag the student (`BadRequestException: Student has not consented to media sharing`).

### 2.2 Immediate Revocation

- Guardians can revoke media consent at any time via the Guardian Portal.
- Revocation has immediate effect:
  1. `KgMediaConsent` is updated with `consentGranted: false` and `revokedAt: new Date()`.
  2. The query engine immediately excludes all past and future media tagged with this child from the guardian's media queries.
  3. School administrators and teachers receive notification to purge any standalone photos featuring only that child upon request.

---

## 3. Metadata Sanitization (EXIF & GPS Stripping)

Digital cameras and smartphones embed rich Exchangeable Image File Format (EXIF) metadata inside JPEG and PNG files, including:

- Exact GPS latitude, longitude, and altitude.
- Device make, model, serial number, and firmware version.
- Exact local timestamps.

Before saving any uploaded file to storage:

1. `KgMediaSanitizer.sanitizeImageBuffer()` parses the binary markers.
2. For JPEG images, `APP1` markers (`0xFFE1`), which contain EXIF and Adobe XMP metadata, are completely stripped from the byte stream.
3. For PNG images, chunk types `eXIf`, `tEXt`, `zTXt`, and `iTXt` are stripped.
4. Only sanitized image buffers without GPS or hardware traces are persisted to disk.

---

## 4. Storage & Access Controls

### 4.1 Zero Public URLs

- Smart Campus does not use public cloud buckets (e.g., public S3 buckets or unauthenticated CDN URLs) for student media.
- All media assets are stored in tenant-isolated, encrypted private storage:
  `storage/tenants/{tenantId}/kg/media/{randomUUID}.{ext}`

### 4.2 HMAC-SHA256 Signed URLs with Short TTL

- Media access requires an HMAC-SHA256 signed URL token.
- Token format:
  `mediaId.expiresTimestamp.signature`
- Signature:
  `HMAC-SHA256(tenantId + ":" + mediaId + ":" + expires, MEDIA_SIGNING_SECRET)`
- Verification uses constant-time string comparison (`crypto.timingSafeEqual`) to prevent timing side-channel attacks.
- Signed URLs have a strict maximum TTL of **15 minutes (900 seconds)**. Once expired, the URL cannot be reloaded without re-authenticating and re-requesting from the API.

### 4.3 Anti-Enumeration & Random Filenames

- Original file names (which may contain student names or timestamps) are discarded.
- Files are saved using cryptographically random UUIDs (`crypto.randomUUID()`).
- Direct file path traversal is prevented by strictly disallowing directory separators (`/`, `\`, `..`).

---

## 5. Audit Logging of Media Views

Every read access to student media is recorded in `kg_media_access_logs`:

- `tenant_id`: Isolation boundary
- `media_id`: Specific photo or video accessed
- `viewer_user_id`: Authenticated user who requested the view
- `viewer_role`: Role of the viewer (`GUARDIAN`, `TEACHER`, `ADMIN`)
- `ip_address`: Network IP address of the viewer
- `created_at`: UTC timestamp of the access event

This audit trail enables school leadership and data protection officers to identify any anomalous access patterns.

---

## 6. Right to be Forgotten (Deletion Lifecycle)

When a media item is deleted by an authorized staff member or upon guardian request:

1. Database record `kg_media_items` is deleted inside a transaction.
2. Cascading deletes purge all associated `kg_media_tags` and `kg_media_access_logs`.
3. The underlying sanitized file in storage is permanently unlinked.
4. If thumbnails or derivative sizes were generated, they are purged simultaneously.

---

## 7. Antivirus / Malware Scanning Hook

All uploads are routed through `KgMediaSanitizer.scanForMalware(buffer)`:

- Validates file header magic bytes (`FF D8 FF` for JPEG, `89 50 4E 47 0D 0A 1A 0A` for PNG, `00 00 00 ... ftyp` for MP4).
- Scans for embedded script signatures or shell payloads.
- Connects to an external ICAP / ClamAV daemon if configured via `CLAMAV_URL`.
- Files failing security scans are rejected with `BadRequestException` and quarantined.
