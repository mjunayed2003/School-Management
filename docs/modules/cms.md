# Content Management System (CMS) & Public Site Rendering (`backend/src/modules/cms`)

## 1. Overview & Architecture

The Content Management System (CMS) enables schools, madrasas, colleges, and polytechnics to build and manage modern, public-facing institutional portals with custom branding, localized content in Bangla, English, and Arabic, and SEO optimization.

Because institutional public pages represent the public face of schools while minors' records reside in the same system, **public-private boundary separation and data minimization are core architectural invariants**:

- **Strict Host Verification**: Public content is served **ONLY** on verified subdomains (e.g. `school1.smartcampus.edu.bd`) or verified custom domains (e.g. `school.edu.bd`). Any unverified host or unknown domain is rejected with HTTP 400.
- **DNS TXT Custom Domain Verification**: Before activating a custom domain, the system verifies a DNS TXT record matching a unique cryptographic token (`smartcampus-verify-...`). Unverified domains are never activated.
- **Zero Exposure of Private Data**: Public endpoints execute restricted read queries that strictly filter out unpublished content, drafts, future-scheduled items, and internal announcements. Staff directories expose **ONLY** name, designation, department, and photo—never personal phone numbers, emails, NIDs, or salary information. Student records are never exposed.
- **Rich Text Allowlist Sanitization**: CMS rich text is sanitized through an allowlist sanitizer that completely removes scripts, event handlers (`onload`, `onerror`), `javascript:`/`data:` links, and rogue iframes.
- **Trusted Map Allowlist**: Only embedded iframes from platform-approved map providers (Google Maps and OpenStreetMap) are allowed, and are forced into secure sandbox mode (`sandbox="allow-scripts allow-same-origin"`).
- **Image Security & Size Variants**: Uploaded raster images (PNG, JPEG, WebP) are validated via magic bytes (blocking SVGs and script-bearing vectors), re-encoded with `sharp` to WebP, and processed into three size variants: `thumbnail` (320x240), `medium` (800x600), and `large` (1280x960).
- **Fast Static Caching with Invalidation**: Public queries are cached in memory for sub-millisecond responses. Any change (publish, unpublish, edit, archive) immediately purges the tenant's cache.
- **Approval Workflow & Version History**: Pages follow `DRAFT` &rarr; `PENDING_APPROVAL` &rarr; `PUBLISHED` states with two-person approval governance and an immutable version history snapshot table (`cms_page_versions`).

```
+-----------------------------------------------------------------------------------+
|                        PUBLIC INTERNET VISITORS / SEARCH CRAWLERS                 |
|                                                                                   |
|  +--------------------+       +---------------------------------------------+     |
|  | Institutional      |       | Parent / Student Public Web Browser         |     |
|  | Subdomain / Host   |       | * Reads News, Pages, Notices, Staff Dir     |     |
|  +---------+----------+       | * Views Gallery & Admission Info            |     |
|            |                  | * Clicks "Apply Now" -> /admissions         |     |
|            | HTTPS Request    +----------------------+----------------------+     |
|            | Host: school.edu.bd                     |                            |
|            v                                         v                            |
+-----------------------------------------------------------------------------------+
|                        SMART CAMPUS BACKEND PLATFORM                              |
|                                                                                   |
|  +-----------------------------------------------------------------------------+  |
|  | backend/src/modules/cms                                                     |  |
|  |                                                                             |  |
|  |  * CmsPublicService: Resolves verified host (subdomain / custom domain)    |  |
|  |  * CmsDomainService: DNS TXT verification (smartcampus-verify-...)          |  |
|  |  * CmsCacheService: Fast static caching & tenant-scoped cache purging       |  |
|  |  * HtmlSanitizer: Strips scripts, event handlers, and unauthorized iframes  |  |
|  |  * ImageProcessor: Magic bytes check, sharp WebP re-encode, 3 variants     |  |
|  |  * CmsPageService: Version history snapshots, draft/publish workflow       |  |
|  |  * CmsNewsService: Articles, categorization, view counts, scheduling       |  |
|  |  * CmsMediaService: Photo & video gallery albums                           |  |
|  |  * CmsDirectoryService: Public-only staff directory (no phone/NID/salary)  |  |
|  |  * CmsAdmissionService: Guidelines, eligibility, dates, /admissions link   |  |
|  |  * CmsContactService: Addresses, phone, verified Google/OSM map embed       |  |
|  +-----------------------------------------------------------------------------+  |
|                                                                                   |
|  PostgreSQL (Forced RLS on cms_pages, cms_page_versions, cms_news,                |
|               cms_gallery_albums, cms_gallery_items, cms_staff_profiles,           |
|               cms_admission_info, cms_contact_info, cms_custom_domains)            |
+-----------------------------------------------------------------------------------+
```

---

## 2. Public Site Features & Boundary Protections

### 2.1 Dynamic Pages & Version History

- Pages define tenant-scoped slugs (e.g. `about-us`, `mission-vision`, `rules-and-regulations`).
- Every content update increments `version` and saves an immutable snapshot in `cms_page_versions` with author ID and change summary.
- Workflow: `DRAFT` &rarr; `PENDING_APPROVAL` &rarr; `PUBLISHED` &rarr; `ARCHIVED`.
- Scheduled Publishing: Pages with a future `scheduledAt` timestamp remain hidden from the public until that exact time is reached.

### 2.2 News & Articles

- Categorized under `GENERAL`, `ACADEMIC`, `SPORTS`, `CULTURAL`, `ACHIEVEMENT`.
- Stores `summary` and sanitized rich text `content`.
- Tracks view count asynchronously on public reads.

### 2.3 Public Notices (Board)

- Public notice board queries the core `Notice` table with strict filter:
  `where: { tenantId, isPublic: true, status: 'PUBLISHED', deletedAt: null }`.
- Pinned notices (`isPinned: true`) appear at the top.
- Internal notices and announcements targeted to specific user roles or classes are **never returned**.

### 2.4 Staff Directory

- Institutions maintain an internal teacher and staff directory.
- Only profiles explicitly marked `isPublic: true` and `status: PUBLISHED` appear publicly.
- **Zero Data Leakage Guarantee**: The query and response DTO strictly project `{ id, name, nameBn, designation, designationBn, department, photoUrl, bio }`.
- Phone numbers, personal email addresses, home addresses, National ID (NID) numbers, and salary figures are excluded at the database select level.

### 2.5 Admission Info & Online Application Link

- Publishes academic session, guidelines, eligibility criteria, and important application dates.
- Prominent CTA link (`applyUrl`) pointing to the platform's public admission application form (`/admissions`).

### 2.6 Contact Page & Safe Map Embeds

- Contact phone, email, physical address (in Bangla and English), and office hours.
- Embedded map URLs are validated against the platform allowlist:
  - `https://www.google.com/maps/embed...`
  - `https://maps.google.com/maps...`
  - `https://www.openstreetmap.org/export/embed.html...`
- All other iframe URLs are rejected and stripped out.

### 2.7 Multi-Template Public Website & Principal Customization (`cms_site_config`)

- Every institution can switch between **5 built-in demo website templates** at any time without losing any content:
  1. `modern-campus` (Modern Campus)
  2. `classic-academic` (Classic Academic — notice ticker + sidebar notice board)
  3. `madrasa-heritage` (Madrasa Heritage — Arabic & Bangla institutional header + emerald/gold palette)
  4. `vibrant-kg` (Vibrant Kids & KG — playful rounded cards for kindergartens)
  5. `tech-polytechnic` (Tech & Polytechnic — dark-slate hero + high-contrast KPI strip)
- Principals/Admins customize homepage data from `/dashboard/cms` (**Design & Templates** tab) with live in-dashboard preview:
  - Template choice, custom hex primary/accent colors, tagline, hero headline/subtitle, cover banner photo, EIIN & established year.
  - Principal's name, designation, photo, and welcome message (Bangla & English).
  - Up to 4 customizable campus statistics cards and per-section visibility toggles.
- Security controls:
  - `cms_site_config` enforces `FORCE ROW LEVEL SECURITY` with `tenant_id` isolation and least-privilege `app_runtime` DML grants.
  - `templateKey` is validated against a strict allowlist; colors are validated as 6-digit hex; image URLs only allow relative upload paths or `https://` URLs (blocking `javascript:` and `data:` payloads).
  - Every config update writes an append-only `CMS_SITE_CONFIG_UPDATED` audit log entry in the same transaction and purges the tenant's public CMS cache immediately.

---

## 3. Custom Domain Verification (DNS TXT)

Institutions can connect custom apex or subdomains (e.g., `idealcollege.edu.bd`).

1. **Registration** (`POST /cms/domains`):
   - Generates a random cryptographic verification token: `smartcampus-verify-<32-hex-chars>`.
   - Status set to `PENDING`, `isActive: false`.
2. **DNS Configuration**:
   - Tenant creates a DNS TXT record at their DNS registrar containing the verification token.
3. **Verification** (`POST /cms/domains/:id/verify`):
   - Backend queries DNS using `node:dns/promises.resolveTxt(domain)`.
   - If TXT records contain the expected token: status transitions to `VERIFIED` and `isActive = true`.
   - If TXT records do not match or DNS fails: status marked `FAILED`.
4. **Enforcement**:
   - The public resolver checks `CmsCustomDomain` for `domain = cleanHost`, `verificationStatus = 'VERIFIED'`, and `isActive = true`.
   - Unverified custom domains are never served.

---

## 4. Content & Image Security

### 4.1 HTML Rich Text Allowlist

| Permitted Tags              | `p`, `br`, `strong`, `b`, `em`, `i`, `u`, `ul`, `ol`, `li`, `h1`-`h6`, `blockquote`, `a`, `span`, `table`, `thead`, `tbody`, `tr`, `th`, `td`, `img`, `hr`, `iframe` (allowlisted maps only) |
| :-------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Excised Tags & Contents** | `<script>`, `<style>`, `<object>`, `<embed>`, `<noscript>`, `<template>`, `<svg>`, `<canvas>`, `<form>`, `<input>`, `<button>`, `<textarea>`, `<select>`, `<meta>`, `<base>`, `<link>`       |
| **Link Protocols**          | Allowed: `http://`, `https://`, `mailto:`, `tel:`, `/`, `#`. Stripped: `javascript:`, `vbscript:`, `data:`, `file:`.                                                                         |
| **Link Attributes**         | Automatically forced: `rel="noopener noreferrer" target="_blank"`.                                                                                                                           |
| **Event Handlers**          | All `on*` attributes (`onload`, `onerror`, `onclick`, `onmouseover`) are stripped.                                                                                                           |

### 4.2 Image Processing & Size Variants

- Validates magic bytes: PNG (`89 50 4E 47`), JPEG (`FF D8 FF`), and WebP (`RIFF ... WEBP`). Rejects SVGs, PHP, HTML.
- Maximum upload size: 5MB.
- Sharp re-encodes images to modern `.webp` with quality optimizations.
- Generates 3 standardized size variants:
  1. `thumbnail`: 320x240 (cover fit)
  2. `medium`: 800x600 (inside fit)
  3. `large`: 1280x960 (inside fit)
- Saved in tenant-scoped directory `uploads/{tenantId}/cms/{category}/`.

---

## 5. SEO Metadata & XML Sitemap

- Public endpoint `GET /cms/public/sitemap.xml` returns a standard XML sitemap (`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`).
- Automatically crawls and indexes homepage, dynamic pages, published news, notices, gallery, staff directory, admission info, and contact.
- Formats dates in ISO 8601 (`YYYY-MM-DD`).

---

## 6. Permissions & REST API Endpoints

### Permissions

- `cms.read`: Read draft pages, news, version history, internal CMS settings.
- `cms.edit`: Create and edit pages, news, albums, staff profiles, admission info, contact info, upload media.
- `cms.publish`: Approve, publish, schedule, unpublish content, register and verify custom domains.

### Management Endpoints (Authenticated)

| Method   | Endpoint                  | Permission    | Description                                                  |
| :------- | :------------------------ | :------------ | :----------------------------------------------------------- |
| `GET`    | `/cms/templates`          | `cms.read`    | List all 5 available demo website templates                  |
| `GET`    | `/cms/site-config`        | `cms.read`    | Get tenant's active template & homepage customization data   |
| `PUT`    | `/cms/site-config`        | `cms.edit`    | Switch template and update principal/homepage data (audited) |
| `GET`    | `/cms/pages`              | `cms.read`    | List all pages with version counts                           |
| `GET`    | `/cms/pages/:id`          | `cms.read`    | Get page details with recent version history                 |
| `POST`   | `/cms/pages`              | `cms.edit`    | Create new CMS page in DRAFT status                          |
| `PUT`    | `/cms/pages/:id`          | `cms.edit`    | Update page and record version snapshot                      |
| `POST`   | `/cms/pages/:id/publish`  | `cms.publish` | Approve, publish, schedule, or archive page                  |
| `GET`    | `/cms/pages/:id/versions` | `cms.read`    | Get full version history snapshots                           |
| `GET`    | `/cms/news`               | `cms.read`    | List news articles                                           |
| `POST`   | `/cms/news`               | `cms.edit`    | Create news article                                          |
| `PUT`    | `/cms/news/:id`           | `cms.edit`    | Update news article                                          |
| `POST`   | `/cms/news/:id/publish`   | `cms.publish` | Publish or schedule news article                             |
| `POST`   | `/cms/media/upload`       | `cms.edit`    | Upload raster image, re-encode to WebP, generate 3 variants  |
| `GET`    | `/cms/gallery/albums`     | `cms.read`    | List gallery albums                                          |
| `POST`   | `/cms/gallery/albums`     | `cms.edit`    | Create gallery album                                         |
| `POST`   | `/cms/gallery/items`      | `cms.edit`    | Add media item to gallery album                              |
| `GET`    | `/cms/staff`              | `cms.read`    | List staff profiles                                          |
| `POST`   | `/cms/staff`              | `cms.edit`    | Create staff profile                                         |
| `PUT`    | `/cms/staff/:id`          | `cms.edit`    | Update staff profile                                         |
| `GET`    | `/cms/admission-info`     | `cms.read`    | Get admission information                                    |
| `PUT`    | `/cms/admission-info`     | `cms.edit`    | Update admission guidelines and dates                        |
| `GET`    | `/cms/contact-info`       | `cms.read`    | Get contact information                                      |
| `PUT`    | `/cms/contact-info`       | `cms.edit`    | Update contact information and map URL                       |
| `GET`    | `/cms/domains`            | `cms.publish` | List custom domains                                          |
| `POST`   | `/cms/domains`            | `cms.publish` | Register custom domain                                       |
| `POST`   | `/cms/domains/:id/verify` | `cms.publish` | Verify custom domain via live DNS TXT lookup (no mock body)  |
| `DELETE` | `/cms/pages/:id`          | `cms.edit`    | Soft-delete CMS page and invalidate tenant cache             |
| `DELETE` | `/cms/news/:id`           | `cms.edit`    | Soft-delete news article and invalidate tenant cache         |
| `DELETE` | `/cms/gallery/albums/:id` | `cms.edit`    | Soft-delete gallery album and invalidate tenant cache        |
| `DELETE` | `/cms/gallery/items/:id`  | `cms.edit`    | Soft-delete gallery item and invalidate tenant cache         |
| `DELETE` | `/cms/staff/:id`          | `cms.edit`    | Soft-delete public staff profile and invalidate cache        |
| `DELETE` | `/cms/domains/:id`        | `cms.publish` | Soft-delete/deactivate custom domain                         |

### Public Endpoints (Unauthenticated, Resolved by Host)

| Method | Endpoint                  | Description                                                 |
| :----- | :------------------------ | :---------------------------------------------------------- |
| `GET`  | `/cms/public/site`        | Site metadata, branding, navigation, contact summary        |
| `GET`  | `/cms/public/pages/:slug` | Published page content (sanitized HTML)                     |
| `GET`  | `/cms/public/news`        | List published news articles                                |
| `GET`  | `/cms/public/news/:slug`  | Published news article detail and increment view count      |
| `GET`  | `/cms/public/notices`     | List published public notices only                          |
| `GET`  | `/cms/public/gallery`     | Published gallery albums and photos                         |
| `GET`  | `/cms/public/staff`       | Public staff directory (name, designation, photo, bio only) |
| `GET`  | `/cms/public/admissions`  | Admission guidelines, dates, and application link           |
| `GET`  | `/cms/public/contact`     | Contact information and verified map iframe                 |
| `GET`  | `/cms/public/sitemap.xml` | SEO XML sitemap                                             |
