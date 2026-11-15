# Field-Level Encryption & Blind Indexing

## 1. Overview & Compliance

In strict compliance with **Security Rule 6** of `AGENTS.md`, sensitive Personally Identifiable Information (PII) such as phone numbers, National IDs (NID), Birth Registration Numbers (BRN), and health records are encrypted at the application level before being persisted to the PostgreSQL database.

Under multi-tenancy with PostgreSQL Row-Level Security (RLS), database encryption provides defense-in-depth: even if a database snapshot, backup, or replication replica is compromised, sensitive personal records of minors and guardians remain protected under **AES-256-GCM** authenticated encryption.

---

## 2. Encryption Specification

### 2.1 Algorithm & Parameters

- **Cipher**: AES-256-GCM (`aes-256-gcm`)
- **Key Length**: 256 bits (32 bytes)
- **Initialization Vector (IV / Nonce)**: 96 bits (12 bytes) cryptographically generated per operation via `crypto.randomBytes(12)`. Nonces are **never reused**.
- **Authentication Tag**: 128 bits (16 bytes) generated via `cipher.getAuthTag()` to verify integrity and authenticity.
- **Key Versioning**: Transparent key version prefixes allow on-the-fly decryption across rotated keys and zero-downtime key rotation.

### 2.2 Stored Ciphertext Bundle Format

Ciphertexts are stored in standard text columns (`TEXT`) in a self-describing colon-delimited format:

```text
${key_version}:${iv_hex}:${auth_tag_hex}:${ciphertext_hex}
```

Example:

```text
v2:48f615372370ad37ff3908f9:98a0e071727768565a5e3736fe5973fe:d3b841441c28c89b275bf1246b2b5278
```

Where:

- `v2`: Identifier for the encryption key version.
- `48f6...`: 24 hex characters representing the 12-byte random IV.
- `98a0...`: 32 hex characters representing the 16-byte GCM authentication tag.
- `d3b8...`: Hex-encoded ciphertext bytes.

Any alteration to the version, IV, tag, or ciphertext immediately triggers a `DecryptionAuthenticationError` during decryption.

---

## 3. Searchable Fields: Blind Indexing

### 3.1 Why Blind Indexes?

Encrypted fields using random IVs are nondeterministic: encrypting `"01712345678"` twice produces two completely different ciphertexts. As a result, direct SQL queries (`WHERE phone = :val`) are impossible on encrypted columns.

A **Blind Index** computes a deterministic, keyed cryptographic hash (`HMAC-SHA256`) of the normalized input, stored in an indexed companion column:

- `users.phone` (TEXT): Encrypted ciphertext bundle
- `users.phone_bidx` (VARCHAR(64)): HMAC-SHA256 blind index hash
- Composite index on `(tenant_id, phone_bidx)` ensures fast, index-accelerated exact-match lookups.

### 3.2 Security Tradeoffs & Mitigations

| Threat / Limitation               | Technical Detail                                                                                                                                              | Defense & Mitigation                                                                                                                                                                      |
| :-------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------ | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Exact Match Only**              | Blind indexes do not support `LIKE '%123%'`, range queries, or prefix searching.                                                                              | Designed specifically for identity lookups (phone, NID, BRN login/lookup). Partial search requires explicit search indexes with tokenization.                                             |
| **Low-Entropy Dictionary Attack** | Bangladeshi phone numbers span a small namespace (~$10^8$ possible numbers: `01[3-9]XXXXXXXX`). An attacker with raw hashes could precompute a rainbow table. | **Separate HMAC Secret Key (`BLIND_INDEX_KEY`)**: Without the server-side HMAC key, offline rainbow table generation is computationally impossible. Rate limiting protects API endpoints. |
| **Cross-Field Correlation**       | If an entity uses the same number for multiple fields, identical blind index hashes would reveal correlation.                                                 | **Domain Separation**: All HMAC messages are prefixed with `${fieldType}:` (e.g. `phone:01712345678` vs `nid:01712345678`), ensuring distinct hash outputs across fields.                 |
| **Frequency Analysis**            | An attacker observing identical blind index values across records can infer identical underlying data.                                                        | Mitigated by multi-tenant indexing `(tenant_id, phone_bidx)` and tenant isolation.                                                                                                        |

### 3.3 Normalization Pipeline

To ensure exact-match lookups succeed regardless of user input variations, data is normalized before blind index generation:

1. **Bangla Numeral Conversion**: Bangla numerals (`০, ১, ২, ৩, ৪, ৫, ৬, ৭, ৮, ৯`) are converted to standard Western digits (`0-9`).
2. **Bangladeshi Phone Numbers**:
   - Strips whitespace, hyphens, and parentheses.
   - Normalizes international dialing codes (`+880`, `880`, `00880`) to the canonical 11-digit national format (`01XXXXXXXXX`).
   - Handles 10-digit numbers missing leading zero (e.g. `1712345678` -> `01712345678`).
3. **National ID (NID)**:
   - Strips whitespace, hyphens, and dots.
   - Preserves 10-digit (Smart NID) and 13/17-digit formats.
   - Uppercased for alphanumeric consistency.
4. **Birth Registration Number (BRN)**:
   - Strips all non-digit characters, preserving standard 17-digit registration numbers.

---

## 4. UI Display Masking

Services default to displaying masked versions of sensitive fields unless an explicit reveal operation is authorized:

| Field Type          | Input Plaintext       | Masked Format       | Implementation Rule                                               |
| :------------------ | :-------------------- | :------------------ | :---------------------------------------------------------------- |
| **Phone**           | `01712345678`         | `01*******78`       | Shows first 2 digits, masks middle with `*`, shows last 2 digits. |
| **Phone (+880)**    | `+8801712345678`      | `+880********78`    | Shows prefix `+880`, masks middle, shows last 2 digits.           |
| **Smart NID (10)**  | `1234567890`          | `123****890`        | Shows first 3 digits and last 3 digits.                           |
| **Legacy NID (17)** | `19901234567890123`   | `1990**********123` | Shows 4-digit birth year prefix and last 3 digits.                |
| **Birth Reg (17)**  | `20051234567890123`   | `2005**********123` | Shows 4-digit birth year prefix and last 3 digits.                |
| **Email**           | `principal@school.bd` | `p***l@school.bd`   | Shows first and last characters of mailbox, preserves domain.     |

---

## 5. PII Reveal Authorization & Auditing

Decryption of raw PII is governed by `PiiRevealService`:

- **Permission Check**: The calling principal must possess the `pii.reveal` permission (or `SUPER_ADMIN` role).
- **Denial**: If unauthorized, the request fails with `403 Forbidden` (`ForbiddenException`).
- **Audit Logging**: Every authorized reveal operation produces an immutable audit record:
  - `action`: `PII_REVEALED`
  - `entityType`: Resource type (e.g. `'User'`, `'Student'`)
  - `entityId`: Resource UUID
  - `userId`: Requesting actor's UUID
  - `actorRole`: Principal's active role
  - `metadata`: Reason and field name
  - **Zero Plaintext Guarantee**: The decrypted plaintext is **never** written to the audit log or application logs.

---

## 6. Log & Audit Redaction

Application loggers (`pino.logger.ts`) and audit redactors (`audit-redactor.ts`) enforce automatic scrubbing:

1. **Sensitive Key Names**: Fields matching `password`, `token`, `secret`, `otp`, `nid`, `phone`, `birth_reg`, `bidx`, `phoneBidx` are censored to `[REDACTED]`.
2. **Ciphertext Bundles**: Any string value matching the bundle regex (`^v[a-zA-Z0-9_-]+:[0-9a-f]{24}:[0-9a-f]{32}:[0-9a-f]+$`) is censored to `[ENCRYPTED_PII]` to prevent ciphertext leakage into log collectors or search indexes.

---

## 7. Key Rotation Runbook

### Step 1: Generate a New Key

Generate a cryptographically secure 256-bit key (64 hex characters):

```bash
openssl rand -hex 32
```

Example output: `9f8e7d6c5b4a3a2b1c0d9e8f7a6b5c4d3e2f1a0b9c8d7e6f5a4b3c2d1e0f9a8b`

### Step 2: Update Configuration

Update the environment variables to register the new key (`v2`) alongside the existing key (`v1`), and switch the active key version:

```ini
ENCRYPTION_CURRENT_KEY_VERSION="v2"
ENCRYPTION_KEYS="v1:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef,v2:9f8e7d6c5b4a3a2b1c0d9e8f7a6b5c4d3e2f1a0b9c8d7e6f5a4b3c2d1e0f9a8b"
```

### Step 3: Deploy & Verify Transparent Decryption

Deploy the application. The system immediately:

- Encrypts all **new** data using `v2`.
- Decrypts existing records encrypted under `v1` on-the-fly without errors.

### Step 4: Run the Background Re-Encryption Job

Execute the batch re-encryption script across database records:

```ts
const result = fieldEncryptionService.reencryptField(record.phone);
if (result.changed) {
  await tx.user.update({
    where: { id: record.id },
    data: { phone: result.ciphertext },
  });
}
```

### Step 5: Decommission the Old Key

Once all database records have been verified to use `v2`:

```ini
ENCRYPTION_CURRENT_KEY_VERSION="v2"
ENCRYPTION_KEYS="v2:9f8e7d6c5b4a3a2b1c0d9e8f7a6b5c4d3e2f1a0b9c8d7e6f5a4b3c2d1e0f9a8b"
```

The decommissioned `v1` key can now be securely archived and removed from active environments.
