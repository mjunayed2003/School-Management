import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../core/config/app_config.dart';
import '../../core/l10n/app_strings.dart';
import '../../core/tenancy/tenant_state.dart';

class SchoolPickerScreen extends ConsumerStatefulWidget {
  const SchoolPickerScreen({super.key});

  @override
  ConsumerState<SchoolPickerScreen> createState() => _SchoolPickerScreenState();
}

class _SchoolPickerScreenState extends ConsumerState<SchoolPickerScreen> {
  final _formKey = GlobalKey<FormState>();
  final _slugController = TextEditingController();

  @override
  void dispose() {
    _slugController.dispose();
    super.dispose();
  }

  Future<void> _submit([String? overrideSlug]) async {
    final slug = (overrideSlug ?? _slugController.text).trim().toLowerCase();
    if (overrideSlug == null && !(_formKey.currentState?.validate() ?? false)) {
      return;
    }
    final ok = await ref.read(tenantProvider.notifier).selectBySlug(slug);
    if (ok && mounted) {
      context.go('/login');
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = ref.watch(appStringsProvider);
    final lang = ref.watch(localeProvider);
    final tenantState = ref.watch(tenantProvider);
    final theme = Theme.of(context);

    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 440),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  // Language Switcher Row
                  Align(
                    alignment: AlignmentDirectional.centerEnd,
                    child: SegmentedButton<AppLanguage>(
                      showSelectedIcon: false,
                      segments: AppLanguage.values
                          .map(
                            (l) => ButtonSegment<AppLanguage>(
                              value: l,
                              label: Text(l.nativeLabel),
                            ),
                          )
                          .toList(),
                      selected: {lang},
                      onSelectionChanged: (set) {
                        ref.read(localeProvider.notifier).setLanguage(set.first);
                      },
                    ),
                  ),
                  const SizedBox(height: 32),

                  // Brand Header
                  Container(
                    width: 72,
                    height: 72,
                    decoration: BoxDecoration(
                      color: theme.colorScheme.primaryContainer,
                      borderRadius: BorderRadius.circular(20),
                    ),
                    child: Icon(
                      Icons.school_rounded,
                      size: 40,
                      color: theme.colorScheme.primary,
                    ),
                  ),
                  const SizedBox(height: 20),
                  Text(
                    s.t('app_name'),
                    style: theme.textTheme.labelLarge?.copyWith(
                      color: theme.colorScheme.primary,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    s.t('select_institution'),
                    style: theme.textTheme.headlineSmall?.copyWith(
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    s.t('select_institution_sub'),
                    style: theme.textTheme.bodyMedium?.copyWith(
                      color: theme.colorScheme.onSurfaceVariant,
                    ),
                  ),
                  const SizedBox(height: 28),

                  // Institution Slug Form
                  Form(
                    key: _formKey,
                    child: TextFormField(
                      controller: _slugController,
                      textInputAction: TextInputAction.done,
                      autocorrect: false,
                      onFieldSubmitted: (_) => _submit(),
                      decoration: InputDecoration(
                        labelText: s.t('institution_code'),
                        prefixIcon: const Icon(Icons.apartment_rounded),
                        suffixText: '.${AppConfig.tenantBaseDomain}',
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(14),
                        ),
                      ),
                      validator: (val) {
                        final cleaned = (val ?? '').trim().toLowerCase();
                        if (!validTenantSlugRegex.hasMatch(cleaned)) {
                          return s.t('invalid_slug');
                        }
                        return null;
                      },
                    ),
                  ),

                  if (tenantState.error != null) ...[
                    const SizedBox(height: 12),
                    Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: theme.colorScheme.errorContainer,
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Text(
                        tenantState.error!,
                        style: TextStyle(
                          color: theme.colorScheme.onErrorContainer,
                        ),
                      ),
                    ),
                  ],

                  const SizedBox(height: 20),
                  FilledButton.icon(
                    onPressed: tenantState.isLoading ? null : () => _submit(),
                    style: FilledButton.styleFrom(
                      minimumSize: const Size.fromHeight(52),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(14),
                      ),
                    ),
                    icon: tenantState.isLoading
                        ? const SizedBox(
                            width: 18,
                            height: 18,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          )
                        : const Icon(Icons.arrow_forward_rounded),
                    label: Text(s.t('continue_btn')),
                  ),
                  const SizedBox(height: 12),
                  OutlinedButton.icon(
                    onPressed: tenantState.isLoading
                        ? null
                        : () => _submit('demo'),
                    style: OutlinedButton.styleFrom(
                      minimumSize: const Size.fromHeight(48),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(14),
                      ),
                    ),
                    icon: const Icon(Icons.explore_outlined),
                    label: Text(s.t('try_demo_school')),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
