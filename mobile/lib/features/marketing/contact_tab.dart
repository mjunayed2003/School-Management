import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../core/config/app_config.dart';
import '../../core/l10n/app_strings.dart';
import '../../core/theme/brand_theme.dart';

/// Exact mobile mirror of web `/contact` (`marketing-contact.tsx`).
class ContactTab extends ConsumerStatefulWidget {
  const ContactTab({super.key, required this.onNavigateTab});

  final ValueChanged<int> onNavigateTab;

  @override
  ConsumerState<ContactTab> createState() => _ContactTabState();
}

class _ContactTabState extends ConsumerState<ContactTab> {
  final _nameCtrl = TextEditingController();
  final _contactCtrl = TextEditingController();
  final _instCtrl = TextEditingController();
  final _msgCtrl = TextEditingController();
  String? _error;
  bool _submitted = false;

  @override
  void dispose() {
    _nameCtrl.dispose();
    _contactCtrl.dispose();
    _instCtrl.dispose();
    _msgCtrl.dispose();
    super.dispose();
  }

  Future<void> _open(String url) async {
    final uri = Uri.tryParse(url);
    if (uri != null) {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    }
  }

  void _submit(bool isBn) {
    if (_nameCtrl.text.trim().isEmpty ||
        _contactCtrl.text.trim().isEmpty ||
        _msgCtrl.text.trim().isEmpty) {
      setState(() {
        _error = isBn
            ? 'অনুগ্রহ করে আপনার নাম, যোগাযোগের নম্বর/ইমেইল এবং বার্তা লিখুন।'
            : 'Please provide your name, phone or email, and message.';
      });
      return;
    }
    setState(() {
      _error = null;
      _submitted = true;
    });
  }

  @override
  Widget build(BuildContext context) {
    final isBn = ref.watch(localeProvider) == AppLanguage.bn;

    return ListView(
      physics: const ClampingScrollPhysics(),
      padding: EdgeInsets.zero,
      children: [
        // 1. Editorial Page Header (#FFFFFF)
        Container(
          color: BrandColors.surfaceWhite,
          padding: const EdgeInsets.fromLTRB(20, 24, 20, 22),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                isBn
                    ? 'যোগাযোগ ও প্রাতিষ্ঠানিক সহায়তা'
                    : 'CONTACT & INSTITUTIONAL SUPPORT',
                style: const TextStyle(
                  color: BrandColors.primaryGreen,
                  fontSize: 11,
                  fontWeight: FontWeight.w700,
                  letterSpacing: 1.1,
                ),
              ),
              const SizedBox(height: 10),
              Text(
                isBn
                    ? 'স্মার্ট এডুকেশন টিমের সাথে সরাসরি যোগাযোগ করুন'
                    : 'Speak Directly with the Smart Education Team',
                style: const TextStyle(
                  color: BrandColors.darkInk,
                  fontSize: 25,
                  fontWeight: FontWeight.w800,
                  height: 1.18,
                ),
              ),
              const SizedBox(height: 10),
              Text(
                isBn
                    ? 'নতুন প্রতিষ্ঠান নিবন্ধন, সাবস্ক্রিপশন প্ল্যান, বায়োমেট্রিক ডিভাইস সমন্বয় বা কারিগরি সহায়তার জন্য আমাদের SoftDhara সাপোর্ট টিম সর্বদা প্রস্তুত।'
                    : 'Reach our SoftDhara onboarding and support team for new institution provisioning, pricing inquiries, biometric hardware setup, or technical assistance.',
                style: const TextStyle(
                  color: BrandColors.textSecondary,
                  fontSize: 13.5,
                  height: 1.55,
                ),
              ),
            ],
          ),
        ),

        // 2. Direct Support Channels & Inquiry Form (#F9FAFB)
        Container(
          decoration: const BoxDecoration(
            color: BrandColors.surfaceBand,
            border: Border(top: BorderSide(color: BrandColors.borderLight)),
          ),
          padding: const EdgeInsets.fromLTRB(20, 22, 20, 84),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Direct Channels Card
              Container(
                decoration: BoxDecoration(
                  color: BrandColors.surfaceWhite,
                  border: Border.all(color: BrandColors.borderLight),
                  borderRadius: BorderRadius.circular(4),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    _ContactChannelRow(
                      overline: isBn
                          ? 'হটলাইন ও সেলস সাপোর্ট'
                          : 'HOTLINE & SALES SUPPORT',
                      value: '+880 1886-177667',
                      mono: true,
                      note: isBn
                          ? 'রবিবার - বৃহস্পতিবার · সকাল ৯:০০ - সন্ধ্যা ৬:০০ (BST)'
                          : 'Sunday - Thursday · 9:00 AM - 6:00 PM (BST)',
                      onTap: () => _open('tel:+8801886177667'),
                    ),
                    const Divider(),
                    _ContactChannelRow(
                      overline: isBn ? 'হোয়াটসঅ্যাপ সাপোর্ট' : 'WHATSAPP DESK',
                      value: '+880 1886-177667',
                      mono: true,
                      note: isBn
                          ? 'দ্রুত ডেমো লিংক, কোটেশন ও অনবোর্ডিং সহায়তার জন্য সরাসরি মেসেজ করুন।'
                          : 'Message directly for quick quotes, demo scheduling, and onboarding queries.',
                      onTap: () => _open('https://wa.me/8801886177667'),
                    ),
                    const Divider(),
                    _ContactChannelRow(
                      overline: isBn ? 'অফিসিয়াল ইমেইল' : 'OFFICIAL EMAIL',
                      value: 'info@softdhara.com',
                      mono: true,
                      note: isBn
                          ? 'সাধারণত ২–৪ কর্মঘণ্টার মধ্যে উত্তর দেওয়া হয়।'
                          : 'Typical response time is within 2–4 business hours.',
                      onTap: () => _open('mailto:info@softdhara.com'),
                    ),
                    const Divider(),
                    Padding(
                      padding: const EdgeInsets.all(18),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            isBn ? 'অফিসের ঠিকানা' : 'OFFICE LOCATION',
                            style: const TextStyle(
                              color: BrandColors.primaryGreen,
                              fontSize: 11,
                              fontWeight: FontWeight.w700,
                              letterSpacing: 0.9,
                            ),
                          ),
                          const SizedBox(height: 6),
                          Text(
                            isBn
                                ? 'নিউ মিলেনিয়াম স্কুলের পিছনে, বাঙ্গালীপুর নিজপাড়া, সৈয়দপুর, নীলফামারী, বাংলাদেশ'
                                : 'Behind New Millennium School, Bangalipur Nijpara, Saidpur, Nilphamari, Bangladesh',
                            style: const TextStyle(
                              color: BrandColors.darkInk,
                              fontSize: 13.5,
                              fontWeight: FontWeight.w600,
                              height: 1.45,
                            ),
                          ),
                          const SizedBox(height: 8),
                          InkWell(
                            onTap: () => _open(
                              'https://maps.google.com/?q=25.7788213,88.9081076',
                            ),
                            child: Text(
                              isBn
                                  ? 'Google Maps-এ দেখুন (QWH5+G6H, Saidpur) →'
                                  : 'View on Google Maps (QWH5+G6H, Saidpur) →',
                              style: const TextStyle(
                                color: BrandColors.primaryGreen,
                                fontSize: 12.5,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 16),

              // Quick Self-Service Actions
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: BrandColors.surfaceWhite,
                  border: Border.all(color: BrandColors.borderLight),
                  borderRadius: BorderRadius.circular(4),
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: SizedBox(
                        height: 42,
                        child: FilledButton(
                          onPressed: () => _open(
                            'https://${AppConfig.platformDomain}/apply',
                          ),
                          child: Text(
                            isBn ? 'নিবন্ধন আবেদন' : 'Apply Now',
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: SizedBox(
                        height: 42,
                        child: OutlinedButton(
                          onPressed: () => widget.onNavigateTab(4),
                          child: Text(isBn ? 'লাইভ ডেমো' : 'Live Demo'),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 16),

              // Inquiry Form Card
              Container(
                padding: const EdgeInsets.all(18),
                decoration: BoxDecoration(
                  color: BrandColors.surfaceWhite,
                  border: Border.all(color: BrandColors.borderLight),
                  borderRadius: BorderRadius.circular(4),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      isBn ? 'বার্তা পাঠান' : 'SEND AN INQUIRY',
                      style: const TextStyle(
                        color: BrandColors.primaryGreen,
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                        letterSpacing: 0.9,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      isBn
                          ? 'আপনার প্রতিষ্ঠানের প্রয়োজন আমাদের জানান'
                          : 'Tell Us About Your Institution',
                      style: const TextStyle(
                        color: BrandColors.darkInk,
                        fontSize: 17,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(height: 14),
                    const Divider(),
                    const SizedBox(height: 14),
                    if (_submitted)
                      Column(
                        children: [
                          Container(
                            width: 40,
                            height: 40,
                            decoration: BoxDecoration(
                              color: BrandColors.primaryGreen,
                              borderRadius: BorderRadius.circular(4),
                            ),
                            child: const Icon(
                              Icons.check_rounded,
                              color: Colors.white,
                            ),
                          ),
                          const SizedBox(height: 10),
                          Text(
                            isBn
                                ? 'আপনার বার্তা গ্রহণ করা হয়েছে'
                                : 'Inquiry Received',
                            style: const TextStyle(
                              fontWeight: FontWeight.w700,
                              color: BrandColors.darkInk,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            isBn
                                ? 'ধন্যবাদ। আমাদের প্রতিনিধি অফিস সময়ের মধ্যে যোগাযোগ করবেন।'
                                : 'Thank you. A Smart Education representative will respond during business hours.',
                            textAlign: TextAlign.center,
                            style: const TextStyle(
                              fontSize: 12.5,
                              color: BrandColors.textSecondary,
                            ),
                          ),
                          const SizedBox(height: 12),
                          OutlinedButton(
                            onPressed: () {
                              setState(() {
                                _submitted = false;
                                _nameCtrl.clear();
                                _contactCtrl.clear();
                                _instCtrl.clear();
                                _msgCtrl.clear();
                              });
                            },
                            child: Text(
                              isBn
                                  ? 'আরেকটি বার্তা পাঠান'
                                  : 'Send Another Message',
                            ),
                          ),
                        ],
                      )
                    else
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          if (_error != null) ...[
                            Container(
                              padding: const EdgeInsets.all(10),
                              margin: const EdgeInsets.only(bottom: 12),
                              decoration: BoxDecoration(
                                color: Colors.red.shade50,
                                border: Border.all(color: Colors.red.shade200),
                                borderRadius: BorderRadius.circular(4),
                              ),
                              child: Text(
                                _error!,
                                style: TextStyle(
                                  color: Colors.red.shade800,
                                  fontSize: 12,
                                ),
                              ),
                            ),
                          ],
                          TextField(
                            controller: _nameCtrl,
                            decoration: InputDecoration(
                              isDense: true,
                              labelText: isBn ? 'আপনার নাম *' : 'Your Name *',
                            ),
                          ),
                          const SizedBox(height: 12),
                          TextField(
                            controller: _instCtrl,
                            decoration: InputDecoration(
                              isDense: true,
                              labelText: isBn
                                  ? 'প্রতিষ্ঠানের নাম'
                                  : 'Institution Name',
                            ),
                          ),
                          const SizedBox(height: 12),
                          TextField(
                            controller: _contactCtrl,
                            decoration: InputDecoration(
                              isDense: true,
                              labelText: isBn
                                  ? 'মোবাইল বা ইমেইল *'
                                  : 'Phone or Email *',
                            ),
                          ),
                          const SizedBox(height: 12),
                          TextField(
                            controller: _msgCtrl,
                            maxLines: 3,
                            decoration: InputDecoration(
                              isDense: true,
                              labelText: isBn ? 'আপনার বার্তা *' : 'Message *',
                            ),
                          ),
                          const SizedBox(height: 14),
                          SizedBox(
                            height: 44,
                            child: FilledButton(
                              onPressed: () => _submit(isBn),
                              child: Text(
                                isBn ? 'বার্তা পাঠান  →' : 'Send Message  →',
                              ),
                            ),
                          ),
                        ],
                      ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _ContactChannelRow extends StatelessWidget {
  const _ContactChannelRow({
    required this.overline,
    required this.value,
    required this.note,
    required this.onTap,
    this.mono = false,
  });

  final String overline;
  final String value;
  final String note;
  final VoidCallback onTap;
  final bool mono;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.all(18),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              overline,
              style: const TextStyle(
                color: BrandColors.primaryGreen,
                fontSize: 11,
                fontWeight: FontWeight.w700,
                letterSpacing: 0.9,
              ),
            ),
            const SizedBox(height: 4),
            Text(
              value,
              style: TextStyle(
                fontFamily: mono ? 'monospace' : 'NotoSansBengali',
                color: BrandColors.darkInk,
                fontSize: 15,
                fontWeight: FontWeight.w800,
              ),
            ),
            const SizedBox(height: 4),
            Text(
              note,
              style: const TextStyle(
                color: BrandColors.textMuted,
                fontSize: 12,
                height: 1.45,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
