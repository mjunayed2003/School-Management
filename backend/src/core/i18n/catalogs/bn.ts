export const bnCatalog = {
  emails: {
    welcome: 'স্মার্ট ক্যাম্পাসে আপনাকে স্বাগতম!',
    invitation:
      'আপনাকে {institutionName}-এ যোগদানের জন্য আমন্ত্রণ জানানো হয়েছে। লিঙ্কটির মেয়াদ ৪৮ ঘণ্টার মধ্যে শেষ হবে: {link}',
    passwordReset:
      'আপনার পাসওয়ার্ড রিসেট করার অনুরোধ গ্রহণ করা হয়েছে। এই কোডটি একক ব্যবহারের জন্য: {code}',
    twoFactorAlert: 'আপনার অ্যাকাউন্টে ২FA নিরাপত্তা কোড ব্যবহার করে সফলভাবে লগইন করা হয়েছে।',
    feeReminder:
      'সম্মানিত অভিভাবক, {studentName}-এর {month} মাসের বকেয়া ফি {amount} টাকা। পরিশোধের শেষ তারিখ: {dueDate}।',
    paymentReceipt:
      'ধন্যবাদ। {studentName}-এর ফি বাবদ {amount} টাকা সফলভাবে জমা হয়েছে। রসিদ নম্বর: {invoiceNo}।',
  },
  sms: {
    otp: 'আপনার ওটিপি (OTP) কোড হল: {code}। এটি ৫ মিনিটের জন্য প্রযোজ্য। কাউকে বলবেন না।',
    attendanceAbsent: 'সম্মানিত অভিভাবক, আপনার সন্তান {studentName} আজ ({date}) বিদ্যালয়ে অনুপস্থিত।',
    paymentReceived: 'টাকা পাওয়া গেছে: {studentName}-এর ফি {amount} টাকা জমা হয়েছে। আইডি: {txId}।',
  },
  pdfs: {
    reportCardTitle: 'একাডেমিক প্রগ্রেস রিপোর্ট (নম্বরপত্র)',
    studentName: 'শিক্ষার্থীর নাম',
    studentId: 'শিক্ষার্থী আইডি',
    rollNo: 'রোল নম্বর',
    classLevel: 'শ্রেণি / লেভেল',
    section: 'শাখা',
    sessionYear: 'শিক্ষাবর্ষ',
    subject: 'বিষয়',
    totalMarks: 'পূর্ণমান',
    obtainedMarks: 'প্রাপ্ত নম্বর',
    gradePoint: 'জিপিএ (গ্রেড পয়েন্ট)',
    letterGrade: 'লেটার গ্রেড',
    status: 'ফলাফল',
    passed: 'উত্তীর্ণ',
    failed: 'অনুত্তীর্ণ',
    gpa: 'সর্বমোট জিপিএ',
    meritPosition: 'মেধা স্থান',
    classTeacherSignature: 'শ্রেণি শিক্ষকের স্বাক্ষর',
    principalSignature: 'অধ্যক্ষের স্বাক্ষর',
    generatedOn: 'মুদ্রণের তারিখ',
    qrVerification: 'ফলাফল যাচাই করতে কিউআর (QR) কোডটি স্ক্যান করুন',
  },
  errors: {
    generic: 'একটি অনাকাঙ্ক্ষিত ত্রুটি ঘটেছে। অনুগ্রহ করে পুনরায় চেষ্টা করুন।',
    unauthorized: 'আপনার এই অনুরোধ সম্পন্ন করার অনুমতি নেই।',
    notFound: 'অনুরোধকৃত তথ্যটি খুঁজে পাওয়া যায়নি।',
    forbidden: 'অ্যাক্সেস প্রত্যাখ্যান করা হয়েছে: অপর্যাপ্ত অনুমতি।',
    invalidInput: 'প্রদত্ত তথ্য সঠিক নয়। অনুগ্রহ করে সঠিক তথ্য প্রদান করুন।',
  },
};
