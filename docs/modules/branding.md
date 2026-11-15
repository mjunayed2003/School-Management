# Tenant Branding Module (`branding`)

## 1. Overview & Objectives

The `branding` module provides institutional identity customization per tenant:

- Institution names in Bangla (`institutionNameBn`), English (`institutionNameEn`), and Arabic (`institutionNameAr` for madrasas).
- Institution logos and favicons uploaded and served with strict file security controls.
- Primary and secondary brand colors with WCAG AA accessibility contrast checks.
- Address, EIIN (Education Board Institute Identification Number), government registration number, and contact info.
- Custom header and footer text for institutional documents, receipts, and invoices.
- Public login branding endpoint for login screens, resolved by verified `Host` / subdomain.

---

## 2. File Security & Logo/Favicon Upload Pipeline

Adhering strictly to Security Rule 8 in `AGENTS.md`:

```
User Upload Buffer
       │
       ▼
1. Content Magic Byte Inspection
   ├── Allowed: PNG (\x89PNG), JPEG (\xFF\xD8\xFF), WebP (RIFF...WEBP)
   └── Strict Rejection: SVG, XML, PHP, HTML, script tags
       │
       ▼
2. Size Limit Check
   ├── Logo: Max 2 MB (2,097,152 bytes)
   └── Favicon: Max 512 KB (524,288 bytes)
       │
       ▼
3. Server-Side Re-encoding via Sharp
   ├── Strips EXIF, GPS, camera metadata, and embedded comments
   └── Re-encodes strictly to clean PNG pixel buffer
       │
       ▼
4. Tenant-Scoped Storage
   └── Path: uploads/<tenant_id>/branding/<uuid>.png (random UUID)
       │
       ▼
5. Short-Lived HMAC Signed URLs
   └── Token: HMAC-SHA256(jwtAccessSecret, "<tenantId>:<filePath>:<expiresAt>")
```

### Magic Bytes vs File Extension

Files are validated by **content inspection (magic bytes)**, not by client-supplied MIME type or file extensions. An attacker uploading a PHP script or HTML file named `logo.png` is immediately rejected. SVGs are rejected to eliminate SVG-based XSS, XML External Entity (XXE) attacks, and SSRF vulnerabilities.

### Short-Lived HMAC Signed URLs

Asset endpoints (`GET /branding/assets/:fileName?tenantId=...&expiresAt=...&signature=...`) require a valid HMAC-SHA256 signature generated with the server's private secret. Any attempt to tamper with the `tenantId`, `fileName`, or `expiresAt` timestamp fails timing-safe verification, preventing unauthorized cross-tenant file harvesting.

---

## 3. WCAG AA Color Contrast Validation

Institution primary and secondary brand colors are validated against WCAG 2.1 AA guidelines:

- Must match standard hexadecimal syntax (`#RRGGBB` or `#RGB`).
- Relative luminance is calculated per ITU-R BT.709 coefficients:
  $$L = 0.2126 \cdot R + 0.7152 \cdot G + 0.0722 \cdot B$$
- Contrast ratio between lighter and darker colors is verified:
  $$\text{Contrast} = \frac{L_1 + 0.05}{L_2 + 0.05} \ge 3.0$$
- Colors must have acceptable contrast against standard light or dark surfaces, ensuring readability on UI buttons and document headers.

---

## 4. Public Login Branding Endpoint

- **Endpoint:** `GET /branding/public`
- **Authentication:** Public (No JWT required)
- **Tenant Resolution:** Automatically resolves tenant by incoming `Host` header (verified subdomain/slug).
- **Zero Information Leakage:** Returns **only non-sensitive** fields:
  ```json
  {
    "tenantId": "11111111-1111-4111-8111-111111111111",
    "institutionNameBn": "ঢাকা আইডিয়াল মডেল স্কুল",
    "institutionNameEn": "Dhaka Ideal Model School",
    "institutionNameAr": null,
    "primaryColor": "#1E40AF",
    "secondaryColor": "#F3F4F6",
    "logoUrl": "/branding/assets/550e8400-e29b-41d4-a716-446655440000.png?...",
    "faviconUrl": null,
    "headerText": null
  }
  ```
- Sensitive administrative fields (`address`, `phone`, `email`, `eiin`, `registrationNumber`, internal IDs) are omitted.

---

## 5. Permissions & Database Row Level Security (RLS)

- **Permissions:**
  - `branding.read`: Permitted for Admin, Principal, Teacher, Student, Guardian, Staff.
  - `branding.manage`: Permitted for Super Admin, Owner, Principal, Admin.
- **Database Table:** `tenant_brandings`
  - Composite unique keys: `("tenant_id", "id")` and `("tenant_id")`.
  - Composite foreign key to `tenants` table.
  - Forced Row Level Security (`FORCE ROW LEVEL SECURITY`) with `tenant_brandings_tenant_isolation_policy`.
