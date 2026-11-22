# Personal Data Breach & Security Incident Response Plan

**Status**: OPERATIONAL PROCEDURE DRAFT FOR LEGAL COUNSEL REVIEW  
**Legal Disclaimer**: This incident response plan sets forth technical and administrative workflows for identifying, containing, assessing, and disclosing security incidents and personal data breaches. It does NOT claim statutory compliance and does NOT constitute legal advice. Timelines and reporting mandates marked with `[LEGAL_REVIEW_NEEDED]` or `[PLACEHOLDER]` must be reviewed by qualified legal counsel in Bangladesh.

---

## 1. Purpose & Definitions

1. **Purpose**: Establish a structured, rapid, and legally defensible procedure to detect, contain, investigate, remediate, and report security events affecting the Smart Campus Management Platform.
2. **Key Definitions**:
   - **Security Incident**: Any event that compromises the confidentiality, integrity, or availability of an information system (e.g., DDoS attack, brute force attempt, automated scanning, server outage).
   - **Personal Data Breach**: A security incident leading to the accidental, unauthorized, or unlawful destruction, loss, alteration, disclosure of, or access to personal data transmitted, stored, or processed (especially sensitive records of **minor children**).

---

## 2. Breach Response Team (BRT) & Escalation Hierarchy

| Role in Team                           | Responsibilities                                                                                                               | Designated Contact `[PLACEHOLDER]`             |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------- |
| **Incident Commander (IC)**            | Directs the overall response, declares incident severity, coordinates technical containment, approves external communications. | Chief Technology Officer / Head of Engineering |
| **Technical Lead / Security Engineer** | Leads forensic analysis, isolates compromised systems, analyzes logs, patches vulnerabilities, restores clean backups.         | Lead Platform Security Engineer                |
| **Legal Counsel / Privacy Officer**    | Assesses legal reporting duties under Bangladesh law (Cyber Security Act, ICT Act, BTRC rules), oversees statutory notices.    | Retained Legal Counsel in Bangladesh           |
| **Communications & Customer Lead**     | Manages communications with affected school principals, draft parent advisory notices, handles media inquiries.                | Head of Customer Operations / Support          |

---

## 3. Incident Severity Classification Matrix

| Severity Level         | Criteria & Operational Indicators                                                                                                                                             | Target Containment Window | Mandatory Notification Path                                                                                                   |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| **Level 1 (Low)**      | Isolated credential failure, automated probe blocked by WAF, localized bug with zero data leakage, no personal records exposed.                                               | < 24 hours                | Internal engineering log; no external reporting required.                                                                     |
| **Level 2 (Medium)**   | Single non-administrative account compromised without data export; transient exposure of Class 2 Internal data (e.g., class schedule).                                        | < 8 hours                 | Report to affected tenant Principal within 48 hours `[PLACEHOLDER]`.                                                          |
| **Level 3 (High)**     | Confirmed unauthorized access to Class 3 Confidential student or financial data (e.g., grade sheet or invoice leak), or multi-account compromise.                             | < 4 hours                 | Written notice to affected School(s) within **24 hours**; Legal Counsel review.                                               |
| **Level 4 (Critical)** | Confirmed compromise of **Class 4 Restricted data** (e.g., student health, counseling notes, birth registration/NID records, live GPS trails, master database backup breach). | **Immediate (< 1 hour)**  | Immediate executive war-room; written notice to School(s) within **24 hours**; evaluation of statutory regulatory disclosure. |

---

## 4. Five-Phase Response Procedure

### Phase 1: Detection, Triage & Verification

1. **Intake Channels**: Incidents are detected via automated alerts (Pino error spikes, Redis rate-limit triggers, RLS violation monitors), user reports, or responsible disclosure.
2. **Initial Verification**: Security Engineer assesses evidence to rule out false positives, determines if personal data is implicated, and categorizes severity (Level 1–4).
3. **Declaration**: If personal data is compromised, the Incident Commander formally declares a **Personal Data Breach** and convenes the Breach Response Team.

### Phase 2: Containment & Forensic Evidence Preservation

1. **Immediate Containment Steps**:
   - **Revoke Sessions & Rotate Keys**: Terminate all active Redis sessions for implicated users, revoke refresh token families, and rotate compromised JWT secret keys or API keys.
   - **Network & Tenant Isolation**: Apply IP blocks at Cloudflare/Ingress WAF; if a specific tenant is targeted, toggle the tenant to `READ_ONLY` or temporary maintenance mode.
   - **Database Lockdown**: Revoke access from compromised database roles; verify `app_runtime` cannot bypass RLS.
2. **Forensic Evidence Preservation**:
   - Capture forensic memory and disk snapshots of running containers prior to termination.
   - Preserve immutable PostgreSQL append-only audit logs and Redis access streams.
   - Maintain a chronological chain of custody log for all preserved forensic artifacts.

### Phase 3: Impact Assessment & Harm Evaluation

The Legal Counsel and Technical Lead evaluate the scope and impact of the breach:

1. **Data Classes Implicated**: Identify whether leaked records are Class 1 (Public), Class 2 (Internal), Class 3 (Confidential), or Class 4 (Restricted).
2. **Minors at Risk**: Determine whether records belong to minor children (students).
3. **Assessment of Specific Harms**:
   - **Physical Safety**: Exposure of live bus GPS routes, home addresses, or dismissal schedules.
   - **Financial Harm**: Exposure of parent banking, MFS mobile numbers, or employee payroll details.
   - **Psychological & Dignity Harm**: Exposure of mental health counseling session notes or disciplinary investigations.
   - **Identity Theft**: Exposure of 17-digit Birth Registration Numbers (BRN) or Guardian NIDs.
4. **Encryption Verification**: Verify whether compromised fields were encrypted with AES-256-GCM. If encrypted ciphertext was accessed without the decryption key, data confidentiality remains legally and cryptographically intact.

### Phase 4: Notification, Reporting & Communications

#### A. Notification to Affected Educational Institutions (Controllers)

- **Timeline**: Within **twenty-four (24) to forty-eight (48) hours** `[PLACEHOLDER: To be confirmed by Legal Counsel]` of confirmed breach.
- **Form**: Encrypted email and formal telephone briefing directly to the School Principal / Head of Governing Body.
- **Content of Notice**:
  1. Date, time, and duration of the incident.
  2. Categories and approximate number of student, guardian, or staff records affected.
  3. Nature of the breach (e.g., unauthorized access, accidental exposure).
  4. Immediate containment actions executed by the Platform.
  5. Recommended mitigation steps for the school (e.g., advising staff password resets).
  6. Dedicated incident contact details for ongoing updates.

#### B. Notification to Regulatory Authorities in Bangladesh `[LEGAL_REVIEW_NEEDED]`

- The Legal Counsel shall determine whether mandatory notification is required under:
  - **BGD e-GOV CIRT / National Cyber Security Agency** under the Cyber Security Act 2023.
  - **Bangladesh Telecommunication Regulatory Commission (BTRC)** if telecom/SMS systems are implicated.
  - **Ministry of Education / Directorate of Secondary and Higher Education (DSHE)**.
- If mandatory, prepare formal regulatory disclosure within statutory deadlines.

#### C. Notification to Affected Guardians & Students

- If the breach presents a high risk to child physical safety, identity theft, or financial fraud:
  - The Platform shall assist the School in issuing clear, plain-language notices (in English and Bangla) to affected parents.
  - The notice must advise guardians on actionable self-protection steps (e.g., monitoring bKash/Nagad accounts, reporting suspicious communications).

### Phase 5: Post-Incident Remediation & Preventative Hardening

1. **Root-Cause Analysis (RCA)**: Within **five (5) business days** of containment, publish an internal blameless Post-Mortem documenting root cause, exploit vector, timeline, and architectural lessons.
2. **Code & Architecture Remediation**:
   - Deploy code fixes, regression tests, and security guard updates.
   - Re-run full test suites, route scans, and ASVS Level 2 verification scripts.
3. **Audit Log Retention**: The complete forensic investigation package and remediation log shall be archived securely for a minimum of **five (5) years** for legal and regulatory defensibility.
