import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'core/l10n/app_strings.dart';
import 'core/router/app_router.dart';
import 'core/security/inactivity_guard.dart';
import 'core/tenancy/tenant_state.dart';

class SmartCampusApp extends ConsumerWidget {
  const SmartCampusApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final lang = ref.watch(localeProvider);
    final tenant = ref.watch(tenantProvider).tenant;
    final router = ref.watch(appRouterProvider);
    final seedColor = tenant?.seedColor ?? const Color(0xFF0F766E);

    return InactivityGuard(
      child: MaterialApp.router(
        title: 'Smart Campus',
        debugShowCheckedModeBanner: false,
        locale: lang.locale,
        supportedLocales: const [
          Locale('bn', 'BD'),
          Locale('en', 'US'),
          Locale('ar', 'SA'),
        ],
        localizationsDelegates: GlobalMaterialLocalizations.delegates,
        theme: ThemeData(
          useMaterial3: true,
          colorScheme: ColorScheme.fromSeed(
            seedColor: seedColor,
            brightness: Brightness.light,
          ),
          fontFamily: 'NotoSansBengali',
          cardTheme: CardThemeData(
            elevation: 0,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(16),
              side: BorderSide(
                color: Colors.grey.withValues(alpha: 0.18),
              ),
            ),
          ),
        ),
        routerConfig: router,
      ),
    );
  }
}
