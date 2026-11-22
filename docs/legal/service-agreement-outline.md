# Master Service Agreement (MSA) Outline & SLA Framework

**Status**: OPERATIONAL OUTLINE FOR LEGAL COUNSEL REVIEW  
**Legal Disclaimer**: This document is an operational term sheet and Service Level Agreement (SLA) outline intended for review, refinement, and formal contract drafting by qualified legal counsel in Bangladesh. It does NOT constitute a binding legal agreement. Terms marked with `[LEGAL_REVIEW_NEEDED]`, `[ASSUMPTION]`, or `[PLACEHOLDER]` require legal and business confirmation.

---

## 1. Agreement Scope & Service Architecture

1. **Parties**:
   - **Customer**: Subscribing Educational Institution (School / College / Madrasa / Polytechnic) located in Bangladesh.
   - **Service Provider**: Smart Campus Platform Operator `[PLACEHOLDER: Smart Campus Technologies Ltd.]`.
2. **Modular SaaS Delivery**:
   - The Service is delivered as a hosted multi-tenant web application and Progressive Web App (PWA) accessible via desktop and mobile browsers.
   - Modules are provisioned based on the subscribed tenant plan:
     - **Core Plan**: Academic structure, admissions, student/guardian management, attendance, basic fee invoicing, exam marks & report cards.
     - **Plus Plan**: All Core features + online fee payments (bKash/Nagad), SMS notification engine, timetable generation, library management, canteen POS.
     - **Enterprise Plan**: All Plus features + school bus live GPS transport tracking, student welfare & counseling, multi-branch governance, custom integrations API & webhooks, priority dedicated support.

---

## 2. Service Level Agreement (SLA) & Availability Targets

### 2.1 Monthly Uptime Commitment

- **Target Uptime**: **99.5%** `[PLACEHOLDER: 99.5% Standard / 99.9% Enterprise]` uptime across any calendar month, 24 hours per day, 7 days per week.
- **Uptime Calculation**:  
  $$\text{Uptime Percentage} = \frac{\text{Total Minutes in Month} - \text{Unscheduled Downtime Minutes}}{\text{Total Minutes in Month}} \times 100\%$$
- **Exclusions from Downtime**:
  1. Scheduled off-peak maintenance (pre-announced at least 48 hours in advance).
  2. Force Majeure events (nationwide internet disruptions, telecommunication blackout, civil unrest).
  3. External third-party gateway outages (bKash/Nagad banking downtime, Bangladeshi mobile operator SMS network congestion).
  4. Customer-side network failures or hardware terminal failures on school premises.

### 2.2 Scheduled Maintenance Windows

- **Standard Maintenance Window**: Fridays from **02:00 to 06:00 Asia/Dhaka time** (off-peak hours).
- **Advance Notice**: Minimum **48 hours** notice displayed on the platform administrator dashboard.
- **Emergency Security Patching**: Critical zero-day vulnerabilities may be patched immediately with prompt retrospective notification.

### 2.3 Service Credits for SLA Breaches `[LEGAL_REVIEW_NEEDED]`

If the monthly uptime falls below the agreed SLA commitment, the Customer is entitled to claim service credits applied toward future invoices:

| Monthly Uptime Percentage | Service Credit Percentage (Applied to Monthly Base Fee) |
| ------------------------- | ------------------------------------------------------- |
| 99.0% to 99.49%           | 10% credit                                              |
| 95.0% to 98.99%           | 25% credit                                              |
| Below 95.0%               | 50% credit                                              |

_Note: Service credits are the Customer's sole and exclusive monetary remedy for platform downtime._

---

## 3. Incident Severity Levels & Response Time Framework

| Severity Level           | Definition & Operational Impact                                                                                                          | Target Initial Response Time | Target Resolution / Workaround Time | Update Frequency |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- | ----------------------------------- | ---------------- |
| **P1 - Critical**        | Platform is entirely down, database inaccessible, or critical data loss / widespread exam day failure affecting all users.               | **< 30 minutes**             | **< 4 hours**                       | Every 60 minutes |
| **P2 - Major**           | Core module unusable (e.g., fee payment collection failure, daily attendance bulk marking broken), but partial system functions operate. | **< 2 hours**                | **< 12 hours**                      | Every 4 hours    |
| **P3 - Minor**           | Non-critical bug, cosmetic UI issue, single report export error, or general operational inquiry with an available workaround.            | **< 8 business hours**       | **< 3 business days**               | Daily            |
| **P4 - Feature Request** | Suggestions for enhancements, additional custom report layouts, or template additions.                                                   | **< 24 business hours**      | Scheduled in product roadmap        | Monthly review   |

---

## 4. Support Hours & Channels

1. **Standard Support Window**:
   - **Sunday through Thursday**: 09:00 to 18:00 Asia/Dhaka time.
   - **Saturdays**: 10:00 to 14:00 Asia/Dhaka time (Limited support).
   - **Fridays & Bangladesh Public Holidays**: Closed for routine support; emergency on-call monitoring for P1 incidents only.
2. **Authorized Channels**:
   - **In-App Platform Support Desk**: Accessible directly from the administrative portal (audited ticket queue).
   - **Official Support Email**: `support@smartcampus.ac.bd` `[PLACEHOLDER]`.
   - **Emergency Hotline / Dedicated WhatsApp**: Reserved for Enterprise tier Principals for active P1 emergencies.
3. **Authorized Callers**:
   - To prevent social engineering and maintain security, only designated school administrators (Principal, Vice-Principal, Head Admin) are authorized to submit platform support tickets and request administrative configuration changes.

---

## 5. Pricing, Billing Terms & Payment Conditions

1. **Fee Model**:
   - **Base SaaS License**: Flat monthly or annual fee based on tier.
   - **Per-Student Active Seat Fee**: Invoiced in Bangladeshi Taka (BDT) based on enrolled active student count (tracked in integer poisha minor units).
   - **Prepaid SMS Wallet**: Purchased in packages (e.g., 5,000 / 10,000 / 50,000 SMS credits); deducted at cost-per-message depending on operator masking rates.
2. **Payment Terms**:
   - Invoices are issued on the 1st of each calendar month or annually in advance.
   - Payment is due within **15 calendar days** of invoice issuance ("Due Date").
   - Payments accepted via corporate bank transfer (BEFTN/NPSB) or authorized payment gateway.
3. **Dunning & Non-Payment Policy**:
   - **Day 1 to 14 Post-Due Date**: Normal operation; friendly automated reminder sent to Principal.
   - **Day 15 to 30 Post-Due Date**: Account enters "Overdue Grace Period"; administrative banner displayed.
   - **Day 31 Post-Due Date**: Account switches to **Read-Only Restricted Mode** (teachers and parents can view records; write operations suspended).
   - **Prohibition on Data Hostage-Taking**: Under no circumstances will the Platform block the export of academic transcripts or delete records during payment disputes without providing a 30-day notice and export opportunity.

---

## 6. Liability Limits & Risk Allocations `[LEGAL_REVIEW_NEEDED]`

1. **Mutual Liability Cap**:
   - The total aggregate monetary liability of either party arising out of or related to this Agreement (whether in contract, tort, negligence, or statutory duty) shall be strictly capped at the **total fees paid or payable by the Customer to the Service Provider in the twelve (12) months preceding the event giving rise to liability** `[PLACEHOLDER]`.
2. **Exclusion of Consequential Damages**:
   - Neither party shall be liable for loss of profits, loss of anticipated savings, loss of reputation, or special, indirect, or consequential damages.
3. **Customer Indemnification**:
   - The Customer shall indemnify and defend the Service Provider against third-party claims arising from Customer’s failure to secure lawful parental consent for processing minor student data, defamatory content published by the school on public notices, or unauthorized use of accounts.

---

## 7. Term, Renewal & Termination

1. **Initial Term**: Standard term of **one (1) calendar year**, renewing automatically for successive one-year terms unless either party provides written notice of non-renewal at least **sixty (60) days** prior to the expiration of the current term.
2. **Termination for Convenience**: Either party may terminate the Agreement upon **sixty (60) days' written notice** `[LEGAL_REVIEW_NEEDED]`.
3. **Termination for Material Breach**: Either party may terminate immediately upon written notice if the other party materially breaches this Agreement and fails to cure such breach within **thirty (30) days** of receiving written notice.
4. **Transition Assistance & Data Return**:
   - Upon termination, Service Provider shall maintain the tenant environment in read-only mode for thirty (30) days to allow comprehensive encrypted data export.
   - Permanent cryptographic deletion of live database records shall occur within sixty (60) days of contract termination.
