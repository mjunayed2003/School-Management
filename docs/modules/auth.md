# Auth Module: Multi-Tenant Authentication & Session Management

## 1. Overview & Threat Model

The **Auth Module** (`backend/src/modules/auth`) provides multi-tenant authentication, session lifecycle management, token issuance, and password policies for the Smart Campus Management Platform. Because this system handles sensitive educational and minor data across Bangladeshi educational institutions, authentication is designed with a zero-trust, deny-by-default security posture.

### Core Threat Mitigations:

- **No Public Signup**: Student and staff records cannot be self-registered. Users are created strictly via time-limited, single-use invitations created by authenticated institutional administrators.
- **Tenant Context Isolation**: Login identifies the tenant from the verified `Host` subdomain (e.g., `dhaka-ideal.smartcampus.edu.bd`). Users are authenticated strictly within their tenant context.
- **User Enumeration Prevention**: Equalized timing (using real Argon2id dummy verifications) and identical generic error messages prevent timing attacks and account discovery.
- **Credential Stuffing & Brute Force Defense**: Progressive lockout per IP and per account (5 failures = 15-minute lockout; 10 failures = 60-minute lockout). All lockout events are audited.
- **Token Theft & Replay Protection**: Rotating opaque refresh tokens with token family tracking. Presenting an already rotated or revoked refresh token triggers automatic revocation of the entire token family.
- **XSS & Token Exposure Prevention**: Tokens are delivered via `httpOnly`, `Secure`, `SameSite=Strict` cookies. Web clients never receive tokens in JSON response bodies or `localStorage`.

---

## 2. Password Hashing & Policies

### 2.1 Argon2id Parameters

Password hashing utilizes the **Argon2id** variant in compliance with RFC 9106 and OWASP Password Storage Guidelines:

| Parameter             | Value           | Rationale                                                                                                    |
| :-------------------- | :-------------- | :----------------------------------------------------------------------------------------------------------- |
| **Type**              | `argon2id`      | Hybrid of Argon2i and Argon2d; provides resistance to both side-channel cache timing and GPU-based cracking. |
| **Memory Cost (`m`)** | `65536` (64 MB) | High memory hardness impedes ASIC/GPU parallel brute force attacks.                                          |
| **Time Cost (`t`)**   | `3` iterations  | Balanced computation time to ensure secure delay without degrading server throughput.                        |
| **Parallelism (`p`)** | `4` threads     | Utilizes CPU lanes for multi-threaded hashing.                                                               |

### 2.2 Password Policy Rules

1. **Length**: Minimum 10 characters, maximum 128 characters.
2. **Common Passwords Blocklist**: Passwords matching commonly compromised credentials (e.g., `1234567890`, `password123`, `bangladesh1`, `admin12345`) are rejected.
3. **Personal Info Containment**: Passwords containing the user's email, email username part, or tokens from their full name (3+ chars) are strictly rejected.

---

## 3. Token & Session Architecture

### 3.1 Access Tokens (JWT)

- **Lifetime**: 15 minutes (`900` seconds).
- **Algorithm**: `HS256` signed using strong config secret (`JWT_ACCESS_SECRET`).
- **Minimal Claims**:
  ```json
  {
    "userId": "uuid",
    "tenantId": "uuid",
    "userType": "USER",
    "sessionId": "uuid"
  }
  ```
- **Verification**: `JwtAuthGuard` validates cryptographic signature, expiration, and extracts claims into `req.user`.

### 3.2 Refresh Tokens & Reuse Detection

- **Opaque Value**: Cryptographically random 40-byte string generated via `crypto.randomBytes(40).toString('hex')`.
- **Database Storage**: The raw token is sent to the client once in a cookie; only its **SHA-256 hash** is stored in the `refresh_tokens` table.
- **Family Rotation**: Every login establishes a `family_id`. Each refresh invocation revokes the current token and issues a successor token within the same family.
- **Reuse Detection**: If an already revoked refresh token is presented, the system assumes token theft (replay attack) and **immediately terminates all active sessions in the token family**, raising an `AUTH_REFRESH_TOKEN_REUSED` audit log.

### 3.3 Cookie Security Strategy

| Attribute  | Value            | Reason                                                                        |
| :--------- | :--------------- | :---------------------------------------------------------------------------- |
| `httpOnly` | `true`           | Inaccessible to client JavaScript; mitigates XSS token extraction.            |
| `Secure`   | `true` (in prod) | Transmitted only over encrypted TLS/HTTPS connections.                        |
| `SameSite` | `Strict`         | Withheld on cross-site requests; mitigates Cross-Site Request Forgery (CSRF). |
| `Path`     | `/`              | Available for API endpoints.                                                  |

---

## 4. Endpoints & Workflows

| Method   | Endpoint                              | Protection                               | Description                                                                         |
| :------- | :------------------------------------ | :--------------------------------------- | :---------------------------------------------------------------------------------- |
| `POST`   | `/api/v1/auth/login`                  | Public (Host-based)                      | Validates credentials; returns full session cookies OR 2FA challenge / setup token. |
| `POST`   | `/api/v1/auth/2fa/verify`             | Public (`twoFactorToken`)                | Verifies TOTP or recovery code; issues full authenticated session cookies.          |
| `POST`   | `/api/v1/auth/2fa/enroll`             | `TwoFactorSetupGuard`, `TenantAuthGuard` | Generates Base32 secret, QR data URL, and 10 single-use recovery codes.             |
| `POST`   | `/api/v1/auth/2fa/confirm`            | `TwoFactorSetupGuard`, `TenantAuthGuard` | Verifies initial TOTP code, enables 2FA, and returns active session.                |
| `POST`   | `/api/v1/auth/2fa/disable`            | `JwtAuthGuard`, `TenantAuthGuard`        | Disables 2FA (requires current password + valid TOTP or recovery code).             |
| `POST`   | `/api/v1/auth/refresh`                | Cookie-based                             | Rotates refresh token and issues new access token.                                  |
| `POST`   | `/api/v1/auth/logout`                 | `JwtAuthGuard`, `TenantAuthGuard`        | Terminates current session and clears auth cookies.                                 |
| `POST`   | `/api/v1/auth/logout-all`             | `JwtAuthGuard`, `TenantAuthGuard`        | Terminates all active sessions for user across all devices.                         |
| `GET`    | `/api/v1/auth/sessions`               | `JwtAuthGuard`, `TenantAuthGuard`        | Lists active sessions for current user with device/IP info.                         |
| `DELETE` | `/api/v1/auth/sessions/:id`           | `JwtAuthGuard`, `TenantAuthGuard`        | Revokes specific session owned by user (IDOR protected).                            |
| `POST`   | `/api/v1/auth/invitations`            | `JwtAuthGuard`, `TenantAuthGuard`        | Generates a 48-hour single-use invitation token.                                    |
| `POST`   | `/api/v1/auth/invitations/accept`     | Public                                   | Validates invitation token, sets password, creates user.                            |
| `POST`   | `/api/v1/auth/password-reset/request` | Public (Host-based)                      | Dispatches single-use reset link (30 min expiry). Generic response.                 |
| `POST`   | `/api/v1/auth/password-reset/confirm` | Public                                   | Resets password and terminates all user sessions across devices.                    |
| `POST`   | `/api/v1/auth/change-password`        | `JwtAuthGuard`, `TenantAuthGuard`        | Changes password and revokes all other sessions.                                    |

---

## 5. Two-Factor Authentication (TOTP 2FA)

### 5.1 Architecture & Threat Mitigations

- **Standard**: RFC 6238 Time-Based One-Time Password (TOTP) using HMAC-SHA1, 30-second step, 6 decimal digits.
- **Application-Level Encryption (`CipherService`)**:
  - The shared Base32 secret is **NEVER stored in plaintext** in the database.
  - Encrypted using authenticated `AES-256-GCM` with a 96-bit random IV and 128-bit authentication tag (`v1:<iv>:<tag>:<ciphertext>`).
  - Decryption occurs strictly in-memory during verification.
- **Replay Protection**:
  - Column `two_factor_last_step` (BigInt) tracks the epoch step of the last verified code.
  - Any code evaluated at `step <= two_factor_last_step` within the same window is rejected.
- **Drift Tolerance**:
  - Accommodates +/- 1 step (+/- 30 seconds drift).
- **Single-Use Recovery Codes**:
  - 10 backup codes (`xxxx-xxxx-xxxx-xxxx`) generated during enrollment.
  - Stored strictly as SHA-256 hashes in table `two_factor_recovery_codes`.
  - When consumed, `used_at` is set to timestamp, the code is invalidated, and an urgent security alert email is dispatched to the user.
- **Mandatory 2FA Enforcement**:
  - Roles `ADMIN`, `PRINCIPAL`, `ACCOUNTANT`, and `SUPER_ADMIN` are required to enroll in 2FA.
  - At first login, users in these roles receive `requireTwoFactorEnrollment: true` and a 5-minute `setupToken` (`twoFactorSetupRequired: true`).
  - They cannot call any application endpoint until completing enrollment and confirmation.
- **Session Claim & Guard**:
  - Session payload carries claim `mfaVerified: boolean`.
  - `@RequireMfa()` decorator and `MfaGuard` protect sensitive administrative and financial operations.

---

## 6. Database Schema & RLS Policies

Hand-reviewed migrations `20261115020000_auth_module` and `20261115030000_auth_2fa_and_recovery_codes` configure:

1. **`users` table modifications**:
   - `two_factor_enabled`: `BOOLEAN DEFAULT false`
   - `two_factor_secret`: `TEXT` (Application-level AES-256-GCM encrypted)
   - `two_factor_temp_secret`: `TEXT` (Application-level AES-256-GCM encrypted during pending enrollment)
   - `two_factor_last_step`: `BIGINT` (Epoch step counter for replay protection)
2. **`two_factor_recovery_codes` table**:
   - `id`: `UUID PRIMARY KEY DEFAULT gen_random_uuid()`
   - `tenant_id`: `UUID NOT NULL`
   - `user_id`: `UUID NOT NULL`
   - `code_hash`: `VARCHAR(64) NOT NULL` (SHA-256 hex digest)
   - `used_at`: `TIMESTAMPTZ` (Single-use tracking)
   - Composite unique `(tenant_id, user_id, code_hash)`
   - Composite FK `FOREIGN KEY (tenant_id, user_id) REFERENCES users(tenant_id, id) ON DELETE CASCADE`
   - Row-Level Security: Enabled and forced with tenant isolation policy.
3. **`invitations`**, **`refresh_tokens`**, **`password_reset_tokens`**, **`login_attempts`**.

---

## 7. Audit Logging

Every critical authentication and 2FA lifecycle event is recorded in the append-only `audit_logs` table:

- `AUTH_LOGIN_SUCCESS`
- `AUTH_LOGIN_FAILED`
- `AUTH_LOCKOUT`
- `AUTH_LOGOUT`
- `AUTH_LOGOUT_ALL`
- `AUTH_SESSION_REVOKED`
- `AUTH_PASSWORD_RESET_REQUESTED`
- `AUTH_PASSWORD_RESET_SUCCESS`
- `AUTH_PASSWORD_CHANGED`
- `AUTH_INVITATION_CREATED`
- `AUTH_INVITATION_ACCEPTED`
- `AUTH_REFRESH_TOKEN_REUSED` (security incident)
- `AUTH_2FA_ENROLLMENT_STARTED`
- `AUTH_2FA_ENABLED`
- `AUTH_2FA_VERIFIED`
- `AUTH_2FA_FAILED`
- `AUTH_2FA_DISABLED`
- `AUTH_2FA_RECOVERY_CODE_USED` (security incident)
