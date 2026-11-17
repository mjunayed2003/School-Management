# Bulk Data Import: Students, Teachers, and Guardians

## 1. Overview & Architecture

The **Data Import** module (`backend/src/modules/data-import`) provides secure, transactional, and audited bulk data ingestion for educational institutions under the Smart Campus Management Platform. It currently supports three core entities:

- **`STUDENT`**: Student profiles, admissions, encrypted birth registrations, and initial academic enrollments.
- **`TEACHER`**: Teacher profiles, designations, encrypted contact phone numbers, qualifications, and specialties.
- **`GUARDIAN`**: Guardian profiles, relationships, and encrypted phone/NID records.

In strict compliance with `AGENTS.md`:

1. **Multi-Tenancy & Forced RLS**: All batch records are stored in `import_batches` with a non-null `tenant_id`, composite unique keys `(tenant_id, id)` and `(tenant_id, batch_number)`, and forced PostgreSQL Row-Level Security (`ENABLE ROW LEVEL SECURITY; FORCE ROW LEVEL SECURITY;`).
2. **Domain Service Ingestion Only**: Bulk rows are **never** directly inserted into database tables via raw SQL or raw Prisma. Instead, all rows are passed through official domain services (`StudentsService`, `TeachersService`, `GuardiansService`), ensuring that application-level AES-256-GCM encryption, HMAC-SHA256 blind indexing, and domain business rules are strictly maintained.
3. **Multi-Stage Workflow**:
   - **Upload & Parse**: Ingests CSV or OpenXML XLSX files within strict size and content boundaries.
   - **Dry-Run Validation**: Validates every row using the exact same Zod validation schemas as the REST APIs without performing any database mutations.
   - **Review & Confirmation**: Yields a comprehensive dry-run report detailing valid count, invalid count, row-level errors, duplicate alerts, and warnings.
   - **Transactional Commit**: Once confirmed by authorized personnel, items are committed in transactions per batch.
   - **Audited Rollback**: Permits rolling back a committed batch within a 24-hour window by soft-deleting all created entities.
4. **Bilingual Support**: Provides downloadable templates with bilingual headers (Bangla and English) and preserves complex Bengali conjuncts (যুক্তাক্ষর) and Arabic typography.

---

## 2. Ingestion Workflow & State Machine

```
[ Upload File (CSV / XLSX) ]
           │
           ▼
[ Format & Security Checks ] ──(Fails)──> [ 400 Bad Request ]
 (Macro, Zip-bomb, XXE, Size)
           │
           ▼
[ Dry-Run Row Validation ]
 (Zod Schemas, Deduplication)
           │
           ▼
[ ImportBatch (VALIDATED) ] ──(Errors Found)──> [ Report Errors, Commit Blocked ]
           │
    (User Confirms)
           │
           ▼
[ Transactional Commit ] ──(Calls Domain Services)──> [ ImportBatch (COMMITTED) ]
           │
    (Within 24 Hours)
           │
           ▼
[ Batch Rollback ] ──(Soft Deletes Entities)──> [ ImportBatch (ROLLED_BACK) ]
```

### Batch Status Lifecycle (`ImportBatchStatus`)

- `UPLOADED`: Batch received, initial header and structure parsed.
- `VALIDATED`: Dry-run validation completed; report generated with valid/invalid counts.
- `COMMITTED`: Approved rows committed through domain services; created entity IDs recorded.
- `ROLLED_BACK`: Batch reverted within the 24-hour expiration window; entities soft-deleted.
- `FAILED`: Ingestion or parsing experienced a fatal unrecoverable exception.

---

## 3. Security & Adversarial Hardening

### 3.1 Formula Injection (CSV / Excel Injection / DDE)

Spreadsheet applications (Excel, LibreOffice, Google Sheets) execute formulas starting with `=`, `+`, `-`, `@`, or hidden control prefixes (`\t`, `\r`). Attackers use these to achieve Dynamic Data Exchange (DDE) command execution or exfiltrate data via hyperlinks.

**Defenses Applied**:

- In `backend/src/modules/data-import/parsers/formula-sanitizer.ts`, any cell value beginning with `=`, `+`, `-`, `@`, `\t`, or `\r` has a single quotation mark (`'`) prepended.
- Formula neutralization runs both on import ingestion and on template/export generation.
- The parser never evaluates or computes formulas.

### 3.2 OpenXML XLSX Security: Zip-Bomb & XXE Protections

XLSX files are OpenXML ZIP packages containing XML documents. Unsafe parsers are susceptible to XML Entity Expansion (XXE) and Zip-Bomb Denial of Service attacks.

**Defenses Applied**:

- **Zero Heavy Unsafe Dependencies**: Implemented using Node.js native `node:zlib` unzipping with explicit safety limits.
- **Decompression Ratio Defense**: Rejects files exceeding a **10:1** decompression ratio.
- **Size & Entry Limits**: Maximum uncompressed data limit of **50 MB**; maximum archive entries capped at **50**.
- **XXE Prevention**: Strict regex scanning detects and rejects any XML content containing `<!ENTITY`, `SYSTEM`, or `PUBLIC` DTD declarations before parsing XML strings.
- **Macro Blocking**: Strictly rejects `.xlsm`, `.xlsb`, legacy binary `.xls` files, and any ZIP archive containing `vbaProject.bin`.

### 3.3 Cell & Row Limits

To prevent CPU and memory exhaustion:

- **Maximum File Size**: 5 MB (`MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024`).
- **Maximum Rows**: 5,000 rows per file (`MAX_ROW_COUNT = 5,000`).
- **Maximum Columns**: 100 columns (`MAX_COLUMN_COUNT = 100`).
- **Maximum Cell Length**: 1,000 characters per cell (`MAX_CELL_LENGTH = 1,000`).

### 3.4 Unicode Normalization & Script Preservation

- All textual values are normalized using Unicode **NFKC** (Compatibility Decomposition followed by Canonical Composition) to prevent homoglyph collisions and zero-width injection attacks.
- Complex Bengali conjuncts (যুক্তাক্ষর, e.g. ক্ষ, স্ত্র, ন্ত্র) and Arabic glyphs are preserved.
- Bengali numerals (`০-৯`) in numeric, roll number, date, and phone fields are automatically normalized to standard ASCII digits (`0-9`) prior to Zod validation.

---

## 4. Bilingual Header Mapping & Normalization

The normalizer maps both English and Bangla column headers to canonical domain keys:

| Canonical Key       | English Aliases                                 | Bangla Aliases                    | Description                |
| :------------------ | :---------------------------------------------- | :-------------------------------- | :------------------------- |
| `name_en`           | `name_en`, `name (english)`, `full_name`        | `নাম (ইংরেজি)`, `নাম ইংরেজি`      | Full name in English       |
| `name_bn`           | `name_bn`, `name (bangla)`, `name_bengali`      | `নাম (বাংলা)`, `নাম বাংলা`, `নাম` | Full name in Bengali       |
| `name_ar`           | `name_ar`, `name (arabic)`                      | `নাম (আরবি)`                      | Arabic name (Madrasa)      |
| `student_code`      | `student_code`, `student_id`, `admission_no`    | `শিক্ষার্থী আইডি`, `ছাত্র আইডি`      | Unique student ID          |
| `date_of_birth`     | `date_of_birth`, `dob`, `birth_date`            | `জন্ম তারিখ`, `জন্মতারিখ`           | Date of birth (YYYY-MM-DD) |
| `gender`            | `gender`, `sex`                                 | `লিঙ্গ`                            | MALE / FEMALE / OTHER      |
| `birth_reg_no`      | `birth_reg_no`, `brn`, `birth_registration`     | `জন্ম নিবন্ধন নম্বর`, `জন্ম নিবন্ধন`   | 17-digit BRN               |
| `phone`             | `phone`, `mobile`, `contact`                    | `ফোন`, `মোবাইল`, `যোগাযোগ`        | Bangladeshi mobile         |
| `designation`       | `designation`, `title`, `post`                  | `পদবি`, `পদবী`                    | Teacher title              |
| `relationship_type` | `relationship_type`, `relationship`, `relation` | `সম্পর্ক`, `অভিভাবকের সম্পর্ক`        | FATHER / MOTHER / GUARDIAN |

---

## 5. Endpoints & Permissions

All endpoints require an authenticated tenant context and appropriate granular permissions:

| Endpoint                                  | Method | Permission    | Description                              |
| :---------------------------------------- | :----- | :------------ | :--------------------------------------- |
| `/data-import/templates/:entityType/csv`  | `GET`  | `import.read` | Download bilingual UTF-8 CSV template    |
| `/data-import/templates/:entityType/xlsx` | `GET`  | `import.read` | Download bilingual OpenXML XLSX template |
| `/data-import/dry-run`                    | `POST` | `import.run`  | Upload and execute dry-run validation    |
| `/data-import/commit`                     | `POST` | `import.run`  | Commit a validated batch into database   |
| `/data-import/rollback`                   | `POST` | `import.run`  | Roll back a committed batch within 24h   |
| `/data-import/batches`                    | `GET`  | `import.read` | List paginated tenant import batches     |
| `/data-import/batches/:batchId`           | `GET`  | `import.read` | Get detailed batch status and report     |

---

## 6. Audit & Rollback Implementation

1. **Audit Logging**:
   - `IMPORT_BATCH_CREATED`: File uploaded and parsed.
   - `IMPORT_BATCH_VALIDATED`: Dry-run complete.
   - `IMPORT_BATCH_COMMITTED`: Rows committed; includes created entity count and list of entity IDs.
   - `IMPORT_BATCH_ROLLED_BACK`: Reverted batch; includes count of soft-deleted records.
2. **Rollback Expiration**:
   - Rollback is strictly restricted to **24 hours** from `committed_at`.
   - Expired rollback requests are rejected with `400 Bad Request` to prevent historical data corruption once educational operations (grades, attendance, fees) have accumulated.
