# Security Policy & Vulnerability Reporting Process

The **Smart Campus Management Platform** processes and stores sensitive personal data belonging to educational institutions, parents, teachers, and minors in Bangladesh. Information security, data privacy, and child protection are foundational to our mission.

---

## 1. Supported Versions

Security updates and patches are actively maintained for the following versions:

| Version                     | Supported | Notes                        |
| :-------------------------- | :-------- | :--------------------------- |
| `0.1.x` (Development / MVP) | Yes       | Current development baseline |
| `< 0.1.0`                   | No        | Prototype archives           |

---

## 2. Reporting a Vulnerability

If you discover a security vulnerability, flaw in tenant data isolation, authentication bypass, or potential exposure of personally identifiable information (PII), **do not open a public GitHub issue**.

Please report vulnerabilities directly to our security engineering team through our coordinated disclosure channel:

- **Email:** `security@campus.edu.bd` (or `security-team@smartcampus.internal`)
- **PGP Key Fingerprint:** `4A7B 89C1 E3F2 09B7 1A23 C4D5 67E8 9F01 2345 6789`
- **Subject Line:** `[VULNERABILITY DISCLOSURE] - <Brief Description>`

### Information to Include in Your Report

To accelerate validation and mitigation, please include:

1. Detailed description of the vulnerability and its potential impact.
2. Step-by-step reproduction instructions or a minimal Proof of Concept (PoC).
3. The affected URL, endpoint, or package (`apps/api`, `apps/web`, `packages/shared`).
4. Whether tenant data or minor PII was accessible or affected.
5. Any potential remediations or patches you recommend.

---

## 3. Vulnerability Response Timeline

Our security team adheres to the following response timeline:

- **Initial Acknowledgment:** Within 24 hours of report receipt.
- **Triage & Severity Assessment:** Within 48 hours of acknowledgment.
- **Status Updates:** Every 72 hours until the issue is resolved.
- **Remediation & Patching:**
  - _Critical (e.g., cross-tenant RLS bypass, remote code execution):_ Target patch release within 24–48 hours.
  - _High (e.g., privilege escalation, authenticated IDOR):_ Target patch release within 5 business days.
  - _Medium / Low:_ Included in the next standard sprint release.
- **Public Disclosure:** Coordinated only after the patch is deployed and verified across all production tenant instances.

---

## 4. Security Invariants & Research Scope

When conducting security research:

- Only test against your own local development environments or test tenant accounts.
- Never access, extract, modify, or destroy real student, guardian, or institutional records.
- Avoid Denial of Service (DoS) attacks or automated brute-force scraping against production clusters.
- Comply with applicable local privacy laws and international standards governing the protection of minors.
