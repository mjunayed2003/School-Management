import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'core/l10n/app_strings.dart';
import 'core/router/app_router.dart';
import 'core/security/inactivity_guard.dart';
import 'core/tenancy/tenant_state.dart';
import 'core/theme/brand_theme.dart';

class SmartCampusApp extends ConsumerWidget {
  const SmartCampusApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final lang = ref.watch(localeProvider);
    final tenant = ref.watch(tenantProvider).tenant;
    final router = ref.watch(appRouterProvider);
    final seedColor = tenant?.primaryColorHex != null
        ? tenant!.seedColor
        : BrandColors.primaryGreen;

    return InactivityGuard(
      child: MaterialApp.router(
        title: 'Smart Education',
        debugShowCheckedModeBanner: false,
        locale: lang.locale,
        supportedLocales: const [
          Locale('bn', 'BD'),
          Locale('en', 'US'),
        ],
        localizationsDelegates: GlobalMaterialLocalizations.delegates,
        theme: BrandTheme.build(seedColor: seedColor),
        routerConfig: router,
      ),
    );
  }
}
