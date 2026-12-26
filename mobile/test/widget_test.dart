import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:smart_campus_mobile/app.dart';
import 'package:smart_campus_mobile/core/l10n/app_strings.dart';
import 'package:smart_campus_mobile/core/storage/secure_token_storage.dart';

void main() {
  testWidgets(
    'Smart Education 6-page navigation (Home, Features, Categories, Pricing, Demo, Contact) works smoothly in BN/EN',
    (tester) async {
      final memoryStorage = MemorySecureTokenStorage();

      // Strictly Bangla & English only
      expect(AppLanguage.values.map((l) => l.code).toList(), ['bn', 'en']);

      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            secureTokenStorageProvider.overrideWithValue(memoryStorage),
          ],
          child: const SmartCampusApp(),
        ),
      );
      await tester.pumpAndSettle();

      // 1. Home page renders with SE badge & Bangla hero
      expect(find.text('SE'), findsOneWidget);
      expect(find.text('স্মার্ট এডুকেশন'), findsOneWidget);
      expect(
        find.text(
          'বাংলাদেশের শিক্ষাপ্রতিষ্ঠানের জন্য নির্ভরযোগ্য ও পূর্ণাঙ্গ ক্লাউড ব্যবস্থাপনা',
        ),
        findsOneWidget,
      );

      // NEGATIVE: Malicious subdomain rejected on Home campus card
      final slugField = find.byType(TextFormField);
      await tester.ensureVisible(slugField);
      await tester.enterText(slugField, '../hack');
      final submitBtn = find.text('পোর্টালে প্রবেশ করুন  →');
      await tester.ensureVisible(submitBtn);
      await tester.tap(submitBtn);
      await tester.pumpAndSettle();
      expect(
        find.text('সঠিক সাবডোমেইন দিন (শুধু ছোট হাতের অক্ষর, সংখ্যা ও হাইফেন)'),
        findsOneWidget,
      );

      // 2. Switch to Features tab
      await tester.tap(find.text('ফিচার'));
      await tester.pumpAndSettle();
      expect(
        find.text('প্রতিষ্ঠানের প্রতিটি অংশীদারের জন্য সুনির্দিষ্ট ওয়ার্কফ্লো'),
        findsOneWidget,
      );

      // 3. Switch to Categories tab
      await tester.tap(find.text('প্রতিষ্ঠান'));
      await tester.pumpAndSettle();
      expect(
        find.text('প্রতিটি শিক্ষাপ্রতিষ্ঠানের কারিকুলাম ও নিয়ম অনুযায়ী কনফিগারযোগ্য'),
        findsOneWidget,
      );

      // 4. Switch to Pricing tab (compact bottom label 'মূল্য') and toggle Annual (-15%)
      await tester.tap(find.text('মূল্য'));
      await tester.pumpAndSettle();
      expect(
        find.text('প্রতিষ্ঠানের আকার অনুযায়ী সাশ্রয়ী সাবস্ক্রিপশন প্ল্যান'),
        findsOneWidget,
      );
      await tester.tap(find.text('বার্ষিক বিলিং (-১৫%)'));
      await tester.pumpAndSettle();

      // 5. Switch to Demo tab
      await tester.tap(find.text('ডেমো'));
      await tester.pumpAndSettle();
      expect(
        find.text('স্মার্ট এডুকেশন প্ল্যাটফর্ম সরাসরি যাচাই করুন'),
        findsOneWidget,
      );

      // 6. Switch to Contact tab
      await tester.tap(find.text('যোগাযোগ'));
      await tester.pumpAndSettle();
      expect(
        find.text('স্মার্ট এডুকেশন টিমের সাথে সরাসরি যোগাযোগ করুন'),
        findsOneWidget,
      );

      // Language toggle: BN -> EN
      await tester.tap(find.text('EN'));
      await tester.pumpAndSettle();
      expect(find.text('Smart Education'), findsOneWidget);
      expect(find.text('Home'), findsOneWidget);
      expect(find.text('Features'), findsOneWidget);
      expect(find.text('Categories'), findsOneWidget);
      expect(find.text('Pricing'), findsOneWidget);
      expect(find.text('Demo'), findsOneWidget);
      expect(find.text('Contact'), findsOneWidget);
    },
  );
}
