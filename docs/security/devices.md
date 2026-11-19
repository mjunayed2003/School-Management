# Security & Threat Model: Device Integration & Bridge Agent

## 1. Threat Model Overview

The Smart Campus device infrastructure spans physically distributed school campuses across Bangladesh and a centralized multi-tenant cloud backend. School environments have varying levels of physical and network security, unmonitored LAN access, and periodic power/internet outages. Furthermore, the system stores sensitive attendance and identity data of minors.

This document details the threat model, attack vectors, mitigations, and residual risks for the `devices` cloud module and on-premise `/bridge-agent`.

---

## 2. Threat Analysis & Mitigations

### 2.1 Threat: Spoofed Device / Forged Attendance Events

- **Attack Scenario:** An attacker on the internet or school LAN attempts to forge attendance punches (e.g. marking absent students present or faking teacher arrival times) by directly POSTing to `/devices/events`.
- **Mitigation:**
  - Every physical terminal or bridge instance has a unique 256-bit cryptographically random shared secret.
  - The ingest endpoint enforces HMAC-SHA256 signature verification over a canonical string:
    `${METHOD}\n${PATH}\n${TIMESTAMP}\n${NONCE}\n${BODY_HASH}`
  - The secret is never transmitted over the wire after registration; only the HMAC signature is sent.
  - The signature is verified with constant-time equality (`crypto.timingSafeEqual`) to prevent timing side-channel attacks.
  - Requests without valid signatures or for revoked/unknown devices are rejected with HTTP 401 Unauthorized.

### 2.2 Threat: Replay Attack (Re-transmitting Valid Punches)

- **Attack Scenario:** An attacker eavesdrops or captures a valid signed HTTP payload and replays it minutes or days later to create unauthorized attendance marks.
- **Mitigation:**
  - **Clock Skew Window:** The server validates the `x-timestamp` header against server UTC time. Requests older than 5 minutes or in the future are rejected.
  - **Single-Use Nonce:** Every request requires an `x-nonce` header. The server records seen nonces in the `device_nonces` table with a composite unique index `(tenant_id, device_id, nonce)`. Replayed nonces fail immediately with HTTP 401.
  - **Idempotency Guarantee:** Even if a request were somehow reprocessed, the database enforces unique composite constraint `(tenant_id, device_id, person_id, event_time)` on `device_attendance_events`. Duplicates are detected and skipped without duplicating attendance.

### 2.3 Threat: Stolen Credentials (Compromised Machine / Secret Leak)

- **Attack Scenario:** A bridge agent PC at a school is physically stolen or inspected by an unauthorized user to extract device secrets.
- **Mitigation:**
  - **Cloud-side Field Encryption:** The cloud database stores the shared secret encrypted using AES-256-GCM (`credentialCipher`) via `FieldEncryptionService`. Even with direct database read access, secrets cannot be recovered without application master encryption keys.
  - **Single Display:** The plaintext secret is displayed once to the admin during registration or rotation.
  - **Instant Revocation:** Administrators can revoke compromised devices immediately (`POST /devices/:id/revoke`), terminating authentication capabilities in sub-millisecond time.
  - **Secret Rotation:** Admins can rotate device secrets on demand with an explicit reason logged to the immutable audit trail.
  - **Least Privilege Service Account:** The local bridge agent runs under a non-admin operating system service account with file permissions restricted to `0600` on queue and log directories.

### 2.4 Threat: Tampered Local Queue (Offline Disk Manipulation)

- **Attack Scenario:** During an internet outage, an attacker with local file access modifies attendance records in the offline queue to mark someone present or change punch times.
- **Mitigation:**
  - All offline queue files are encrypted with **AES-256-GCM** authenticated encryption using a key derived from a machine passphrase via PBKDF2 (100,000 iterations).
  - AES-GCM includes a 128-bit authentication tag. Any single-bit modification of the ciphertext or IV causes authentication failure.
  - When tampering is detected, the bridge agent **quarantines** the corrupt file to `quarantine/<filename>.corrupt` with a timestamped reason report, preventing queue corruption from halting the pipeline, and continues processing remaining genuine events.

### 2.5 Threat: Rogue LAN Device / Network Interception

- **Attack Scenario:** An attacker connects a rogue device or laptop to the school's LAN to intercept communication or inject malicious packets into biometric hardware.
- **Mitigation:**
  - **Outbound-Only HTTPS:** The bridge agent opens zero inbound listening ports on the school LAN or internet. It initiates outbound HTTPS connections on port 443 only.
  - **Strict TLS Validation:** Transport connections strictly enforce TLS certificate authority validation (`rejectUnauthorized: true`), preventing TLS termination or ARP spoofing / MITM on local network gateways.
  - **VLAN Isolation Recommendation:** Terminals (ZKTeco port 4370) must reside on an isolated physical or 802.1Q VLAN reachable only by the bridge host's dedicated secondary interface.

### 2.6 Threat: Biometric Template Exfiltration (Child Privacy Violation)

- **Attack Scenario:** Biometric templates (fingerprint minutiae, facial feature vectors) are leaked, hacked, or stored in cloud databases, violating Bangladeshi child privacy guidelines.
- **Mitigation:**
  - **Architectural Zero-Storage:** Biometric matching happens **strictly on-device**. Raw minutiae or facial models never leave the terminal.
  - **Strict Ingest Schema:** `DeviceEventItemDto` and `DeviceIngestService.verifyNoBiometricData` actively inspect all incoming JSON keys. Any request containing fields matching `template`, `biometric`, `fingerprint`, `face_template`, etc. is rejected with HTTP 400.
  - **Opaque Cloud Identifiers:** The bridge agent and device only transmit numeric user PINs (e.g. `1024`) or card UIDs. Identity resolution is decoupled and performed cloud-side.

### 2.7 Threat: RFID Card Cloning & Tracking

- **Attack Scenario:** RFID serial numbers (UIDs) are leaked from cloud records and used to clone physical student ID cards.
- **Mitigation:**
  - Plaintext RFID UIDs are **never persisted**.
  - A server-side keyed HMAC hash (`HMAC-SHA256(pepper, "RFID_CARD_PEPPER:" + UID)`) is computed. Only the hash and last 4 characters (`cardLastFour`) are saved.
  - Card deactivation and lost-card reporting operate immediately, preventing attendance recording with compromised physical tokens.

### 2.8 Threat: Denial of Service via Flooding

- **Attack Scenario:** A compromised terminal or malicious script floods the ingest endpoint with millions of bogus punches.
- **Mitigation:**
  - **Per-Device Rate Limiting:** A sliding window rate limiter (backed by Redis with in-memory fallback) limits each device to a maximum of 120 requests per minute.
  - **Batch Limit:** Batches are strictly capped at 500 events per request.

### 2.9 Threat: Malicious Auto-Update Injection

- **Attack Scenario:** An attacker intercepts the bridge agent update mechanism to execute remote code on the school machine.
- **Mitigation:**
  - Auto-updates are strictly disabled unless the update bundle carries a valid cryptographic signature.
  - `SecureConfig.verifyUpdatePackage` verifies the RSA-SHA256 signature against the Smart Campus vendor public key before any update binary is loaded.

---

## 3. Verification & Test Coverage Summary

| Security Control               | Test Case                                                                              | Status   |
| :----------------------------- | :------------------------------------------------------------------------------------- | :------- |
| Missing Auth Headers           | `rejects requests with missing authentication headers`                                 | Verified |
| Clock Skew (> 5 min)           | `rejects requests with clock skew > 5 minutes`                                         | Verified |
| Revoked / Inactive Device      | `rejects unknown or revoked devices`                                                   | Verified |
| Replayed Nonce                 | `rejects replayed nonces`                                                              | Verified |
| Tampered HMAC Signature        | `accepts valid HMAC signature and rejects forged/tampered signature`                   | Verified |
| Biometric Template Rejection   | `strictly rejects any biometric template fields in the payload`                        | Verified |
| RFID Keyed Hash Storage        | `hashes RFID UIDs using keyed pepper and stores no plain UID`                          | Verified |
| Instant Card Deactivation      | `immediately prevents attendance resolution when card is deactivated or lost`          | Verified |
| Anti-Passback Detection        | `detects rapid duplicate punch within 2 minutes`                                       | Verified |
| Impossible Travel Detection    | `detects impossible travel between different device locations within 5 minutes`        | Verified |
| Unknown Person Anomaly         | `flags unmapped/unknown person IDs as anomalies instead of silently ignoring`          | Verified |
| Multi-Tenant RLS Isolation     | `prevents Tenant B from querying or modifying Tenant A devices`                        | Verified |
| Queue AES-GCM Tamper Detection | `detects file tampering via GCM auth tag, quarantines corrupted files, and continues`  | Verified |
| Queue Restart Recovery         | `survives agent restart and recovers pending queue items from disk`                    | Verified |
| Signed Update Verification     | `verifies cryptographically signed update packages and rejects unsigned/tampered ones` | Verified |
