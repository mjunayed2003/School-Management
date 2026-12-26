import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../core/l10n/app_strings.dart';
import '../../core/theme/brand_theme.dart';
import 'categories_tab.dart';
import 'contact_tab.dart';
import 'demo_tab.dart';
import 'features_tab.dart';
import 'marketing_home_tab.dart';
import 'pricing_tab.dart';

/// Shared mobile marketing shell matching the exact 6 web navigation pages:
/// `Home | Features | Categories | Pricing | Demo | Contact`
///
/// Uses lazy-built tabs inside an [IndexedStack] so switching pages is instant
/// (0ms, zero stutter) and scroll positions stay preserved without memory spikes.
class MarketingShell extends ConsumerStatefulWidget {
  const MarketingShell({super.key});

  @override
  ConsumerState<MarketingShell> createState() => _MarketingShellState();
}

class _MarketingShellState extends ConsumerState<MarketingShell> {
  int _activeIndex = 0;
  final Set<int> _mountedTabs = {0};
  final GlobalKey<MarketingHomeTabState> _homeKey = GlobalKey();

  void _selectTab(int index, {bool focusCampusLogin = false}) {
    setState(() {
      _activeIndex = index;
      _mountedTabs.add(index);
    });
    if (index == 0 && focusCampusLogin) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        _homeKey.currentState?.scrollToCampusPortal();
      });
    }
  }

  Future<void> _openWhatsApp() async {
    final uri = Uri.parse('https://wa.me/8801886177667');
    await launchUrl(uri, mode: LaunchMode.externalApplication);
  }

  @override
  Widget build(BuildContext context) {
    final lang = ref.watch(localeProvider);
    final isBn = lang == AppLanguage.bn;

    final tabLabels = isBn
        ? const ['হোম', 'ফিচার', 'প্রতিষ্ঠান', 'মূল্য ও প্যাকেজ', 'ডেমো', 'যোগাযোগ']
        : const ['Home', 'Features', 'Categories', 'Pricing', 'Demo', 'Contact'];

    return Scaffold(
      backgroundColor: BrandColors.surfaceWhite,
      appBar: PreferredSize(
        preferredSize: const Size.fromHeight(106),
        child: Material(
          color: BrandColors.surfaceWhite,
          child: SafeArea(
            bottom: false,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                // Top Brand Row (58px)
                SizedBox(
                  height: 58,
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    child: Row(
                      children: [
                        InkWell(
                          onTap: () => _selectTab(0),
                          child: Row(
                            children: [
                              const SmartEducationLogoBadge(size: 32),
                              const SizedBox(width: 10),
                              Text(
                                isBn ? 'স্মার্ট এডুকেশন' : 'Smart Education',
                                style: const TextStyle(
                                  color: BrandColors.darkInk,
                                  fontWeight: FontWeight.w700,
                                  fontSize: 15.5,
                                ),
                              ),
                            ],
                          ),
                        ),
                        const Spacer(),
                        // BN <-> EN Toggle (exact web style)
                        InkWell(
                          onTap: () {
                            ref
                                .read(localeProvider.notifier)
                                .setLanguage(
                                  isBn ? AppLanguage.en : AppLanguage.bn,
                                );
                          },
                          borderRadius: BorderRadius.circular(4),
                          child: Container(
                            height: 34,
                            padding: const EdgeInsets.symmetric(horizontal: 10),
                            alignment: Alignment.center,
                            decoration: BoxDecoration(
                              color: BrandColors.surfaceWhite,
                              border: Border.all(color: BrandColors.borderLight),
                              borderRadius: BorderRadius.circular(4),
                            ),
                            child: Text(
                              isBn ? 'EN' : 'বাংলা',
                              style: const TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w600,
                                color: BrandColors.textBody,
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        // Quick Campus Login button
                        SizedBox(
                          height: 34,
                          child: FilledButton(
                            onPressed: () =>
                                _selectTab(0, focusCampusLogin: true),
                            style: FilledButton.styleFrom(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 12,
                              ),
                              textStyle: const TextStyle(
                                fontFamily: 'NotoSansBengali',
                                fontSize: 12,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                            child: Text(isBn ? 'লগইন' : 'Login'),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),

                // Exact 6-Page Horizontal Tab Bar matching uploaded screenshot
                Container(
                  height: 46,
                  decoration: const BoxDecoration(
                    color: BrandColors.surfaceWhite,
                    border: Border(
                      top: BorderSide(color: BrandColors.borderLight),
                      bottom: BorderSide(color: BrandColors.borderLight),
                    ),
                  ),
                  child: ListView.builder(
                    scrollDirection: Axis.horizontal,
                    padding: const EdgeInsets.symmetric(horizontal: 12),
                    itemCount: tabLabels.length,
                    itemBuilder: (context, idx) {
                      final active = idx == _activeIndex;
                      return InkWell(
                        onTap: () => _selectTab(idx),
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 14),
                          alignment: Alignment.center,
                          decoration: BoxDecoration(
                            border: Border(
                              bottom: BorderSide(
                                color: active
                                    ? BrandColors.primaryGreen
                                    : Colors.transparent,
                                width: 2.5,
                              ),
                            ),
                          ),
                          child: Text(
                            tabLabels[idx],
                            style: TextStyle(
                              fontSize: 13.5,
                              fontWeight: active
                                  ? FontWeight.w700
                                  : FontWeight.w500,
                              color: active
                                  ? BrandColors.darkInk
                                  : BrandColors.textSecondary,
                            ),
                          ),
                        ),
                      );
                    },
                  ),
                ),
              ],
            ),
          ),
        ),
      ),

      floatingActionButton: SizedBox(
        width: 50,
        height: 50,
        child: FloatingActionButton(
          onPressed: _openWhatsApp,
          backgroundColor: BrandColors.whatsappGreen,
          foregroundColor: Colors.white,
          shape: const CircleBorder(),
          elevation: 5,
          tooltip: 'WhatsApp +880 1886-177667',
          child: const Icon(Icons.chat_rounded, size: 24),
        ),
      ),

      body: IndexedStack(
        index: _activeIndex,
        children: [
          MarketingHomeTab(
            key: _homeKey,
            onNavigateTab: (idx) => _selectTab(idx),
          ),
          _mountedTabs.contains(1)
              ? FeaturesTab(onNavigateTab: (idx) => _selectTab(idx))
              : const SizedBox.shrink(),
          _mountedTabs.contains(2)
              ? CategoriesTab(onNavigateTab: (idx) => _selectTab(idx))
              : const SizedBox.shrink(),
          _mountedTabs.contains(3)
              ? PricingTab(onNavigateTab: (idx) => _selectTab(idx))
              : const SizedBox.shrink(),
          _mountedTabs.contains(4)
              ? DemoTab(onNavigateTab: (idx) => _selectTab(idx))
              : const SizedBox.shrink(),
          _mountedTabs.contains(5)
              ? ContactTab(onNavigateTab: (idx) => _selectTab(idx))
              : const SizedBox.shrink(),
        ],
      ),
    );
  }
}
