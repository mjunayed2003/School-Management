import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/l10n/app_strings.dart';
import '../../core/network/api_client.dart';
import '../../core/network/api_exception.dart';
import '../../core/theme/brand_theme.dart';
import '../../core/utils/money_formatter.dart';
import '../auth/auth_state.dart';

enum _PromoTab { wizard, history }

class _OptionItem {
  const _OptionItem({
    required this.id,
    required this.nameEn,
    required this.nameBn,
    this.levelId = '',
  });

  final String id;
  final String nameEn;
  final String nameBn;
  final String levelId;

  String displayName(bool isBn) => isBn
      ? (nameBn.isNotEmpty ? nameBn : nameEn)
      : (nameEn.isNotEmpty ? nameEn : nameBn);
}

class _CandidateItem {
  _CandidateItem({
    required this.studentId,
    required this.nameEn,
    required this.nameBn,
    required this.studentCode,
    required this.currentRoll,
    required this.finalAction,
    required this.attendancePct,
    required this.gpa,
    required this.dueAmountPoisha,
    this.overrideReason,
  });

  final String studentId;
  final String nameEn;
  final String nameBn;
  final String studentCode;
  final String currentRoll;
  String finalAction;
  final double? attendancePct;
  final double? gpa;
  final int dueAmountPoisha;
  String? overrideReason;
}

class _BatchHistoryItem {
  const _BatchHistoryItem({
    required this.id,
    required this.batchNumber,
    required this.status,
    required this.totalStudents,
    required this.promotedCount,
    required this.repeatedCount,
    required this.fromYearName,
    required this.toYearName,
    required this.fromLevelEn,
    required this.fromLevelBn,
  });

  final String id;
  final String batchNumber;
  final String status;
  final int totalStudents;
  final int promotedCount;
  final int repeatedCount;
  final String fromYearName;
  final String toYearName;
  final String fromLevelEn;
  final String fromLevelBn;
}

/// Mobile Student Promotion Wizard matching web `/dashboard/promotion` in strict
/// 4-corner sharp style (`BorderRadius.zero`), PeopleDesk green accents,
/// RBAC gating (`promotion.run`), and event-driven RAM caching.
class PromotionScreen extends ConsumerStatefulWidget {
  const PromotionScreen({super.key});

  @override
  ConsumerState<PromotionScreen> createState() => _PromotionScreenState();
}

class _PromotionScreenState extends ConsumerState<PromotionScreen> {
  _PromoTab _activeTab = _PromoTab.wizard;

  List<_OptionItem> _years = const [];
  List<_OptionItem> _levels = const [];
  List<_OptionItem> _sections = const [];
  List<_BatchHistoryItem> _history = const [];

  String _fromYearId = '';
  String _toYearId = '';
  String _fromLevelId = '';
  String _fromSectionId = '';
  String _sectionRule = 'KEEP_SECTION';

  // Inline Class Rule state
  bool _showRuleConfig = false;
  bool _hasSavedRule = false;
  bool _savingRule = false;
  String _ruleToLevelId = '';
  final TextEditingController _minAttCtrl = TextEditingController(text: '75');
  bool _ruleRequirePass = true;
  String _ruleUnpaidDues = 'ALLOW_WITH_WARNING';

  // Preview state
  String? _batchId;
  String? _batchNumber;
  List<_CandidateItem> _candidates = [];

  bool _loading = true;
  bool _previewLoading = false;
  bool _submitting = false;
  String? _errorMsg;
  String? _successMsg;

  @override
  void initState() {
    super.initState();
    Future.microtask(() => _loadMetadata(forceRefresh: false));
  }

  @override
  void dispose() {
    _minAttCtrl.dispose();
    super.dispose();
  }

  List<Map<String, dynamic>> _extractMaps(dynamic raw) {
    if (raw is List) return raw.whereType<Map<String, dynamic>>().toList();
    if (raw is Map<String, dynamic>) {
      for (final k in const ['data', 'items', 'batches', 'proposals', 'candidates']) {
        if (raw[k] is List) {
          return (raw[k] as List).whereType<Map<String, dynamic>>().toList();
        }
      }
    }
    return const [];
  }

  String _fmtNum(num n, bool isBn) {
    final s = n is int || n == n.roundToDouble()
        ? '${n.round()}'
        : n.toStringAsFixed(1);
    return isBn ? MoneyFormatter.toBanglaDigits(s) : s;
  }

  Future<void> _loadMetadata({required bool forceRefresh}) async {
    final api = ref.read(apiClientProvider);
    if (mounted) setState(() => _loading = true);
    try {
      final res = await Future.wait<Map<String, dynamic>>([
        api
            .getJson('/academic-structure/years', forceRefresh: forceRefresh)
            .catchError((_) => <String, dynamic>{}),
        api
            .getJson('/academic-structure/levels', forceRefresh: forceRefresh)
            .catchError((_) => <String, dynamic>{}),
        api
            .getJson('/academic-structure/sections', forceRefresh: forceRefresh)
            .catchError((_) => <String, dynamic>{}),
        api
            .getJson('/promotion/batches', forceRefresh: forceRefresh)
            .catchError((_) => <String, dynamic>{}),
      ]);

      List<_OptionItem> parseOpts(Map<String, dynamic> m) =>
          _extractMaps(m).map((o) {
            final en = (o['name'] ?? '').toString();
            final bn = (o['nameBn'] ?? en).toString();
            return _OptionItem(
              id: (o['id'] ?? '').toString(),
              nameEn: en.isNotEmpty ? en : bn,
              nameBn: bn.isNotEmpty ? bn : en,
              levelId: (o['levelId'] ?? '').toString(),
            );
          }).where((o) => o.id.isNotEmpty).toList();

      final years = parseOpts(res[0]);
      final levels = parseOpts(res[1]);
      final sections = parseOpts(res[2]);
      final history = _parseBatches(res[3]);

      if (!mounted) return;
      final nextFromYear = _fromYearId.isNotEmpty
          ? _fromYearId
          : (years.isNotEmpty ? years.first.id : '');
      final nextToYear = _toYearId.isNotEmpty
          ? _toYearId
          : (years.length > 1
                ? years[1].id
                : (years.isNotEmpty ? years.first.id : ''));
      final nextFromLevel = _fromLevelId.isNotEmpty
          ? _fromLevelId
          : (levels.isNotEmpty ? levels.first.id : '');

      setState(() {
        _years = years;
        _levels = levels;
        _sections = sections;
        _history = history;
        _fromYearId = nextFromYear;
        _toYearId = nextToYear;
        _fromLevelId = nextFromLevel;
      });
      if (nextFromLevel.isNotEmpty) {
        await _loadRule(nextFromLevel, forceRefresh: forceRefresh);
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  List<_BatchHistoryItem> _parseBatches(Map<String, dynamic> raw) {
    return _extractMaps(raw).map((b) {
      final fy = b['fromAcademicYear'] is Map<String, dynamic>
          ? (b['fromAcademicYear'] as Map<String, dynamic>)['name']?.toString() ??
                ''
          : '';
      final ty = b['toAcademicYear'] is Map<String, dynamic>
          ? (b['toAcademicYear'] as Map<String, dynamic>)['name']?.toString() ??
                ''
          : '';
      final fl = b['fromLevel'] is Map<String, dynamic>
          ? b['fromLevel'] as Map<String, dynamic>
          : null;
      return _BatchHistoryItem(
        id: (b['id'] ?? '').toString(),
        batchNumber: (b['batchNumber'] ?? b['id'] ?? '').toString(),
        status: (b['status'] ?? 'PREVIEW').toString().toUpperCase(),
        totalStudents: int.tryParse('${b['totalStudents'] ?? 0}') ?? 0,
        promotedCount: int.tryParse('${b['promotedCount'] ?? 0}') ?? 0,
        repeatedCount: int.tryParse('${b['repeatedCount'] ?? 0}') ?? 0,
        fromYearName: fy,
        toYearName: ty,
        fromLevelEn: (fl?['name'] ?? '').toString(),
        fromLevelBn: (fl?['nameBn'] ?? fl?['name'] ?? '').toString(),
      );
    }).where((b) => b.id.isNotEmpty).toList();
  }

  Future<void> _loadBatches({required bool forceRefresh}) async {
    try {
      final res = await ref
          .read(apiClientProvider)
          .getJson('/promotion/batches', forceRefresh: forceRefresh);
      if (mounted) setState(() => _history = _parseBatches(res));
    } catch (_) {
      // Ignore background errors
    }
  }

  Future<void> _loadRule(String levelId, {required bool forceRefresh}) async {
    if (levelId.isEmpty) return;
    try {
      final res = await ref.read(apiClientProvider).getJson(
        '/promotion/rules/${Uri.encodeComponent(levelId)}',
        forceRefresh: forceRefresh,
      );
      if (!mounted) return;
      if ('${res['fromLevelId'] ?? ''}'.isNotEmpty) {
        setState(() {
          _hasSavedRule = true;
          _ruleToLevelId = (res['toLevelId'] ?? '').toString();
          _minAttCtrl.text = '${res['minAttendancePercentage'] ?? 75}';
          _ruleRequirePass = res['requirePassingResult'] == true;
          _ruleUnpaidDues = (res['unpaidDuesAction'] ?? 'ALLOW_WITH_WARNING')
              .toString();
          _sectionRule = (res['sectionAssignmentRule'] ?? 'KEEP_SECTION')
              .toString();
        });
      } else {
        final idx = _levels.indexWhere((l) => l.id == levelId);
        setState(() {
          _hasSavedRule = false;
          _ruleToLevelId = idx >= 0 && idx + 1 < _levels.length
              ? _levels[idx + 1].id
              : '';
          _minAttCtrl.text = '75';
          _ruleRequirePass = true;
          _ruleUnpaidDues = 'ALLOW_WITH_WARNING';
        });
      }
    } catch (_) {
      if (mounted) setState(() => _hasSavedRule = false);
    }
  }

  Future<void> _saveRule(bool isBn) async {
    if (_fromLevelId.isEmpty) return;
    setState(() {
      _savingRule = true;
      _errorMsg = null;
      _successMsg = null;
    });
    try {
      await ref.read(apiClientProvider).postJson(
        '/promotion/rules',
        data: {
          'fromLevelId': _fromLevelId,
          'toLevelId': _ruleToLevelId.isNotEmpty ? _ruleToLevelId : null,
          'minAttendancePercentage':
              int.tryParse(_minAttCtrl.text.trim()) ?? 75,
          'requirePassingResult': _ruleRequirePass,
          'unpaidDuesAction': _ruleUnpaidDues,
          'sectionAssignmentRule': _sectionRule,
          'rollbackWindowDays': 7,
          'isActive': true,
        },
      );
      if (!mounted) return;
      setState(() {
        _hasSavedRule = true;
        _showRuleConfig = false;
        _successMsg = isBn
            ? 'নির্বাচিত শ্রেণির প্রমোশন নীতি সংরক্ষিত হয়েছে।'
            : 'Promotion rule saved for selected class.';
      });
    } on ApiException catch (e) {
      if (mounted) setState(() => _errorMsg = e.message);
    } finally {
      if (mounted) setState(() => _savingRule = false);
    }
  }

  Future<void> _generatePreview(bool isBn) async {
    if (_fromYearId.isEmpty || _toYearId.isEmpty || _fromLevelId.isEmpty) {
      return;
    }
    setState(() {
      _previewLoading = true;
      _errorMsg = null;
      _successMsg = null;
    });
    try {
      final res = await ref.read(apiClientProvider).postJson(
        '/promotion/preview',
        data: {
          'fromAcademicYearId': _fromYearId,
          'toAcademicYearId': _toYearId,
          'fromLevelId': _fromLevelId,
          if (_fromSectionId.isNotEmpty) 'fromSectionId': _fromSectionId,
          'sectionAssignmentRule': _sectionRule,
        },
      );

      final resolvedBatchId = (res['batchId'] ?? res['id'])?.toString();
      final resolvedBatchNo = res['batchNumber']?.toString();
      final rawItems = _extractMaps(res);
      final mapped = <_CandidateItem>[];
      for (var i = 0; i < rawItems.length; i++) {
        final item = rawItems[i];
        final stu = item['student'] is Map<String, dynamic>
            ? item['student'] as Map<String, dynamic>
            : const <String, dynamic>{};
        final action =
            (item['finalAction'] ??
                    item['proposedAction'] ??
                    item['action'] ??
                    'PROMOTE')
                .toString()
                .toUpperCase();
        final rawGpa = item['examGpa'];
        double? gpa;
        if (rawGpa is num) {
          gpa = rawGpa / 100.0;
        }
        mapped.add(
          _CandidateItem(
            studentId: (item['studentId'] ?? stu['id'] ?? '$i').toString(),
            nameEn:
                (item['nameEn'] ??
                        item['studentName'] ??
                        stu['nameEn'] ??
                        stu['nameBn'] ??
                        'Student ${i + 1}')
                    .toString(),
            nameBn:
                (item['nameBn'] ??
                        item['studentName'] ??
                        stu['nameBn'] ??
                        stu['nameEn'] ??
                        'শিক্ষার্থী ${i + 1}')
                    .toString(),
            studentCode: (item['studentCode'] ?? stu['studentCode'] ?? '')
                .toString(),
            currentRoll:
                (item['fromRollNumber'] ??
                        item['currentRoll'] ??
                        item['rollNumber'] ??
                        '${i + 1}')
                    .toString(),
            finalAction: action,
            attendancePct: item['attendancePercentage'] is num
                ? (item['attendancePercentage'] as num).toDouble()
                : null,
            gpa: gpa,
            dueAmountPoisha: MoneyFormatter.parsePoisha(
              item['dueAmountPoisha'],
            ),
            overrideReason: item['overrideReason']?.toString(),
          ),
        );
      }

      if (!mounted) return;
      setState(() {
        _batchId = resolvedBatchId;
        _batchNumber = resolvedBatchNo;
        _candidates = mapped;
        if (mapped.isEmpty) {
          _errorMsg = isBn
              ? 'নির্বাচিত শ্রেণি ও শিক্ষাবর্ষে কোনো শিক্ষার্থী পাওয়া যায়নি।'
              : 'No enrolled students found for the selected class and academic year.';
        }
      });
      await _loadBatches(forceRefresh: true);
    } on ApiException catch (e) {
      if (mounted) setState(() => _errorMsg = e.message);
    } finally {
      if (mounted) setState(() => _previewLoading = false);
    }
  }

  Future<void> _openOverrideModal(_CandidateItem c, bool isBn) async {
    if (_batchId == null) return;
    final res = await showDialog<({String action, String reason})>(
      context: context,
      builder: (_) => _OverrideDialog(
        candidate: c,
        batchId: _batchId!,
        isBn: isBn,
        api: ref.read(apiClientProvider),
      ),
    );
    if (res != null && mounted) {
      setState(() {
        c.finalAction = res.action;
        c.overrideReason = res.reason;
        _successMsg = isBn
            ? 'ওভাররাইড সিদ্ধান্ত সংরক্ষিত হয়েছে।'
            : 'Decision override saved.';
      });
    }
  }

  Future<void> _confirmCommitBatch(bool isBn) async {
    if (_batchId == null) return;
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: const RoundedRectangleBorder(borderRadius: BorderRadius.zero),
        title: Text(
          isBn ? 'ব্যাচ প্রমোশন নিশ্চিতকরণ' : 'Confirm Batch Promotion',
          style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
        ),
        content: Text(
          isBn
              ? 'আপনি কি নিশ্চিতভাবে ${_fmtNum(_candidates.length, true)} জন শিক্ষার্থীর প্রমোশন কার্যকর করতে চান?'
              : 'Are you sure you want to commit promotion for ${_candidates.length} student(s)?',
          style: const TextStyle(fontSize: 13),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: Text(isBn ? 'বাতিল' : 'Cancel'),
          ),
          ElevatedButton(
            key: const Key('confirm_commit_batch_btn'),
            style: ElevatedButton.styleFrom(
              backgroundColor: BrandColors.dashboardGreen,
              foregroundColor: Colors.white,
              shape: const RoundedRectangleBorder(
                borderRadius: BorderRadius.zero,
              ),
            ),
            onPressed: () => Navigator.of(ctx).pop(true),
            child: Text(
              isBn ? 'হ্যাঁ, প্রমোশন কার্যকর করুন' : 'Yes, Commit Promotion',
            ),
          ),
        ],
      ),
    );
    if (ok != true || !mounted) return;

    setState(() {
      _submitting = true;
      _errorMsg = null;
    });
    try {
      await ref
          .read(apiClientProvider)
          .postJson('/promotion/batches/commit', data: {'batchId': _batchId});
      if (!mounted) return;
      setState(() {
        _successMsg = isBn
            ? 'ব্যাচ প্রমোশন সফলভাবে সম্পন্ন হয়েছে।'
            : 'Batch promotion committed successfully.';
      });
      await _loadBatches(forceRefresh: true);
    } on ApiException catch (e) {
      if (mounted) setState(() => _errorMsg = e.message);
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Future<void> _openRollbackModal(String batchId, bool isBn) async {
    final rolledBack = await showDialog<bool>(
      context: context,
      builder: (_) => _RollbackDialog(
        batchId: batchId,
        isBn: isBn,
        api: ref.read(apiClientProvider),
      ),
    );
    if (rolledBack == true && mounted) {
      setState(() {
        _successMsg = isBn
            ? 'ব্যাচ সফলভাবে রোলব্যাক করা হয়েছে।'
            : 'Batch rolled back successfully.';
      });
      await _loadBatches(forceRefresh: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isBn = ref.watch(appStringsProvider).isBn;
    final user = ref.watch(authProvider).user;

    final canRun =
        user != null &&
        (user.isPrincipalOrAdmin || user.hasPermission('promotion.run'));

    if (!canRun) {
      return Container(
        color: BrandColors.dashboardCanvas,
        padding: const EdgeInsets.all(14),
        child: Container(
          key: const Key('promotion_permission_denied'),
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(
            color: BrandColors.surfaceWhite,
            border: Border.all(color: BrandColors.borderLight),
          ),
          child: Text(
            isBn
                ? 'প্রমোশন পরিচালনার অনুমতি আপনার নেই।'
                : 'You do not have permission to run Student Promotion.',
            style: const TextStyle(fontSize: 13, color: Color(0xFFBE123C)),
          ),
        ),
      );
    }

    final filteredSections = _sections
        .where((s) => _fromLevelId.isEmpty || s.levelId == _fromLevelId)
        .toList();

    return Container(
      color: BrandColors.dashboardCanvas,
      child: RefreshIndicator(
        color: BrandColors.dashboardGreen,
        onRefresh: () => _loadMetadata(forceRefresh: true),
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(
            parent: ClampingScrollPhysics(),
          ),
          padding: const EdgeInsets.all(14),
          children: [
            // 1. Header Card (4-corner)
            Container(
              key: const Key('promotion_header_card'),
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: BrandColors.surfaceWhite,
                border: Border.all(color: BrandColors.borderLight),
              ),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          isBn
                              ? 'শিক্ষার্থী প্রমোশন উইজার্ড'
                              : 'Student Promotion Wizard',
                          style: const TextStyle(
                            fontSize: 18,
                            fontWeight: FontWeight.w800,
                            color: BrandColors.darkInk,
                          ),
                        ),
                        const SizedBox(height: 3),
                        Text(
                          isBn
                              ? 'শ্রেণির নীতিমালা নির্ধারণ, ফলাফল ও উপস্থিতি অনুযায়ী প্রিভিউ এবং ব্যাচ প্রমোশন সম্পন্ন করুন।'
                              : 'Configure class rules, preview year-end promotions from results & attendance, and commit batches.',
                          style: const TextStyle(
                            fontSize: 12,
                            color: BrandColors.textMuted,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 8),
                  _SquareBtn(
                    label: isBn ? 'রিফ্রেশ' : 'Refresh',
                    onTap: () => _loadMetadata(forceRefresh: true),
                  ),
                ],
              ),
            ),

            const SizedBox(height: 12),

            // 2. Navigation Tabs
            Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(
                color: BrandColors.surfaceWhite,
                border: Border.all(color: BrandColors.borderLight),
              ),
              child: Wrap(
                spacing: 6,
                runSpacing: 6,
                children: [
                  _SquareBtn(
                    key: const Key('promo_tab_wizard'),
                    label: isBn ? 'প্রমোশন উইজার্ড' : 'Promotion Wizard',
                    primary: _activeTab == _PromoTab.wizard,
                    onTap: () => setState(() => _activeTab = _PromoTab.wizard),
                  ),
                  _SquareBtn(
                    key: const Key('promo_tab_history'),
                    label: isBn
                        ? 'ব্যাচ ইতিহাস (${_fmtNum(_history.length, true)})'
                        : 'Batches History (${_history.length})',
                    primary: _activeTab == _PromoTab.history,
                    onTap: () => setState(() => _activeTab = _PromoTab.history),
                  ),
                ],
              ),
            ),

            if (_errorMsg != null) ...[
              const SizedBox(height: 10),
              _AlertBox(
                message: _errorMsg!,
                isError: true,
                onDismiss: () => setState(() => _errorMsg = null),
              ),
            ],
            if (_successMsg != null) ...[
              const SizedBox(height: 10),
              _AlertBox(
                message: _successMsg!,
                isError: false,
                onDismiss: () => setState(() => _successMsg = null),
              ),
            ],

            const SizedBox(height: 12),

            if (_activeTab == _PromoTab.wizard)
              _buildWizardTab(isBn, filteredSections)
            else
              _buildHistoryTab(isBn),
          ],
        ),
      ),
    );
  }

  Widget _buildWizardTab(bool isBn, List<_OptionItem> filteredSections) {
    return Column(
      key: const Key('promo_wizard_section'),
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // Step 1: Parameters + Inline Rule Setup
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: BrandColors.surfaceWhite,
            border: Border.all(color: BrandColors.borderLight),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Text(
                      isBn
                          ? '১. প্রমোশন প্যারামিটার নির্বাচন'
                          : '1. Promotion Parameters',
                      style: const TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
                  _SquareBtn(
                    key: const Key('toggle_rule_config_btn'),
                    label: _showRuleConfig
                        ? (isBn ? 'নীতি লুকান' : 'Hide Rule')
                        : _hasSavedRule
                        ? (isBn ? 'নীতি পরিবর্তন' : 'Edit Rule')
                        : (isBn ? 'নীতি সেটআপ' : 'Configure Rule'),
                    borderColor: BrandColors.dashboardGreen,
                    textColor: BrandColors.dashboardGreen,
                    onTap: () =>
                        setState(() => _showRuleConfig = !_showRuleConfig),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: DropdownButtonFormField<String>(
                      initialValue: _years.any((y) => y.id == _fromYearId)
                          ? _fromYearId
                          : null,
                      isDense: true,
                      isExpanded: true,
                      decoration: InputDecoration(
                        labelText: isBn
                            ? 'বর্তমান শিক্ষাবর্ষ *'
                            : 'Current Year *',
                        border: const OutlineInputBorder(
                          borderRadius: BorderRadius.zero,
                        ),
                      ),
                      items: _years
                          .map(
                            (y) => DropdownMenuItem(
                              value: y.id,
                              child: Text(
                                y.displayName(isBn),
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                          )
                          .toList(),
                      onChanged: (v) {
                        if (v != null) setState(() => _fromYearId = v);
                      },
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: DropdownButtonFormField<String>(
                      initialValue: _years.any((y) => y.id == _toYearId)
                          ? _toYearId
                          : null,
                      isDense: true,
                      isExpanded: true,
                      decoration: InputDecoration(
                        labelText: isBn
                            ? 'পরবর্তী শিক্ষাবর্ষ *'
                            : 'Target Year *',
                        border: const OutlineInputBorder(
                          borderRadius: BorderRadius.zero,
                        ),
                      ),
                      items: _years
                          .map(
                            (y) => DropdownMenuItem(
                              value: y.id,
                              child: Text(
                                y.displayName(isBn),
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                          )
                          .toList(),
                      onChanged: (v) {
                        if (v != null) setState(() => _toYearId = v);
                      },
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(
                    child: DropdownButtonFormField<String>(
                      initialValue: _levels.any((l) => l.id == _fromLevelId)
                          ? _fromLevelId
                          : null,
                      isDense: true,
                      isExpanded: true,
                      decoration: InputDecoration(
                        labelText: isBn ? 'শ্রেণি *' : 'Class / Level *',
                        border: const OutlineInputBorder(
                          borderRadius: BorderRadius.zero,
                        ),
                      ),
                      items: _levels
                          .map(
                            (l) => DropdownMenuItem(
                              value: l.id,
                              child: Text(
                                l.displayName(isBn),
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                          )
                          .toList(),
                      onChanged: (v) {
                        if (v != null) {
                          setState(() {
                            _fromLevelId = v;
                            _fromSectionId = '';
                          });
                          _loadRule(v, forceRefresh: false);
                        }
                      },
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: DropdownButtonFormField<String>(
                      initialValue:
                          filteredSections.any((s) => s.id == _fromSectionId)
                          ? _fromSectionId
                          : '',
                      isDense: true,
                      isExpanded: true,
                      decoration: InputDecoration(
                        labelText: isBn ? 'সেকশন (ঐচ্ছিক)' : 'Section',
                        border: const OutlineInputBorder(
                          borderRadius: BorderRadius.zero,
                        ),
                      ),
                      items: [
                        DropdownMenuItem(
                          value: '',
                          child: Text(isBn ? 'সকল সেকশন' : 'All Sections'),
                        ),
                        ...filteredSections.map(
                          (s) => DropdownMenuItem(
                            value: s.id,
                            child: Text(
                              s.displayName(isBn),
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                        ),
                      ],
                      onChanged: (v) {
                        if (v != null) setState(() => _fromSectionId = v);
                      },
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              DropdownButtonFormField<String>(
                initialValue: _sectionRule,
                isDense: true,
                isExpanded: true,
                decoration: InputDecoration(
                  labelText: isBn ? 'রোল নির্ধারণ নীতি' : 'Roll Ordering Rule',
                  border: const OutlineInputBorder(
                    borderRadius: BorderRadius.zero,
                  ),
                ),
                items: [
                  DropdownMenuItem(
                    value: 'KEEP_SECTION',
                    child: Text(isBn ? 'পূর্বের রোল ক্রম' : 'Keep Same Order'),
                  ),
                  DropdownMenuItem(
                    value: 'MERIT_ORDER',
                    child: Text(isBn ? 'মেধাক্রম অনুযায়ী' : 'By Merit / GPA'),
                  ),
                  DropdownMenuItem(
                    value: 'ALPHABETICAL',
                    child: Text(isBn ? 'বর্ণানুক্রমিক' : 'Alphabetical'),
                  ),
                ],
                onChanged: (v) {
                  if (v != null) setState(() => _sectionRule = v);
                },
              ),

              if (_showRuleConfig) ...[
                const SizedBox(height: 12),
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: BrandColors.dashboardGreenTint,
                    border: Border.all(color: const Color(0xFFA7F3D0)),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        isBn
                            ? 'শ্রেণির প্রমোশন নীতিমালা'
                            : 'Class Promotion Rule',
                        style: const TextStyle(
                          fontSize: 12.5,
                          fontWeight: FontWeight.w800,
                          color: BrandColors.dashboardGreen,
                        ),
                      ),
                      const SizedBox(height: 8),
                      DropdownButtonFormField<String>(
                        initialValue:
                            _levels.any(
                              (l) =>
                                  l.id == _ruleToLevelId &&
                                  l.id != _fromLevelId,
                            )
                            ? _ruleToLevelId
                            : '',
                        isDense: true,
                        isExpanded: true,
                        decoration: InputDecoration(
                          filled: true,
                          fillColor: Colors.white,
                          labelText: isBn
                              ? 'পরবর্তী শ্রেণি'
                              : 'Promote To Class',
                          border: const OutlineInputBorder(
                            borderRadius: BorderRadius.zero,
                          ),
                        ),
                        items: [
                          DropdownMenuItem(
                            value: '',
                            child: Text(
                              isBn
                                  ? 'শেষ শ্রেণি (Pass Out)'
                                  : 'Final Class (Pass Out)',
                            ),
                          ),
                          ..._levels
                              .where((l) => l.id != _fromLevelId)
                              .map(
                                (l) => DropdownMenuItem(
                                  value: l.id,
                                  child: Text(
                                    l.displayName(isBn),
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                ),
                              ),
                        ],
                        onChanged: (v) {
                          if (v != null) setState(() => _ruleToLevelId = v);
                        },
                      ),
                      const SizedBox(height: 8),
                      Row(
                        children: [
                          Expanded(
                            child: TextField(
                              controller: _minAttCtrl,
                              keyboardType: TextInputType.number,
                              decoration: InputDecoration(
                                filled: true,
                                fillColor: Colors.white,
                                isDense: true,
                                labelText: isBn
                                    ? 'ন্যূনতম উপস্থিতি (%)'
                                    : 'Min Attendance (%)',
                                border: const OutlineInputBorder(
                                  borderRadius: BorderRadius.zero,
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: DropdownButtonFormField<String>(
                              initialValue: _ruleUnpaidDues,
                              isDense: true,
                              isExpanded: true,
                              decoration: InputDecoration(
                                filled: true,
                                fillColor: Colors.white,
                                labelText: isBn
                                    ? 'বকেয়া ফি নীতি'
                                    : 'Unpaid Dues Policy',
                                border: const OutlineInputBorder(
                                  borderRadius: BorderRadius.zero,
                                ),
                              ),
                              items: [
                                DropdownMenuItem(
                                  value: 'ALLOW_WITH_WARNING',
                                  child: Text(
                                    isBn ? 'সতর্কতাসহ অনুমতি' : 'Allow w/ Warning',
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                ),
                                DropdownMenuItem(
                                  value: 'BLOCK',
                                  child: Text(
                                    isBn ? 'স্থগিত রাখুন' : 'Block Promotion',
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                ),
                              ],
                              onChanged: (v) {
                                if (v != null) {
                                  setState(() => _ruleUnpaidDues = v);
                                }
                              },
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      InkWell(
                        onTap: () => setState(
                          () => _ruleRequirePass = !_ruleRequirePass,
                        ),
                        child: Row(
                          children: [
                            SizedBox(
                              width: 20,
                              height: 20,
                              child: Checkbox(
                                value: _ruleRequirePass,
                                activeColor: BrandColors.dashboardGreen,
                                shape: const RoundedRectangleBorder(
                                  borderRadius: BorderRadius.zero,
                                ),
                                onChanged: (v) => setState(
                                  () => _ruleRequirePass = v ?? true,
                                ),
                              ),
                            ),
                            const SizedBox(width: 6),
                            Text(
                              isBn
                                  ? 'পরীক্ষায় পাশ বাধ্যতামূলক'
                                  : 'Require Passing Result',
                              style: const TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 10),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.end,
                        children: [
                          _SquareBtn(
                            label: isBn ? 'বাতিল' : 'Cancel',
                            onTap: () =>
                                setState(() => _showRuleConfig = false),
                          ),
                          const SizedBox(width: 8),
                          _SquareBtn(
                            key: const Key('save_promo_rule_btn'),
                            label: _savingRule
                                ? (isBn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...')
                                : (isBn ? 'নীতি সংরক্ষণ' : 'Save Rule'),
                            primary: true,
                            onTap: _savingRule ? null : () => _saveRule(isBn),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ],

              const SizedBox(height: 12),
              _SquareBtn(
                key: const Key('generate_preview_btn'),
                label: _previewLoading
                    ? (isBn ? 'প্রিভিউ তৈরি হচ্ছে...' : 'Generating Preview...')
                    : (isBn
                          ? 'প্রমোশন প্রিভিউ তৈরি করুন'
                          : 'Generate Promotion Preview'),
                primary: true,
                onTap:
                    _loading ||
                        _previewLoading ||
                        _fromYearId.isEmpty ||
                        _toYearId.isEmpty ||
                        _fromLevelId.isEmpty
                    ? null
                    : () => _generatePreview(isBn),
              ),
            ],
          ),
        ),

        const SizedBox(height: 12),

        // Step 2: Candidates Preview
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: BrandColors.surfaceWhite,
            border: Border.all(color: BrandColors.borderLight),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          '${isBn ? '২. প্রমোশন প্রিভিউ ও ওভাররাইড' : '2. Preview & Overrides'}${_batchNumber != null ? ' ($_batchNumber)' : ''}',
                          style: const TextStyle(
                            fontSize: 14,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        Text(
                          isBn
                              ? 'মোট শিক্ষার্থী: ${_fmtNum(_candidates.length, true)}'
                              : 'Total candidates: ${_candidates.length}',
                          style: const TextStyle(
                            fontSize: 11.5,
                            color: BrandColors.textMuted,
                          ),
                        ),
                      ],
                    ),
                  ),
                  if (_candidates.isNotEmpty && _batchId != null)
                    _SquareBtn(
                      key: const Key('commit_batch_btn'),
                      label: _submitting
                          ? (isBn ? 'কার্যকর হচ্ছে...' : 'Committing...')
                          : (isBn ? 'চূড়ান্ত করুন' : 'Commit Batch'),
                      primary: true,
                      onTap: _submitting
                          ? null
                          : () => _confirmCommitBatch(isBn),
                    ),
                ],
              ),
              const SizedBox(height: 12),
              if (_candidates.isEmpty)
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(18),
                  decoration: BoxDecoration(
                    color: BrandColors.surfaceBand,
                    border: Border.all(color: BrandColors.borderLight),
                  ),
                  child: Text(
                    isBn
                        ? 'উপরে শিক্ষাবর্ষ ও শ্রেণি নির্বাচন করে "প্রমোশন প্রিভিউ তৈরি করুন" ক্লিক করুন।'
                        : 'Select Academic Years and Class above, then tap "Generate Promotion Preview".',
                    textAlign: TextAlign.center,
                    style: const TextStyle(
                      fontSize: 12,
                      color: BrandColors.textMuted,
                    ),
                  ),
                )
              else
                ..._candidates.map((c) {
                  return Container(
                    key: Key('promo_candidate_${c.studentId}'),
                    margin: const EdgeInsets.only(bottom: 8),
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      border: Border(
                        left: const BorderSide(
                          color: BrandColors.dashboardGreen,
                          width: 3,
                        ),
                        top: const BorderSide(color: BrandColors.borderLight),
                        right: const BorderSide(color: BrandColors.borderLight),
                        bottom: const BorderSide(
                          color: BrandColors.borderLight,
                        ),
                      ),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    '#${c.currentRoll} · ${isBn ? c.nameBn : c.nameEn}',
                                    style: const TextStyle(
                                      fontSize: 13,
                                      fontWeight: FontWeight.w800,
                                    ),
                                  ),
                                  if (c.studentCode.isNotEmpty)
                                    Text(
                                      c.studentCode,
                                      style: const TextStyle(
                                        fontFamily: 'monospace',
                                        fontSize: 10.5,
                                        color: BrandColors.textSubtle,
                                      ),
                                    ),
                                ],
                              ),
                            ),
                            _ActionBadge(action: c.finalAction, isBn: isBn),
                          ],
                        ),
                        const SizedBox(height: 6),
                        Wrap(
                          spacing: 12,
                          runSpacing: 4,
                          children: [
                            Text(
                              '${isBn ? 'উপস্থিতি:' : 'Att:'} ${c.attendancePct != null ? '${_fmtNum(c.attendancePct!, isBn)}%' : '—'}',
                              style: const TextStyle(
                                fontSize: 11,
                                color: BrandColors.textMuted,
                              ),
                            ),
                            Text(
                              'GPA: ${c.gpa != null ? c.gpa!.toStringAsFixed(2) : '—'}',
                              style: const TextStyle(
                                fontFamily: 'monospace',
                                fontSize: 11,
                                color: BrandColors.textMuted,
                              ),
                            ),
                            Text(
                              '${isBn ? 'বকেয়া:' : 'Dues:'} ${MoneyFormatter.formatBdt(c.dueAmountPoisha, banglaDigits: isBn)}',
                              style: TextStyle(
                                fontFamily: 'monospace',
                                fontSize: 11,
                                fontWeight: FontWeight.w700,
                                color: c.dueAmountPoisha > 0
                                    ? const Color(0xFFBE123C)
                                    : BrandColors.textMuted,
                              ),
                            ),
                          ],
                        ),
                        if (c.overrideReason != null &&
                            c.overrideReason!.isNotEmpty) ...[
                          const SizedBox(height: 4),
                          Text(
                            '${isBn ? 'ওভাররাইড:' : 'Override:'} ${c.overrideReason}',
                            style: const TextStyle(
                              fontSize: 10.5,
                              color: BrandColors.textSubtle,
                            ),
                          ),
                        ],
                        const SizedBox(height: 8),
                        Align(
                          alignment: Alignment.centerRight,
                          child: _SquareBtn(
                            key: Key('override_btn_${c.studentId}'),
                            label: isBn ? 'ওভাররাইড' : 'Override',
                            borderColor: BrandColors.dashboardGreen,
                            textColor: BrandColors.dashboardGreen,
                            onTap: () => _openOverrideModal(c, isBn),
                          ),
                        ),
                      ],
                    ),
                  );
                }),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildHistoryTab(bool isBn) {
    return Container(
      key: const Key('promo_history_section'),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: BrandColors.surfaceWhite,
        border: Border.all(color: BrandColors.borderLight),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            isBn
                ? 'প্রমোশন ব্যাচ ইতিহাস ও রোলব্যাক'
                : 'Promotion Batches & Rollback',
            style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w800),
          ),
          const SizedBox(height: 10),
          if (_history.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 20),
              child: Center(
                child: Text(
                  isBn
                      ? 'এখনও কোনো প্রমোশন ব্যাচ তৈরি হয়নি।'
                      : 'No promotion batches found in database.',
                  style: const TextStyle(
                    fontSize: 12,
                    color: BrandColors.textMuted,
                  ),
                ),
              ),
            )
          else
            ..._history.map((b) {
              final levelLabel = isBn ? b.fromLevelBn : b.fromLevelEn;
              return Container(
                key: Key('promo_batch_${b.id}'),
                margin: const EdgeInsets.only(bottom: 10),
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  border: Border.all(color: BrandColors.borderLight),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            '${b.batchNumber}${levelLabel.isNotEmpty ? ' · $levelLabel' : ''}',
                            style: const TextStyle(
                              fontFamily: 'monospace',
                              fontSize: 12.5,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 7,
                            vertical: 2,
                          ),
                          decoration: BoxDecoration(
                            color: b.status == 'COMMITTED'
                                ? BrandColors.dashboardGreenTint
                                : b.status == 'ROLLED_BACK'
                                ? const Color(0xFFFFF1F2)
                                : BrandColors.surfaceBand,
                            border: Border.all(
                              color: b.status == 'COMMITTED'
                                  ? const Color(0xFFA7F3D0)
                                  : b.status == 'ROLLED_BACK'
                                  ? const Color(0xFFFECDD3)
                                  : BrandColors.borderLight,
                            ),
                          ),
                          child: Text(
                            b.status,
                            style: TextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.w800,
                              color: b.status == 'COMMITTED'
                                  ? BrandColors.dashboardGreen
                                  : b.status == 'ROLLED_BACK'
                                  ? const Color(0xFFBE123C)
                                  : BrandColors.darkInk,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 5),
                    Text(
                      '${b.fromYearName.isNotEmpty && b.toYearName.isNotEmpty ? '${b.fromYearName} → ${b.toYearName} · ' : ''}${isBn ? 'প্রমোটেড' : 'Promoted'}: ${_fmtNum(b.promotedCount, isBn)} · ${isBn ? 'পুনরাবৃত্তি' : 'Repeated'}: ${_fmtNum(b.repeatedCount, isBn)} · ${isBn ? 'মোট' : 'Total'}: ${_fmtNum(b.totalStudents, isBn)}',
                      style: const TextStyle(
                        fontSize: 11,
                        color: BrandColors.textMuted,
                      ),
                    ),
                    if (b.status == 'COMMITTED') ...[
                      const SizedBox(height: 8),
                      Align(
                        alignment: Alignment.centerRight,
                        child: _SquareBtn(
                          key: Key('rollback_batch_${b.id}'),
                          label: isBn ? 'রোলব্যাক' : 'Rollback',
                          borderColor: const Color(0xFFFECDD3),
                          textColor: const Color(0xFFBE123C),
                          onTap: () => _openRollbackModal(b.id, isBn),
                        ),
                      ),
                    ],
                  ],
                ),
              );
            }),
        ],
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Modals
// ---------------------------------------------------------------------------

class _OverrideDialog extends StatefulWidget {
  const _OverrideDialog({
    required this.candidate,
    required this.batchId,
    required this.isBn,
    required this.api,
  });

  final _CandidateItem candidate;
  final String batchId;
  final bool isBn;
  final ApiClient api;

  @override
  State<_OverrideDialog> createState() => _OverrideDialogState();
}

class _OverrideDialogState extends State<_OverrideDialog> {
  late String _action;
  late final TextEditingController _reasonCtrl;
  bool _saving = false;
  String? _err;

  @override
  void initState() {
    super.initState();
    _action = widget.candidate.finalAction;
    _reasonCtrl = TextEditingController(
      text: widget.candidate.overrideReason ?? '',
    );
  }

  @override
  void dispose() {
    _reasonCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final reason = _reasonCtrl.text.trim();
    if (reason.length < 5) {
      setState(() {
        _err = widget.isBn
            ? 'কমপক্ষে ৫ অক্ষরের কারণ লিখুন।'
            : 'Please enter a reason (min 5 characters).';
      });
      return;
    }
    setState(() {
      _saving = true;
      _err = null;
    });
    try {
      await widget.api.patchJson(
        '/promotion/batches/${Uri.encodeComponent(widget.batchId)}/override',
        data: {
          'studentId': widget.candidate.studentId,
          'action': _action,
          'reason': reason,
        },
      );
      if (mounted) {
        Navigator.of(context).pop((action: _action, reason: reason));
      }
    } on ApiException catch (e) {
      if (mounted) setState(() => _err = e.message);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isBn = widget.isBn;
    return Dialog(
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.zero),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              isBn ? 'সিদ্ধান্ত ওভাররাইড করুন' : 'Override Promotion Decision',
              style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 6),
            Text(
              isBn ? widget.candidate.nameBn : widget.candidate.nameEn,
              style: const TextStyle(
                fontSize: 12,
                color: BrandColors.textMuted,
              ),
            ),
            if (_err != null) ...[
              const SizedBox(height: 8),
              Text(
                _err!,
                style: const TextStyle(fontSize: 12, color: Color(0xFFBE123C)),
              ),
            ],
            const SizedBox(height: 10),
            DropdownButtonFormField<String>(
              initialValue: _action,
              isDense: true,
              isExpanded: true,
              decoration: InputDecoration(
                labelText: isBn ? 'নতুন সিদ্ধান্ত *' : 'New Decision *',
                border: const OutlineInputBorder(
                  borderRadius: BorderRadius.zero,
                ),
              ),
              items: [
                DropdownMenuItem(
                  value: 'PROMOTE',
                  child: Text(isBn ? 'পরবর্তী শ্রেণিতে প্রমোশন' : 'Promote'),
                ),
                DropdownMenuItem(
                  value: 'REPEAT',
                  child: Text(isBn ? 'একই শ্রেণিতে পুনরাবৃত্তি' : 'Repeat'),
                ),
                DropdownMenuItem(
                  value: 'PASS_OUT',
                  child: Text(isBn ? 'উত্তীর্ণ / সমাপ্ত' : 'Pass Out'),
                ),
                DropdownMenuItem(
                  value: 'TRANSFER_OUT',
                  child: Text(isBn ? 'স্থানান্তর' : 'Transfer Out'),
                ),
              ],
              onChanged: (v) {
                if (v != null) setState(() => _action = v);
              },
            ),
            const SizedBox(height: 10),
            TextField(
              key: const Key('override_reason_input'),
              controller: _reasonCtrl,
              decoration: InputDecoration(
                isDense: true,
                labelText: isBn ? 'ওভাররাইডের কারণ *' : 'Reason for Override *',
                hintText: isBn
                    ? 'কমপক্ষে ৫ অক্ষর লিখুন...'
                    : 'Minimum 5 characters...',
                border: const OutlineInputBorder(
                  borderRadius: BorderRadius.zero,
                ),
              ),
            ),
            const SizedBox(height: 14),
            Row(
              mainAxisAlignment: MainAxisAlignment.end,
              children: [
                _SquareBtn(
                  label: isBn ? 'বাতিল' : 'Cancel',
                  onTap: _saving ? null : () => Navigator.of(context).pop(null),
                ),
                const SizedBox(width: 8),
                _SquareBtn(
                  key: const Key('save_override_btn'),
                  label: _saving
                      ? (isBn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...')
                      : (isBn ? 'সংরক্ষণ' : 'Save'),
                  primary: true,
                  onTap: _saving ? null : _submit,
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _RollbackDialog extends StatefulWidget {
  const _RollbackDialog({
    required this.batchId,
    required this.isBn,
    required this.api,
  });

  final String batchId;
  final bool isBn;
  final ApiClient api;

  @override
  State<_RollbackDialog> createState() => _RollbackDialogState();
}

class _RollbackDialogState extends State<_RollbackDialog> {
  final TextEditingController _reasonCtrl = TextEditingController();
  bool _saving = false;
  String? _err;

  @override
  void dispose() {
    _reasonCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final reason = _reasonCtrl.text.trim();
    if (reason.length < 5) {
      setState(() {
        _err = widget.isBn
            ? 'কমপক্ষে ৫ অক্ষরের কারণ লিখুন।'
            : 'Please enter a reason (min 5 characters).';
      });
      return;
    }
    setState(() {
      _saving = true;
      _err = null;
    });
    try {
      await widget.api.postJson(
        '/promotion/batches/rollback',
        data: {'batchId': widget.batchId, 'reason': reason},
      );
      if (mounted) Navigator.of(context).pop(true);
    } on ApiException catch (e) {
      if (mounted) setState(() => _err = e.message);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isBn = widget.isBn;
    return Dialog(
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.zero),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              isBn ? 'প্রমোশন ব্যাচ রোলব্যাক' : 'Rollback Promotion Batch',
              style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
            ),
            if (_err != null) ...[
              const SizedBox(height: 8),
              Text(
                _err!,
                style: const TextStyle(fontSize: 12, color: Color(0xFFBE123C)),
              ),
            ],
            const SizedBox(height: 10),
            TextField(
              key: const Key('rollback_reason_input'),
              controller: _reasonCtrl,
              decoration: InputDecoration(
                isDense: true,
                labelText: isBn ? 'রোলব্যাকের কারণ *' : 'Reason for Rollback *',
                hintText: isBn
                    ? 'কমপক্ষে ৫ অক্ষর লিখুন...'
                    : 'Minimum 5 characters...',
                border: const OutlineInputBorder(
                  borderRadius: BorderRadius.zero,
                ),
              ),
            ),
            const SizedBox(height: 14),
            Row(
              mainAxisAlignment: MainAxisAlignment.end,
              children: [
                _SquareBtn(
                  label: isBn ? 'বাতিল' : 'Cancel',
                  onTap: _saving ? null : () => Navigator.of(context).pop(false),
                ),
                const SizedBox(width: 8),
                _SquareBtn(
                  key: const Key('confirm_rollback_btn'),
                  label: _saving
                      ? (isBn ? 'রোলব্যাক হচ্ছে...' : 'Rolling back...')
                      : (isBn ? 'রোলব্যাক নিশ্চিত করুন' : 'Confirm Rollback'),
                  borderColor: const Color(0xFFBE123C),
                  textColor: const Color(0xFFBE123C),
                  onTap: _saving ? null : _submit,
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// 4-Corner Shared Helpers
// ---------------------------------------------------------------------------

class _ActionBadge extends StatelessWidget {
  const _ActionBadge({required this.action, required this.isBn});

  final String action;
  final bool isBn;

  @override
  Widget build(BuildContext context) {
    Color bg = BrandColors.dashboardGreenTint;
    Color fg = BrandColors.dashboardGreen;
    Color bd = const Color(0xFFA7F3D0);
    String label = isBn ? 'প্রমোশন' : 'Promote';

    switch (action) {
      case 'REPEAT':
        bg = const Color(0xFFFFFBEB);
        fg = const Color(0xFF92400E);
        bd = const Color(0xFFFDE68A);
        label = isBn ? 'পুনরাবৃত্তি' : 'Repeat';
      case 'PASS_OUT':
        bg = const Color(0xFFF0F9FF);
        fg = const Color(0xFF075985);
        bd = const Color(0xFFBAE6FD);
        label = isBn ? 'উত্তীর্ণ' : 'Pass Out';
      case 'TRANSFER_OUT':
        bg = const Color(0xFFFFF1F2);
        fg = const Color(0xFFBE123C);
        bd = const Color(0xFFFECDD3);
        label = isBn ? 'স্থানান্তর' : 'Transfer Out';
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
      decoration: BoxDecoration(
        color: bg,
        border: Border.all(color: bd),
      ),
      child: Text(
        label,
        style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w700, color: fg),
      ),
    );
  }
}

class _SquareBtn extends StatelessWidget {
  const _SquareBtn({
    super.key,
    required this.label,
    required this.onTap,
    this.primary = false,
    this.borderColor,
    this.textColor,
  });

  final String label;
  final VoidCallback? onTap;
  final bool primary;
  final Color? borderColor;
  final Color? textColor;

  @override
  Widget build(BuildContext context) {
    final disabled = onTap == null;
    final bg = primary
        ? (disabled ? const Color(0xFF94A3B8) : BrandColors.dashboardGreen)
        : BrandColors.surfaceWhite;
    final fg = primary
        ? Colors.white
        : (disabled
              ? BrandColors.textSubtle
              : (textColor ?? BrandColors.darkInk));
    final bd = primary
        ? bg
        : (disabled
              ? BrandColors.borderLight
              : (borderColor ?? BrandColors.borderButton));

    return InkWell(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 7),
        decoration: BoxDecoration(
          color: bg,
          border: Border.all(color: bd),
        ),
        child: Text(
          label,
          style: TextStyle(
            fontSize: 11.5,
            fontWeight: FontWeight.w700,
            color: fg,
          ),
        ),
      ),
    );
  }
}

class _AlertBox extends StatelessWidget {
  const _AlertBox({
    required this.message,
    required this.isError,
    required this.onDismiss,
  });

  final String message;
  final bool isError;
  final VoidCallback onDismiss;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
      decoration: BoxDecoration(
        color: isError
            ? const Color(0xFFFFF1F2)
            : BrandColors.dashboardGreenTint,
        border: Border.all(
          color: isError ? const Color(0xFFFECDD3) : const Color(0xFFA7F3D0),
        ),
      ),
      child: Row(
        children: [
          Expanded(
            child: Text(
              message,
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w600,
                color: isError
                    ? const Color(0xFFBE123C)
                    : BrandColors.dashboardGreen,
              ),
            ),
          ),
          IconButton(
            visualDensity: VisualDensity.compact,
            onPressed: onDismiss,
            icon: const Icon(Icons.close, size: 16),
          ),
        ],
      ),
    );
  }
}
