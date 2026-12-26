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

class _BottomTabItem {
  const _BottomTabItem({
    required this.labelBn,
    required this.labelEn,
    required this.icon,
    required this.activeIcon,
  });

  final String labelBn;
  final String labelEn;
  final IconData icon;
  final IconData activeIcon;
}

const List<_BottomTabItem> _bottomTabs = [
  _BottomTabItem(
    labelBn: 'হোম',
    labelEn: 'Home',
    icon: Icons.home_outlined,
    activeIcon: Icons.home_rounded,
  ),
  _BottomTabItem(
    labelBn: 'ফিচার',
    labelEn: 'Features',
    icon: Icons.grid_view_outlined,
    activeIcon: Icons.grid_view_rounded,
  ),
  _BottomTabItem(
    labelBn: 'প্রতিষ্ঠান',
    labelEn: 'Categories',
    icon: Icons.school_outlined,
    activeIcon: Icons.school_rounded,
  ),
  _BottomTabItem(
    labelBn: 'মূল্য',
    labelEn: 'Pricing',
    icon: Icons.payments_outlined,
    activeIcon: Icons.payments_rounded,
  ),
  _BottomTabItem(
    labelBn: 'ডেমো',
    labelEn: 'Demo',
    icon: Icons.play_circle_outline_rounded,
    activeIcon: Icons.play_circle_rounded,
  ),
  _BottomTabItem(
    labelBn: 'যোগাযোগ',
    labelEn: 'Contact',
    icon: Icons.support_agent_outlined,
    activeIcon: Icons.support_agent_rounded,
  ),
];

/// Shared mobile marketing shell with clean top brand header and compact
/// bottom icon+label navigation bar for all 6 pages:
/// `Home | Features | Categories | Pricing | Demo | Contact`.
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

    return Scaffold(
      backgroundColor: BrandColors.surfaceWhite,
      appBar: AppBar(
        toolbarHeight: 58,
        automaticallyImplyLeading: false,
        titleSpacing: 16,
        title: InkWell(
          onTap: () => _selectTab(0),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              const SmartEducationLogoBadge(size: 32),
              const SizedBox(width: 10),
              Flexible(
                child: Text(
                  isBn ? 'স্মার্ট এডুকেশন' : 'Smart Education',
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: BrandColors.darkInk,
                    fontWeight: FontWeight.w700,
                    fontSize: 15.5,
                  ),
                ),
              ),
            ],
          ),
        ),
        actions: [
          // BN <-> EN Toggle (exact web style)
          InkWell(
            onTap: () {
              ref
                  .read(localeProvider.notifier)
                  .setLanguage(isBn ? AppLanguage.en : AppLanguage.bn);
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
              onPressed: () => _selectTab(0, focusCampusLogin: true),
              style: FilledButton.styleFrom(
                padding: const EdgeInsets.symmetric(horizontal: 12),
                textStyle: const TextStyle(
                  fontFamily: 'NotoSansBengali',
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                ),
              ),
              child: Text(isBn ? 'লগইন' : 'Login'),
            ),
          ),
          const SizedBox(width: 16),
        ],
      ),

      floatingActionButton: SizedBox(
        width: 48,
        height: 48,
        child: FloatingActionButton(
          onPressed: _openWhatsApp,
          backgroundColor: BrandColors.whatsappGreen,
          foregroundColor: Colors.white,
          shape: const CircleBorder(),
          elevation: 4,
          tooltip: 'WhatsApp +880 1886-177667',
          child: const Icon(Icons.chat_rounded, size: 22),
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

      // Compact Flat Bottom Navigation Bar (Icon + Name Underneath)
      bottomNavigationBar: Container(
        decoration: const BoxDecoration(
          color: BrandColors.surfaceWhite,
          border: Border(top: BorderSide(color: BrandColors.borderLight)),
        ),
        child: SafeArea(
          top: false,
          child: SizedBox(
            height: 58,
            child: Row(
              children: List.generate(_bottomTabs.length, (idx) {
                final tab = _bottomTabs[idx];
                final active = idx == _activeIndex;
                return Expanded(
                  child: InkWell(
                    onTap: () => _selectTab(idx),
                    child: Container(
                      decoration: BoxDecoration(
                        border: Border(
                          top: BorderSide(
                            color: active
                                ? BrandColors.primaryGreen
                                : Colors.transparent,
                            width: 2.5,
                          ),
                        ),
                      ),
                      padding: const EdgeInsets.symmetric(
                        vertical: 5,
                        horizontal: 2,
                      ),
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Icon(
                            active ? tab.activeIcon : tab.icon,
                            size: 20,
                            color: active
                                ? BrandColors.primaryGreen
                                : BrandColors.textMuted,
                          ),
                          const SizedBox(height: 3),
                          Text(
                            isBn ? tab.labelBn : tab.labelEn,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 10,
                              fontWeight: active
                                  ? FontWeight.w700
                                  : FontWeight.w500,
                              color: active
                                  ? BrandColors.primaryGreen
                                  : BrandColors.textMuted,
                              height: 1.1,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                );
              }),
            ),
          ),
        ),
      ),
    );
  }
}
