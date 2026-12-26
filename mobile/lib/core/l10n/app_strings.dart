import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../storage/secure_token_storage.dart';

enum AppLanguage {
  bn('bn', 'বাংলা', Locale('bn', 'BD')),
  en('en', 'English', Locale('en', 'US')),
  ar('ar', 'العربية', Locale('ar', 'SA'));

  const AppLanguage(this.code, this.nativeLabel, this.locale);

  final String code;
  final String nativeLabel;
  final Locale locale;

  bool get isRtl => this == AppLanguage.ar;

  static AppLanguage fromCode(String? code) {
    return AppLanguage.values.firstWhere(
      (lang) => lang.code == code,
      orElse: () => AppLanguage.bn,
    );
  }
}

class LocaleNotifier extends StateNotifier<AppLanguage> {
  LocaleNotifier(this._storage) : super(AppLanguage.bn) {
    _restore();
  }

  final SecureTokenStorage _storage;

  Future<void> _restore() async {
    final saved = await _storage.readLocaleCode();
    if (saved != null && mounted) {
      state = AppLanguage.fromCode(saved);
    }
  }

  Future<void> setLanguage(AppLanguage language) async {
    state = language;
    await _storage.writeLocaleCode(language.code);
  }
}

final localeProvider = StateNotifierProvider<LocaleNotifier, AppLanguage>((ref) {
  return LocaleNotifier(ref.watch(secureTokenStorageProvider));
});

/// First-class Bangla (`bn`), English (`en`), and Arabic (`ar` RTL) strings.
class AppStrings {
  const AppStrings(this.lang);

  final AppLanguage lang;

  bool get isBn => lang == AppLanguage.bn;
  bool get isAr => lang == AppLanguage.ar;

  String t(String key) =>
      _translations[key]?[lang.code] ?? _translations[key]?['en'] ?? key;

  static const Map<String, Map<String, String>> _translations = {
    'app_name': {
      'bn': 'স্মার্ট ক্যাম্পাস',
      'en': 'Smart Campus',
      'ar': 'الحرم الذكي',
    },
    'select_institution': {
      'bn': 'আপনার শিক্ষাপ্রতিষ্ঠান খুঁজুন',
      'en': 'Find Your Institution',
      'ar': 'ابحث عن مؤسستك التعليمية',
    },
    'select_institution_sub': {
      'bn': 'স্কুল, মাদ্রাসা, কলেজ বা পলিটেকনিকের কোড (সাবডোমেইন) লিখুন',
      'en': 'Enter your school, madrasa, college, or polytechnic code',
      'ar': 'أدخل رمز المدرسة أو المعهد أو الكلية',
    },
    'institution_code': {
      'bn': 'প্রতিষ্ঠানের কোড (যেমন: demo বা al-noor)',
      'en': 'Institution Code (e.g. demo or al-noor)',
      'ar': 'رمز المؤسسة (مثال: demo)',
    },
    'continue_btn': {
      'bn': 'এগিয়ে যান',
      'en': 'Continue',
      'ar': 'متابعة',
    },
    'try_demo_school': {
      'bn': 'ডেমো স্যান্ডবক্স স্কুলে প্রবেশ করুন',
      'en': 'Try Demo Sandbox School',
      'ar': 'جرّب المدرسة التجريبية',
    },
    'invalid_slug': {
      'bn': 'সঠিক প্রতিষ্ঠানের কোড দিন (শুধু ছোট হাতের অক্ষর, সংখ্যা ও হাইফেন)',
      'en': 'Enter a valid code (lowercase letters, numbers, hyphens only)',
      'ar': 'أدخل رمزاً صالحاً للمؤسسة',
    },
    'change_institution': {
      'bn': 'প্রতিষ্ঠান পরিবর্তন',
      'en': 'Change Institution',
      'ar': 'تغيير المؤسسة',
    },
    'login_title': {
      'bn': 'অ্যাকাউন্টে লগইন করুন',
      'en': 'Sign In to Your Account',
      'ar': 'تسجيل الدخول إلى حسابك',
    },
    'identifier_label': {
      'bn': 'ইমেইল অথবা মোবাইল নম্বর (01XXXXXXXXX)',
      'en': 'Email or Mobile Number (01XXXXXXXXX)',
      'ar': 'البريد الإلكتروني أو رقم الجوال',
    },
    'password_label': {
      'bn': 'পাসওয়ার্ড',
      'en': 'Password',
      'ar': 'كلمة المرور',
    },
    'login_btn': {
      'bn': 'লগইন করুন',
      'en': 'Sign In',
      'ar': 'تسجيل الدخول',
    },
    'demo_quick_login': {
      'bn': 'দ্রুত ডেমো লগইন',
      'en': 'Quick Demo Login',
      'ar': 'دخول تجريبي سريع',
    },
    'two_factor_title': {
      'bn': 'টু-ফ্যাক্টর যাচাইকরণ (2FA)',
      'en': 'Two-Factor Verification',
      'ar': 'التحقق بخطوتين (2FA)',
    },
    'two_factor_sub': {
      'bn': 'আপনার Authenticator অ্যাপের ৬-অঙ্কের কোড অথবা রিকভারি কোড দিন',
      'en': 'Enter the 6-digit code from your Authenticator app or a recovery code',
      'ar': 'أدخل الرمز المكون من 6 أرقام من تطبيق المصادقة',
    },
    'verify_btn': {
      'bn': 'যাচাই করুন',
      'en': 'Verify',
      'ar': 'تحقق',
    },
    'nav_home': {
      'bn': 'হোম',
      'en': 'Home',
      'ar': 'الرئيسية',
    },
    'nav_attendance': {
      'bn': 'উপস্থিতি',
      'en': 'Attendance',
      'ar': 'الحضور',
    },
    'nav_fees': {
      'bn': 'ফি ও রসিদ',
      'en': 'Fees',
      'ar': 'الرسوم',
    },
    'nav_qr_scan': {
      'bn': 'কিউআর স্ক্যান',
      'en': 'QR Scan',
      'ar': 'مسح QR',
    },
    'nav_notices': {
      'bn': 'নোটিশ',
      'en': 'Notices',
      'ar': 'الإشعارات',
    },
    'nav_profile': {
      'bn': 'প্রোফাইল',
      'en': 'Profile',
      'ar': 'الملف',
    },
    'welcome_back': {
      'bn': 'স্বাগতম',
      'en': 'Welcome back',
      'ar': 'مرحباً بعودتك',
    },
    'attendance_summary': {
      'bn': 'উপস্থিতির সারসংক্ষেপ',
      'en': 'Attendance Summary',
      'ar': 'ملخص الحضور',
    },
    'due_fees': {
      'bn': 'বকেয়া ফি',
      'en': 'Due Fees',
      'ar': 'الرسوم المستحقة',
    },
    'paid_history': {
      'bn': 'পরিশোধের ইতিহাস',
      'en': 'Payment History',
      'ar': 'سجل المدفوعات',
    },
    'results': {
      'bn': 'পরীক্ষার ফলাফল',
      'en': 'Exam Results',
      'ar': 'نتائج الامتحانات',
    },
    'notices_title': {
      'bn': 'নোটিশ ও লাইভ আপডেট',
      'en': 'Notices & Live Feed',
      'ar': 'الإعلانات والتحديثات',
    },
    'take_attendance': {
      'bn': 'ক্লাস উপস্থিতি নিন',
      'en': 'Take Class Attendance',
      'ar': 'تسجيل حضور الفصل',
    },
    'save_attendance': {
      'bn': 'উপস্থিতি সংরক্ষণ করুন',
      'en': 'Save Attendance',
      'ar': 'حفظ الحضور',
    },
    'scan_id_or_qr': {
      'bn': 'শিক্ষার্থীর আইডি কার্ড বা ক্লাস QR স্ক্যান করুন',
      'en': 'Scan Student ID Card or Section QR',
      'ar': 'امسح بطاقة الطالب أو رمز QR',
    },
    'active_sessions': {
      'bn': 'সক্রিয় সেশনসমূহ',
      'en': 'Active Sessions',
      'ar': 'الجلسات النشطة',
    },
    'language': {
      'bn': 'ভাষা (Language)',
      'en': 'Language',
      'ar': 'اللغة',
    },
    'logout': {
      'bn': 'লগআউট করুন',
      'en': 'Sign Out',
      'ar': 'تسجيل الخروج',
    },
    'logout_all': {
      'bn': 'সব ডিভাইস থেকে লগআউট',
      'en': 'Sign Out All Devices',
      'ar': 'تسجيل الخروج من كل الأجهزة',
    },
    'no_data': {
      'bn': 'কোনো তথ্য পাওয়া যায়নি',
      'en': 'No records found',
      'ar': 'لا توجد بيانات',
    },
    'retry': {
      'bn': 'আবার চেষ্টা করুন',
      'en': 'Retry',
      'ar': 'إعادة المحاولة',
    },
    'present': {
      'bn': 'উপস্থিত',
      'en': 'Present',
      'ar': 'حاضر',
    },
    'absent': {
      'bn': 'অনুপস্থিত',
      'en': 'Absent',
      'ar': 'غائب',
    },
    'late': {
      'bn': 'বিলম্বে',
      'en': 'Late',
      'ar': 'متأخر',
    },
    'teacher_only_denied': {
      'bn': 'এই সেকশনটি শুধুমাত্র শিক্ষক ও প্রশাসকদের জন্য',
      'en': 'This section is restricted to teachers and staff',
      'ar': 'هذا القسم مخصص للمعلمين والموظفين فقط',
    },
    'inactivity_locked': {
      'bn': 'নিরাপত্তার কারণে ১৫ মিনিট নিষ্ক্রিয় থাকায় সেশন লক করা হয়েছে',
      'en': 'Session locked after 15 minutes of inactivity for security',
      'ar': 'تم قفل الجلسة بعد 15 دقيقة من عدم النشاط',
    },
    'realtime_connected': {
      'bn': 'লাইভ সংযুক্ত',
      'en': 'Live Connected',
      'ar': 'متصل مباشر',
    },
    'realtime_offline': {
      'bn': 'অফলাইন',
      'en': 'Offline',
      'ar': 'غير متصل',
    },
  };
}

final appStringsProvider = Provider<AppStrings>((ref) {
  return AppStrings(ref.watch(localeProvider));
});
