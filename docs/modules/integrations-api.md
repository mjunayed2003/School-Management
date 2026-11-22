# Integrations API & Outgoing Webhooks Module

## 1. Overview
The **Integrations API Module** (`backend/src/modules/integrations-api`) exposes a versioned REST API (`/api/v1/integrations/*`) and an outgoing event webhook engine for institutional third-party software integrations (e.g., biometric attendance terminals, accounting packages, SMS gateways, learning portals, and mobile apps).

All queries and mutations run strictly through the standard multi-tenant RLS layer (`TenantDbService.run(tenantId)`), using API keys bound to specific tenants and optional branch scopes.

---

## 2. API Key Management & Security Model

### 1. Key Anatomy & Storage
- **Plaintext Format**: Keys are generated using 24 cryptographically secure random bytes:
  - Production Keys: `sc_live_<hex_characters>`
  - Sandbox Keys: `sc_test_<hex_characters>`
- **Identification Prefix**: The first 16 characters (`sc_live_xxxxxxxx` or `sc_test_xxxxxxxx`) are visible in management dashboards for identification and auditing.
- **Hashed Storage**: The secret key is shown **once** upon creation or rotation. It is never stored in plaintext or reversible encryption; it is stored as an authenticated `HMAC-SHA256` hash using a platform master pepper.
- **Verification**: Inbound requests compute the hash and verify it using constant-time comparison (`crypto.timingSafeEqual`).

### 2. Scopes & Least Privilege
API keys are granted explicit read/write scopes per resource domain:
- `students:read`, `students:write`
- `attendance:read`, `attendance:write`
- `fees:read`, `fees:write`
- `exams:read`, `exams:write`
- `branches:read`

### 3. Hard Security Boundaries
1. **No Platform Access**: API keys are strictly barred from `/platform/*` routes or any super-admin functionality. Requests targeting platform routes are immediately rejected with `403 Forbidden`.
2. **Restricted Data Scrubbing**: API keys cannot access Restricted-class data (National ID, Birth Registration Number, health/medical notes, counseling logs, teacher salaries, passwords, or 2FA credentials). The `RestrictedDataInterceptor` deep-scrubs these fields from responses even if the key has broad read permissions.
3. **Tenant & Branch Scope**: The tenant ID is derived exclusively from the API key record itself. Cross-tenant queries are structurally prevented by Row-Level Security (`tenant_id = current_setting('app.tenant_id', true)::uuid`).

### 4. IP Allowlists, Expiry & Revocation
- **IP Allowlist**: Optional CIDR blocks or exact IPv4/IPv6 addresses. Inbound requests from unlisted IPs receive `403 Forbidden`.
- **Instant Revocation**: Setting `revokedAt = now()` immediately invalidates the key.
- **Rate Limits & Quotas**: Default 60 requests per minute (RPM) tracked via an in-memory token bucket; excess requests receive `429 Too Many Requests`.

---

## 3. Outgoing Webhooks & SSRF Defense

Institutions can register webhook endpoints to receive real-time notifications for critical campus domain events:
- `student.created`
- `payment.received`
- `result.published`
- `attendance.absent`

### 1. Server-Side Request Forgery (SSRF) Protection
To prevent malicious webhook destinations from targeting private infrastructure, cloud metadata endpoints, or local services, the `SsrfProtectionService` enforces multi-layer defenses:

1. **Strict Protocol**: Target URLs must use `https://` (HTTP is refused).
2. **DNS Resolution & IP Range Validation**:
   - Resolves all IPv4 and IPv6 addresses for the hostname.
   - Prohibits loopback (`127.0.0.0/8`, `::1`).
   - Prohibits RFC 1918 private subnets (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`).
   - Prohibits link-local and cloud metadata ranges (`169.254.0.0/16`, e.g. AWS/GCP metadata `169.254.169.254`).
   - Prohibits unique local IPv6 (`fc00::/7`, `fe80::/10`).
3. **DNS Rebinding Prevention**: Validates resolved IP addresses before establishing the socket connection.
4. **Redirect Prohibition**: HTTP 3xx redirects are blocked to prevent redirect-based SSRF evasion.
5. **Enforced Timeouts & Size Caps**: Strict 5,000ms socket timeout and a 64 KB response body limit.

### 2. Minimal Payload Architecture
Webhook delivery payloads never include sensitive personal data. They provide primary identifiers and operational metadata:
```json
{
  "id": "e3b0c442-98fc-1c14-9afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  "event": "payment.received",
  "tenantId": "7f8b9e1a-4c2d-4e8f-9a1b-3c5d7e9f1a2b",
  "timestamp": "2026-11-21T21:40:00.000Z",
  "data": {
    "invoiceId": "f1d2e3b4-5a6b-7c8d-9e0f-1a2b3c4d5e6f",
    "paymentId": "a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d",
    "amountPoisha": 500000,
    "method": "BKASH",
    "paidAt": "2026-11-21T21:39:55.000Z"
  }
}
```
If an integration requires additional student or academic details, it fetches them via the authenticated REST API using an API key with appropriate permissions.

---

## 4. HMAC-SHA256 Signature Verification

Every outbound webhook delivery includes the `X-SmartCampus-Signature` header:
```
X-SmartCampus-Signature: t=1700000000,v1=5d41402abc4b2a76b9719d911017c592ee649ff56285a974b6fa72d1f0578642
```
The signature is generated across the timestamp and the exact raw JSON body:
$$\text{Signature} = \text{HMAC-SHA256}(\text{timestamp} + \text{"."} + \text{rawPayloadJson}, \text{secret})$$

### Consumer Verification Code Examples

#### Node.js
```javascript
const crypto = require('crypto');

function verifyWebhook(header, rawBody, secret, toleranceSeconds = 300) {
  const parts = header.split(',');
  const t = parts.find(p => p.startsWith('t='))?.split('=')[1];
  const v1 = parts.find(p => p.startsWith('v1='))?.split('=')[1];

  if (!t || !v1) return false;

  // Replay protection (5-minute window)
  const now = Math.floor(Date.now() / 1000);
  if (Math.abs(now - parseInt(t, 10)) > toleranceSeconds) {
    return false;
  }

  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${t}.${rawBody}`)
    .digest('hex');

  return crypto.timingSafeEqual(Buffer.from(v1, 'hex'), Buffer.from(expected, 'hex'));
}
```

#### Python
```python
import hmac
import hashlib
import time

def verify_webhook(header, raw_body_bytes, secret, tolerance_seconds=300):
    parts = dict(p.split('=', 1) for p in header.split(','))
    timestamp = int(parts.get('t', 0))
    signature = parts.get('v1', '')

    if abs(time.time() - timestamp) > tolerance_seconds:
        return False

    to_sign = f"{timestamp}.".encode('utf-8') + raw_body_bytes
    expected = hmac.new(secret.encode('utf-8'), to_sign, hashlib.sha256).hexdigest()

    return hmac.compare_digest(signature, expected)
```

---

## 5. Retries & Auto-Disabling
1. **Exponential Backoff**: If the endpoint fails (returns non-2xx status, times out, or throws network errors), retries are scheduled at 1 min, 5 min, 30 min, 2 hours, and 6 hours.
2. **Circuit Breaking / Auto-Disable**: After **10 consecutive delivery failures**, the endpoint is automatically marked `isActive = false, disabledAt = now()` to prevent persistent resource exhaustion and log clutter. Tenant administrators can inspect delivery errors and reactivate the endpoint from the dashboard.

---

## 6. API Deprecation & Sunsetting Policy
When an API version or endpoint is scheduled for retirement, responses include standard RFC headers:
- `Deprecation: true`
- `Sunset: Wed, 11 Nov 2027 00:00:00 GMT`
- `Link: </docs/api/migration>; rel="sunset"`
Breaking changes are announced with at least 180 days advance notice before sunsetting.
