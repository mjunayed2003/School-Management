/// Integer minor-unit (poisha) currency formatter.
///
/// Mirrors `@smart-campus/shared` currency rules:
/// - All monetary amounts are strictly integer minor units (100 poisha = 1 BDT).
/// - Zero floating-point arithmetic is used anywhere in money formatting.
class MoneyFormatter {
  const MoneyFormatter._();

  static const Map<String, String> _bnDigits = {
    '0': '০',
    '1': '১',
    '2': '২',
    '3': '৩',
    '4': '৪',
    '5': '৫',
    '6': '৬',
    '7': '৭',
    '8': '৮',
    '9': '৯',
  };

  /// Safely parses server integer or numeric-string poisha values (e.g. BigInt JSON strings).
  static int parsePoisha(Object? raw) {
    if (raw == null) return 0;
    if (raw is int) return raw;
    if (raw is BigInt) return raw.toInt();
    if (raw is String) {
      final trimmed = raw.trim();
      final parsed = int.tryParse(trimmed);
      if (parsed != null) return parsed;
    }
    return 0;
  }

  /// Formats integer poisha as BDT (e.g. `125050` -> `৳1,250.50` or `৳১,২৫০.৫০`).
  static String formatBdt(
    int amountPoisha, {
    bool banglaDigits = false,
    bool showZeroDecimals = true,
  }) {
    final isNegative = amountPoisha < 0;
    final absPoisha = amountPoisha.abs();
    final taka = absPoisha ~/ 100;
    final poisha = absPoisha % 100;

    final groupedTaka = _formatSouthAsianGrouping(taka.toString());
    final decimalPart = (poisha == 0 && !showZeroDecimals)
        ? ''
        : '.${poisha.toString().padLeft(2, '0')}';

    final sign = isNegative ? '-' : '';
    final formatted = '$sign৳$groupedTaka$decimalPart';
    return banglaDigits ? toBanglaDigits(formatted) : formatted;
  }

  /// South Asian digit grouping: `1234567` -> `12,34,567`.
  static String _formatSouthAsianGrouping(String digits) {
    if (digits.length <= 3) return digits;
    final lastThree = digits.substring(digits.length - 3);
    final rest = digits.substring(0, digits.length - 3);
    final buffer = StringBuffer();
    for (var i = 0; i < rest.length; i++) {
      final remaining = rest.length - i;
      buffer.write(rest[i]);
      if (remaining > 1 && remaining % 2 == 1) {
        buffer.write(',');
      }
    }
    return '${buffer.toString()},$lastThree';
  }

  static String toBanglaDigits(String input) {
    final buffer = StringBuffer();
    for (var i = 0; i < input.length; i++) {
      final ch = input[i];
      buffer.write(_bnDigits[ch] ?? ch);
    }
    return buffer.toString();
  }

  static String localizeDigits(String input, {required bool bangla}) {
    return bangla ? toBanglaDigits(input) : input;
  }
}
