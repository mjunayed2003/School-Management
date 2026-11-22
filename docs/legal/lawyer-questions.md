# Open Legal Questions Memorandum for Legal Counsel in Bangladesh

**Status**: INQUIRY MEMORANDUM PREPARED BY SYSTEM ARCHITECT  
**Addressed To**: Retained Legal Practitioner / Law Firm Licensed by the Bangladesh Bar Council  
**Matter**: Smart Campus Management Platform — SaaS Regulatory, Privacy, Financial & Child Safeguarding Compliance  
**Date**: 2026-11-22  
**Important Disclaimer**: This memorandum contains an exhaustive catalog of open statutory, regulatory, and contractual questions identified by the software development team during system architecture design. These questions must be formally addressed by legal counsel prior to commercial onboarding of schools.

---

## 1. Protection of Minors’ Data & Age of Consent

### 1.1 Capacity to Contract & Digital Parental Consent

- **Background**: The platform serves kindergarten, school, madrasa, and college students, most of whom are minors (under 18 years of age). Under the **Contract Act 1872** (Section 11), a minor is incompetent to contract.
- **Legal Inquiries**:
  1. Does Bangladesh law recognize digital clickwrap consent (e.g., a parent clicking a checkbox inside a mobile PWA or web portal) as a legally binding instrument of parental consent for processing a minor's data?
  2. For high-sensitivity actions (e.g., publishing early childhood media, collecting health summaries, or publishing behavioral infractions), is a **physical, hand-signed paper consent form** legally required to protect the school and platform against civil claims or criminal complaints?
  3. Under the **Digital Security Act 2018**, **Cyber Security Act 2023**, or the draft **Data Protection Act (DPA)**, at what exact age (e.g., 14, 16, or 18) does a student acquire the legal capacity to independently control their educational, disciplinary, or counseling records without parental notification?

### 1.2 Processing Sensitive Health, Counseling & Disciplinary Records

- **Background**: The platform encrypts student health histories (asthma, allergies, disabilities), counseling clinical session notes, and disciplinary investigation narratives using AES-256-GCM.
- **Legal Inquiries**:
  1. What statutory liabilities attach to an educational software vendor in Bangladesh if student medical or psychiatric counseling notes are inadvertently exposed?
  2. Are educational institutions or counselors under an affirmative statutory reporting duty to report child abuse, sexual harassment, or criminal behavior disclosed during student counseling sessions, and does platform record encryption interfere with or facilitate this duty?
  3. Can a parent legally compel a school counselor to disclose confidential psychological notes of a minor child against the child's explicit objection under Bangladesh law?

---

## 2. Cross-Border Data Hosting & Data Localization

### 2.1 Off-Shore Cloud Infrastructure

- **Background**: The platform leverages global cloud providers (e.g., AWS, Cloudflare, Neon, Upstash) whose physical data centers are located primarily in Singapore, the EU, or the United States, utilizing end-to-end TLS 1.3 encryption and AES-256-GCM database encryption at rest.
- **Legal Inquiries**:
  1. Does any current statute in Bangladesh (e.g., ICT Act 2006, Cyber Security Act 2023, National Telecommunication Policy) prohibit the transmission or hosting of Bangladeshi educational records, student National IDs, or 17-digit Birth Registration Numbers (BRN) on cloud servers located outside Bangladesh?
  2. What is the current status and anticipated timeline of the draft **Data Protection Act (DPA)** of Bangladesh regarding **Cross-Border Data Transfers** and **Data Localization**? Does the draft mandate that sensitive personal data of citizens (specifically minors) must be mirrored or stored exclusively within the sovereign territory of Bangladesh?
  3. If data localization is mandated, what transitional grandfathering period is typically afforded to SaaS vendors, and what constitute acceptable domestic cloud alternatives?

---

## 3. Telecommunications & BTRC SMS Regulations

### 3.1 Bulk Masking SMS & Sender IDs

- **Background**: The platform integrates with licensed domestic telecommunications aggregators (e.g., SSL Wireless, Banglalink, Grameenphone) to dispatch automated attendance notifications (e.g., "Your child [Name] arrived at school at 08:05 AM"), exam results, and fee alerts under an institutional alpha-numeric masking sender ID (e.g., `IDEAL_SCHL`).
- **Legal Inquiries**:
  1. Under **Bangladesh Telecommunication Regulatory Commission (BTRC)** directives, what registrations or documentation are required from the SaaS platform versus the educational institution to procure and operate an official alpha-numeric SMS Masking Sender ID?
  2. What are the permissible delivery hours for automated educational SMS? Are automated attendance SMS notifications dispatched at 07:30 AM exempt from commercial telemarketing curfew hours?
  3. How should the platform handle parents who have activated the BTRC **Do-Not-Disturb (DND)** registry on their mobile numbers? Are transactional educational and emergency campus safety notices legally exempt from DND restrictions?
  4. What legal liability exists if an automated SMS containing a student absence alert is misdirected due to an incorrect mobile number entered by school administrative staff?

---

## 4. Tuition Fee Collection, Payment Gateways & Banking Regulations

### 4.1 Payment Intermediary Licensing (PSP / PSO)

- **Background**: The platform enables parents to pay tuition fees online via bKash, Nagad, and credit cards. In some deployment models, fees are settled directly into the school’s merchant account; in other models, schools inquire whether the platform can aggregate fees into an escrow/clearing account and remit net payouts.
- **Legal Inquiries**:
  1. Under the **Bangladesh Payment and Settlement Systems Regulations 2014** (BPSSR) issued by Bangladesh Bank, does a SaaS platform that aggregates or facilitates student fee payments require a formal **Payment Service Provider (PSP)** or **Payment System Operator (PSO)** license?
  2. To avoid triggering licensing requirements as a financial intermediary, is it strictly required that the merchant account be held **directly in the legal name of the Educational Institution**, with the platform acting purely as a technical API gateway pass-through?
  3. What are the statutory rules and time limits governing payment chargebacks, transaction cancellations, and refunds for school fees?

---

## 5. Tax, VAT & Invoicing Compliance

### 5.1 Value Added Tax (VAT) & ITES Exemption

- **Background**: The platform bills educational institutions a SaaS subscription fee per active student seat.
- **Legal Inquiries**:
  1. Under the **Value Added Tax and Supplementary Duty Act 2012** and current National Board of Revenue (NBR) statutory regulatory orders (SROs), is cloud-based educational management software classified as **Information Technology Enabled Services (ITES)** and eligible for VAT exemption, or is it subject to standard VAT (5%, 7.5%, or 15%)?
  2. Are non-profit educational institutions (government-aided schools, madrasas, trust-run colleges) exempt from paying VAT on software procurement, and what exemption certificates must they provide?
  3. Is the platform legally obligated to issue formal **Mushak 6.3** VAT invoices to educational institutions for monthly or annual SaaS billing?
  4. What are the school's statutory duties regarding **Withholding Tax (TDS)** and **VAT Deduction at Source (VDS)** when paying SaaS software invoices?

---

## 6. Record Retention Duties vs. Privacy Erasure Rights

### 6.1 Conflict Between Right to be Forgotten and Education Board Rules

- **Background**: Privacy frameworks recognize a data subject's right to request deletion of personal records. However, educational institutions in Bangladesh operate under the supervision of Education Boards (BISE, Madrasah Education Board, BTEB) and the Ministry of Education.
- **Legal Inquiries**:
  1. What are the mandatory minimum record retention periods under Bangladesh education statutes for:
     - Secondary School Certificate (SSC) and Higher Secondary Certificate (HSC) academic tabulation sheets?
     - General admission registers and transfer certificate counterfoils?
     - Disciplinary expulsion and suspension orders?
  2. If an alumnus or parent demands complete deletion ("Right to be Forgotten") of their child's academic record, does the school’s statutory record-keeping duty under Education Board regulations supersede the individual’s deletion request?
  3. Can the platform legally purge student health, counseling, and behavioral records upon graduation while retaining academic grades and transcripts permanently?

---

## 7. Contractual Liability, Indemnification & Data Breach Exposure

### 7.1 Enforceability of Liability Limitations

- **Background**: Standard SaaS commercial agreements include a limitation of liability clause capping the vendor's total financial exposure to 12 months' subscription fees paid by the customer.
- **Legal Inquiries**:
  1. Under the **Contract Act 1872** and common law principles applied by the Supreme Court of Bangladesh, is a clause capping liability to 12 months' fees legally enforceable in cases involving:
     - Unauthorized exposure or leakage of sensitive minor student records?
     - Physical safety compromises resulting from transport GPS tracking data leakage?
     - Gross negligence or willful misconduct of platform employees?
  2. What standard indemnification language should the platform require from educational institutions to defend against claims brought by parents regarding unconsented photo publication or disputed grades?

### 7.2 Mandatory Data Breach Reporting to Government Authorities

- **Background**: The platform implements a 5-phase breach response plan targeting school notification within 24–48 hours.
- **Legal Inquiries**:
  1. Under the **Cyber Security Act 2023** or regulations governing Critical Information Infrastructure (CII), is an educational SaaS vendor under a mandatory statutory obligation to report a cybersecurity incident or data breach to:
     - **BGD e-GOV CIRT** (Bangladesh Cyber Incident Response Team)?
     - The **National Cyber Security Agency (NCSA)**?
     - The **Ministry of Education** or the local Police / CID?
  2. What is the statutory deadline for such notifications (e.g., 24 hours, 72 hours), and what penalties attach to delayed or non-reporting?
  3. What personal criminal or civil liability can attach to the directors, founders, and software engineers of the platform under the Cyber Security Act 2023 in the event of a catastrophic database leak?

---

## 8. Summary of Action Items for Legal Counsel

1. [ ] **Review and localize** the [Draft Privacy Policy](../privacy/privacy-policy-draft.md) and [Draft Terms of Service](terms-of-service-draft.md) for full consistency with Bangladesh statutes.
2. [ ] **Confirm validity** of the [Guardian Consent Templates](../privacy/consent-templates.md) under the Contract Act 1872.
3. [ ] **Formally establish** whether student data can legally reside in secure offshore cloud hosting (Singapore / AWS / Cloudflare).
4. [ ] **Provide legal opinion** on payment gateway integration to ensure platform operates safely without triggering Bangladesh Bank PSP/PSO licensing requirements.
5. [ ] **Advise on NBR VAT/TDS treatment** for monthly per-seat SaaS subscription invoicing.
