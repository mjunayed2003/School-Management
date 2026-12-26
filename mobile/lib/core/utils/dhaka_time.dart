import 'money_formatter.dart';

/// UTC to Asia/Dhaka (UTC+06:00, no DST) date & time formatter.
///
/// Mirrors `AGENTS.md`: dates stored/transmitted in UTC, displayed in Asia/Dhaka.
class DhakaTime {
  const DhakaTime._();

  static const Duration dhakaOffset = Duration(hours: 6);

  static const List<String> _enMonths = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];

  static const List<String> _bnMonths = [
    'জানু',
    'ফেব্রু',
    'মার্চ',
    'এপ্রিল',
    'মে',
    'জুন',
    'জুলাই',
    'আগস্ট',
    'সেপ্টে',
    'অক্টো',
    'নভে',
    'ডিসে',
  ];

  /// Converts any [DateTime] into a wall-clock representation in Asia/Dhaka (UTC+6).
  static DateTime toDhaka(DateTime utcOrLocal) {
    return utcOrLocal.toUtc().add(dhakaOffset);
  }

  /// Returns `YYYY-MM-DD` for today in Asia/Dhaka (used by attendance APIs).
  static String todayIsoDate([DateTime? now]) {
    final dhaka = toDhaka(now ?? DateTime.now().toUtc());
    final y = dhaka.year.toString().padLeft(4, '0');
    final m = dhaka.month.toString().padLeft(2, '0');
    final d = dhaka.day.toString().padLeft(2, '0');
    return '$y-$m-$d';
  }

  /// Formats an ISO-8601 UTC timestamp string for human display in Asia/Dhaka.
  static String formatDate(
    String? isoString, {
    bool bangla = false,
    bool includeTime = false,
  }) {
    if (isoString == null || isoString.trim().isEmpty) return '-';
    final parsed = DateTime.tryParse(isoString.trim());
    if (parsed == null) return '-';

    final dt = toDhaka(parsed);
    final day = dt.day.toString().padLeft(2, '0');
    final month = bangla ? _bnMonths[dt.month - 1] : _enMonths[dt.month - 1];
    final year = dt.year.toString();

    var output = '$day $month $year';
    if (includeTime) {
      final hour12 = dt.hour % 12 == 0 ? 12 : dt.hour % 12;
      final minute = dt.minute.toString().padLeft(2, '0');
      final period = dt.hour >= 12
          ? (bangla ? 'অপরাহ্ণ' : 'PM')
          : (bangla ? 'পূর্বাহ্ণ' : 'AM');
      output = '$output, ${hour12.toString().padLeft(2, '0')}:$minute $period';
    }

    return bangla ? MoneyFormatter.toBanglaDigits(output) : output;
  }
}
