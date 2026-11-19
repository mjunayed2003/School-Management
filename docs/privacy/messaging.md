# Messaging Privacy Safeguards & Data Protection Architecture

## 1. Classification & Sensitivity

All parent-teacher communications are classified under the **Confidential** data tier. Because conversations routinely involve discussions about minors, behavioral welfare, family circumstances, academic assessments, and health conditions, message data is subject to stringent architectural safeguards:

1. **Zero Raw Text at Rest**: Message bodies are encrypted before database insertion.
2. **Zero Message Content in External Channels**: Push notifications and SMS gateways never receive message body text.
3. **No Administrative Eavesdropping**: School administrators and principals cannot read private conversations without a formalized, audited moderation trigger.
4. **Guaranteed Ephemeral Lifetime**: Configurable retention purge automatically deletes message contents and attachments past the retention horizon.

---

## 2. Cryptographic Architecture (Encryption at Rest)

### 2.1 Authenticated Encryption

- All message bodies are encrypted using **AES-256-GCM** authenticated encryption via `FieldEncryptionService.encryptField()`.
- Ciphertext bundles follow the structural format:
  `"${key_version}:${iv_hex}:${auth_tag_hex}:${ciphertext_hex}"`
- **Key Isolation**: Encryption keys are rotated and managed with semantic versioning (`v1`, `v2`). Database backups and SQL dumps contain solely ciphertext with unique 96-bit initialization vectors (IVs) and 128-bit authentication tags.
- Decryption occurs strictly in-memory inside authorized service calls for verified participants.

### 2.2 Attachments Security

- Attachments are stored with random UUID keys under private tenant buckets (`messaging/{tenant_id}/{uuid}`).
- Direct public URLs are prohibited.
- Access is granted exclusively through short-lived (15 minutes), HMAC-SHA256 signed streaming endpoints (`/api/v1/messaging/attachments/:id/download?token=...`).

---

## 3. Communication Privacy & Relationship Scoping

### 3.1 Dynamic Relationship Scoping

- Senders cannot input arbitrary target user IDs.
- For guardians, conversation creation dynamically queries:
  - `GuardiansPublicService.getLinkedStudentIdsForGuardian(tenantId, guardianUserId)`
  - `StudentsPublicService.getStudentById(tenantId, studentId)`
  - `TeachersPublicService.getTeacherAssignedSectionIds(tenantId, teacherUserId)`
- A guardian can only message an educator currently assigned to teach their child's section or class. Any attempt to forge target recipients throws `ForbiddenException`.

### 3.2 Anti-Harassment & Block Controls

- Any participant can block another party (`POST /api/v1/messaging/block`).
- When a block is active, the messaging pipeline denies any incoming messages at step 1 with `ForbiddenException`.
- A sender soft-deleting a message (`DELETE /api/v1/messaging/messages/:id`) sets `hiddenBySender: true`. The message remains visible to the recipient and in moderation audit logs so victims can present evidence of abuse or threats.

---

## 4. Notification Sanitization & Quiet Hours

### 4.1 Zero Content Leakage in Push / SMS

- External messaging networks (Twilio, Infobip, local Bangladeshi telco aggregators) are treated as untrusted intermediate carriers.
- **Rule**: No message snippets, keywords, student names, or sender titles may be sent via SMS or push alerts.
- Payloads are strictly restricted to generic transaction alerts:
  ```
  "Smart Campus: You have received a new message on the portal."
  ```

### 4.2 Quiet Hours Holding Policy

- Tenants define quiet hours (e.g. 16:00 UTC to 01:00 UTC; 10:00 PM to 7:00 AM BST).
- Messages sent during quiet hours are committed to the secure database immediately, but the outbound notification pipeline computes `notificationHeldUntil` and suppresses delivery until morning to respect teacher and parent well-being.

---

## 5. Administrative Inspection Defenses

### 5.1 Prohibition of Arbitrary Eavesdropping

- Administrators, Headmasters, and Principals DO NOT have unrestricted read permissions over private parent-teacher conversations.
- Calling `GET /api/v1/messaging/conversations/:id/messages` as an administrator without being a conversation participant verifies the existence of an active report (`MessageReport` with `status: 'PENDING'`).
- If no active report exists, the request is rejected with `ForbiddenException`:
  ```json
  {
    "statusCode": 403,
    "message": "Access denied: Administrators can only inspect conversations under an active report review"
  }
  ```

### 5.2 Audited Moderation Review

- When a report is submitted (by a participant reporting harassment or by the automated abuse detection engine), the inspection is audited:
  ```json
  {
    "action": "ADMIN_REPORT_REVIEW_ACCESS",
    "entityType": "Conversation",
    "entityId": "conv-uuid",
    "userId": "principal-user-id",
    "newValues": { "reportId": "report-uuid" }
  }
  ```
- This guarantees institutional accountability and protects minors and teachers against unwarranted surveillance.

---

## 6. Retention & Automated Purge

- Tenant configurations govern message retention (`retentionDays`, default 365 days).
- Background cleanup job `cleanupExpiredMessages` performs hard deletions of messages whose `createdAt < NOW() - retentionDays`.
- Associated attachment files in object storage are scheduled for permanent eradication.
