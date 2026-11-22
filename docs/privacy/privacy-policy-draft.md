# Privacy Policy (Draft for Legal Counsel Review)

# গোপনীয়তা নীতিমালা (আইনজীবী পর্যালোচনার জন্য খসড়া)

> **IMPORTANT LEGAL NOTICE / আইনি সতর্কবার্তা**:  
> This document is a plain-language draft intended for review, revision, and formal approval by a qualified attorney licensed in Bangladesh. It does NOT claim statutory compliance and does NOT constitute legal advice.  
> এই নথিটি বাংলাদেশ বার কাউন্সিলের অনুমোদিত আইনজীবীর পর্যালোচনার জন্য প্রণীত একটি খসড়া। এটি কোনো চূড়ান্ত আইনি পরামর্শ নয় এবং এতে কোনো সংবিধিবদ্ধ আইনগত কমপ্লায়েন্স দাবি করা হচ্ছে না।

---

# PART 1: ENGLISH VERSION

## 1. Introduction & Overview

Welcome to the **Smart Campus Management Platform** ("Platform", "we", "our", or "us"). We provide cloud-based school administrative software designed for kindergartens, primary and secondary schools, madrasas, colleges, and polytechnics across Bangladesh.

This Privacy Policy explains how information about students, parents, guardians, teachers, and school personnel is collected, protected, and handled. Because our platform manages sensitive educational, health, and personal records of **minor children**, child safety, dignity, and digital privacy are our highest priorities.

---

## 2. Who is Responsible for Your Data? (Controller vs. Processor)

To understand who controls your information, please note the distinction:

- **Your Educational Institution (The School / College / Madrasa)** is the **Data Controller**. The school decides what records are gathered, manages enrollment, assigns teachers, and determines academic policies. If you have questions about what records your school holds or want to update your information, your school is your primary contact.
- **Smart Campus Platform** is the **Data Processor**. We provide the secure software, cloud infrastructure, and technical tools that your school uses. We process records strictly under the school’s instruction and never use student data for our own commercial purposes.

---

## 3. What Information is Collected?

Depending on which features your school enables, the following information may be processed:

1. **Student Personal Information**:
   - Full legal name (Bangla and English), date of birth, gender, blood group, religion.
   - Government Birth Registration Number (BRN) or Smart National ID (NID) (encrypted).
   - Residential address, emergency contacts, admission roll number, and class section.
2. **Guardian Information**:
   - Parents' and legal guardians' names, National ID (NID), relationship to student.
   - Mobile phone number (for urgent SMS and attendance alerts) and email address.
3. **Academic & Performance Records**:
   - Exam marks, report cards, grade point averages (GPA), class attendance logs, teacher remarks, homework, and fee invoices.
4. **Student Health & Dietary Data (High Sensitivity)**:
   - Severe allergies, chronic conditions (e.g., asthma), special physical needs, and emergency medical contacts (accessible only to school health staff and administrators; encrypted at rest).
5. **School Bus Live Location**:
   - Real-time GPS location of school buses during active transit to notify parents of arrival times.
6. **Early Years (Kindergarten) Media**:
   - Classroom activity photos and developmental milestones (strictly requiring affirmative parental consent).
7. **School Personnel Data**:
   - Teacher and staff names, phone numbers, attendance logs, educational qualifications, and payroll account numbers.

---

## 4. How We Use the Information

Information is processed solely for legitimate educational and institutional purposes:

- Delivering daily school operations, class timetables, and report cards.
- Sending parents automated SMS alerts when a child arrives at or leaves school.
- Providing parents with live school bus location tracking while their child is on board.
- Processing tuition fee payments through authorized Bangladeshi payment gateways (e.g., bKash, Nagad).
- Ensuring child safety during school hours and preventing health emergencies (e.g., allergen alerts in the canteen).
- Assisting the school in preparing required official education board (BISE/Madrasah Board) census reports.

---

## 5. Absolute Prohibitions on Data Misuse

We enforce strict contractual and technical rules to safeguard children:

- **NO Commercial Advertising**: We never show advertisements to students, parents, or teachers.
- **NO Data Selling or Renting**: We never sell, rent, monetize, or trade student personal records to any data broker, marketing firm, or third party.
- **NO Behavioral Profiling**: We never build behavioral profiles of students for commercial or targeting purposes.
- **NO AI Training on Student Data**: Our artificial intelligence tools assist teachers with lesson plans; they **never** train machine learning models on student personal information, and all identifying details are automatically removed before AI processing.

---

## 6. Special Safeguards for Minors

1. **Child Photos and Media**:
   - Photos of children are private by default. A child cannot be tagged in school photos unless the guardian has signed an explicit opt-in consent form.
   - All camera metadata (GPS coordinates, smartphone serial numbers) is automatically stripped from photos before storage.
   - If a parent revokes consent, photos featuring their child are immediately removed from viewing.
2. **School Bus Location Privacy**:
   - Parents can only see bus GPS coordinates while their child's bus trip is actively underway.
   - The moment a child is marked as dropped off, live coordinates are immediately suppressed for that parent to protect the privacy of remaining classmates.
   - Raw bus GPS route histories are permanently deleted after **7 days**.
3. **Counseling and Health Privacy**:
   - Mental health counseling notes are encrypted and accessible only to certified school counselors. School administrators cannot view private clinical notes without a formal emergency protocol.

---

## 7. When is Information Shared Outside the Platform?

We do not share personal information except with authorized third-party service providers necessary to operate the school system:

- **Telecommunications / SMS Providers**: To deliver attendance alerts and urgent school notices to parental mobile phones across Bangladeshi mobile networks.
- **Payment Gateways (bKash / Nagad / SSLCommerz)**: When parents choose to pay tuition fees online. We transfer only the invoice ID and payable amount; we never store your banking passwords or PINs.
- **Encrypted Cloud Infrastructure Providers**: For secure database hosting, backups, and storage under strict enterprise security agreements.
- **Legal Compliance**: We may disclose records if legally mandated by a valid court order or statutory government authority under Bangladesh law, with notice provided to the school whenever legally permissible.

---

## 8. Data Security Safeguards

We implement multi-layered technical and organizational defenses:

- **Application-Level Encryption**: Sensitive identifiers (NIDs, birth certificate numbers, medical histories, bank details) are encrypted using industry-standard **AES-256-GCM** before being written to the database.
- **Strict Multi-Tenant Isolation**: PostgreSQL Row-Level Security guarantees that no school or user can ever see or access another school's data.
- **Access Controls & Mandatory 2FA**: School staff can access only the specific records needed for their job. Administrators and finance personnel are required to use two-factor authentication (TOTP).
- **Append-Only Audit Logs**: Every view or modification of sensitive student welfare or financial records is permanently logged and cannot be erased or altered.

---

## 9. Parental & User Rights

Subject to institutional verification and Bangladesh legal standards `[LEGAL_REVIEW_NEEDED]`, parents and legal guardians have the right to:

1. **Review Records**: Inspect the educational and personal records maintained about their child.
2. **Request Correction**: Request correction of inaccurate, incomplete, or outdated information.
3. **Withdraw Consent**: Withdraw optional consents (e.g., photo sharing or marketing SMS) at any time through the Guardian Portal or by notifying the school.
4. **Data Portability**: Request a copy of their child’s academic transcript and attendance records upon transferring to another institution.
5. **Inquire About Data Practices**: Raise concerns or lodge grievances directly with the school administration or our Data Protection Officer.

---

## 10. Data Retention and Account Closure

- Academic grades, transcripts, and enrollment registers are retained by the school in accordance with Bangladesh education board mandates `[LEGAL_REVIEW_NEEDED: Typically 5-30 years]`.
- Ephemeral logs (such as GPS trails and transient server logs) are purged automatically on short cycles (7 to 30 days).
- Upon termination of a school’s service agreement, the school is provided a complete, encrypted export of all institutional data. All tenant records are securely purged from live platform databases within **60 days** of contract conclusion.

---

## 11. Contact & Inquiries

For questions regarding your child’s records, please contact your **School Administration** directly.  
For technical inquiries or concerns regarding platform security, contact our technical desk at:

- **Email**: `privacy@smartcampus.ac.bd` `[PLACEHOLDER]`
- **Address**: Dhaka, Bangladesh `[PLACEHOLDER]`

---

---

# PART 2: BANGLA VERSION (বাংলা সংস্করণ)

## ১. ভূমিকা ও সাধারণ পরিচিতি

**স্মার্ট ক্যাম্পাস ম্যানেজমেন্ট প্ল্যাটফর্ম** ("প্ল্যাটফর্ম", "আমরা", "আমাদের")-এ আপনাকে স্বাগতম। আমরা বাংলাদেশের কেজি স্কুল, প্রাথমিক ও মাধ্যমিক বিদ্যালয়, মাদ্রাসা, কলেজ এবং পলিটেকনিক ইনস্টিটিউটের জন্য আধুনিক ও নিরাপদ ক্লাউড-ভিত্তিক শিক্ষা ব্যবস্থাপনা সফটওয়্যার সেবা প্রদান করি।

এই গোপনীয়তা নীতিমালায় ব্যাখ্যা করা হয়েছে কীভাবে শিক্ষার্থী, অভিভাবক, শিক্ষক এবং শিক্ষা প্রতিষ্ঠানের কর্মকর্তা-কর্মচারীদের ব্যক্তিগত ও প্রাতিষ্ঠানিক তথ্য সংগ্রহ, সংরক্ষণ এবং সুরক্ষিত রাখা হয়। আমাদের প্ল্যাটফর্মে অপ্রাপ্তবয়স্ক কোমলমতি শিক্ষার্থীদের শিক্ষাগত ও সংবেদনশীল তথ্য সংরক্ষিত থাকে, বিধায় শিশুদের ডিজিটাল নিরাপত্তা, মর্যাদা এবং ব্যক্তিগত গোপনীয়তা রক্ষা করা আমাদের প্রধান অগ্রাধিকার।

---

## ২. তথ্যের নিয়ন্ত্রণকারী কে? (কন্ট্রোলার বনাম প্রসেসর)

আপনার তথ্যের আইনি সুরক্ষার ক্ষেত্রে দুটি পক্ষের দায়িত্ব সুস্পষ্টভাবে নির্ধারিত:

- **আপনার শিক্ষা প্রতিষ্ঠান (স্কুল/কলেজ/মাদ্রাসা)** হলো **ডাটা কন্ট্রোলার (তথ্য নিয়ন্ত্রণকারী)**। প্রতিষ্ঠান নির্ধারণ করে কী তথ্য সংগ্রহ করা হবে, ভর্তি প্রক্রিয়া পরিচালনা করে এবং শিক্ষাক্রমিক সিদ্ধান্ত নেয়। কোনো তথ্য পরিবর্তন, সংশোধন বা পর্যালোচনার জন্য সংশ্লিষ্ট শিক্ষা প্রতিষ্ঠানই মূল কর্তৃপক্ষ।
- **স্মার্ট ক্যাম্পাস প্ল্যাটফর্ম** হলো **ডাটা প্রসেসর (তথ্য প্রক্রিয়াকরণকারী)**। আমরা কেবল নিরাপদ সফটওয়্যার, ক্লাউড অবকাঠামো এবং প্রযুক্তিগত সরঞ্জামাদি সরবরাহ করি। শিক্ষা প্রতিষ্ঠানের সুনির্দিষ্ট নির্দেশনা ও অনুমোদন ছাড়া আমরা কোনো তথ্য নিজস্ব বাণিজ্যিক উদ্দেশ্যে ব্যবহার করি না।

---

## ৩. কী কী তথ্য সংগ্রহ ও প্রক্রিয়া করা হয়?

শিক্ষা প্রতিষ্ঠান কর্তৃক নির্বাচিত মডিউলের ওপর ভিত্তি করে নিম্নোক্ত তথ্যাবলি প্রক্রিয়া করা হতে পারে:

১. **শিক্ষার্থীর মৌলিক তথ্য**:

- পূর্ণ নাম (বাংলা ও ইংরেজি), জন্ম তারিখ, লিঙ্গ, রক্তের গ্রুপ, ধর্ম।
- জন্ম নিবন্ধন নম্বর (১৭ ডিজিটের বিআরএন) অথবা জাতীয় পরিচয়পত্র (এনআইডি) নম্বর (এনক্রিপ্ট করা অবস্থায় সংরক্ষিত)।
- বর্তমান ও স্থায়ী ঠিকানা, জরুরি যোগাযোগের নম্বর, শ্রেণি, রোল এবং শাখা।
  ২. **অভিভাবকের তথ্য**:
- পিতা, মাতা বা আইনসম্মত অভিভাবকের নাম, জাতীয় পরিচয়পত্র (এনআইডি)।
- মোবাইল ফোন নম্বর (উপস্থিতি ও জরুরি এসএমএস বার্তার জন্য) এবং ইমেইল।
  ৩. **শিক্ষাগত ও প্রাতিষ্ঠানিক ফলাফল**:
- পরীক্ষার নম্বর, রিপোর্ট কার্ড/গ্রেড শিট, জিপিএ, ক্লাসের দৈনিক উপস্থিতি, আচরণগত মূল্যায়ন ও বেতন রসিদ।
  ৪. **স্বাস্থ্য ও পথ্য সংক্রান্ত তথ্য (অতি সংবেদনশীল)**:
- গুরুতর অ্যালার্জি, দীর্ঘমেয়াদী শারীরিক অসুস্থতা (যেমন অ্যাজমা), বিশেষ শারীরিক চাহিদা এবং ডাক্তারের তথ্য (কেবল অনুমোদিত চিকিৎসা কর্মকর্তা ও প্রধান শিক্ষক দেখতে পারেন)।
  ৫. **স্কুল বাসের লাইভ অবস্থান (জিপিএস ট্র্যাকিং)**:
- শিক্ষার্থী যখন বাসে যাতায়াত করে, কেবল সেই সময়ের রিয়েল-টাইম জিপিএস অবস্থান, যেন অভিভাবক বাসের আগমনী সময় জানতে পারেন।
  ৬. **কেজি ও প্রাক-প্রাথমিক শিশুদের ছবি ও ভিডিও**:
- শ্রেণিকক্ষের আনন্দদায়ক শিক্ষা কার্যক্রমের ছবি বা ভিডিও (অভিভাবকের লিখিত বা ডিজিটাল সম্মতি সাপেক্ষে)।
  ৭. **শিক্ষক ও কর্মচারীদের তথ্য**:
- শিক্ষক-কর্মচারীদের নাম, পদবি, উপস্থিতি, শিক্ষাগত যোগ্যতা এবং বেতন প্রদানের ব্যাংক অ্যাকাউন্ট নম্বর।

---

## ৪. তথ্যের ব্যবহার ও উদ্দেশ্য

সংগৃহীত সকল তথ্য কেবল বৈধ শিক্ষা ও প্রাতিষ্ঠানিক ব্যবস্থাপনার উদ্দেশ্যে ব্যবহার করা হয়:

- প্রতিদিনের শিক্ষা কার্যক্রম, ক্লাস রুটিন এবং পরীক্ষার ফলাফল তৈরি ও প্রকাশ।
- শিক্ষার্থী স্কুলে প্রবেশ বা প্রস্থান করলে অভিভাবকের মোবাইলে স্বয়ংক্রিয় উপস্থিতি এসএমএস পাঠানো।
- বাসে যাতায়াতকালে শিক্ষার্থীর নিরাপত্তা নিশ্চিতে অভিভাবককে লাইভ বাস ট্র্যাকিং দেখার সুবিধা প্রদান।
- বিকাশ, নগদ বা ব্যাংকিং গেটওয়ের মাধ্যমে অনলাইনে নির্বিঘ্নে স্কুলের মাসিক বেতন ও ফি পরিশোধ।
- স্কুল চলাকালীন শিশুর জরুরি চিকিৎসা বা অ্যালার্জিজনিত ঝুঁকি প্রতিরোধ।
- সংশ্লিষ্ট শিক্ষা বোর্ড (মাধ্যমিক ও উচ্চমাধ্যমিক শিক্ষা বোর্ড / মাদ্রাসা শিক্ষা বোর্ড / কারিগরি শিক্ষা বোর্ড)-এর জন্য প্রয়োজনীয় প্রাতিষ্ঠানিক পরিসংখ্যান তৈরি।

---

## ৫. তথ্যের অপব্যবহার রোধে কঠোর নীতিমালা

শিশুদের তথ্যের সুরক্ষায় আমরা নিম্নোক্ত বিষয়ে সম্পূর্ণ আপসহীন:

- **কোনো বাণিজ্যিক বিজ্ঞাপন নয়**: আমাদের সফটওয়্যারে শিক্ষার্থী, অভিভাবক বা শিক্ষকদের কোনো বাণিজ্যিক বিজ্ঞাপন দেখানো হয় না।
- **তথ্য বিক্রি বা ভাড়া দেওয়া সম্পূর্ণ নিষিদ্ধ**: শিক্ষার্থীদের কোনো ব্যক্তিগত তথ্য কোনো বিজ্ঞাপনী সংস্থা, ডাটা ব্রোকার বা তৃতীয় পক্ষের কাছে বিক্রি বা হস্তান্তর করা হয় না।
- **কোনো প্রোফাইলিং নয়**: শিক্ষার্থীদের আচরণ বা পছন্দের ওপর ভিত্তি করে কোনো বাণিজ্যিক প্রোফাইলিং করা হয় না।
- **এআই প্রশিক্ষণে তথ্যের ব্যবহার নিষিদ্ধ**: আমাদের কৃত্রিম বুদ্ধিমত্তা (AI) ফিচারগুলো শিক্ষকদের লেসন প্ল্যান তৈরিতে সহায়তা করে; এগুলো কখনো শিক্ষার্থীদের ব্যক্তিগত তথ্যের ওপর ভিত্তি করে মডেল প্রশিক্ষণ করে না এবং প্রক্রিয়াকরণের পূর্বেই সকল ব্যক্তিগত নাম-ঠিকানা স্বয়ংক্রিয়ভাবে মুছে ফেলা হয়।

---

## ৬. অপ্রাপ্তবয়স্ক শিক্ষার্থীদের জন্য বিশেষ সুরক্ষা

১. **ছবি ও মিডিয়ার সুরক্ষা**:

- শিশুর ছবি প্ল্যাটফর্মে সম্পূর্ণ ব্যক্তিগত ও গোপনীয় থাকে। অভিভাবকের সুস্পষ্ট সম্মতি ছাড়া কোনো শিশুর ছবি ক্লাসরুম পোর্টালে ট্যাগ করা যায় না।
- ছবি সংরক্ষণের পূর্বে মোবাইল ফোনের ক্যামেরা সংক্রান্ত সকল মেটাডাটা (যেমন জিপিএস স্থানাঙ্ক, ডিভাইসের তথ্য) সম্পূর্ণ মুছে ফেলা হয়।
- অভিভাবক সম্মতি প্রত্যাহার করলে সংশ্লিষ্ট ছবি তাৎক্ষণিকভাবে প্রদর্শন থেকে সরিয়ে ফেলা হয়।
  ২. **পরিবহন ও জিপিএস গোপনীয়তা**:
- স্কুল বাস যখন রাস্তায় চলমান থাকে কেবল তখনই অভিভাবক বাস দেখতে পান।
- শিক্ষার্থী তার গন্তব্যে নেমে যাওয়ার সাথে সাথেই সংশ্লিষ্ট অভিভাবকের জন্য লাইভ ট্র্যাকিং বন্ধ হয়ে যায়, যাতে বাসে থাকা পরবর্তী শিশুদের বাড়ির ঠিকানা গোপন থাকে।
- বাসের চলাচলের রুট ডাটা **৭ দিন পর সম্পূর্ণভাবে মুছে (Auto-purge)** ফেলা হয়।
  ৩. **কাউন্সেলিং ও মানসিক স্বাস্থ্য সংক্রান্ত গোপনীয়তা**:
- মানসিক স্বাস্থ্য কাউন্সেলিং সেশনের নোট কেবল অনুমোদিত কাউন্সেলর ব্যতীত স্কুল কর্তৃপক্ষও সরাসরি দেখতে পারেন না (জরুরি প্রোটোকল ব্যতীত)।

---

## ৭. তথ্য কি তৃতীয় পক্ষের সাথে শেয়ার করা হয়?

স্কুল পরিচালনার জন্য অত্যাবশ্যকীয় প্রাতিষ্ঠানিক সেবা প্রদানকারী ব্যতীত অন্য কারও সাথে তথ্য শেয়ার করা হয় না:

- **টেলিকম ও এসএমএস গেটওয়ে**: অভিভাবকের মোবাইলে উপস্থিতি ও জরুরি নোটিশ পাঠাতে অনুমোদিত বাংলাদেশি টেলিকম এগ্রিগেটরদের মাধ্যমে বার্তা পাঠানো হয়।
- **পেমেন্ট গেটওয়ে (বিকাশ / নগদ / এসএসএলকমার্জ)**: অনলাইনে বেতন পরিশোধের সময় কেবল শিক্ষার্থীর আইডি ও নির্ধারিত টাকার পরিমাণ পেমেন্ট গেটওয়েতে প্রেরিত হয়। আপনার গোপন পিন বা পাসওয়ার্ড আমরা কখনোই সংরক্ষণ করি না।
- **নিরাপদ ক্লাউড ইনফ্রাস্ট্রাকচার**: আন্তর্জাতিক মানের এনক্রিপ্টেড ডাটাবেজ ও ক্লাউড সার্ভারে তথ্য সংরক্ষিত থাকে।
- **আইনি বাধ্যবাধকতা**: গণপ্রজাতন্ত্রী বাংলাদেশের প্রচলিত আইন, আদালতের আদেশ বা নিয়ন্ত্রক সংস্থার আইনগত নির্দেশের প্রেক্ষিতে বাধ্য হলে কেবল স্কুল কর্তৃপক্ষকে অবহিত করে তথ্য সরবরাহ করা হতে পারে।

---

## ৮. কারিগরি নিরাপত্তা ব্যবস্থা

তথ্যের সর্বোচ্চ নিরাপত্তা নিশ্চিতে আমরা আধুনিক প্রযুক্তি ব্যবহার করি:

- **অ্যাপ্লিকেশন লেভেল এনক্রিপশন**: এনআইডি, জন্ম নিবন্ধন সনদ নম্বর, স্বাস্থ্য সংক্রান্ত তথ্য এবং ব্যাংক অ্যাকাউন্ট নম্বর ডাটাবেজে জমা হওয়ার পূর্বেই শক্তিশালী **AES-256-GCM** পদ্ধতিতে এনক্রিপ্ট করা হয়।
- **রো-লেভেল সিকিউরিটি (RLS)**: ডাটাবেজের প্রতিটি টেবিলে জোরপূর্বক লজিক্যাল প্রাচীর বিদ্যমান, যার ফলে এক প্রতিষ্ঠানের তথ্য কোনোভাবেই অন্য প্রতিষ্ঠান দেখতে পারে না।
- **দ্বিমুখী প্রমাণীকরণ (2FA)**: স্কুলের সকল অ্যাডমিন ও হিসাবরক্ষক অ্যাকাউন্টে টু-ফ্যাক্টর অথেন্টিকেশন বাধ্যতামূলক।
- **অপরিবর্তনযোগ্য অডিট লগ (Audit Log)**: কে কখন কোন রেকর্ড দেখেছেন বা পরিবর্তন করেছেন, তার অপরিবর্তনযোগ্য ডিজিটাল প্রমাণ প্রতিনিয়ত সংরক্ষিত হয়।

---

## ৯. অভিভাবক ও ব্যবহারকারীদের আইনি অধিকার

বাংলাদেশের প্রচলিত আইনের আলোকে `[LEGAL_REVIEW_NEEDED]` অভিভাবকগণের নিম্নোক্ত অধিকার রয়েছে:
১. **তথ্য পর্যালোচনা**: সন্তানের শিক্ষাগত ও ব্যক্তিগত তথ্য দেখার অধিকার।
২. **ভুল সংশোধন**: তথ্যে কোনো ভুল বা অসঙ্গতি থাকলে তা সংশোধনের আবেদন করা।
৩. **সম্মতি প্রত্যাহার**: ছবি শেয়ারিং বা ঐচ্ছিক নোটিফিকেশনের সম্মতি যেকোনো সময় প্রত্যাহার করা।
৪. **তথ্য স্থানান্তর (Portability)**: অন্য প্রতিষ্ঠানে ভর্তির জন্য সন্তানের শিক্ষাগত রেকর্ড ও ছাড়পত্রের অনুলিপি গ্রহণ করা।
৫. **অভিযোগ দায়ের**: তথ্যের নিরাপত্তা বা ব্যবহার নিয়ে কোনো সংশয় দেখা দিলে স্কুল কর্তৃপক্ষ বা আমাদের ডাটা প্রটেকশন কর্মকর্তার সাথে যোগাযোগ করা।

---

## ১০. তথ্য সংরক্ষণ ও মুছে ফেলার নীতিমালা

- শিক্ষাগত ফলাফল, গ্রেড শিট ও ভর্তির মূল খতিয়ান শিক্ষা বোর্ডের আইনগত নির্দেশনা অনুযায়ী সংরক্ষিত থাকে `[LEGAL_REVIEW_NEEDED: সাধারণত ৫ থেকে ৩০ বছর]`.
- দৈনন্দিন জিপিএস ও অস্থায়ী সার্ভার লগ স্বল্প সময়ের (৭ থেকে ৩০ দিন) মধ্যে স্বয়ংক্রিয়ভাবে ধ্বংস করা হয়।
- কোনো শিক্ষা প্রতিষ্ঠানের সাথে চুক্তি সমাপ্ত হলে, প্রতিষ্ঠানকে সম্পূর্ণ এনক্রিপ্টেড ফাইল বুঝিয়ে দেওয়া হয় এবং পরবর্তী **৬০ দিনের মধ্যে** প্ল্যাটফর্মের লাইভ ডাটাবেজ থেকে তাদের সকল ডাটা স্থায়ীভাবে মুছে ফেলা হয়।

---

## ১১. যোগাযোগ ও জিজ্ঞাসা

সন্তানের শিক্ষাগত তথ্য সংক্রান্ত যেকোনো প্রশ্নের জন্য সরাসরি আপনার **শিক্ষা প্রতিষ্ঠান প্রশাসনের** সাথে যোগাযোগ করুন।  
প্ল্যাটফর্মের কারিগরি নিরাপত্তা বা গোপনীয়তা সংক্রান্ত বিষয়ে আমাদের সাথে যোগাযোগের ঠিকানা:

- **ইমেইল**: `privacy@smartcampus.ac.bd` `[PLACEHOLDER]`
- **ঠিকানা**: ঢাকা, বাংলাদেশ `[PLACEHOLDER]`
