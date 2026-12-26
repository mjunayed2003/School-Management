import 'package:material_ui/material_ui.dart';

/// Exact Smart Education (`http://localhost:3000`) flat editorial enterprise design tokens.
class BrandColors {
  const BrandColors._();

  static const Color primaryGreen = Color(0xFF1B5E20);
  static const Color primaryGreenHover = Color(0xFF154A19);
  static const Color dashboardGreen = Color(0xFF2E7D32);
  static const Color dashboardGreenTint = Color(0xFFEDF7EE);
  static const Color dashboardCanvas = Color(0xFFF8F9FB);
  static const Color darkSlate = Color(0xFF0F172A);
  static const Color darkInk = Color(0xFF020617);
  static const Color darkOverline = Color(0xFF34D399);
  static const Color darkBorder = Color(0xFF1E293B);

  static const Color surfaceWhite = Color(0xFFFFFFFF);
  static const Color surfaceBand = Color(0xFFF9FAFB);
  static const Color pageSlate = Color(0xFFF8FAFC);

  static const Color borderLight = Color(0xFFE2E8F0);
  static const Color borderButton = Color(0xFFCBD5E1);

  static const Color textSecondary = Color(0xFF475569);
  static const Color textBody = Color(0xFF334155);
  static const Color textMuted = Color(0xFF64748B);
  static const Color textSubtle = Color(0xFF94A3B8);
  static const Color darkLabel = Color(0xFFE2E8F0);

  static const Color whatsappGreen = Color(0xFF25D366);
}

/// Reusable `32x32` `#1B5E20` rounded-4 square with bold white `SE` lockup.
class SmartEducationLogoBadge extends StatelessWidget {
  const SmartEducationLogoBadge({super.key, this.size = 32, this.color});

  final double size;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: color ?? BrandColors.primaryGreen,
        borderRadius: BorderRadius.circular(4),
      ),
      child: Text(
        'SE',
        style: TextStyle(
          color: Colors.white,
          fontWeight: FontWeight.w800,
          fontSize: size * 0.38,
          letterSpacing: 0.4,
          height: 1,
        ),
      ),
    );
  }
}

class BrandTheme {
  const BrandTheme._();

  static ThemeData build({Color? seedColor}) {
    final primary = seedColor ?? BrandColors.primaryGreen;

    return ThemeData(
      useMaterial3: true,
      fontFamily: 'NotoSansBengali',
      scaffoldBackgroundColor: BrandColors.surfaceWhite,
      colorScheme: ColorScheme.fromSeed(
        seedColor: primary,
        primary: primary,
        onPrimary: Colors.white,
        surface: BrandColors.surfaceWhite,
        onSurface: BrandColors.darkInk,
        outline: BrandColors.borderLight,
      ),
      appBarTheme: const AppBarTheme(
        backgroundColor: BrandColors.surfaceWhite,
        foregroundColor: BrandColors.darkInk,
        elevation: 0,
        scrolledUnderElevation: 0,
        surfaceTintColor: Colors.transparent,
        shape: Border(bottom: BorderSide(color: BrandColors.borderLight)),
      ),
      dividerTheme: const DividerThemeData(
        color: BrandColors.borderLight,
        thickness: 1,
        space: 1,
      ),
      cardTheme: CardThemeData(
        color: BrandColors.surfaceWhite,
        elevation: 0,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(6),
          side: const BorderSide(color: BrandColors.borderLight),
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: primary,
          foregroundColor: Colors.white,
          elevation: 0,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(4)),
          textStyle: const TextStyle(
            fontFamily: 'NotoSansBengali',
            fontWeight: FontWeight.w600,
            fontSize: 14,
          ),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          backgroundColor: BrandColors.surfaceWhite,
          foregroundColor: BrandColors.darkInk,
          side: const BorderSide(color: BrandColors.borderButton),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(4)),
          textStyle: const TextStyle(
            fontFamily: 'NotoSansBengali',
            fontWeight: FontWeight.w600,
            fontSize: 14,
          ),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: BrandColors.surfaceWhite,
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(4),
          borderSide: const BorderSide(color: BrandColors.borderLight),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(4),
          borderSide: const BorderSide(color: BrandColors.borderLight),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(4),
          borderSide: BorderSide(color: primary, width: 1.5),
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: BrandColors.surfaceWhite,
        indicatorColor: primary.withValues(alpha: 0.12),
        elevation: 0,
        surfaceTintColor: Colors.transparent,
      ),
    );
  }
}
