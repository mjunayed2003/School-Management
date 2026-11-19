# Welfare & Safeguarding Data Privacy Policy

## 1. Scope & Purpose

This document sets forth the data protection standards, legal safeguards, and technical controls governing **Restricted-class** student welfare data processed by the Smart Campus Management Platform. The platform serves schools, madrasas, colleges, and polytechnics across Bangladesh, storing sensitive personal and health information of minor students.

Under our privacy charter, safeguarding the dignity, medical privacy, and mental health confidentiality of children takes precedence over administrative convenience.

---

## 2. Categories of Welfare Data Stored

| Category                       | Data Fields                                                                                                                                                 | Classification       | Storage Protection                                                                                |
| :----------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------- | :------------------------------------------------------------------------------------------------ |
| **Discipline Records**         | Incident date, category, severity, action taken, follow-up, detailed incident description, staff internal notes                                             | Restricted           | AES-256-GCM application-level encryption for description and internal notes                       |
| **Health Records**             | Allergies, chronic illnesses, regular medications, vaccination history, blood group, disabilities/special needs, emergency contacts, primary doctor details | Restricted (Medical) | AES-256-GCM application-level encryption for all diagnostic, medication, allergy, and doctor text |
| **Counseling & Mental Health** | Session type, date, counselor identity, session clinical notes, action plan, guardian shared summary                                                        | Highly Confidential  | AES-256-GCM application-level encryption for session notes and action plans                       |
| **Access Logs**                | Timestamp, actor ID, actor role, student ID, module, action, reason code, IP address, user agent                                                            | Audit                | Append-only immutable log                                                                         |

---

## 3. Lawful Basis & Safeguarding Justification

1. **Vital Interests & Duty of Care**: Processing emergency allergies, chronic conditions, and emergency contact numbers is necessary to preserve the life and safety of the student while under institutional supervision.
2. **Child Protection & Legal Obligation**: Documenting disciplinary safety infractions and behavioral interventions is required to maintain a safe educational environment and prevent bullying, abuse, or violence.
3. **Informed Consent**: Comprehensive health records are entered with guardian consent. Guardians maintain the right to review their child's medical profile and request updates.
4. **Mental Health Confidentiality**: Counseling notes are recognized as confidential communications between the certified counselor and the minor.

---

## 4. Who Sees What (Access Scoping Matrix)

| Role                                         | Discipline Incidents                                                         | Full Health Record | Emergency Health Summary                                 | Counseling Notes                                                   |
| :------------------------------------------- | :--------------------------------------------------------------------------- | :----------------- | :------------------------------------------------------- | :----------------------------------------------------------------- |
| **Principal / Vice Principal**               | Full access (internal notes decrypted)                                       | Full access        | Full access                                              | **DENIED by default** (requires written Break-Glass authorization) |
| **Health Staff (`NURSE`, `HEALTH_OFFICER`)** | Denied unless reported by them                                               | Full access        | Full access                                              | Denied                                                             |
| **Class Teacher**                            | Own section students only                                                    | **DENIED**         | **Access Granted** (Allergies & emergency contacts only) | Denied                                                             |
| **Subject Teacher**                          | Incidents they reported only                                                 | **DENIED**         | **DENIED**                                               | Denied                                                             |
| **Counselor**                                | Incidents they reported only                                                 | Denied             | Denied                                                   | **Full access** to counseling sessions                             |
| **Guardian**                                 | Linked child only (if `notifyGuardian` enabled; **internal notes stripped**) | Linked child only  | Linked child only                                        | **DENIED** (only view explicit `sharedSummary` if published)       |
| **Student**                                  | Own records only (**internal notes stripped**)                               | Denied             | Denied                                                   | **DENIED** (only view explicit `sharedSummary` if published)       |

---

## 5. Security Safeguards

### Application-Level Field Encryption

- Database administrators, backup operators, and compromised database replicas cannot read welfare records in plaintext.
- Sensitive fields are encrypted using `FieldEncryptionService` prior to executing SQL INSERT or UPDATE statements.
- The ciphertext format conforms to `version:iv:tag:ciphertext` using AES-256-GCM with unique 96-bit initialization vectors (IVs) per field.

### Anti-Exfiltration & Bulk Export Prohibition

- Welfare records cannot be exported in bulk CSV, Excel, or JSON formats.
- Lists are strictly paginated with hard maximum page sizes (`max: 100`).
- Every read operation triggers a synchronous record in `welfare_access_logs`.

### Privacy in Communications & Logs

- **System Logs**: Application loggers (`PinoLogger`) are configured with deep redaction rules that strip health, counseling, and discipline fields.
- **SMS & Email Notifications**: Automated parent notifications regarding discipline or health incidents use privacy-safe boilerplate (e.g. _"Smart Campus: An important update has been posted regarding your child. Please contact the school office."_). Details are never transmitted over unencrypted telecom channels.

### Break-Glass Emergency Override Protocol

- When an emergency requires executive leadership to review counseling notes:
  - The Principal must submit a formal written justification (`reason`).
  - Access is time-bounded (15 to 180 minutes).
  - The assigned counselor is notified immediately.
  - A permanent entry is inscribed in the tamper-evident audit chain.

---

## 6. Retention, Anonymization & Right to Erasure

1. **Automated Anonymization**: Records surpassing the tenant's anonymization threshold (default 5 years after departure/inactivity) are irreversibly anonymized in place. Ciphertext fields are overwritten with anonymization markers.
2. **Hard Deletion**: Records surpassing the hard deletion horizon (default 10 years) are physically deleted from the database.
3. **Right to be Forgotten**: Upon receipt of an approved privacy erasure request for a departing minor, `WelfareRetentionService.hardDeleteStudentWelfareData` permanently removes all associated discipline, health, and counseling records.
