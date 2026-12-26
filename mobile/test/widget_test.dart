import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:smart_campus_mobile/app.dart';
import 'package:smart_campus_mobile/core/storage/secure_token_storage.dart';

void main() {
  testWidgets(
    'SchoolPicker renders in Bangla, validates malicious slugs, and switches to Arabic RTL',
    (tester) async {
      final memoryStorage = MemorySecureTokenStorage();

      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            secureTokenStorageProvider.overrideWithValue(memoryStorage),
          ],
          child: const SmartCampusApp(),
        ),
      );
      await tester.pumpAndSettle();

      // Default locale is Bangla
      expect(find.text('আপনার শিক্ষাপ্রতিষ্ঠান খুঁজুন'), findsOneWidget);

      // NEGATIVE: Malicious/invalid slug triggers allowlist validation error
      await tester.enterText(find.byType(TextFormField), '../hack');
      await tester.tap(find.text('এগিয়ে যান'));
      await tester.pumpAndSettle();
      expect(
        find.text('সঠিক প্রতিষ্ঠানের কোড দিন (শুধু ছোট হাতের অক্ষর, সংখ্যা ও হাইফেন)'),
        findsOneWidget,
      );

      // Switch to Arabic and verify automatic RTL layout direction
      await tester.tap(find.text('العربية'));
      await tester.pumpAndSettle();
      expect(find.text('ابحث عن مؤسستك التعليمية'), findsOneWidget);

      final ctx = tester.element(find.text('ابحث عن مؤسستك التعليمية'));
      expect(Directionality.of(ctx), TextDirection.rtl);
    },
  );
}
