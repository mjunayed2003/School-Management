import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../storage/secure_token_storage.dart';

enum AppLanguage {
  bn('bn', 'বাংলা', Locale('bn', 'BD')),
  en('en', 'English', Locale('en', 'US'));

  const AppLanguage(this.code, this.nativeLabel, this.locale);

  final String code;
  final String nativeLabel;
  final Locale locale;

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

/// First-class Bangla (`bn`) and English (`en`) application strings.
class AppStrings {
  const AppStrings(this.lang);

  final AppLanguage lang;

  bool get isBn => lang == AppLanguage.bn;

  String t(String key) =>
      _translations[key]?[lang.code] ?? _translations[key]?['en'] ?? key;

  static const Map<String, Map<String, String>> _translations = {
    'app_name': {'bn': 'স্মার্ট এডুকেশন', 'en': 'Smart Education'},
    'select_institution': {
      'bn': 'আপনার শিক্ষাপ্রতিষ্ঠান খুঁজুন',
      'en': 'Find Your Institution',
    },
    'select_institution_sub': {
      'bn': 'স্কুল, মাদ্রাসা, কলেজ বা পলিটেকনিকের কোড (সাবডোমেইন) লিখুন',
      'en': 'Enter your school, madrasa, college, or polytechnic code',
    },
    'institution_code': {
      'bn': 'প্রতিষ্ঠানের কোড (যেমন: demo বা al-noor)',
      'en': 'Institution Code (e.g. demo or al-noor)',
    },
    'continue_btn': {'bn': 'এগিয়ে যান', 'en': 'Continue'},
    'try_demo_school': {
      'bn': 'ডেমো স্যান্ডবক্স স্কুলে প্রবেশ করুন',
      'en': 'Try Demo Sandbox School',
    },
    'invalid_slug': {
      'bn': 'সঠিক প্রতিষ্ঠানের কোড দিন (শুধু ছোট হাতের অক্ষর, সংখ্যা ও হাইফেন)',
      'en': 'Enter a valid code (lowercase letters, numbers, hyphens only)',
    },
    'change_institution': {
      'bn': 'প্রতিষ্ঠান পরিবর্তন',
      'en': 'Change Institution',
    },
    'login_title': {
      'bn': 'অ্যাকাউন্টে লগইন করুন',
      'en': 'Sign In to Your Account',
    },
    'identifier_label': {
      'bn': 'ইমেইল অথবা মোবাইল নম্বর (01XXXXXXXXX)',
      'en': 'Email or Mobile Number (01XXXXXXXXX)',
    },
    'password_label': {'bn': 'পাসওয়ার্ড', 'en': 'Password'},
    'login_btn': {'bn': 'লগইন করুন', 'en': 'Sign In'},
    'demo_quick_login': {'bn': 'দ্রুত ডেমো লগইন', 'en': 'Quick Demo Login'},
    'two_factor_title': {
      'bn': 'টু-ফ্যাক্টর যাচাইকরণ (2FA)',
      'en': 'Two-Factor Verification',
    },
    'two_factor_sub': {
      'bn': 'আপনার Authenticator অ্যাপের ৬-অঙ্কের কোড অথবা রিকভারি কোড দিন',
      'en':
          'Enter the 6-digit code from your Authenticator app or a recovery code',
    },
    'verify_btn': {'bn': 'যাচাই করুন', 'en': 'Verify'},
    'nav_home': {'bn': 'হোম', 'en': 'Home'},
    'nav_attendance': {'bn': 'উপস্থিতি', 'en': 'Attendance'},
    'nav_fees': {'bn': 'ফি ও রসিদ', 'en': 'Fees'},
    'nav_qr_scan': {'bn': 'কিউআর স্ক্যান', 'en': 'QR Scan'},
    'nav_notices': {'bn': 'নোটিশ', 'en': 'Notices'},
    'nav_profile': {'bn': 'প্রোফাইল', 'en': 'Profile'},
    'welcome_back': {'bn': 'স্বাগতম', 'en': 'Welcome back'},
    'attendance_summary': {
      'bn': 'উপস্থিতির সারসংক্ষেপ',
      'en': 'Attendance Summary',
    },
    'due_fees': {'bn': 'বকেয়া ফি', 'en': 'Due Fees'},
    'paid_history': {'bn': 'পরিশোধের ইতিহাস', 'en': 'Payment History'},
    'results': {'bn': 'পরীক্ষার ফলাফল', 'en': 'Exam Results'},
    'notices_title': {
      'bn': 'নোটিশ ও লাইভ আপডেট',
      'en': 'Notices & Live Feed',
    },
    'take_attendance': {
      'bn': 'ক্লাস উপস্থিতি নিন',
      'en': 'Take Class Attendance',
    },
    'save_attendance': {
      'bn': 'উপস্থিতি সংরক্ষণ করুন',
      'en': 'Save Attendance',
    },
    'scan_id_or_qr': {
      'bn': 'শিক্ষার্থীর আইডি কার্ড বা ক্লাস QR স্ক্যান করুন',
      'en': 'Scan Student ID Card or Section QR',
    },
    'active_sessions': {'bn': 'সক্রিয় সেশনসমূহ', 'en': 'Active Sessions'},
    'language': {'bn': 'ভাষা (Language)', 'en': 'Language'},
    'logout': {'bn': 'লগআউট করুন', 'en': 'Sign Out'},
    'logout_all': {
      'bn': 'সব ডিভাইস থেকে লগআউট',
      'en': 'Sign Out All Devices',
    },
    'no_data': {'bn': 'কোনো তথ্য পাওয়া যায়নি', 'en': 'No records found'},
    'retry': {'bn': 'আবার চেষ্টা করুন', 'en': 'Retry'},
    'present': {'bn': 'উপস্থিত', 'en': 'Present'},
    'absent': {'bn': 'অনুপস্থিত', 'en': 'Absent'},
    'late': {'bn': 'বিলম্বে', 'en': 'Late'},
    'teacher_only_denied': {
      'bn': 'এই সেকশনটি শুধুমাত্র শিক্ষক ও প্রশাসকদের জন্য',
      'en': 'This section is restricted to teachers and staff',
    },
    'inactivity_locked': {
      'bn': 'নিরাপত্তার কারণে ১৫ মিনিট নিষ্ক্রিয় থাকায় সেশন লক করা হয়েছে',
      'en': 'Session locked after 15 minutes of inactivity for security',
    },
    'realtime_connected': {'bn': 'লাইভ সংযুক্ত', 'en': 'Live Connected'},
    'realtime_offline': {'bn': 'অফলাইন', 'en': 'Offline'},
  };
}

final appStringsProvider = Provider<AppStrings>((ref) {
  return AppStrings(ref.watch(localeProvider));
});
