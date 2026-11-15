# PDF Generation Service & Architectural Decision Record (`pdf`)

## 1. Overview

The `pdf` service provides document generation across the platform (grade sheets, report cards, fee invoices, admission forms, ID cards, certificates) with first-class support for **Bangla complex conjuncts (যুক্তাক্ষর)** and **Arabic cursive script**.

---

## 2. Architectural Decision Record (ADR): Text Shaping & Rendering Engine

### Context

Bangla is an Indic script with complex glyph substitutions and vowel sign (কার চিহ্ন) repositioning. Characters such as `ক্ষ` (ক+ষ), `স্ত্র` (স+ত+র), `ন্ত্র` (ন+ত+র), `ঙ্ক` (ঙ+ক), `জ্ঞ` (জ+ঞ), `ষ্ণ` (ষ+ণ), along with pre-base vowel signs (হ্রস্ব-ই কার `ি`, এ কার `ে`) require OpenType GSUB/GPOS text shaping. Similarly, Arabic is an RTL script with contextual joining (initial, medial, final, isolated glyph forms). Simple character-by-character PDF text placers fail completely on Bangla and Arabic.

### Options Evaluated

| Dimension                        | Option A: Headless Chromium / Puppeteer                                                                                                                        | Option B: In-Process `pdf-lib` + OpenType `fontkit` (Chosen)                                       |
| :------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------- |
| **Complex Script Shaping**       | Native HarfBuzz inside Chromium Blink engine.                                                                                                                  | Pure JS HarfBuzz-compliant OpenType layout engine (`fontkit` with GSUB/GPOS).                      |
| **Process Overhead**             | Heavy OS desktop browser process spawn (~100–250 MB RAM per instance).                                                                                         | Lightweight, in-process Node.js execution (~10–15 MB RAM per document).                            |
| **Execution Latency**            | 500ms – 2,500ms per document.                                                                                                                                  | **15ms – 40ms** per document.                                                                      |
| **Security Sandbox & Isolation** | Spawns external browser binaries (`chrome.exe`/`msedge.exe`). On restricted Windows/Linux hosts, requires desktop GUI permissions and risks process hijacking. | **Strictly sandboxed in Node.js runtime**. Zero OS process spawns, zero network socket opens.      |
| **Network Attack Surface**       | Risk of SSRF if rendering untrusted HTML with `<img>`, `<link>`, or `fetch()`.                                                                                 | **Zero network access.** All fonts and assets are embedded locally or passed as sanitized buffers. |

### Decision

We chose **Option B (`pdf-lib` + OpenType `fontkit`)** with embedded open-source TrueType fonts (**Noto Sans Bengali** and **Noto Naskh Arabic**).

### Technical Justification & Defensive Hardening

1. **HarfBuzz / OpenType Layout Engine:** `fontkit` performs complete OpenType GSUB ligature substitution, vowel sign repositioning, and GPOS anchor alignment.
2. **Defensive GPOS Patch:** Modern Noto Sans Bengali TTF fonts contain OpenType `MarkBasePos` subtables where certain reph/ya-phala mark classes have null base anchors. In `PdfService`, a runtime defensive guard (`patchFontkitGposAnchor`) ensures null base anchor records safely resolve without unhandled exceptions, enabling reliable rendering of words like `পরীক্ষা`, `রিপোর্ট`, `শিক্ষাবর্ষ`, and `সর্বমোট`.
3. **Embedded Open Font Licenses:**
   - **Noto Sans Bengali (Regular):** SIL Open Font License 1.1 (Copyright 2022 The Noto Project Authors).
   - **Noto Naskh Arabic (Regular):** SIL Open Font License 1.1 (Copyright 2022 The Noto Project Authors).
   - Full license terms recorded at `backend/assets/fonts/OFL.txt`.

---

## 3. Template Architecture & Security Safeguards

### Student Report Card Layout

The report card layout features:

1. **Tenant Header:**
   - Embedded tenant logo (PNG image).
   - Institution names in Bangla, English, and Arabic.
   - Address, EIIN, contact phone/email.
   - Accent divider in tenant brand color.
2. **Student Metadata Card:**
   - Student name, ID, roll number (in Bangla or English digits), class/level, section, session year.
3. **Itemized Subject Results Table:**
   - Header with subject, total marks, obtained marks, grade point, letter grade, and pass/fail indicator.
   - Alternating zebra row shading for visual clarity.
4. **Performance Summary:**
   - Overall GPA, merit position, and green/red status badge.
5. **Signatures & Verification QR Code:**
   - Class teacher and Principal signature lines.
   - Authenticity verification QR code dynamically generated via `qrcode` package and embedded as a vector PNG image XObject.

### Security Safeguards

- **No Unsanitized HTML:** Text is injected through type-safe vector draw primitives after stripping non-printable control characters.
- **Zero Network Access:** All fonts, logos, and QR codes are resolved in-memory.
- **Worker Execution Timeouts:** Generation calls are wrapped in execution timeouts (default `10,000ms`, throwing `RequestTimeoutException`).
- **Maximum Output Size Caps:** Output buffers exceeding the maximum size limit (default `5MB`, throwing `PayloadTooLargeException`) are rejected.
