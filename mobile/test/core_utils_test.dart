import 'package:flutter_test/flutter_test.dart';
import 'package:smart_campus_mobile/core/utils/dhaka_time.dart';
import 'package:smart_campus_mobile/core/utils/log_sanitizer.dart';
import 'package:smart_campus_mobile/core/utils/money_formatter.dart';

void main() {
  group('MoneyFormatter (Integer Poisha — Zero Float Math)', () {
    test('formats standard and South Asian grouped BDT amounts', () {
      expect(MoneyFormatter.formatBdt(0), '৳0.00');
      expect(MoneyFormatter.formatBdt(500), '৳5.00');
      expect(MoneyFormatter.formatBdt(125050), '৳1,250.50');
      expect(MoneyFormatter.formatBdt(123456789), '৳12,34,567.89');
      expect(MoneyFormatter.formatBdt(-25000), '-৳250.00');
    });

    test('formats Bangla digits accurately', () {
      expect(
        MoneyFormatter.formatBdt(125050, banglaDigits: true),
        '৳১,২৫০.৫০',
      );
    });

    test('parses BigInt string and rejects malformed inputs safely', () {
      expect(MoneyFormatter.parsePoisha('450000'), 450000);
      expect(MoneyFormatter.parsePoisha(1500), 1500);
      expect(MoneyFormatter.parsePoisha('not-a-number'), 0);
      expect(MoneyFormatter.parsePoisha(null), 0);
    });
  });

  group('DhakaTime (UTC -> Asia/Dhaka UTC+6)', () {
    test('converts UTC timestamp across midnight into Asia/Dhaka date/time', () {
      final formatted = DhakaTime.formatDate(
        '2026-12-26T20:30:00.000Z',
        includeTime: true,
      );
      expect(formatted, '27 Dec 2026, 02:30 AM');
    });

    test('formats Bangla date cleanly and handles invalid inputs', () {
      final bn = DhakaTime.formatDate('2026-03-15T06:00:00.000Z', bangla: true);
      expect(bn, '১৫ মার্চ ২০২৬');
      expect(DhakaTime.formatDate('invalid-date'), '-');
      expect(DhakaTime.formatDate(null), '-');
    });
  });

  group('LogSanitizer (Security & PII Redaction)', () {
    test('redacts passwords, tokens, JWTs, NIDs, and phone numbers', () {
      final sanitized =
          LogSanitizer.sanitize({
                'password': 'SecretPassword123!',
                'accessToken': 'aaa.bbb.ccc',
                'rawJwt': 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.signature123',
                'nid': '1990123456789',
                'phone': '01711000000',
                'safeField': 'Class 5',
              })
              as Map<String, Object?>;

      expect(sanitized['password'], '[REDACTED]');
      expect(sanitized['accessToken'], '[REDACTED]');
      expect(sanitized['rawJwt'], '[REDACTED_JWT]');
      expect(sanitized['nid'], '[REDACTED]');
      expect(sanitized['phone'], '[REDACTED]');
      expect(sanitized['safeField'], 'Class 5');
    });
  });
}
