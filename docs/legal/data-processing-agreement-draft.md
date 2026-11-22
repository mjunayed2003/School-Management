# Data Processing Agreement (DPA) — Draft for Legal Counsel Review

**Status**: DRAFT CONTRACT SCHEDULE FOR LEGAL COUNSEL REVIEW  
**Legal Disclaimer**: This document is an operational draft of a Data Processing Agreement between an Educational Institution (Data Controller) and the SaaS Platform Provider (Data Processor). It does NOT constitute legal advice and does NOT claim compliance with the European GDPR, UK GDPR, or draft Bangladesh Data Protection Act. All terms marked with `[LEGAL_REVIEW_NEEDED]`, `[ASSUMPTION]`, or `[PLACEHOLDER]` must be reviewed by qualified legal counsel in Bangladesh.

---

## BETWEEN:

1. **THE EDUCATIONAL INSTITUTION** identified in the applicable Master Service Agreement ("**School**" or "**Controller**"); and
2. **SMART CAMPUS PLATFORM OPERATOR** as identified in the Master Service Agreement ("**Service Provider**", "**Platform**", or "**Processor**").

(Collectively referred to as the "**Parties**" and individually as a "**Party**".)

---

## 1. Context, Scope & Purpose

1. **Principal Agreement**: This Data Processing Agreement ("**DPA**") supplements and forms an integral part of the Master Service Agreement or Terms of Service entered into between the School and the Service Provider ("**Principal Agreement**").
2. **Roles of the Parties**:
   - The School is the **Data Controller** of all personal data entered, uploaded, or generated through its instance of the Platform ("**Customer Personal Data**").
   - The Service Provider is a **Data Processor** acting strictly on behalf of and under the documented instructions of the School.
3. **Subject Matter & Duration**: The processing of Customer Personal Data commences on the effective date of the Principal Agreement and continues until all Customer Personal Data is deleted or returned in accordance with Section 8.
4. **Nature & Purpose of Processing**: The Processor processes personal data solely to provide, maintain, and support the cloud-based educational management features requested by the School (academic records, attendance, fee collection, communication, timetable, cafeteria, and student transport).

---

## 2. Categories of Data Subjects & Data Types

1. **Categories of Data Subjects**:
   - Minor students (Kindergarten, Primary, Secondary, Madrasa, College, Polytechnic).
   - Parents, guardians, and emergency contacts.
   - Teachers, faculty, administrators, and non-academic staff members.
2. **Types of Customer Personal Data**:
   - **General Identifiers**: Names (Bangla/English), dates of birth, admission numbers, residential addresses.
   - **Government IDs (Restricted)**: Student Birth Registration Numbers (BRN), Guardian National IDs (NID) (AES-256-GCM encrypted).
   - **Educational Records**: Attendance marks, homework, exam marks, report cards, transcripts.
   - **Financial Data**: Tuition invoices, payment transaction IDs, minor unit poisha ledgers.
   - **Safeguarding & Health Data (Restricted)**: Student allergies, chronic health conditions, dietary restrictions, emergency contacts (AES-256-GCM encrypted).
   - **Media Assets**: Classroom activity photographs, milestone records (opt-in consent only, EXIF stripped).
   - **Transit Data**: Live bus GPS coordinates during scheduled transit (auto-purged after 7 days).

---

## 3. Obligations of the Processor (Platform)

The Processor agrees and warrants that it shall:

1. **Process Exclusively on Instructions**: Process Customer Personal Data solely on the documented, written instructions of the Controller, including with respect to data transfers, unless required to do so by applicable law of Bangladesh.
2. **Personnel Confidentiality**: Ensure that all personnel, engineers, and support agents authorized to process Customer Personal Data are under enforceable statutory or contractual duties of confidentiality.
3. **No Commercial Use or Data Mining**: Never sell, rent, lease, monetize, or utilize Customer Personal Data for advertising, marketing profiling, or commercial data mining.
4. **No Model Training**: Guarantee that zero Customer Personal Data is utilized to train, retrain, or fine-tune public artificial intelligence or machine learning models.
5. **Least-Privilege Platform Access**: Restrict access to tenant data. Platform support agents can view tenant records only through time-limited (max 60 minutes), reason-mandatory, read-only impersonation sessions cryptographically linked to an active support ticket and visible in the School’s audit log.

---

## 4. Technical and Organizational Security Measures (TOMs)

The Processor shall maintain state-of-the-art technical, physical, and administrative measures to safeguard Customer Personal Data:

1. **Multi-Tenant Logical Isolation**: Enforce PostgreSQL Row-Level Security (RLS) on all 300+ tenant tables with forced non-bypassable policies requiring transaction-local tenant context (`SELECT set_config('app.tenant_id', $1, true)`).
2. **Application-Level Encryption (AES-256-GCM)**: Encrypt sensitive fields (NID, BRN, medical conditions, counseling notes, bank accounts) prior to database insertion.
3. **Cryptographic Integrity & Hash Chaining**: Preserve append-only ledgers and audit logs using SHA-256 hash chaining to ensure tamper-evident records.
4. **Transit Encryption**: Enforce mandatory TLS 1.3 across all client-to-server and server-to-database connections; disable insecure ciphers.
5. **Access Hygiene & Authentication**: Hash all passwords using Argon2id with memory-hard parameters; enforce mandatory TOTP 2FA for administrative and financial roles; implement single-use rotating refresh tokens with automatic family revocation upon replay detection.
6. **Vulnerability Management & Pen-Testing**: Conduct regular static code analysis, route permission scans, and periodic adversarial red team penetration testing.

---

## 5. Authorized Sub-Processors

1. **Current Sub-Processors**: The School acknowledges and grants general written authorization for the Processor to engage the third-party infrastructure and service sub-processors listed below:

| Sub-Processor Name                                                             | Service Provided                                                     | Location / Region `[LEGAL_REVIEW_NEEDED]`     | Data Handled                                                      |
| ------------------------------------------------------------------------------ | -------------------------------------------------------------------- | --------------------------------------------- | ----------------------------------------------------------------- |
| **Cloud Hosting Provider** `[e.g., AWS / Cloudflare R2 / Neon / Upstash]`      | Encrypted cloud computing, managed PostgreSQL, Redis, object storage | Singapore / Global / Domestic `[PLACEHOLDER]` | Encrypted database records, encrypted backups, uploaded documents |
| **Bangladeshi SMS Gateway** `[e.g., SSL Wireless / Grameenphone / Banglalink]` | Transactional SMS dispatch                                           | Bangladesh (Domestic)                         | Mobile numbers, attendance alerts, payment notifications          |
| **Online Payment Gateways** `[bKash / Nagad / SSLCommerz]`                     | Fee payment settlement                                               | Bangladesh (Domestic)                         | Student invoice reference, payable amounts                        |
| **Email Relay Provider** `[e.g., Postmark / AWS SES]`                          | System transactional emails                                          | Cloud (TLS In Transit)                        | Email addresses, password reset tokens                            |

2. **Prior Notification of Sub-Processor Changes**: The Processor shall notify the School in writing at least **thirty (30) days** `[PLACEHOLDER]` prior to engaging any new sub-processor or replacing an existing sub-processor.
3. **Right to Object**: The School may object to a new sub-processor on reasonable data protection grounds within fifteen (15) days of receiving notification. If the Parties cannot resolve the objection, the School may terminate the service without penalty.
4. **Sub-Processor Flow-Down**: The Processor shall impose data protection terms on any engaged sub-processor that are no less protective than the obligations contained in this DPA.

---

## 6. Assistance with Data Subject Requests

1. **Parental & Student Rights**: To the extent that the School cannot independently access Customer Personal Data through the Platform UI, the Processor shall, taking into account the nature of the processing, provide reasonable technical assistance to enable the School to respond to:
   - Requests from guardians to inspect their child's educational records.
   - Requests to rectify inaccurate or outdated student or guardian biographical data.
   - Requests to delete or purge non-mandatory records upon graduation or transfer.
2. **Direct Inquiries from Data Subjects**: If a student, parent, or employee contacts the Processor directly regarding their personal data, the Processor shall promptly redirect the individual to the School.

---

## 7. Security Incident & Personal Data Breach Notification

1. **Notification Obligation**: The Processor shall notify the School in writing without undue delay, and in any event within **forty-eight (48) hours** `[PLACEHOLDER: 24 to 72 hours to be confirmed by Legal Counsel]` after becoming aware of a confirmed personal data breach affecting Customer Personal Data.
2. **Information to be Provided**: The breach notification shall describe, to the extent known:
   - The nature of the breach, including categories and approximate number of data subjects and records concerned.
   - The identity of the Data Protection Officer or incident contact point.
   - The likely consequences and potential risks of the incident.
   - The technical measures taken or planned to mitigate the incident and prevent recurrence.
3. **Remediation & Cooperation**: The Processor shall take immediate steps to contain the breach, preserve forensic evidence, and reasonably assist the School in fulfilling its statutory breach reporting duties under Bangladesh law.

---

## 8. Return and Deletion of Customer Personal Data

1. **Contract Termination Export**: Upon expiration or termination of the Principal Agreement, the Processor shall maintain the School’s tenant environment in a read-only state for a period of **thirty (30) days** ("**Export Window**") to enable the School to download a full, encrypted export of all Customer Personal Data in standard machine-readable formats (CSV, JSON, PDF).
2. **Permanent Deletion**: Upon the expiration of **sixty (60) days** `[PLACEHOLDER]` following contract termination, the Processor shall:
   - Cryptographically wipe and delete all live database instances, tables, and partitions belonging to the School.
   - Purge all private storage buckets containing student photos, documents, and transcripts.
   - Overwrite encryption keys utilized for field-level ciphertexts.
3. **Backup Lifecycle**: Customer Personal Data persisting in encrypted, immutable off-site backup snapshots shall be overwritten in the ordinary course of the backup rotation lifecycle (not to exceed 90 days).
4. **Certificate of Destruction**: Upon the School’s written request, the Processor shall provide written certification confirming that all Customer Personal Data has been permanently destroyed.

---

## 9. Audit Rights `[LEGAL_REVIEW_NEEDED]`

1. **Annual Compliance Summary**: Upon written request, the Processor shall make available to the School an executive summary of its annual penetration test, security verification reports, and architecture compliance checklists.
2. **On-Site or Remote Audits**: In the event of a substantiated security concern or as mandated by an authorized Bangladesh government regulator (e.g., Ministry of Education, BTRC), the School or an agreed-upon independent certified security auditor may conduct a targeted audit of the Processor's technical controls, subject to:
   - At least thirty (30) days' advance written notice.
   - Execution of an industry-standard non-disclosure agreement.
   - Reasonable measures to prevent disruption to the Processor's multi-tenant operations and the privacy of other school tenants.

---

## 10. Governing Law & Signatures

This DPA is governed by and construed in accordance with the laws of the **People's Republic of Bangladesh**.

**IN WITNESS WHEREOF**, the Parties have executed this Data Processing Agreement through their duly authorized representatives:

| For the School (Controller)                     | For the Platform Operator (Processor)                    |
| ----------------------------------------------- | -------------------------------------------------------- |
| Authorized Signature: _________________________ | Authorized Signature: _________________________          |
| Name: _______________________________________   | Name: _______________________________________            |
| Title: Principal / Administrator ______________ | Title: Chief Executive / Operations Director _           |
| Date: ________________________________________  | Date: ________________________________________           |
| Institution Name: ____________________________  | Company Name: Smart Campus Platform Ltd. `[PLACEHOLDER]` |
