# Terms of Service (Draft for Legal Counsel Review)

# সেবার শর্তাবলী (আইনজীবী পর্যালোচনার জন্য খসড়া)

> **IMPORTANT LEGAL NOTICE / আইনি সতর্কবার্তা**:  
> This document is a plain-language draft intended for review, revision, and formal adaptation by qualified legal counsel in Bangladesh. It does NOT claim statutory compliance and does NOT constitute legal advice. All operational parameters, liability caps, and legal assertions marked with `[LEGAL_REVIEW_NEEDED]`, `[ASSUMPTION]`, or `[PLACEHOLDER]` must be reviewed by an attorney.  
> এই নথিটি বাংলাদেশ বার কাউন্সিলের অনুমোদিত আইনজীবীর পর্যালোচনার জন্য প্রণীত একটি খসড়া। এটি কোনো চূড়ান্ত আইনি চুক্তি নয় এবং এতে কোনো সংবিধিবদ্ধ আইনি কমপ্লায়েন্স দাবি করা হচ্ছে না।

---

# PART 1: ENGLISH VERSION

## 1. Scope & Acceptance of Terms

These Terms of Service ("Terms") govern access to and use of the **Smart Campus Management Platform** ("Platform", "Service", "we", "us"). The Service is offered to educational institutions across Bangladesh, including Kindergartens, Primary/Secondary Schools, Madrasas, Colleges, and Polytechnics ("Institution", "Customer", "School"), as well as authorized end users (Principals, Teachers, Staff, Guardians, and Students).

By creating an account, signing a Master Service Agreement, or accessing the Platform, you acknowledge that you have read, understood, and agree to be bound by these Terms and our [Privacy Policy](../privacy/privacy-policy-draft.md).

---

## 2. Platform Architecture & Multi-Tenant Separation

The Platform is a multi-tenant Software-as-a-Service (SaaS). Each subscribing Institution is provisioned a logically segregated tenant environment protected by PostgreSQL Row-Level Security (RLS). Under no circumstances is an Institution or user permitted to access, inspect, or query records belonging to another tenant.

---

## 3. Account Registration & Security Obligations

1. **Accurate Credentials**: Users must provide accurate, lawful, and complete information during registration and keep contact details up to date.
2. **Credential Confidentiality**: Account credentials (passwords, TOTP seeds, API keys) must be maintained in strict confidentiality. Sharing accounts or administrative credentials across multiple staff members is strictly prohibited.
3. **Mandatory Two-Factor Authentication (2FA)**: All users assigned administrative or financial roles (Super Admin, Principal, Accountant) must enroll in time-based one-time password (TOTP) two-factor authentication.
4. **Immediate Incident Notification**: Institutions and users must immediately notify the Platform at `security@smartcampus.ac.bd` `[PLACEHOLDER]` upon becoming aware of any compromised credentials, unauthorized session activity, or security breach.

---

## 4. Institutional Obligations & Parental Consent

The Institution acts as the primary legal custodian and Data Controller of all student, parent, and employee records uploaded to the Platform:

1. **Lawful Basis & Guardian Consent**: The Institution warrants that it has secured valid, informed consent from parents or legal guardians before creating minor student profiles, publishing early childhood media, or enabling SMS/GPS tracking.
2. **Accuracy of Data**: The Institution is solely responsible for ensuring the academic and biographical accuracy of all student enrollments, exam scores, and financial fee structures.
3. **Offboarding Compliance**: The Institution is responsible for managing student graduation, archival, and offboarding workflows.

---

## 5. Permitted Use & Prohibited Conduct

Users agree to utilize the Platform solely for lawful educational, pedagogical, and school administrative functions. You agree NOT to:

- **Circumvent Security Controls**: Attempt to bypass tenant isolation, exploit Insecure Direct Object References (IDOR), disable RLS, or probe the infrastructure without written authorization.
- **Reverse Engineer**: Decompile, disassemble, reverse engineer, or extract source code or proprietary database architectures.
- **Scrape or Automate Unauthorized Extraction**: Use automated bots, scrapers, or scripts to bulk-extract student or institutional directories.
- **Impersonate or Falsify Attendance**: Submit fraudulent attendance records, forge proxy attendance tokens, or generate counterfeit academic credentials.
- **Upload Malicious Content**: Transmit malware, viruses, trojans, or unauthorized media containing unconsented imagery of minor children.
- **Bypass Payment or License Limits**: Tamper with student seat caps, wallet balances, or fee calculation routines.

---

## 6. Intellectual Property & Data Ownership

1. **Customer Data Ownership**: The Institution retains sole and exclusive ownership of all student records, academic marks, financial ledgers, photos, and institutional assets uploaded to the Platform ("Customer Data"). The Platform asserts no intellectual property claim over Customer Data.
2. **Platform Intellectual Property**: All rights, title, and interest in and to the Platform software, user interfaces, database designs, APIs, algorithms, documentation, and logos remain the exclusive property of the Platform operator.
3. **Limited License**: The Institution grants the Platform a non-exclusive, non-transferable, royalty-free license solely to host, process, and transmit Customer Data to the extent technically necessary to provide the Service.

---

## 7. Service Availability, Uptime & Maintenance

1. **Availability Target**: We strive to achieve a monthly uptime percentage of **99.5%** `[PLACEHOLDER: SLA Target]` for core application APIs, excluding scheduled maintenance.
2. **Maintenance Windows**: Scheduled infrastructure maintenance, database upgrades, and security patches are conducted during off-peak hours (ordinarily Friday mornings 02:00 to 06:00 Asia/Dhaka time) with prior advance notification to school administrators.
3. **Emergency Patching**: In the event of an active zero-day vulnerability or critical security patch, we reserve the right to apply emergency hotfixes immediately with retrospective notification.

---

## 8. Pricing, Subscription Plans & Billing

1. **Fee Currency & Minor Units**: All platform subscription fees, student seat licenses, and SMS wallet packages are priced and billed in Bangladeshi Taka (BDT) and tracked in integer poisha minor units.
2. **Payment Cycles**: Institutions are billed on monthly or annual terms as agreed in their Service Agreement.
3. **Dunning & Grace Periods**: If a scheduled subscription payment fails, the Institution is provided a **14-day grace period** `[PLACEHOLDER]` with automated notifications to the Principal.
4. **No Data Hostage-Taking**: If an account is suspended for non-payment, the Institution's data is placed in a read-only state. We do NOT immediately delete or hold student educational records hostage; administrators are permitted to export student transcripts and academic archives during suspension.

---

## 9. Term, Cancellation & Data Return

1. **Termination for Convenience**: Either party may terminate a subscription agreement by providing **30 days' written notice** prior to the end of the current billing cycle.
2. **Termination for Cause**: Either party may terminate immediately if the other party materially breaches these Terms and fails to cure the breach within 15 days of written notice.
3. **Data Return & Secure Deletion**: Upon termination:
   - The Institution is provided a **30-day export window** to download a complete, encrypted archive of all student and institutional records in standard open formats (CSV, JSON, PDF).
   - Within **60 days** following contract conclusion, all tenant database records and private cloud storage buckets are cryptographically sanitized and deleted from live platform clusters.

---

## 10. Disclaimers & Limitation of Liability `[LEGAL_REVIEW_NEEDED]`

1. **As-Is Provision**: Except as explicitly warranted, the Platform is provided on an "AS IS" and "AS AVAILABLE" basis.
2. **Consequential Damages**: To the maximum extent permitted under Bangladesh law, neither party shall be liable for indirect, incidental, punitive, or consequential damages.
3. **Liability Cap**: The total aggregate liability of the Platform arising out of or related to this Agreement shall be limited to the total subscription fees actually paid by the Institution to the Platform in the **twelve (12) months preceding the incident** `[PLACEHOLDER: Liability Cap to be confirmed by Legal Counsel]`.

---

## 11. Governing Law & Dispute Resolution

1. **Jurisdiction**: These Terms are governed by and construed in accordance with the laws of the **People's Republic of Bangladesh**, including the Information and Communication Technology (ICT) Act 2006, Cyber Security Act 2023, and Contract Act 1872.
2. **Amicable Negotiation**: In the event of a dispute, the parties agree to seek an amicable resolution through senior executive negotiations within thirty (30) days.
3. **Arbitration**: If unresolved, the dispute shall be referred to and finally resolved by arbitration in **Dhaka, Bangladesh** under the **Arbitration Act 2001** of Bangladesh `[LEGAL_REVIEW_NEEDED]`. The courts located in Dhaka, Bangladesh shall have exclusive jurisdiction over any injunctive relief.

---

---

# PART 2: BANGLA VERSION (বাংলা সংস্করণ)

## ১. সেবার আওতা ও শর্তাবলীর গ্রহণযোগ্যতা

এই সেবার শর্তাবলী ("শর্তাবলী") **স্মার্ট ক্যাম্পাস ম্যানেজমেন্ট প্ল্যাটফর্ম** ("প্ল্যাটফর্ম", "সেবা", "আমরা") ব্যবহারের ক্ষেত্রে প্রযোজ্য। এই সেবাটি বাংলাদেশের সকল কিন্ডারগার্টেন, প্রাথমিক ও মাধ্যমিক বিদ্যালয়, মাদ্রাসা, কলেজ এবং পলিটেকনিক ইনস্টিটিউট ("শিক্ষা প্রতিষ্ঠান", "গ্রাহক", "স্কুল") এবং অনুমোদিত ব্যবহারকারীদের (অধ্যক্ষ/প্রধান শিক্ষক, শিক্ষক, কর্মকর্তা-কর্মচারী, অভিভাবক ও শিক্ষার্থী) জন্য উন্মুক্ত।

অ্যাকাউন্ট তৈরি, মাস্টার সার্ভিস চুক্তি সম্পাদন বা প্ল্যাটফর্ম ব্যবহারের মাধ্যমে আপনি স্বীকার করছেন যে আপনি এই শর্তাবলী এবং আমাদের [গোপনীয়তা নীতিমালা](../privacy/privacy-policy-draft.md) পাঠ করেছেন, বুঝেছেন এবং তা মেনে চলতে সম্মতি জ্ঞাপন করছেন।

---

## ২. প্ল্যাটফর্ম আর্কিটেকচার ও বহু-প্রাতিষ্ঠানিক স্বাতন্ত্র্য (Multi-Tenancy)

প্ল্যাটফর্মটি একটি বহু-প্রাতিষ্ঠানিক সফটওয়্যার সেবা (SaaS)। প্রতিটি শিক্ষা প্রতিষ্ঠানের জন্য ডেটাবেজে সম্পূর্ণ পৃথক ও সুরক্ষিত পরিবেশ (লজিক্যাল আইসোলেশন) বরাদ্দ করা থাকে, যা পোস্টগ্রেসকিউএল রো-লেভেল সিকিউরিটি (RLS) দ্বারা সংরক্ষিত। কোনো অবস্থাতেই এক প্রতিষ্ঠানের ব্যবহারকারী অন্য প্রতিষ্ঠানের তথ্যে প্রবেশ বা অনুসন্ধান করার চেষ্টা করতে পারবেন না।

---

## ৩. অ্যাকাউন্ট নিবন্ধন ও নিরাপত্তা দায়িত্ব

১. **সঠিক তথ্য প্রদান**: নিবন্ধনের সময় ব্যবহারকারীকে অবশ্যই নির্ভুল ও হালনাগাদ তথ্য প্রদান করতে হবে।
২. **পাসওয়ার্ড ও অ্যাকাউন্টের গোপনীয়তা**: অ্যাকাউন্টের লগইন তথ্য (পাসওয়ার্ড, টু-ফ্যাক্টর কোড, এপিআই কি) সম্পূর্ণ গোপন রাখতে হবে। একাধিক ব্যক্তির মধ্যে একক অ্যাডমিন আইডি শেয়ার করা সম্পূর্ণ নিষিদ্ধ।
৩. **বাধ্যতামূলক টু-ফ্যাক্টর অথেনটিকেশন (2FA)**: প্রতিষ্ঠানের সকল প্রধান প্রশাসক (সুপার অ্যাডমিন, প্রিন্সিপাল, প্রধান হিসাবরক্ষক)-এর জন্য ওটিপি-ভিত্তিক টু-ফ্যাক্টর অথেনটিকেশন বাধ্যতামূলক।
৪. **নিরাপত্তা ত্রুটির তাৎক্ষণিক বিজ্ঞপ্তি**: কোনো অ্যাকাউন্টের নিরাপত্তা বিঘ্নিত হলে বা সন্দেহজনক কার্যকলাপ দেখা দিলে তাৎক্ষণিকভাবে প্ল্যাটফর্মের সিকিউরিটি ডেস্কে (`security@smartcampus.ac.bd`) `[PLACEHOLDER]` জানাতে হবে।

---

## ৪. শিক্ষা প্রতিষ্ঠানের দায়িত্ব ও অভিভাবকের সম্মতি

শিক্ষা প্রতিষ্ঠান প্ল্যাটফর্মে সংরক্ষিত সকল শিক্ষার্থী, অভিভাবক ও কর্মচারীদের তথ্যের মূল আইনি হেফাজতকারী ও "ডাটা কন্ট্রোলার":
১. **অভিভাবকের বৈধ সম্মতি**: প্ল্যাটফর্মে অপ্রাপ্তবয়স্ক শিক্ষার্থীর প্রোফাইল তৈরি, কেজির ছবি আপলোড বা জিপিএস ট্র্যাকিং চালুর পূর্বে অভিভাবকের কাছ থেকে আইনসম্মত সম্মতি নিশ্চিত করার দায়িত্ব সংশ্লিষ্ট শিক্ষা প্রতিষ্ঠানের।
২. **তথ্যের নির্ভুলতা**: শিক্ষার্থীদের পরীক্ষার নম্বর, শিক্ষাগত ফলাফল ও বেতন কাঠামোর নির্ভুলতার সম্পূর্ণ দায়িত্ব শিক্ষা প্রতিষ্ঠান প্রশাসনের।
৩. **শিক্ষার্থীর অবমুক্তি ও স্থানান্তর**: শিক্ষার্থীর পাস, ট্রান্সফার সার্টিফিকেট প্রদান ও তথ্য আর্কাইভ সংক্রান্ত প্রাতিষ্ঠানিক দায়িত্ব প্রতিষ্ঠান নিজে সম্পন্ন করবে।

---

## ৫. অনুমোদিত ব্যবহার ও নিষিদ্ধ কার্যক্রম

প্ল্যাটফর্মটি কেবল শিক্ষা ও প্রাতিষ্ঠানিক ব্যবস্থাপনার বৈধ উদ্দেশ্যে ব্যবহার করা যাবে। ব্যবহারকারী নিম্নোক্ত কোনো কর্মকাণ্ডে লিপ্ত হতে পারবেন না:

- **নিরাপত্তা ব্যবস্থা লঙ্ঘনের চেষ্টা**: প্ল্যাটফর্মের নিরাপত্তা প্রাচীর ভাঙা, রো-লেভেল সিকিউরিটি বাইপাস করা বা অনুমতিবিহীন পেনিট্রেশন টেস্টিং চালানো সম্পূর্ণ নিষিদ্ধ।
- **রিভার্স ইঞ্জিনিয়ারিং**: সফটওয়্যার বা সোর্স কোড ডিকম্পাইল করা, রিভার্স ইঞ্জিনিয়ারিং করা বা ডেটাবেজ কাঠামো চুরির চেষ্টা করা।
- **স্বয়ংক্রিয় তথ্য স্ক্র্যাপিং (Scraping)**: রোবট বা স্ক্রিপ্ট ব্যবহার করে শিক্ষার্থীদের তালিকা বা প্রাতিষ্ঠানিক তথ্য একযোগে অননুমোদিতভাবে ডাউনলোড করা।
- **ভুয়া হাজিরা বা ফলাফল বিকৃতি**: অন্যের উপস্থিতির ভুয়া ডিজিটাল টোকেন তৈরি বা ফলাফল জালিয়াতির চেষ্টা করা।
- **ক্ষতিকর কনটেন্ট আপলোড**: ভাইরাস, ম্যালওয়্যার বা শিশুদের সম্মতিবিহীন আপত্তিকর ছবি আপলোড করা।
- **অর্থনৈতিক প্রতারণা**: নির্ধারিত ফি কাঠামো, ওয়ালেট ব্যালেন্স বা পেমেন্ট সিস্টেমের হিসাব পরিবর্তনের চেষ্টা করা।

---

## ৬. মেধা সম্পদ ও তথ্যের মালিকানা

১. **গ্রাহকের তথ্যের নিরঙ্কুশ মালিকানা**: প্ল্যাটফর্মে আপলোডকৃত সকল শিক্ষার্থীর তথ্য, পরীক্ষার নম্বর, আর্থিক খতিয়ান, ছবি ও প্রাতিষ্ঠানিক রেকর্ডের পূর্ণ মালিকানা সংশ্লিষ্ট শিক্ষা প্রতিষ্ঠানের। প্ল্যাটফর্ম এ সকল তথ্যের কোনো মেধা সম্পদ বা স্বত্ব দাবি করে না।
২. **প্ল্যাটফর্মের মেধা সম্পদ**: সফটওয়্যারের সোর্স কোড, ইউজার ইন্টারফেস, ডেটাবেজ আর্কিটেকচার, এপিআই, অ্যালগরিদম, ডিজাইন ও লোগোর নিরঙ্কুশ মেধা সম্পদ ও স্বত্ব প্ল্যাটফর্ম কর্তৃপক্ষের।
৩. **সীমিত লাইসেন্স**: সেবা সচল রাখার প্রযুক্তিগত প্রয়োজনে ডেটা হোস্ট ও প্রসেস করার একটি সীমিত, অ-হস্তান্তরযোগ্য লাইসেন্স প্ল্যাটফর্মকে প্রদান করা হয়।

---

## ৭. সেবার প্রাপ্যতা (Uptime) ও রক্ষণাবেক্ষণ

১. **আপটাইম লক্ষ্যমাত্রা**: আমরা মূল প্ল্যাটফর্ম সেবার জন্য মাসিক **৯৯.৫%** `[PLACEHOLDER: SLA Target]` আপটাইম বজায় রাখার প্রতিশ্রুতি প্রদান করি (পরিকল্পিত রক্ষণাবেক্ষণ ব্যতীত)।
২. **পরিকল্পিত রক্ষণাবেক্ষণ**: ডাটাবেজ আপগ্রেড বা সিস্টেম রক্ষণাবেক্ষণ ছুটির দিনে বা গভীর রাতে (সাধারণত শুক্রবার ভোর ০২:০০ থেকে ০৬:০০ ঘটিকা) পরিচালনা করা হয় এবং স্কুল কর্তৃপক্ষকে পূর্বেই অবহিত করা হয়।
৩. **জরুরি সিকিউরিটি প্যাচ**: কোনো গুরুতর নিরাপত্তা ঝুঁকি দেখা দিলে প্ল্যাটফর্ম তাৎক্ষণিক জরুরি প্যাচ প্রয়োগের অধিকার সংরক্ষণ করে।

---

## ৮. মূল্য নির্ধারণ, সাবস্ক্রিপশন ও বিলিং

১. **মুদ্রা ও পয়সা হিসাব**: সকল প্ল্যাটফর্ম ফি, শিক্ষার্থী সিট লাইসেন্স ও এসএমএস প্যাকেজের মূল্য বাংলাদেশি টাকা (BDT) এবং পয়সা হিসেবে নির্ধারিত হয়।
২. **বিলিং চক্র**: সার্ভিস চুক্তি অনুযায়ী মাসিক বা বার্ষিক ভিত্তিতে বিলিং সম্পন্ন হয়।
৩. **বকেয়া ও গ্রেস পিরিয়ড**: কোনো বিল বকেয়া পড়লে তাৎক্ষণিক সেবা বন্ধ না করে **১৪ দিনের গ্রেস পিরিয়ড** `[PLACEHOLDER]` প্রদান করা হয়।
৪. **তথ্য জিম্মি না করার নিশ্চয়তা**: বিল বকেয়ার কারণে সাময়িক সংযোগ স্থগিত হলেও শিক্ষার্থীদের তথ্য জিম্মি করা হয় না; ডাটা রিড-অনলি মোডে থাকে এবং স্কুল কর্তৃপক্ষ শিক্ষার্থীদের শিক্ষাগত রেকর্ড এক্সপোর্ট করে নিতে পারেন।

---

## ৯. চুক্তি সমাপ্তি ও তথ্য ফেরত প্রদান

১. **সাধারণ সমাপ্তি**: যেকোনো পক্ষ চলতি বিলিং চক্র শেষ হওয়ার **৩০ দিন পূর্বে লিখিত নোটিশ** প্রদান করে সেবা সমাপ্ত করতে পারে।
২. **শর্তভঙ্গের কারণে সমাপ্তি**: কোনো পক্ষ এই শর্তাবলীর গুরুতর লঙ্ঘন করলে এবং ১৫ দিনের মধ্যে তা সংশোধন করতে ব্যর্থ হলে অপর পক্ষ তাৎক্ষণিকভাবে চুক্তি বাতিল করতে পারে।
৩. **তথ্য ফেরত ও চূড়ান্ত অপসারণ**: চুক্তি সমাপ্তির পর:

- স্কুলকে তাদের সকল তথ্য (সিএসভি, জেএসন, পিডিএফ) ডাউনলোড করার জন্য **৩০ দিনের সময়** প্রদান করা হয়।
- চুক্তি সমাপ্তির **৬০ দিনের মধ্যে** প্ল্যাটফর্মের লাইভ সার্ভার ও ক্লাউড স্টোরেজ থেকে উক্ত প্রতিষ্ঠানের সকল তথ্য নিরাপদ পদ্ধতিতে ক্রিপ্টোগ্রাফিকভাবে ধ্বংস ও স্থায়ীভাবে মুছে ফেলা হয়।

---

## ১০. দায়বদ্ধতার সীমাবদ্ধতা `[LEGAL_REVIEW_NEEDED]`

১. **সেবার স্বরূপ**: আইনগত নিশ্চয়তা ব্যতীত প্ল্যাটফর্মটি "যেমন আছে" (AS-IS) ভিত্তিতে প্রদান করা হয়।
২. **পরোক্ষ ক্ষতির দায়মুক্তি**: বাংলাদেশের প্রচলিত আইনের আওতায় কোনো পক্ষই পরোক্ষ, আনুষঙ্গিক বা বিশেষ কোনো আর্থিক ক্ষতির জন্য দায়ী থাকবে না।
৩. **দায়বদ্ধতার সর্বোচ্চ সীমা**: প্ল্যাটফর্মের বিরুদ্ধে কোনো দাবির ক্ষেত্রে প্ল্যাটফর্মের সামগ্রিক আর্থিক দায় সংশ্লিষ্ট শিক্ষা প্রতিষ্ঠান কর্তৃক **বিগত ১২ (বারো) মাসে প্ল্যাটফর্মকে পরিশোধিত মোট সাবস্ক্রিপশন ফি-র সমপরিমাণ অঙ্কে সীমাবদ্ধ থাকবে** `[PLACEHOLDER: আইনি পর্যালোচনা প্রয়োজন]`.

---

## ১১. প্রযোজ্য আইন ও বিরোধ নিষ্পত্তি

১. **প্রযোজ্য আইন**: এই শর্তাবলী গণপ্রজাতন্ত্রী বাংলাদেশের প্রচলিত আইন (তথ্য ও যোগাযোগ প্রযুক্তি আইন ২০০৬, সাইবার নিরাপত্তা আইন ২০২৩ এবং চুক্তি আইন ১৮৭২)-এর অধীনে পরিচালিত ও ব্যাখ্যায়িত হবে।
২. **আপস-মীমাংসা**: যেকোনো বিরোধ দেখা দিলে উভয় পক্ষের শীর্ষ প্রতিনিধিদের মধ্যে ৩০ দিনের মধ্যে বন্ধুত্বপূর্ণ আলোচনার মাধ্যমে নিষ্পত্তির উদ্যোগ নেওয়া হবে।
৩. **সালিশি (Arbitration)**: আলোচনায় নিষ্পত্তি না হলে বিষয়টি বাংলাদেশের **সালিশ আইন ২০০১ (Arbitration Act 2001)** অনুযায়ী **ঢাকা, বাংলাদেশ**-এ সালিশির মাধ্যমে চূড়ান্তভাবে নিষ্পত্তি হবে `[LEGAL_REVIEW_NEEDED]`. কোনো অন্তর্বর্তীকালীন আদেশের জন্য ঢাকার আদালতের একচ্ছত্র এখতিয়ার থাকবে।
