# Frontend Public Admissions Module

## 1. Overview

The public admissions feature in `frontend/src/app/(public)/admissions` allows prospective students and guardians to apply online to institutions powered by the Smart Campus Management Platform. The form dynamically adapts to the tenant's branding via Host resolution, presents active admission cycles with fees in integer minor units (poisha), enforces multi-step client-side validation aligned with backend schemas, provides document upload with content-level security checks, incorporates anti-bot honeypots, displays the generated tracking code once with a prominent warning, and supports two-factor status checking without leaking personal data of minors.

---

## 2. Architecture & Components

| File                                                   | Purpose                          | Security Controls                                                                                                                                                                                                         |
| :----------------------------------------------------- | :------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `frontend/src/app/(public)/admissions/page.tsx`        | Multi-step Public Admission Form | Step wizard (Applicant $\rightarrow$ Guardian $\rightarrow$ Documents $\rightarrow$ Review), Host-based branding, open cycle selector, fee display in BDT, client-side schema validation, one-time tracking code display. |
| `frontend/src/app/(public)/admissions/status/page.tsx` | Two-Factor Status Check Page     | Public status verification requiring both Tracking Code and Guardian Phone Last 4 Digits (prevents enumeration / IDOR).                                                                                                   |
| `frontend/src/lib/admissions/document-validator.ts`    | Document Security Engine         | Validates file size ($\le$ 5MB), MIME type, extension, client-side magic bytes detection (PDF, PNG, JPG, WEBP), and active script/HTML inspection.                                                                        |
| `frontend/src/lib/admissions/use-anti-bot.ts`          | Anti-Bot & Honeypot Hook         | Hidden honeypot field (`hpWebsite`) and submission verification token to thwart automated scrapers and bots.                                                                                                              |

---

## 3. Multi-Step Form Workflow

### Step 1: শিক্ষার্থীর ব্যক্তিগত তথ্য (Applicant Details)

- **বাংলা ও ইংরেজি নাম**: Required (min 1, max 150).
- **আরবি নাম (ঐচ্ছিক)**: Prominently displayed when the institution type is `MADRASA`.
- **জন্ম তারিখ (dateOfBirth)**: Required, ISO format `YYYY-MM-DD`.
- **লিঙ্গ ও ধর্ম**: Dropdowns for `gender` (`MALE`, `FEMALE`, `OTHER`) and `religion`.
- **জন্ম নিবন্ধন নম্বর (birthRegNo)**: Required, min 5, max 50 digits.
- **পূর্ববর্তী স্কুল ও জিপিএ**: Optional validation ($0.00 \le \text{GPA} \le 5.00$).

### Step 2: অভিভাবকের তথ্য ও যোগাযোগের ঠিকানা (Guardian Details)

- **অভিভাবকের নাম**: English required (min 1, max 150), Bangla optional.
- **শিক্ষার্থীর সাথে সম্পর্ক**: `FATHER`, `MOTHER`, `LEGAL_GUARDIAN`, `BROTHER`, `OTHER`.
- **মোবাইল নম্বর (guardianPhone)**: Bangladeshi 11-digit mobile format verification (`013-019`).
- **জাতীয় পরিচয়পত্র (NID)**: Optional string up to 50 chars.
- **ঠিকানা**: জেলা, থানা, এবং বিস্তারিত ঠিকানা।

### Step 3: প্রয়োজনীয় কাগজপত্র আপলোড (Document Upload)

- **Allowed Formats**: PDF, PNG, JPG, WEBP.
- **Disallowed Formats**: SVG (active XML/SVG scripts rejected), HTML, executables (`.exe`, `.bat`, `.sh`), archives.
- **Max File Size**: 5 MB (`5 * 1024 * 1024` bytes).
- **Client-Side Magic Bytes**: Inspects raw binary header bytes (`%PDF`, PNG signature, JPEG SOI, WEBP header) before Base64 encoding.
- **Slots**:
  - জন্ম নিবন্ধন সনদ (`BIRTH_CERTIFICATE`) [Mandatory]
  - শিক্ষার্থীর পাসপোর্ট ছবি (`PHOTO`) [Mandatory]
  - পূর্ববর্তী ক্লাসের প্রত্যয়নপত্র (`PREVIOUS_TRANSCRIPT`) [Optional]
  - অভিভাবকের জাতীয় পরিচয়পত্র (`GUARDIAN_NID`) [Optional]

### Step 4: পর্যালোচনা ও দাখিল (Review & Submit)

- Summary table of all student and guardian data.
- Fee payment disclosure in BDT.
- Anti-bot invisible honeypot field (`hpWebsite`) verification.
- Legal declaration checkbox acknowledging accuracy of provided details.
- Submission via `POST /api/admissions/public/apply`.

---

## 4. Privacy & Anti-Bot Protections

1. **Zero Browser Data Persistence**:
   - In accordance with `AGENTS.md` (sensitive data of minors), form inputs are maintained strictly in memory during the form session.
   - No personal student or guardian data is written to `localStorage` or `IndexedDB`.
   - On submission completion, all React form state is cleared immediately.
2. **One-Time Tracking Code Notice**:
   - The success view displays the unique tracking code (`ADM-YYYY-XXXXXX`) once.
   - High-visibility amber warning informs the guardian that because the data is not stored in their browser, they must write down or copy the tracking code immediately.
3. **Anti-Bot & Honeypot**:
   - The invisible `hpWebsite` input field is placed off-screen (`left: -9999px`) with `tabIndex={-1}`. Legitimate users never see or fill it; automated bots filling all form fields trigger rejection instantly.
4. **Status Check IDOR / Enumeration Defense**:
   - Checking the application status requires two factors:
     1. Application Tracking Code (e.g. `ADM-2027-W9K2P4`)
     2. Last 4 Digits of the Guardian's Phone Number (`phoneLast4`, e.g. `5678`)
   - Attackers cannot iterate over sequential tracking numbers to harvest student names or statuses.
5. **Rate-Limit Handling (HTTP 429)**:
   - When requests exceed rate limits, the UI renders a friendly Bangla alert:
     > _"অত্যধিক অনুরোধের কারণে সাময়িকভাবে স্থগিত করা হয়েছে। অনুগ্রহ করে ১ মিনিট পর পুনরায় চেষ্টা করুন।"_

---

## 5. Verification & Tests

- **Unit & Integration Suite (`frontend/src/tests/admissions-public.spec.tsx`)**:
  - Tenant branding by Host & cycle info with fee in BDT.
  - Multi-step validation preventing progression on invalid applicant or guardian input.
  - Document upload rejection on files $> 5\text{MB}$.
  - Document rejection on SVG and executable files.
  - Document rejection on fake extensions with mismatched binary magic bytes.
  - Acceptance of valid PDF/JPG files with magic bytes.
  - Success view rendering with one-time tracking code notice.
  - Two-factor status check requiring both tracking code and 4-digit phone suffix.
  - Friendly rate-limit error message on HTTP 429.
- **E2E Playwright Suite (`frontend/e2e/admissions.spec.ts`)**:
  - Public admission form multi-step workflow.
  - Two-factor status check page.
  - Rate limiting 429 response handling.
