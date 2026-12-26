import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../core/l10n/app_strings.dart';
import '../../core/tenancy/tenant_state.dart';
import '../../core/theme/brand_theme.dart';
import 'auth_state.dart';

class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _identifierCtrl = TextEditingController();
  final _passwordCtrl = TextEditingController();
  bool _obscurePassword = true;

  @override
  void dispose() {
    _identifierCtrl.dispose();
    _passwordCtrl.dispose();
    super.dispose();
  }

  Future<void> _handleLogin() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    await ref
        .read(authProvider.notifier)
        .login(
          identifier: _identifierCtrl.text,
          password: _passwordCtrl.text,
        );
  }

  Future<void> _showPasswordResetDialog() async {
    final s = ref.read(appStringsProvider);
    final tenant = ref.read(tenantProvider).tenant;
    final themePrimary = tenant?.primaryColorHex != null
        ? tenant!.seedColor
        : BrandColors.dashboardGreen;
    final resetCtrl = TextEditingController(text: _identifierCtrl.text.trim());
    final submitted = await showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: const RoundedRectangleBorder(borderRadius: BorderRadius.zero),
        title: Text(s.isBn ? 'পাসওয়ার্ড রিসেট' : 'Reset Password'),
        content: TextField(
          controller: resetCtrl,
          decoration: InputDecoration(
            labelText: s.t('identifier_label'),
            border: const OutlineInputBorder(borderRadius: BorderRadius.zero),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            style: TextButton.styleFrom(
              foregroundColor: BrandColors.textMuted,
              shape: const RoundedRectangleBorder(
                borderRadius: BorderRadius.zero,
              ),
            ),
            child: Text(s.isBn ? 'বাতিল' : 'Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(ctx).pop(resetCtrl.text.trim()),
            style: FilledButton.styleFrom(
              backgroundColor: themePrimary,
              foregroundColor: Colors.white,
              shape: const RoundedRectangleBorder(
                borderRadius: BorderRadius.zero,
              ),
            ),
            child: Text(s.t('continue_btn')),
          ),
        ],
      ),
    );
    resetCtrl.dispose();

    if (submitted != null && submitted.isNotEmpty && mounted) {
      final msg = await ref
          .read(authProvider.notifier)
          .requestPasswordReset(submitted);
      if (mounted && msg != null) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = ref.watch(appStringsProvider);
    final tenant = ref.watch(tenantProvider).tenant;
    final auth = ref.watch(authProvider);
    final theme = Theme.of(context);
    final themePrimary = tenant?.primaryColorHex != null
        ? tenant!.seedColor
        : BrandColors.dashboardGreen;
    final themeTint = themePrimary.withValues(alpha: 0.1);

    return Scaffold(
      appBar: AppBar(
        title: Text(
          tenant?.displayName(bangla: s.isBn) ?? s.t('app_name'),
          overflow: TextOverflow.ellipsis,
        ),
        actions: [
          TextButton.icon(
            onPressed: () async {
              await ref.read(tenantProvider.notifier).clearTenant();
              if (context.mounted) context.go('/select-school');
            },
            style: TextButton.styleFrom(
              foregroundColor: themePrimary,
              shape: const RoundedRectangleBorder(
                borderRadius: BorderRadius.zero,
              ),
            ),
            icon: const Icon(Icons.swap_horiz_rounded, size: 18),
            label: Text(s.t('change_institution')),
          ),
        ],
      ),
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 440),
              child: Form(
                key: _formKey,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    // Institution badge (4-corner enterprise card)
                    Container(
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: BrandColors.surfaceBand,
                        border: Border.all(color: BrandColors.borderLight),
                      ),
                      child: Row(
                        children: [
                          SmartEducationLogoBadge(
                            size: 40,
                            color: themePrimary,
                          ),
                          const SizedBox(width: 14),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  tenant?.displayName(bangla: s.isBn) ??
                                      s.t('app_name'),
                                  style: theme.textTheme.titleMedium?.copyWith(
                                    fontWeight: FontWeight.bold,
                                    color: BrandColors.darkInk,
                                  ),
                                ),
                                if (tenant != null)
                                  Text(
                                    '${tenant.slug}.softdhara.com • ${tenant.institutionType}',
                                    style: const TextStyle(
                                      fontFamily: 'monospace',
                                      fontSize: 11.5,
                                      color: BrandColors.textMuted,
                                    ),
                                  ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 24),
                    Text(
                      s.t('login_title'),
                      style: theme.textTheme.headlineSmall?.copyWith(
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    const SizedBox(height: 16),

                    if (auth.notice != null) ...[
                      Container(
                        padding: const EdgeInsets.all(12),
                        margin: const EdgeInsets.only(bottom: 14),
                        decoration: BoxDecoration(
                          color: BrandColors.dashboardGreenTint,
                          border: Border.all(color: const Color(0xFFA7F3D0)),
                        ),
                        child: Text(
                          auth.notice!,
                          style: const TextStyle(
                            color: BrandColors.dashboardGreen,
                          ),
                        ),
                      ),
                    ],

                    TextFormField(
                      controller: _identifierCtrl,
                      keyboardType: TextInputType.emailAddress,
                      textInputAction: TextInputAction.next,
                      decoration: InputDecoration(
                        labelText: s.t('identifier_label'),
                        prefixIcon: const Icon(Icons.person_outline_rounded),
                        border: const OutlineInputBorder(
                          borderRadius: BorderRadius.zero,
                        ),
                        focusedBorder: OutlineInputBorder(
                          borderRadius: BorderRadius.zero,
                          borderSide: BorderSide(
                            color: themePrimary,
                            width: 1.5,
                          ),
                        ),
                      ),
                      validator: (v) {
                        if (v == null || v.trim().isEmpty) {
                          return s.isBn
                              ? 'ইমেইল বা মোবাইল নম্বর দিন'
                              : 'Email or phone number is required';
                        }
                        return null;
                      },
                    ),
                    const SizedBox(height: 16),
                    TextFormField(
                      controller: _passwordCtrl,
                      obscureText: _obscurePassword,
                      textInputAction: TextInputAction.done,
                      onFieldSubmitted: (_) => _handleLogin(),
                      decoration: InputDecoration(
                        labelText: s.t('password_label'),
                        prefixIcon: const Icon(Icons.lock_outline_rounded),
                        suffixIcon: IconButton(
                          onPressed: () => setState(
                            () => _obscurePassword = !_obscurePassword,
                          ),
                          icon: Icon(
                            _obscurePassword
                                ? Icons.visibility_outlined
                                : Icons.visibility_off_outlined,
                          ),
                        ),
                        border: const OutlineInputBorder(
                          borderRadius: BorderRadius.zero,
                        ),
                        focusedBorder: OutlineInputBorder(
                          borderRadius: BorderRadius.zero,
                          borderSide: BorderSide(
                            color: themePrimary,
                            width: 1.5,
                          ),
                        ),
                      ),
                      validator: (v) {
                        if (v == null || v.isEmpty) {
                          return s.isBn
                              ? 'পাসওয়ার্ড দিন'
                              : 'Password is required';
                        }
                        return null;
                      },
                    ),
                    Align(
                      alignment: AlignmentDirectional.centerEnd,
                      child: TextButton(
                        onPressed: _showPasswordResetDialog,
                        style: TextButton.styleFrom(
                          foregroundColor: BrandColors.dashboardGreen,
                          shape: const RoundedRectangleBorder(
                            borderRadius: BorderRadius.zero,
                          ),
                        ),
                        child: Text(
                          s.isBn ? 'পাসওয়ার্ড ভুলে গেছেন?' : 'Forgot Password?',
                        ),
                      ),
                    ),

                    if (auth.error != null) ...[
                      Container(
                        padding: const EdgeInsets.all(12),
                        margin: const EdgeInsets.only(bottom: 12),
                        decoration: BoxDecoration(
                          color: const Color(0xFFFFF1F2),
                          border: Border.all(color: const Color(0xFFFECDD3)),
                        ),
                        child: Text(
                          auth.error!,
                          style: const TextStyle(color: Color(0xFFBE123C)),
                        ),
                      ),
                    ],

                    FilledButton(
                      key: const Key('login_submit_btn'),
                      onPressed: auth.isBusy ? null : _handleLogin,
                      style: FilledButton.styleFrom(
                        backgroundColor: themePrimary,
                        foregroundColor: Colors.white,
                        disabledBackgroundColor: themePrimary.withValues(
                          alpha: 0.6,
                        ),
                        minimumSize: const Size.fromHeight(50),
                        shape: const RoundedRectangleBorder(
                          borderRadius: BorderRadius.zero,
                        ),
                      ),
                      child: auth.isBusy
                          ? const SizedBox(
                              width: 20,
                              height: 20,
                              child: CircularProgressIndicator(
                                strokeWidth: 2,
                                color: Colors.white,
                              ),
                            )
                          : Text(s.t('login_btn')),
                    ),

                    // Sandbox Demo Quick Role Switcher (strictly only on `demo` tenant)
                    if (tenant?.isDemo == true) ...[
                      const SizedBox(height: 24),
                      const Divider(),
                      const SizedBox(height: 12),
                      Text(
                        s.t('demo_quick_login'),
                        style: theme.textTheme.labelLarge,
                      ),
                      const SizedBox(height: 10),
                      Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children: [
                          ('GUARDIAN', s.isBn ? 'অভিভাবক' : 'Guardian'),
                          ('TEACHER', s.isBn ? 'শিক্ষক' : 'Teacher'),
                          ('PRINCIPAL', s.isBn ? 'প্রধান শিক্ষক' : 'Principal'),
                          ('ACCOUNTANT', s.isBn ? 'হিসাবরক্ষক' : 'Accountant'),
                        ].map((pair) {
                          return OutlinedButton.icon(
                            onPressed: auth.isBusy
                                ? null
                                : () => ref
                                      .read(authProvider.notifier)
                                      .demoLogin(pair.$1),
                            style: OutlinedButton.styleFrom(
                              backgroundColor: themeTint,
                              foregroundColor: themePrimary,
                              side: BorderSide(color: themePrimary),
                              shape: const RoundedRectangleBorder(
                                borderRadius: BorderRadius.zero,
                              ),
                              padding: const EdgeInsets.symmetric(
                                horizontal: 12,
                                vertical: 9,
                              ),
                            ),
                            icon: const Icon(Icons.bolt_rounded, size: 16),
                            label: Text(pair.$2),
                          );
                        }).toList(),
                      ),
                    ],
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
