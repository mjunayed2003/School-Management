export const enCatalog = {
  emails: {
    welcome: 'Welcome to Smart Campus Management Platform!',
    invitation:
      'You have been invited to join {institutionName}. This single-use invitation link expires in 48 hours: {link}',
    passwordReset: 'Your password reset request has been received. Single-use reset code: {code}',
    twoFactorAlert:
      'A successful login with 2FA security verification was registered on your account.',
    feeReminder:
      'Dear Guardian, outstanding fee of BDT {amount} for {studentName} ({month}) is due on {dueDate}.',
    paymentReceipt:
      'Payment received: BDT {amount} has been successfully credited for {studentName}. Invoice #{invoiceNo}.',
  },
  sms: {
    otp: 'Your OTP verification code is: {code}. Valid for 5 minutes. Do not share.',
    attendanceAbsent: 'Dear Guardian, your ward {studentName} was marked absent on {date}.',
    paymentReceived: 'Payment received: BDT {amount} collected for {studentName}. Ref: {txId}.',
  },
  pdfs: {
    reportCardTitle: 'Academic Progress Report Card',
    studentName: 'Student Name',
    studentId: 'Student ID',
    rollNo: 'Roll No',
    classLevel: 'Class / Level',
    section: 'Section',
    sessionYear: 'Academic Session',
    subject: 'Subject',
    totalMarks: 'Total Marks',
    obtainedMarks: 'Obtained Marks',
    gradePoint: 'Grade Point',
    letterGrade: 'Letter Grade',
    status: 'Status',
    passed: 'PASSED',
    failed: 'FAILED',
    gpa: 'Overall GPA',
    meritPosition: 'Merit Position',
    classTeacherSignature: 'Class Teacher Signature',
    principalSignature: 'Principal Signature',
    generatedOn: 'Generated On',
    qrVerification: 'Scan QR code to verify student credential authenticity',
  },
  errors: {
    generic: 'An unexpected error occurred. Please try again.',
    unauthorized: 'Authentication required. Access denied.',
    notFound: 'The requested resource was not found.',
    forbidden: 'Access denied: Insufficient privileges.',
    invalidInput: 'Invalid input. Please correct the highlighted errors.',
  },
};
