# Adversarial Security Review: Auth Module (`/backend/src/modules/auth`)

## 1. Executive Summary

An adversarial code and architecture security review of the Authentication and Session Management subsystem was conducted. The review analyzed authentication mechanisms against threat actors targeting multi-tenant school data, focusing on:

- User enumeration via responses and timing side-channels
- Brute force and rate-limit bypasses (X-Forwarded-For spoofing, distributed botnets, multiple accounts)
- JWT tampering, signature bypass, and algorithm confusion (`none`, asymmetric/symmetric key confusion)
- Refresh token race conditions (concurrent requests) and token replay detection
- Session fixation and privilege state transitions
- CSRF on cookie-based endpoints
- Single-use invitation and password reset token guessing or race condition reuse
- 2FA bypass and TOTP step-skipping / code replay
- Password reset poisoning via `Host` and `X-Forwarded-Host` headers
- Tenant spoofing and cross-tenant context injection
- Secrets or tokens in application logs and error messages
- Weak randomness and PRNG state exhaustion

All identified Critical, High, and Medium vulnerabilities have been remediated with atomic database primitives, defense-in-depth rate limiting, multi-IP lockout aggregation, and hardened Host header validation. Comprehensive regression tests were added in `backend/src/modules/auth/tests/auth-adversarial.spec.ts`.

---

## 2. Threat Surface Findings & Remediations

### Finding 1: Refresh Token Race Condition & Token Multiplication

- **Severity**: HIGH
- **Files & Lines**: `backend/src/modules/auth/auth.service.ts` (lines 485–540)
- **Vulnerability Description**:
  The previous refresh token rotation relied on an in-memory boolean snapshot (`tokenRecord.isRevoked`) checked outside the atomic update. An attacker (or multiple parallel browser tabs) could fire two or more concurrent requests with the identical refresh token. Both transactions would read `isRevoked = false`, bypass reuse detection, create new session entries in `refresh_tokens`, and branch the token family into multiple concurrent active tokens.
- **Exploit Scenario**:
  1. Attacker obtains a valid refresh token cookie.
  2. Attacker transmits concurrent HTTP POST requests to `/api/v1/auth/refresh` at the exact same millisecond.
  3. Both requests observe `isRevoked: false`, creating multiple valid refresh/access token pairs, defeating token rotation and multiplying session privileges.
- **Fix**:
  Implemented an atomic compare-and-swap update:
  ```ts
  const atomicClaim = await tx.refreshToken.updateMany({
    where: { id: tokenRecord.id, isRevoked: false },
    data: { isRevoked: true, lastUsedAt: new Date() },
  });
  if (atomicClaim.count === 0) {
    // Immediate revocation of entire family due to concurrent replay
    await tx.refreshToken.updateMany({
      where: { tenantId, familyId: tokenRecord.familyId },
      data: { isRevoked: true },
    });
    throw new UnauthorizedException('Security violation: Refresh token reuse detected.');
  }
  ```
- **Regression Test**: `Finding 1: Refresh Token Race Condition & Token Multiplication Defense` in `auth-adversarial.spec.ts`.

---

### Finding 2: Distributed Brute Force & Multi-IP Account Lockout Bypass

- **Severity**: HIGH
- **Files & Lines**: `backend/src/modules/auth/lockout.service.ts` (lines 26–75, 115–160)
- **Vulnerability Description**:
  The lockout counter was tracked exclusively for the tuple `(tenantId, identifier, ipAddress)`. A distributed botnet or rotating proxy pool could target an account (`admin@school.edu.bd`) with 4 attempts per IP indefinitely without the account ever crossing the lockout threshold. Conversely, an attacker could password-spray thousands of student accounts from a single IP without the IP being locked out.
- **Exploit Scenario**:
  1. Attacker attacks `principal@school.edu.bd` from 10 distinct proxy IP addresses (1 attempt each).
  2. No single `(identifier, ipAddress)` exceeds 5 failed attempts.
  3. Attacker executes tens of thousands of password guesses with zero lockout events.
- **Fix**:
  1. **Account-Level Defense**: Aggregates failed attempts across _all_ IP addresses for the identifier within the attempt window. When the aggregate count reaches the threshold (5 attempts), all records for the identifier are locked out across all IPs.
  2. **IP-Level Defense**: `checkLockout` evaluates whether the IP or identifier has an active lockout, blocking both distributed attacks on a single account and single-IP attacks on multiple accounts.
- **Regression Test**: `Finding 2: Distributed Brute Force & Multi-IP Account Lockout Defense` in `auth-adversarial.spec.ts`.

---

### Finding 3: Missing Sensitive Rate Limiting Decorators on Auth Endpoints

- **Severity**: MEDIUM
- **Files & Lines**: `backend/src/modules/auth/auth.controller.ts` (lines 98, 142, 223, 362, 374, 385, 396) & `backend/src/core/security/rate-limiter.guard.ts` (line 52)
- **Vulnerability Description**:
  1. Crucial authentication endpoints (`/login`, `/2fa/verify`, `/2fa/disable`, `/invitations/accept`, `/password-reset/request`, `/password-reset/confirm`, `/change-password`) lacked the `@RateLimit({ isSensitive: true })` decorator, allowing up to 100 requests per minute rather than the sensitive threshold of 10 requests per minute.
  2. `RateLimiterGuard` calculated `routeKey = ${req.method}:${req.baseUrl || req.path}`. Because `req.baseUrl` was `/api/v1/auth`, all endpoints under the auth module shared a single rate limit bucket.
- **Fix**:
  1. Decorated all sensitive endpoints in `AuthController` with `@RateLimit({ isSensitive: true })`.
  2. Updated `RateLimiterGuard` to calculate `routeKey` using `(req.originalUrl || req.url || req.path).split('?')[0]`, giving each distinct endpoint its own rate-limiting bucket.
- **Regression Test**: `Finding 3: Sensitive Endpoints Rate Limiting Configuration` in `auth-adversarial.spec.ts`.

---

### Finding 4: Unhandled Error on Malicious/Unlisted Host Header Causing 500 Crashes

- **Severity**: MEDIUM
- **Files & Lines**: `backend/src/modules/auth/auth.service.ts` (lines 104–115, 935–945)
- **Vulnerability Description**:
  When an attacker supplied an unlisted `Host` header (e.g. `Host: evil.com`), `tenantResolver.resolveSlugFromHost()` threw an unhandled raw `Error`, bubbling up to `GlobalExceptionsFilter` as a `500 Internal Server Error` with code `UNEXPECTED_ERROR`. This allowed attackers to crash login and password reset endpoints and trigger alerting noise.
- **Fix**:
  Wrapped `resolveSlugFromHost` in a `try/catch` block in `auth.service.ts`:
  - On `/auth/login`: performs Argon2id dummy timing equalization and throws `401 Unauthorized ('Invalid email, password, or account locked')`.
  - On `/auth/password-reset/request`: catches the error and returns the generic success message without disclosing tenant or email presence.
- **Regression Test**: `Finding 4: Untrusted Host Header Defense (No 500 Crashes)` in `auth-adversarial.spec.ts`.

---

### Finding 5: Race Condition on Invitation & Reset Token Consumption

- **Severity**: MEDIUM
- **Files & Lines**: `backend/src/modules/auth/auth.service.ts` (lines 855, 1045) & `backend/src/modules/auth/two-factor.service.ts` (line 335)
- **Vulnerability Description**:
  Token consumption in `acceptInvitation`, `resetPassword`, and `verifyTwoFactor` (for recovery codes) performed non-atomic pre-checks followed by unconditional `update()` statements. Concurrent requests with the same token could both pass the pre-check and execute password changes or user creation simultaneously.
- **Fix**:
  Replaced all token status updates with atomic compare-and-swap `updateMany` queries:
  ```ts
  const claim = await tx.passwordResetToken.updateMany({
    where: { id: tokenRecord.id, usedAt: null },
    data: { usedAt: new Date() },
  });
  if (claim.count === 0) throw new BadRequestException('Token has already been used');
  ```
- **Regression Test**: `Finding 5: Atomic Compare-and-Swap on Invitations & Password Reset Tokens` in `auth-adversarial.spec.ts`.

---

### Finding 6: Missing 2FA Recovery Code Patterns in Log Redaction

- **Severity**: LOW
- **Files & Lines**: `backend/src/core/logging/pino.logger.ts` (lines 15–20)
- **Vulnerability Description**:
  `SENSITIVE_KEY_PATTERNS` in the logging middleware included passwords, tokens, NID, and OTPs, but omitted explicit patterns for `recoveryCode`, `recoveryCodes`, and `code`.
- **Fix**:
  Added `/recovery_?codes?/i` and `/\bcode\b/i` to `SENSITIVE_KEY_PATTERNS`.
- **Regression Test**: `Finding 6: Redaction of 2FA Recovery Codes & Verification Codes in Logging` in `auth-adversarial.spec.ts`.

---

## 3. Verified Security Controls Matrix

| Threat Category             | Security Mechanism                                                                                          | Status            |
| :-------------------------- | :---------------------------------------------------------------------------------------------------------- | :---------------- |
| **User Enumeration**        | Constant Argon2id dummy hashing on missing users; identical error messages across all login/reset paths.    | **VERIFIED PASS** |
| **JWT Algorithm Confusion** | `algorithms: ['HS256']` pinned in `jwt.verify`; prevents `none` or RSA/HMAC confusion attacks.              | **VERIFIED PASS** |
| **Session Fixation**        | Brand-new `familyId` and `sessionId` generated on every login and 2FA step-up; old cookies wiped on logout. | **VERIFIED PASS** |
| **CSRF Defense**            | Cookies enforce `SameSite=Strict`, `httpOnly=true`, and `Secure=true` in production; strict CORS allowlist. | **VERIFIED PASS** |
| **2FA Step-Skipping**       | `JwtAuthGuard` explicitly rejects tokens with `twoFactorPending: true` or `twoFactorSetupRequired: true`.   | **VERIFIED PASS** |
| **TOTP Replay Attack**      | Evaluates `candidateStep <= twoFactorLastStep`; codes cannot be reused within the same 30s window.          | **VERIFIED PASS** |
| **Weak Randomness**         | All tokens and secrets use Node.js `crypto.randomBytes` (CSPRNG); no `Math.random` in auth code.            | **VERIFIED PASS** |
| **Tenant Spoofing**         | Tenant is derived strictly from verified JWT claims; `TenantAuthGuard` blocks header/query/body overrides.  | **VERIFIED PASS** |
| **Secret Encryption**       | TOTP secrets stored using application-level `AES-256-GCM` (`v1:...`), never plaintext in DB.                | **VERIFIED PASS** |

---

## 4. Items Not Verified / Out of Local Scope

1. **Distributed Redis Cluster Failover**: Rate limiting fell back to in-memory mode during local testing. Behavior during active Redis cluster split-brain or network partition requires multi-node staging validation.
2. **Reverse Proxy TLS Termination & Client Certs**: Local testing simulated `trust proxy: 1`. Behavior behind production AWS ALB / Cloudflare requires live staging validation of real `X-Forwarded-For` chain handling.
3. **Database Clock Drift Across Multi-Region Poolers**: TOTP drift tolerance is tested for +/- 30s. If database or application server clocks desynchronize beyond 30s, TOTP validation will fail.
