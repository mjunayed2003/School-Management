import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/config/app_config.dart';
import '../../core/l10n/app_strings.dart';
import '../../core/network/api_client.dart';
import '../../core/network/api_exception.dart';
import '../../core/theme/brand_theme.dart';
import '../../core/utils/money_formatter.dart';
import '../auth/auth_state.dart';

enum _AdmissionTab { applications, cycles, merit }

class _ApplicationDoc {
  const _ApplicationDoc({
    required this.id,
    required this.fileName,
    required this.mimeType,
  });

  final String id;
  final String fileName;
  final String mimeType;
}

class _ApplicationItem {
  const _ApplicationItem({
    required this.id,
    required this.trackingCode,
    required this.applicantNameEn,
    required this.applicantNameBn,
    required this.appliedClassEn,
    required this.appliedClassBn,
    required this.appliedLevelId,
    required this.guardianNameEn,
    required this.guardianNameBn,
    required this.guardianPhone,
    required this.guardianRelationship,
    required this.gender,
    required this.dateOfBirth,
    required this.birthRegNo,
    required this.religion,
    required this.bloodGroup,
    required this.previousSchool,
    required this.previousGpa,
    required this.quotaApplied,
    required this.testScore,
    required this.status,
    required this.appliedDate,
    required this.documents,
  });

  final String id;
  final String trackingCode;
  final String applicantNameEn;
  final String applicantNameBn;
  final String appliedClassEn;
  final String appliedClassBn;
  final String? appliedLevelId;
  final String guardianNameEn;
  final String guardianNameBn;
  final String guardianPhone;
  final String guardianRelationship;
  final String gender;
  final String dateOfBirth;
  final String birthRegNo;
  final String religion;
  final String bloodGroup;
  final String previousSchool;
  final double? previousGpa;
  final String quotaApplied;
  final double testScore;
  final String status;
  final String appliedDate;
  final List<_ApplicationDoc> documents;

  String displayName(bool isBn) => isBn
      ? (applicantNameBn.isNotEmpty ? applicantNameBn : applicantNameEn)
      : (applicantNameEn.isNotEmpty ? applicantNameEn : applicantNameBn);

  String displayClass(bool isBn) => isBn
      ? (appliedClassBn.isNotEmpty ? appliedClassBn : appliedClassEn)
      : (appliedClassEn.isNotEmpty ? appliedClassEn : appliedClassBn);

  String displayGuardian(bool isBn) => isBn
      ? (guardianNameBn.isNotEmpty ? guardianNameBn : guardianNameEn)
      : (guardianNameEn.isNotEmpty ? guardianNameEn : guardianNameBn);
}

class _CycleItem {
  const _CycleItem({
    required this.id,
    required this.nameEn,
    required this.nameBn,
    required this.status,
    required this.openDate,
    required this.closeDate,
    required this.applicationFee,
    required this.seatCount,
    required this.levelId,
    required this.levelNameEn,
    required this.levelNameBn,
    required this.academicYearId,
    required this.academicYearName,
  });

  final String id;
  final String nameEn;
  final String nameBn;
  final String status;
  final String openDate;
  final String closeDate;
  final int applicationFee;
  final int seatCount;
  final String levelId;
  final String levelNameEn;
  final String levelNameBn;
  final String academicYearId;
  final String academicYearName;

  String displayName(bool isBn) => isBn
      ? (nameBn.isNotEmpty ? nameBn : nameEn)
      : (nameEn.isNotEmpty ? nameEn : nameBn);

  String displayLevel(bool isBn) => isBn
      ? (levelNameBn.isNotEmpty ? levelNameBn : levelNameEn)
      : (levelNameEn.isNotEmpty ? levelNameEn : levelNameBn);
}

class _SectionOption {
  const _SectionOption({
    required this.id,
    required this.name,
    required this.levelId,
  });

  final String id;
  final String name;
  final String levelId;
}

class _LevelOption {
  const _LevelOption({
    required this.id,
    required this.nameEn,
    required this.nameBn,
  });

  final String id;
  final String nameEn;
  final String nameBn;

  String displayName(bool isBn) => isBn
      ? (nameBn.isNotEmpty ? nameBn : nameEn)
      : (nameEn.isNotEmpty ? nameEn : nameBn);
}

class _YearOption {
  const _YearOption({required this.id, required this.name});

  final String id;
  final String name;
}

class _MeritRanking {
  const _MeritRanking({
    required this.applicationId,
    required this.trackingCode,
    required this.applicantNameEn,
    required this.calculatedScore,
    required this.rank,
    required this.selectionStatus,
  });

  final String applicationId;
  final String trackingCode;
  final String applicantNameEn;
  final double calculatedScore;
  final int rank;
  final String selectionStatus;
}

class _MeritListItem {
  const _MeritListItem({
    required this.id,
    required this.cycleId,
    required this.listTitle,
    required this.isFrozen,
    required this.rankings,
  });

  final String id;
  final String cycleId;
  final String listTitle;
  final bool isFrozen;
  final List<_MeritRanking> rankings;
}

/// Mobile Admissions & Applications screen matching web `/dashboard/admissions`
/// with strict 4-corner sharp styling (`BorderRadius.zero`), PeopleDesk green
/// accents, RBAC gating, and event-driven RAM caching.
class AdmissionsScreen extends ConsumerStatefulWidget {
  const AdmissionsScreen({super.key});

  @override
  ConsumerState<AdmissionsScreen> createState() => _AdmissionsScreenState();
}

class _AdmissionsScreenState extends ConsumerState<AdmissionsScreen> {
  static const int _pageSize = 10;

  _AdmissionTab _activeTab = _AdmissionTab.applications;
  String? _errorMsg;
  String? _successMsg;

  // Search, Filters, Pagination
  final TextEditingController _searchCtrl = TextEditingController();
  String _searchQuery = '';
  String _statusFilter = '';
  String _scoreSort = 'desc';
  int _currentPage = 1;

  // Workflow Settings
  bool _workflowEnabled = true;
  bool _autoShowEnroll = true;
  bool _autoShowReview = true;
  bool _showSettingsPanel = false;

  // Live Data
  bool _loadingApps = false;
  bool _loadingMeta = false;
  List<_ApplicationItem> _applications = const [];
  List<_CycleItem> _cycles = const [];
  List<_SectionOption> _sections = const [];
  List<_LevelOption> _levels = const [];
  List<_YearOption> _years = const [];
  List<_MeritListItem> _meritLists = const [];

  // Merit Controls
  String _meritCycleId = '';
  bool _generatingMerit = false;
  bool _freezingMerit = false;
  String? _loadingDocId;

  @override
  void initState() {
    super.initState();
    Future.microtask(() => _loadAll(forceRefresh: false));
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  String _fmtNum(num val, bool isBn) {
    final raw = val is int || val == val.roundToDouble()
        ? val.round().toString()
        : val.toStringAsFixed(1);
    return isBn ? MoneyFormatter.toBanglaDigits(raw) : raw;
  }

  Future<void> _loadAll({required bool forceRefresh}) async {
    await Future.wait([
      _loadMetadata(forceRefresh: forceRefresh),
      _loadApplications(forceRefresh: forceRefresh),
    ]);
  }

  Future<void> _loadMetadata({required bool forceRefresh}) async {
    final api = ref.read(apiClientProvider);
    if (mounted) setState(() => _loadingMeta = true);
    try {
      final results = await Future.wait<Map<String, dynamic>>([
        api
            .getJson('/admissions/cycles', forceRefresh: forceRefresh)
            .catchError((_) => <String, dynamic>{}),
        api
            .getJson('/academic-structure/sections', forceRefresh: forceRefresh)
            .catchError((_) => <String, dynamic>{}),
        api
            .getJson('/academic-structure/levels', forceRefresh: forceRefresh)
            .catchError((_) => <String, dynamic>{}),
        api
            .getJson('/academic-structure/years', forceRefresh: forceRefresh)
            .catchError((_) => <String, dynamic>{}),
        api
            .getJson('/admissions/merit-lists', forceRefresh: forceRefresh)
            .catchError((_) => <String, dynamic>{}),
      ]);

      final cycles = _parseCycles(results[0]);
      final sections = _parseSections(results[1]);
      final levels = _parseLevels(results[2]);
      final years = _parseYears(results[3]);
      final meritLists = _parseMeritLists(results[4]);

      if (!mounted) return;
      setState(() {
        _cycles = cycles;
        _sections = sections;
        _levels = levels;
        _years = years;
        _meritLists = meritLists;
        if (_meritCycleId.isEmpty && cycles.isNotEmpty) {
          _meritCycleId = cycles.first.id;
        }
      });
    } finally {
      if (mounted) setState(() => _loadingMeta = false);
    }
  }

  Future<void> _loadApplications({required bool forceRefresh}) async {
    final api = ref.read(apiClientProvider);
    if (mounted) setState(() => _loadingApps = true);
    try {
      final qp = <String, dynamic>{};
      if (_statusFilter.isNotEmpty) qp['status'] = _statusFilter;
      final raw = await api.getJson(
        '/admissions/applications',
        queryParameters: qp.isEmpty ? null : qp,
        forceRefresh: forceRefresh,
      );
      final parsed = _parseApplications(raw);
      if (!mounted) return;
      setState(() {
        _applications = parsed;
      });
    } on ApiException catch (e) {
      if (mounted) setState(() => _errorMsg = e.message);
    } finally {
      if (mounted) setState(() => _loadingApps = false);
    }
  }

  List<dynamic> _extractList(dynamic raw) {
    if (raw is List) return raw;
    if (raw is Map<String, dynamic>) {
      if (raw['data'] is List) return raw['data'] as List;
      if (raw['items'] is List) return raw['items'] as List;
    }
    return const [];
  }

  List<_ApplicationItem> _parseApplications(dynamic raw) {
    final list = _extractList(raw);
    return list.whereType<Map<String, dynamic>>().map((a) {
      final nameEn = (a['nameEn'] ?? a['applicantNameEn'] ?? '').toString();
      final nameBn = (a['nameBn'] ?? a['applicantNameBn'] ?? '').toString();
      final cycle = a['cycle'] is Map<String, dynamic>
          ? a['cycle'] as Map<String, dynamic>
          : null;
      final level = cycle?['level'] is Map<String, dynamic>
          ? cycle!['level'] as Map<String, dynamic>
          : null;
      final docsRaw = a['documents'] is List ? a['documents'] as List : const [];
      final docs = docsRaw
          .whereType<Map<String, dynamic>>()
          .map(
            (d) => _ApplicationDoc(
              id: (d['id'] ?? '').toString(),
              fileName: (d['fileName'] ?? 'Document').toString(),
              mimeType: (d['mimeType'] ?? 'application/pdf').toString(),
            ),
          )
          .toList();

      double score = 0;
      if (a['testMarks'] != null) {
        score = double.tryParse('${a['testMarks']}') ?? 0;
      } else if (a['meritScore'] != null) {
        score = double.tryParse('${a['meritScore']}') ?? 0;
      }

      final dobRaw = (a['dateOfBirth'] ?? '').toString();
      final createdRaw = (a['createdAt'] ?? '').toString();
      return _ApplicationItem(
        id: (a['id'] ?? '').toString(),
        trackingCode: (a['trackingCode'] ?? '').toString(),
        applicantNameEn: nameEn.isNotEmpty ? nameEn : nameBn,
        applicantNameBn: nameBn.isNotEmpty ? nameBn : nameEn,
        appliedClassEn: (level?['name'] ?? level?['nameBn'] ?? '—').toString(),
        appliedClassBn: (level?['nameBn'] ?? level?['name'] ?? '—').toString(),
        appliedLevelId: level?['id']?.toString(),
        guardianNameEn: (a['guardianNameEn'] ?? a['guardianNameBn'] ?? '')
            .toString(),
        guardianNameBn: (a['guardianNameBn'] ?? a['guardianNameEn'] ?? '')
            .toString(),
        guardianPhone: (a['guardianPhone'] ?? '—').toString(),
        guardianRelationship: (a['guardianRelationship'] ?? 'FATHER')
            .toString(),
        gender: (a['gender'] ?? '').toString(),
        dateOfBirth: dobRaw.contains('T') ? dobRaw.split('T').first : dobRaw,
        birthRegNo: (a['birthRegNo'] ?? '').toString(),
        religion: (a['religion'] ?? '').toString(),
        bloodGroup: (a['bloodGroup'] ?? '').toString(),
        previousSchool: (a['previousSchool'] ?? '').toString(),
        previousGpa: a['previousGpa'] != null
            ? double.tryParse('${a['previousGpa']}')
            : null,
        quotaApplied: (a['quotaApplied'] ?? '').toString(),
        testScore: score,
        status: (a['status'] ?? 'SUBMITTED').toString().toUpperCase(),
        appliedDate: createdRaw.contains('T')
            ? createdRaw.split('T').first
            : createdRaw,
        documents: docs,
      );
    }).toList();
  }

  List<_CycleItem> _parseCycles(dynamic raw) {
    final list = _extractList(raw);
    return list.whereType<Map<String, dynamic>>().map((c) {
      final level = c['level'] is Map<String, dynamic>
          ? c['level'] as Map<String, dynamic>
          : null;
      final year = c['academicYear'] is Map<String, dynamic>
          ? c['academicYear'] as Map<String, dynamic>
          : null;
      final openRaw = (c['openDate'] ?? '').toString();
      final closeRaw = (c['closeDate'] ?? '').toString();
      return _CycleItem(
        id: (c['id'] ?? '').toString(),
        nameEn: (c['name'] ?? '').toString(),
        nameBn: (c['nameBn'] ?? c['name'] ?? '').toString(),
        status: (c['status'] ?? 'OPEN').toString().toUpperCase(),
        openDate: openRaw.contains('T') ? openRaw.split('T').first : openRaw,
        closeDate: closeRaw.contains('T')
            ? closeRaw.split('T').first
            : closeRaw,
        applicationFee:
            int.tryParse('${c['applicationFee'] ?? 0}') ??
            (c['applicationFee'] is num
                ? (c['applicationFee'] as num).round()
                : 0),
        seatCount:
            int.tryParse('${c['seatCount'] ?? c['totalSeats'] ?? 0}') ??
            ((c['seatCount'] ?? c['totalSeats']) is num
                ? ((c['seatCount'] ?? c['totalSeats']) as num).round()
                : 0),
        levelId: (c['levelId'] ?? level?['id'] ?? '').toString(),
        levelNameEn: (level?['name'] ?? '').toString(),
        levelNameBn: (level?['nameBn'] ?? level?['name'] ?? '').toString(),
        academicYearId: (c['academicYearId'] ?? year?['id'] ?? '').toString(),
        academicYearName: (year?['name'] ?? '').toString(),
      );
    }).toList();
  }

  List<_SectionOption> _parseSections(dynamic raw) {
    return _extractList(raw)
        .whereType<Map<String, dynamic>>()
        .map(
          (s) => _SectionOption(
            id: (s['id'] ?? '').toString(),
            name: (s['name'] ?? '').toString(),
            levelId: (s['levelId'] ?? '').toString(),
          ),
        )
        .where((s) => s.id.isNotEmpty)
        .toList();
  }

  List<_LevelOption> _parseLevels(dynamic raw) {
    return _extractList(raw)
        .whereType<Map<String, dynamic>>()
        .map(
          (l) => _LevelOption(
            id: (l['id'] ?? '').toString(),
            nameEn: (l['name'] ?? '').toString(),
            nameBn: (l['nameBn'] ?? l['name'] ?? '').toString(),
          ),
        )
        .where((l) => l.id.isNotEmpty)
        .toList();
  }

  List<_YearOption> _parseYears(dynamic raw) {
    return _extractList(raw)
        .whereType<Map<String, dynamic>>()
        .map(
          (y) => _YearOption(
            id: (y['id'] ?? '').toString(),
            name: (y['name'] ?? '').toString(),
          ),
        )
        .where((y) => y.id.isNotEmpty)
        .toList();
  }

  List<_MeritListItem> _parseMeritLists(dynamic raw) {
    return _extractList(raw).whereType<Map<String, dynamic>>().map((m) {
      final rawRanks = m['rankings'] is List ? m['rankings'] as List : const [];
      final rankings = rawRanks
          .whereType<Map<String, dynamic>>()
          .map(
            (r) => _MeritRanking(
              applicationId: (r['applicationId'] ?? '').toString(),
              trackingCode: (r['trackingCode'] ?? '').toString(),
              applicantNameEn: (r['applicantNameEn'] ?? '').toString(),
              calculatedScore: double.tryParse('${r['calculatedScore']}') ?? 0,
              rank: int.tryParse('${r['rank']}') ?? 0,
              selectionStatus: (r['selectionStatus'] ?? '').toString(),
            ),
          )
          .toList();
      return _MeritListItem(
        id: (m['id'] ?? '').toString(),
        cycleId: (m['cycleId'] ?? '').toString(),
        listTitle: (m['listTitle'] ?? 'Merit List').toString(),
        isFrozen: m['isFrozen'] == true,
        rankings: rankings,
      );
    }).toList();
  }

  List<_ApplicationItem> get _filteredApplications {
    final q = _searchQuery.trim().toLowerCase();
    final filtered = _applications.where((app) {
      final matchesSearch =
          q.isEmpty ||
          app.applicantNameEn.toLowerCase().contains(q) ||
          app.applicantNameBn.toLowerCase().contains(q) ||
          app.trackingCode.toLowerCase().contains(q) ||
          app.guardianPhone.contains(_searchQuery.trim());
      final matchesStatus =
          _statusFilter.isEmpty || app.status == _statusFilter;
      return matchesSearch && matchesStatus;
    }).toList();

    filtered.sort((a, b) {
      final sa = a.testScore > 0 ? a.testScore : -1.0;
      final sb = b.testScore > 0 ? b.testScore : -1.0;
      if (_scoreSort == 'desc') return sb.compareTo(sa);
      if (sa == -1 && sb == -1) return 0;
      if (sa == -1) return 1;
      if (sb == -1) return -1;
      return sa.compareTo(sb);
    });
    return filtered;
  }

  Future<void> _updateStatus(
    String appId,
    String toStatus,
    bool isBn, {
    String? note,
  }) async {
    setState(() => _errorMsg = null);
    try {
      await ref.read(apiClientProvider).postJson(
        '/admissions/applications/${Uri.encodeComponent(appId)}/status',
        data: {
          'toStatus': toStatus,
          if (note != null && note.trim().isNotEmpty) 'note': note.trim(),
        },
      );
      if (!mounted) return;
      setState(() {
        _successMsg = isBn
            ? 'আবেদনের স্ট্যাটাস পরিবর্তিত হয়েছে: $toStatus'
            : 'Application status updated to $toStatus.';
      });
      await _loadApplications(forceRefresh: true);
    } on ApiException catch (e) {
      if (mounted) setState(() => _errorMsg = e.message);
    }
  }

  Future<void> _openDocument(_ApplicationDoc doc, bool isBn) async {
    setState(() {
      _loadingDocId = doc.id;
      _errorMsg = null;
    });
    try {
      // Always fetch a fresh short-lived signed document URL
      final res = await ref.read(apiClientProvider).getJson(
        '/admissions/documents/${Uri.encodeComponent(doc.id)}/signed-url',
        forceRefresh: true,
      );
      final rawUrl = (res['signedUrl'] ?? '').toString();
      if (rawUrl.isNotEmpty) {
        final fullUrl = rawUrl.startsWith('http')
            ? rawUrl
            : '${AppConfig.socketOrigin}$rawUrl';
        final uri = Uri.tryParse(fullUrl);
        if (uri != null && await canLaunchUrl(uri)) {
          await launchUrl(uri, mode: LaunchMode.externalApplication);
        }
      }
    } on ApiException catch (e) {
      if (mounted) setState(() => _errorMsg = e.message);
    } finally {
      if (mounted) setState(() => _loadingDocId = null);
    }
  }

  Future<void> _openViewDetails(
    _ApplicationItem app,
    bool canManage,
    bool isBn,
  ) async {
    final editRequested = await showDialog<bool>(
      context: context,
      builder: (_) => _ViewApplicantDialog(
        app: app,
        isBn: isBn,
        canManage: canManage,
        loadingDocId: _loadingDocId,
        onOpenDoc: (doc) => _openDocument(doc, isBn),
      ),
    );
    if (editRequested == true && mounted) {
      await _openEditModal(app, isBn);
    }
  }

  Future<void> _openEditModal(_ApplicationItem app, bool isBn) async {
    final updated = await showDialog<bool>(
      context: context,
      builder: (_) => _EditApplicantDialog(
        app: app,
        isBn: isBn,
        api: ref.read(apiClientProvider),
      ),
    );
    if (updated == true && mounted) {
      setState(() {
        _successMsg = isBn
            ? 'আবেদনকারীর তথ্য সফলভাবে সংশোধন করা হয়েছে।'
            : 'Applicant details updated successfully.';
      });
      await _loadApplications(forceRefresh: true);
    }
  }

  Future<void> _openTestMarksModal(_ApplicationItem app, bool isBn) async {
    final saved = await showDialog<bool>(
      context: context,
      builder: (_) => _TestMarksDialog(
        app: app,
        isBn: isBn,
        api: ref.read(apiClientProvider),
      ),
    );
    if (saved == true && mounted) {
      setState(() {
        _successMsg = isBn
            ? 'ভর্তি পরীক্ষার নম্বর সংরক্ষণ করা হয়েছে।'
            : 'Admission test marks saved successfully.';
      });
      await _loadApplications(forceRefresh: true);
    }
  }

  Future<void> _openEnrollModal(_ApplicationItem app, bool isBn) async {
    final matched = app.appliedLevelId != null
        ? _sections.where((s) => s.levelId == app.appliedLevelId).toList()
        : const <_SectionOption>[];
    final pool = matched.isNotEmpty ? matched : _sections;
    final allowDirect =
        _workflowEnabled &&
        _autoShowEnroll &&
        app.status != 'SELECTED' &&
        app.status != 'ACCEPTED';

    final enrolled = await showDialog<bool>(
      context: context,
      builder: (_) => _EnrollApplicantDialog(
        app: app,
        isBn: isBn,
        sections: pool,
        allowDirectEnroll: allowDirect,
        api: ref.read(apiClientProvider),
      ),
    );
    if (enrolled == true && mounted) {
      setState(() {
        _successMsg = isBn
            ? 'শিক্ষার্থী "${app.displayName(true)}" সফলভাবে ভর্তি হয়েছে।'
            : 'Applicant "${app.displayName(false)}" enrolled successfully.';
      });
      await _loadApplications(forceRefresh: true);
    }
  }

  Future<void> _openRejectModal(_ApplicationItem app, bool isBn) async {
    final reason = await showDialog<String>(
      context: context,
      builder: (_) => _RejectApplicantDialog(app: app, isBn: isBn),
    );
    if (reason != null && mounted) {
      await _updateStatus(app.id, 'REJECTED', isBn, note: reason);
    }
  }

  Future<void> _openCycleModal(_CycleItem? editing, bool isBn) async {
    final saved = await showDialog<bool>(
      context: context,
      builder: (_) => _CycleFormDialog(
        editing: editing,
        isBn: isBn,
        years: _years,
        levels: _levels,
        api: ref.read(apiClientProvider),
      ),
    );
    if (saved == true && mounted) {
      setState(() {
        _successMsg = editing != null
            ? (isBn
                  ? 'ভর্তি সার্কুলার হালনাগাদ করা হয়েছে।'
                  : 'Admission cycle updated successfully.')
            : (isBn
                  ? 'নতুন ভর্তি সার্কুলার তৈরি হয়েছে।'
                  : 'Admission cycle created successfully.');
      });
      await _loadMetadata(forceRefresh: true);
    }
  }

  Future<void> _generateMeritList(bool isBn) async {
    if (_meritCycleId.isEmpty) {
      setState(() {
        _errorMsg = isBn
            ? 'আগে একটি ভর্তি সেশন নির্বাচন করুন।'
            : 'Please select an admission cycle first.';
      });
      return;
    }
    final target = _cycles.where((c) => c.id == _meritCycleId).firstOrNull;
    final title = target != null
        ? '${target.displayName(isBn)} — Merit List'
        : 'Admission Merit List';

    setState(() {
      _generatingMerit = true;
      _errorMsg = null;
    });
    try {
      await ref.read(apiClientProvider).postJson(
        '/admissions/merit-lists/generate',
        data: {'cycleId': _meritCycleId, 'listTitle': title},
      );
      if (!mounted) return;
      setState(() {
        _successMsg = isBn
            ? 'ডাটাবেস স্কোর থেকে মেধাতালিকা তৈরি হয়েছে। যাচাই করে ফ্রিজ করুন।'
            : 'Merit list generated from database scores. Review and click Freeze to finalize.';
      });
      await _loadMetadata(forceRefresh: true);
    } on ApiException catch (e) {
      if (mounted) setState(() => _errorMsg = e.message);
    } finally {
      if (mounted) setState(() => _generatingMerit = false);
    }
  }

  Future<void> _confirmFreezeMerit(_MeritListItem ml, bool isBn) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: const RoundedRectangleBorder(borderRadius: BorderRadius.zero),
        title: Text(
          isBn ? 'মেধাতালিকা ফ্রিজ নিশ্চিতকরণ' : 'Freeze Merit List',
          style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
        ),
        content: Text(
          isBn
              ? 'মেধাতালিকা ফ্রিজ করার পর ক্রমতালিকা লক হবে এবং নির্বাচিতদের স্ট্যাটাস SELECTED হবে।'
              : 'Once frozen, merit rankings are locked and selected candidates will be marked SELECTED.',
          style: const TextStyle(fontSize: 13),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: Text(isBn ? 'বাতিল' : 'Cancel'),
          ),
          ElevatedButton(
            key: const Key('confirm_freeze_merit_btn'),
            style: ElevatedButton.styleFrom(
              backgroundColor: BrandColors.dashboardGreen,
              foregroundColor: Colors.white,
              shape: const RoundedRectangleBorder(
                borderRadius: BorderRadius.zero,
              ),
            ),
            onPressed: () => Navigator.of(ctx).pop(true),
            child: Text(isBn ? 'হ্যাঁ, ফ্রিজ করুন' : 'Yes, Freeze'),
          ),
        ],
      ),
    );
    if (ok != true || !mounted) return;

    setState(() {
      _freezingMerit = true;
      _errorMsg = null;
    });
    try {
      await ref.read(apiClientProvider).postJson(
        '/admissions/merit-lists/${Uri.encodeComponent(ml.id)}/freeze',
        data: const <String, dynamic>{},
      );
      if (!mounted) return;
      setState(() {
        _successMsg = isBn
            ? 'মেধাতালিকা চূড়ান্ত (Frozen) করা হয়েছে এবং নির্বাচিতদের স্ট্যাটাস আপডেট হয়েছে।'
            : 'Merit list frozen. Top candidates are now marked SELECTED.';
      });
      await _loadAll(forceRefresh: true);
    } on ApiException catch (e) {
      if (mounted) setState(() => _errorMsg = e.message);
    } finally {
      if (mounted) setState(() => _freezingMerit = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isBn = ref.watch(appStringsProvider).isBn;
    final user = ref.watch(authProvider).user;

    final canRead =
        user != null &&
        (user.isPrincipalOrAdmin || user.hasPermission('admission.read'));
    final canManage =
        user != null &&
        (user.isPrincipalOrAdmin || user.hasPermission('admission.manage'));
    final canReview =
        user != null &&
        (user.isPrincipalOrAdmin || user.hasPermission('admission.review'));
    final canEnroll =
        user != null &&
        (user.isPrincipalOrAdmin || user.hasPermission('admission.enroll'));

    final filtered = _filteredApplications;
    final totalPages = (filtered.length / _pageSize).ceil().clamp(1, 9999);
    final safePage = _currentPage.clamp(1, totalPages);
    final startIdx = (safePage - 1) * _pageSize;
    final pageItems = filtered.skip(startIdx).take(_pageSize).toList();

    return Container(
      color: BrandColors.dashboardCanvas,
      child: RefreshIndicator(
        color: BrandColors.dashboardGreen,
        onRefresh: () => _loadAll(forceRefresh: true),
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(
            parent: ClampingScrollPhysics(),
          ),
          padding: const EdgeInsets.all(14),
          children: [
            // 1. Header Card (4-corner)
            Container(
              key: const Key('admissions_header_card'),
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
                              ? 'ভর্তি কার্যক্রম ও আবেদন ব্যবস্থাপনা'
                              : 'Admissions & Applications',
                          style: const TextStyle(
                            fontSize: 18,
                            fontWeight: FontWeight.w800,
                            color: BrandColors.darkInk,
                          ),
                        ),
                        const SizedBox(height: 3),
                        Text(
                          isBn
                              ? 'ভর্তি সার্কুলার, আবেদন যাচাই, মেধাতালিকা এবং শিক্ষার্থী ভর্তি পরিচালনা করুন।'
                              : 'Manage admission circulars, review applications, publish merit lists, and enroll students.',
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
                    key: const Key('admissions_refresh_btn'),
                    label: isBn ? 'রিফ্রেশ' : 'Refresh',
                    onTap: () => _loadAll(forceRefresh: true),
                  ),
                ],
              ),
            ),

            if (_errorMsg != null) ...[
              const SizedBox(height: 10),
              _BannerAlert(
                message: _errorMsg!,
                isError: true,
                onDismiss: () => setState(() => _errorMsg = null),
              ),
            ],
            if (_successMsg != null) ...[
              const SizedBox(height: 10),
              _BannerAlert(
                message: _successMsg!,
                isError: false,
                onDismiss: () => setState(() => _successMsg = null),
              ),
            ],

            const SizedBox(height: 12),

            // 2. Navigation Tabs (4-corner)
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
                    key: const Key('admissions_tab_applications'),
                    label: isBn
                        ? 'আবেদন তালিকা (${_fmtNum(filtered.length, true)})'
                        : 'Applications (${filtered.length})',
                    primary: _activeTab == _AdmissionTab.applications,
                    onTap: () =>
                        setState(() => _activeTab = _AdmissionTab.applications),
                  ),
                  _SquareBtn(
                    key: const Key('admissions_tab_cycles'),
                    label: isBn
                        ? 'ভর্তি সেশন (${_fmtNum(_cycles.length, true)})'
                        : 'Admission Cycles (${_cycles.length})',
                    primary: _activeTab == _AdmissionTab.cycles,
                    onTap: () =>
                        setState(() => _activeTab = _AdmissionTab.cycles),
                  ),
                  _SquareBtn(
                    key: const Key('admissions_tab_merit'),
                    label: isBn
                        ? 'মেধাতালিকা (${_fmtNum(_meritLists.length, true)})'
                        : 'Merit Lists (${_meritLists.length})',
                    primary: _activeTab == _AdmissionTab.merit,
                    onTap: () =>
                        setState(() => _activeTab = _AdmissionTab.merit),
                  ),
                ],
              ),
            ),

            const SizedBox(height: 12),

            // 3. Active Tab Content
            if (_activeTab == _AdmissionTab.applications)
              _buildApplicationsTab(
                isBn: isBn,
                canRead: canRead,
                canManage: canManage,
                canReview: canReview,
                canEnroll: canEnroll,
                filteredCount: filtered.length,
                pageItems: pageItems,
                safePage: safePage,
                totalPages: totalPages,
              )
            else if (_activeTab == _AdmissionTab.cycles)
              _buildCyclesTab(isBn: isBn, canManage: canManage)
            else
              _buildMeritTab(isBn: isBn, canManage: canManage),
          ],
        ),
      ),
    );
  }

  Widget _buildApplicationsTab({
    required bool isBn,
    required bool canRead,
    required bool canManage,
    required bool canReview,
    required bool canEnroll,
    required int filteredCount,
    required List<_ApplicationItem> pageItems,
    required int safePage,
    required int totalPages,
  }) {
    if (!canRead) {
      return _PermissionDeniedCard(
        message: isBn
            ? 'আবেদন তালিকা দেখার অনুমতি নেই।'
            : 'You do not have permission to view applications.',
      );
    }

    return Container(
      key: const Key('admissions_applications_section'),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: BrandColors.surfaceWhite,
        border: Border.all(color: BrandColors.borderLight),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Workflow Settings Bar (4-corner)
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: BrandColors.surfaceBand,
              border: Border.all(color: BrandColors.borderLight),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(
                          Icons.settings_outlined,
                          size: 15,
                          color: BrandColors.dashboardGreen,
                        ),
                        const SizedBox(width: 6),
                        Text(
                          isBn
                              ? 'ভর্তি ও রিভিউ সেটিংস'
                              : 'Enrollment & Review Settings',
                          style: const TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w800,
                            color: BrandColors.darkInk,
                          ),
                        ),
                      ],
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 7,
                        vertical: 3,
                      ),
                      decoration: BoxDecoration(
                        color: _workflowEnabled
                            ? BrandColors.dashboardGreenTint
                            : const Color(0xFFE2E8F0),
                        border: Border.all(
                          color: _workflowEnabled
                              ? const Color(0xFFA7F3D0)
                              : BrandColors.borderButton,
                        ),
                      ),
                      child: Text(
                        _workflowEnabled
                            ? (isBn ? 'অটো অ্যাকশন: চালু' : 'Auto Actions: ON')
                            : (isBn
                                  ? 'অটো অ্যাকশন: বন্ধ'
                                  : 'Auto Actions: OFF'),
                        style: TextStyle(
                          fontSize: 10.5,
                          fontWeight: FontWeight.w700,
                          color: _workflowEnabled
                              ? BrandColors.dashboardGreen
                              : BrandColors.textMuted,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 8,
                  runSpacing: 6,
                  children: [
                    _SquareBtn(
                      key: const Key('toggle_workflow_master'),
                      label: _workflowEnabled
                          ? (isBn ? 'বন্ধ করুন' : 'Turn OFF')
                          : (isBn ? 'চালু করুন' : 'Turn ON'),
                      primary: _workflowEnabled,
                      onTap: () =>
                          setState(() => _workflowEnabled = !_workflowEnabled),
                    ),
                    _SquareBtn(
                      key: const Key('toggle_settings_panel'),
                      label: _showSettingsPanel
                          ? (isBn ? 'লুকান' : 'Hide Options')
                          : (isBn ? 'কনফিগার' : 'Configure'),
                      onTap: () => setState(
                        () => _showSettingsPanel = !_showSettingsPanel,
                      ),
                    ),
                  ],
                ),
                if (_showSettingsPanel) ...[
                  const SizedBox(height: 10),
                  const Divider(height: 1, color: BrandColors.borderLight),
                  const SizedBox(height: 10),
                  _WorkflowToggleTile(
                    title: isBn
                        ? 'সরাসরি ভর্তি বাটন দেখান'
                        : 'Direct Enroll Action',
                    subtitle: isBn
                        ? 'দাখিলকৃত, যাচাইাধীন বা নম্বর প্রদানের পর সরাসরি ভর্তি করার সুবিধা চালু রাখুন।'
                        : 'Allow enrolling applicants directly from Submitted, Under Review, or Marks Entered.',
                    value: _autoShowEnroll,
                    enabled: _workflowEnabled,
                    onChanged: (v) => setState(() => _autoShowEnroll = v),
                  ),
                  const SizedBox(height: 8),
                  _WorkflowToggleTile(
                    title: isBn
                        ? 'রিভিউতে পাঠানোর বাটন দেখান'
                        : 'Re-send to Review Action',
                    subtitle: isBn
                        ? 'নির্বাচিত, অপেক্ষমাণ বা বাতিল আবেদনকারীদের পুনরায় যাচাইাধীন অবস্থায় পাঠান।'
                        : 'Allow moving selected, waitlisted, or rejected applicants back to Under Review.',
                    value: _autoShowReview,
                    enabled: _workflowEnabled,
                    onChanged: (v) => setState(() => _autoShowReview = v),
                  ),
                ],
              ],
            ),
          ),

          const SizedBox(height: 12),

          // Filter Bar
          TextField(
            key: const Key('admissions_search_field'),
            controller: _searchCtrl,
            decoration: InputDecoration(
              isDense: true,
              hintText: isBn
                  ? 'ট্র্যাকিং কোড, শিক্ষার্থীর নাম বা মোবাইল দিয়ে খুঁজুন...'
                  : 'Search by tracking code, applicant name or mobile...',
              prefixIcon: const Icon(Icons.search, size: 18),
              border: const OutlineInputBorder(borderRadius: BorderRadius.zero),
              contentPadding: const EdgeInsets.symmetric(
                horizontal: 10,
                vertical: 10,
              ),
            ),
            onChanged: (val) => setState(() {
              _searchQuery = val;
              _currentPage = 1;
            }),
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              Expanded(
                child: DropdownButtonFormField<String>(
                  initialValue: _statusFilter,
                  isDense: true,
                  isExpanded: true,
                  decoration: const InputDecoration(
                    isDense: true,
                    contentPadding: EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 10,
                    ),
                    border: OutlineInputBorder(borderRadius: BorderRadius.zero),
                  ),
                  items: [
                    DropdownMenuItem(
                      value: '',
                      child: Text(
                        isBn ? 'সকল স্ট্যাটাস' : 'All Statuses',
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    DropdownMenuItem(
                      value: 'SUBMITTED',
                      child: Text(
                        isBn ? 'দাখিলকৃত' : 'Submitted',
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    DropdownMenuItem(
                      value: 'UNDER_REVIEW',
                      child: Text(
                        isBn ? 'যাচাইাধীন' : 'Under Review',
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    DropdownMenuItem(
                      value: 'TEST_RESULT_ENTERED',
                      child: Text(
                        isBn ? 'নম্বর সংরক্ষিত' : 'Marks Entered',
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    DropdownMenuItem(
                      value: 'SHORTLISTED',
                      child: Text(
                        isBn ? 'বাছাইকৃত' : 'Shortlisted',
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    DropdownMenuItem(
                      value: 'SELECTED',
                      child: Text(
                        isBn ? 'মেধাতালিকায় নির্বাচিত' : 'Selected on Merit',
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    DropdownMenuItem(
                      value: 'ENROLLED',
                      child: Text(
                        isBn ? 'ভর্তিকৃত' : 'Enrolled',
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    DropdownMenuItem(
                      value: 'REJECTED',
                      child: Text(
                        isBn ? 'বাতিল' : 'Rejected',
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  ],
                  onChanged: (val) {
                    if (val == null) return;
                    setState(() {
                      _statusFilter = val;
                      _currentPage = 1;
                    });
                    _loadApplications(forceRefresh: false);
                  },
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: DropdownButtonFormField<String>(
                  initialValue: _scoreSort,
                  isDense: true,
                  isExpanded: true,
                  decoration: const InputDecoration(
                    isDense: true,
                    contentPadding: EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 10,
                    ),
                    border: OutlineInputBorder(borderRadius: BorderRadius.zero),
                  ),
                  items: [
                    DropdownMenuItem(
                      value: 'desc',
                      child: Text(
                        isBn ? 'নম্বর: বেশি → কম' : 'Score: High → Low',
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    DropdownMenuItem(
                      value: 'asc',
                      child: Text(
                        isBn ? 'নম্বর: কম → বেশি' : 'Score: Low → High',
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  ],
                  onChanged: (val) {
                    if (val == null) return;
                    setState(() {
                      _scoreSort = val;
                      _currentPage = 1;
                    });
                  },
                ),
              ),
            ],
          ),

          const SizedBox(height: 12),

          // Applications List
          if (_loadingApps && _applications.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 28),
              child: Center(
                child: CircularProgressIndicator(
                  strokeWidth: 2,
                  color: BrandColors.dashboardGreen,
                ),
              ),
            )
          else if (pageItems.isEmpty)
            Container(
              width: double.infinity,
              padding: const EdgeInsets.symmetric(vertical: 28, horizontal: 12),
              decoration: BoxDecoration(
                color: BrandColors.surfaceBand,
                border: Border.all(color: BrandColors.borderLight),
              ),
              child: Text(
                isBn ? 'কোনো আবেদন পাওয়া যায়নি।' : 'No applications found.',
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontSize: 12.5,
                  color: BrandColors.textMuted,
                ),
              ),
            )
          else
            Column(
              children: pageItems.map((app) {
                final showReviewBtn =
                    canReview &&
                    (app.status == 'SUBMITTED' ||
                        (_workflowEnabled &&
                            _autoShowReview &&
                            app.status != 'UNDER_REVIEW' &&
                            app.status != 'ENROLLED'));
                final showMarksBtn = canReview && app.status == 'UNDER_REVIEW';
                final showEnrollBtn =
                    canEnroll &&
                    (app.status == 'SELECTED' ||
                        app.status == 'ACCEPTED' ||
                        (_workflowEnabled &&
                            _autoShowEnroll &&
                            app.status != 'ENROLLED' &&
                            app.status != 'REJECTED'));
                final showRejectBtn =
                    canReview &&
                    app.status != 'REJECTED' &&
                    app.status != 'ENROLLED';

                return Container(
                  key: Key('application_card_${app.id}'),
                  margin: const EdgeInsets.only(bottom: 10),
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: BrandColors.surfaceWhite,
                    border: Border(
                      left: const BorderSide(
                        color: BrandColors.dashboardGreen,
                        width: 3,
                      ),
                      top: const BorderSide(color: BrandColors.borderLight),
                      right: const BorderSide(color: BrandColors.borderLight),
                      bottom: const BorderSide(color: BrandColors.borderLight),
                    ),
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
                                  app.trackingCode,
                                  style: const TextStyle(
                                    fontFamily: 'monospace',
                                    fontSize: 11.5,
                                    fontWeight: FontWeight.w800,
                                    color: BrandColors.dashboardGreen,
                                  ),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  app.displayName(isBn),
                                  style: const TextStyle(
                                    fontSize: 14,
                                    fontWeight: FontWeight.w800,
                                    color: BrandColors.darkInk,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(width: 8),
                          _StatusBadge(status: app.status, isBn: isBn),
                        ],
                      ),
                      const SizedBox(height: 6),
                      Text(
                        '${isBn ? 'অভিভাবক:' : 'Guardian:'} ${app.displayGuardian(isBn)} (${app.guardianPhone})',
                        style: const TextStyle(
                          fontSize: 11.5,
                          color: BrandColors.textMuted,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Row(
                        children: [
                          Text(
                            '${isBn ? 'শ্রেণি:' : 'Class:'} ${app.displayClass(isBn)}',
                            style: const TextStyle(
                              fontSize: 11.5,
                              fontWeight: FontWeight.w600,
                              color: BrandColors.darkInk,
                            ),
                          ),
                          const SizedBox(width: 14),
                          Text(
                            '${isBn ? 'স্কোর:' : 'Score:'} ${app.testScore > 0 ? '${_fmtNum(app.testScore, isBn)} / ${_fmtNum(100, isBn)}' : '—'}',
                            style: const TextStyle(
                              fontFamily: 'monospace',
                              fontSize: 11.5,
                              fontWeight: FontWeight.w700,
                              color: BrandColors.darkInk,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 10),
                      const Divider(height: 1, color: BrandColors.borderLight),
                      const SizedBox(height: 8),
                      Wrap(
                        spacing: 6,
                        runSpacing: 6,
                        children: [
                          _SquareBtn(
                            key: Key('app_view_${app.id}'),
                            label: isBn ? 'দেখুন' : 'View',
                            onTap: () => _openViewDetails(app, canManage, isBn),
                          ),
                          if (canManage && app.status != 'ENROLLED')
                            _SquareBtn(
                              key: Key('app_edit_${app.id}'),
                              label: isBn ? 'সংশোধন' : 'Edit',
                              borderColor: const Color(0xFFFCD34D),
                              textColor: const Color(0xFF92400E),
                              onTap: () => _openEditModal(app, isBn),
                            ),
                          if (showReviewBtn)
                            _SquareBtn(
                              key: Key('app_review_${app.id}'),
                              label: app.status == 'SUBMITTED'
                                  ? (isBn ? 'যাচাই শুরু' : 'Start Review')
                                  : (isBn ? 'রিভিউতে দিন' : 'Send to Review'),
                              onTap: () =>
                                  _updateStatus(app.id, 'UNDER_REVIEW', isBn),
                            ),
                          if (showMarksBtn)
                            _SquareBtn(
                              key: Key('app_marks_${app.id}'),
                              label: isBn ? 'নম্বর দিন' : 'Enter Marks',
                              borderColor: const Color(0xFF7DD3FC),
                              textColor: const Color(0xFF075985),
                              onTap: () => _openTestMarksModal(app, isBn),
                            ),
                          if (showEnrollBtn)
                            _SquareBtn(
                              key: Key('app_enroll_${app.id}'),
                              label: isBn ? 'ভর্তি করুন' : 'Enroll',
                              primary: true,
                              onTap: () => _openEnrollModal(app, isBn),
                            ),
                          if (showRejectBtn)
                            _SquareBtn(
                              key: Key('app_reject_${app.id}'),
                              label: isBn ? 'বাতিল' : 'Reject',
                              borderColor: const Color(0xFFFECDD3),
                              textColor: const Color(0xFFBE123C),
                              onTap: () => _openRejectModal(app, isBn),
                            ),
                        ],
                      ),
                    ],
                  ),
                );
              }).toList(),
            ),

          // Pagination Bar
          const SizedBox(height: 8),
          const Divider(height: 1, color: BrandColors.borderLight),
          const SizedBox(height: 10),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: Text(
                  isBn
                      ? 'মোট ${_fmtNum(filteredCount, true)} টির মধ্যে ${_fmtNum(pageItems.length, true)} টি'
                      : 'Showing ${pageItems.length} of $filteredCount',
                  style: const TextStyle(
                    fontSize: 11.5,
                    color: BrandColors.textMuted,
                  ),
                ),
              ),
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  _SquareBtn(
                    label: isBn ? 'পূর্ববর্তী' : 'Prev',
                    onTap: safePage > 1
                        ? () => setState(() => _currentPage = safePage - 1)
                        : null,
                  ),
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 8),
                    child: Text(
                      '${_fmtNum(safePage, isBn)} / ${_fmtNum(totalPages, isBn)}',
                      style: const TextStyle(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                  _SquareBtn(
                    label: isBn ? 'পরবর্তী' : 'Next',
                    onTap: safePage < totalPages
                        ? () => setState(() => _currentPage = safePage + 1)
                        : null,
                  ),
                ],
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildCyclesTab({required bool isBn, required bool canManage}) {
    if (!canManage) {
      return _PermissionDeniedCard(
        key: const Key('cycles_permission_denied'),
        message: isBn
            ? 'এই অংশ দেখার অনুমতি নেই।'
            : 'You do not have permission to view this section.',
      );
    }

    return Container(
      key: const Key('admissions_cycles_section'),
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
                      isBn
                          ? 'ভর্তি সেশন ও সার্কুলার'
                          : 'Admission Cycles & Circulars',
                      style: const TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w800,
                        color: BrandColors.darkInk,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      isBn
                          ? 'ভর্তি আবেদনের তারিখ, আসন সংখ্যা, আবেদন ফি ও স্ট্যাটাস নিয়ন্ত্রণ করুন।'
                          : 'Configure admission dates, seat capacity, fees, and online application status.',
                      style: const TextStyle(
                        fontSize: 11.5,
                        color: BrandColors.textMuted,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              _SquareBtn(
                key: const Key('new_cycle_btn'),
                label: isBn ? '+ নতুন সার্কুলার' : '+ New Cycle',
                primary: true,
                onTap: () => _openCycleModal(null, isBn),
              ),
            ],
          ),
          const SizedBox(height: 12),
          if (_loadingMeta && _cycles.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 24),
              child: Center(
                child: CircularProgressIndicator(
                  strokeWidth: 2,
                  color: BrandColors.dashboardGreen,
                ),
              ),
            )
          else if (_cycles.isEmpty)
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: BrandColors.surfaceBand,
                border: Border.all(color: BrandColors.borderLight),
              ),
              child: Column(
                children: [
                  Text(
                    isBn
                        ? 'কোনো ভর্তি সার্কুলার পাওয়া যায়নি।'
                        : 'No admission cycles found.',
                    style: const TextStyle(
                      fontSize: 12.5,
                      color: BrandColors.textMuted,
                    ),
                  ),
                  const SizedBox(height: 10),
                  _SquareBtn(
                    label: isBn ? '+ নতুন সার্কুলার তৈরি করুন' : '+ Create New Cycle',
                    primary: true,
                    onTap: () => _openCycleModal(null, isBn),
                  ),
                ],
              ),
            )
          else
            Column(
              children: _cycles.map((c) {
                return Container(
                  key: Key('cycle_card_${c.id}'),
                  margin: const EdgeInsets.only(bottom: 10),
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: BrandColors.surfaceWhite,
                    border: Border(
                      left: const BorderSide(
                        color: BrandColors.dashboardGreen,
                        width: 3,
                      ),
                      top: const BorderSide(color: BrandColors.borderLight),
                      right: const BorderSide(color: BrandColors.borderLight),
                      bottom: const BorderSide(color: BrandColors.borderLight),
                    ),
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
                                  c.displayName(isBn),
                                  style: const TextStyle(
                                    fontSize: 13.5,
                                    fontWeight: FontWeight.w800,
                                    color: BrandColors.darkInk,
                                  ),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  '${c.displayLevel(isBn).isNotEmpty ? c.displayLevel(isBn) : (isBn ? 'শ্রেণি নির্দিষ্ট নয়' : 'Class not specified')} · ${c.academicYearName.isNotEmpty ? c.academicYearName : (isBn ? 'শিক্ষাবর্ষ' : 'Academic Year')}',
                                  style: const TextStyle(
                                    fontSize: 11,
                                    color: BrandColors.textMuted,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(width: 8),
                          _CycleStatusBadge(status: c.status, isBn: isBn),
                        ],
                      ),
                      const SizedBox(height: 10),
                      const Divider(height: 1, color: BrandColors.borderLight),
                      const SizedBox(height: 8),
                      Row(
                        children: [
                          Expanded(
                            child: _MiniStat(
                              label: isBn ? 'শুরুর তারিখ' : 'Open Date',
                              value: c.openDate.isNotEmpty ? c.openDate : '—',
                            ),
                          ),
                          Expanded(
                            child: _MiniStat(
                              label: isBn ? 'শেষ তারিখ' : 'Close Date',
                              value: c.closeDate.isNotEmpty ? c.closeDate : '—',
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      Row(
                        children: [
                          Expanded(
                            child: _MiniStat(
                              label: isBn ? 'আবেদন ফি' : 'Application Fee',
                              value: '৳ ${_fmtNum(c.applicationFee, isBn)}',
                            ),
                          ),
                          Expanded(
                            child: _MiniStat(
                              label: isBn ? 'মোট আসন' : 'Total Seats',
                              value:
                                  '${_fmtNum(c.seatCount, isBn)} ${isBn ? 'টি' : 'seats'}',
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 10),
                      Align(
                        alignment: Alignment.centerRight,
                        child: _SquareBtn(
                          key: Key('edit_cycle_${c.id}'),
                          label: isBn ? 'সম্পাদনা করুন' : 'Edit Cycle',
                          borderColor: BrandColors.dashboardGreen,
                          textColor: BrandColors.dashboardGreen,
                          onTap: () => _openCycleModal(c, isBn),
                        ),
                      ),
                    ],
                  ),
                );
              }).toList(),
            ),
        ],
      ),
    );
  }

  Widget _buildMeritTab({required bool isBn, required bool canManage}) {
    if (!canManage) {
      return _PermissionDeniedCard(
        key: const Key('merit_permission_denied'),
        message: isBn
            ? 'এই অংশ দেখার অনুমতি নেই।'
            : 'You do not have permission to view this section.',
      );
    }

    final activeCycleVal = _cycles.any((c) => c.id == _meritCycleId)
        ? _meritCycleId
        : '';

    return Column(
      key: const Key('admissions_merit_section'),
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // Generate Merit List Card
        Container(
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
                    ? 'মেধাতালিকা তৈরির ভর্তি সেশন'
                    : 'Select Admission Cycle to Generate Merit List',
                style: const TextStyle(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w800,
                  color: BrandColors.darkInk,
                ),
              ),
              const SizedBox(height: 8),
              DropdownButtonFormField<String>(
                initialValue: activeCycleVal,
                isDense: true,
                isExpanded: true,
                decoration: const InputDecoration(
                  isDense: true,
                  contentPadding: EdgeInsets.symmetric(
                    horizontal: 10,
                    vertical: 10,
                  ),
                  border: OutlineInputBorder(borderRadius: BorderRadius.zero),
                ),
                items: [
                  DropdownMenuItem(
                    value: '',
                    child: Text(
                      isBn ? 'সেশন নির্বাচন করুন...' : 'Select a cycle...',
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                  ..._cycles.map(
                    (c) => DropdownMenuItem(
                      value: c.id,
                      child: Text(
                        '${c.displayName(isBn)} (${c.displayLevel(isBn).isNotEmpty ? c.displayLevel(isBn) : (isBn ? 'শ্রেণি' : 'Class')})',
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  ),
                ],
                onChanged: (v) {
                  if (v != null) setState(() => _meritCycleId = v);
                },
              ),
              const SizedBox(height: 10),
              _SquareBtn(
                key: const Key('generate_merit_btn'),
                label: _generatingMerit
                    ? (isBn ? 'তৈরি হচ্ছে...' : 'Generating...')
                    : (isBn ? 'মেধাতালিকা তৈরি করুন' : 'Generate Merit List'),
                primary: true,
                onTap: _meritCycleId.isNotEmpty && !_generatingMerit
                    ? () => _generateMeritList(isBn)
                    : null,
              ),
            ],
          ),
        ),

        const SizedBox(height: 12),

        // Persisted Merit Lists
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: BrandColors.surfaceWhite,
            border: Border.all(color: BrandColors.borderLight),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                isBn ? 'প্রণীত মেধাতালিকাসমূহ' : 'Generated Merit Lists',
                style: const TextStyle(
                  fontSize: 14,
                  fontWeight: FontWeight.w800,
                  color: BrandColors.darkInk,
                ),
              ),
              const SizedBox(height: 10),
              if (_meritLists.isEmpty)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 20),
                  child: Center(
                    child: Text(
                      isBn
                          ? 'এখনও কোনো মেধাতালিকা তৈরি করা হয়নি।'
                          : 'No merit lists generated yet.',
                      style: const TextStyle(
                        fontSize: 12,
                        color: BrandColors.textMuted,
                      ),
                    ),
                  ),
                )
              else
                Column(
                  children: _meritLists.map((ml) {
                    return Container(
                      key: Key('merit_list_${ml.id}'),
                      margin: const EdgeInsets.only(bottom: 12),
                      decoration: BoxDecoration(
                        border: Border.all(color: BrandColors.borderLight),
                      ),
                      child: Column(
                        children: [
                          Container(
                            padding: const EdgeInsets.all(12),
                            decoration: const BoxDecoration(
                              color: BrandColors.surfaceBand,
                              border: Border(
                                bottom: BorderSide(
                                  color: BrandColors.borderLight,
                                ),
                              ),
                            ),
                            child: Row(
                              children: [
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        ml.listTitle,
                                        style: const TextStyle(
                                          fontSize: 13,
                                          fontWeight: FontWeight.w800,
                                          color: BrandColors.darkInk,
                                        ),
                                      ),
                                      Text(
                                        '${_fmtNum(ml.rankings.length, isBn)} ${isBn ? 'জন পরীক্ষার্থী' : 'ranked candidate(s)'}',
                                        style: const TextStyle(
                                          fontSize: 11,
                                          color: BrandColors.textMuted,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                const SizedBox(width: 8),
                                if (ml.isFrozen)
                                  Container(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 8,
                                      vertical: 5,
                                    ),
                                    decoration: BoxDecoration(
                                      color: BrandColors.dashboardGreenTint,
                                      border: Border.all(
                                        color: const Color(0xFFA7F3D0),
                                      ),
                                    ),
                                    child: Row(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        const Icon(
                                          Icons.lock_outline,
                                          size: 13,
                                          color: BrandColors.dashboardGreen,
                                        ),
                                        const SizedBox(width: 4),
                                        Text(
                                          isBn
                                              ? 'ফ্রিজড (চূড়ান্ত)'
                                              : 'Frozen (Final)',
                                          style: const TextStyle(
                                            fontSize: 10.5,
                                            fontWeight: FontWeight.w800,
                                            color: BrandColors.dashboardGreen,
                                          ),
                                        ),
                                      ],
                                    ),
                                  )
                                else
                                  _SquareBtn(
                                    key: Key('freeze_merit_${ml.id}'),
                                    label: isBn
                                        ? 'ফ্রিজ করুন'
                                        : 'Freeze Merit List',
                                    primary: true,
                                    onTap: _freezingMerit
                                        ? null
                                        : () => _confirmFreezeMerit(ml, isBn),
                                  ),
                              ],
                            ),
                          ),
                          if (ml.rankings.isEmpty)
                            Padding(
                              padding: const EdgeInsets.all(14),
                              child: Text(
                                isBn
                                    ? 'এই সেশনে কোনো পরীক্ষার্থী নেই।'
                                    : 'No ranked candidates in this cycle.',
                                style: const TextStyle(
                                  fontSize: 12,
                                  color: BrandColors.textMuted,
                                ),
                              ),
                            )
                          else
                            ...ml.rankings.map(
                              (r) => Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 12,
                                  vertical: 9,
                                ),
                                decoration: const BoxDecoration(
                                  border: Border(
                                    bottom: BorderSide(
                                      color: BrandColors.borderLight,
                                    ),
                                  ),
                                ),
                                child: Row(
                                  children: [
                                    SizedBox(
                                      width: 34,
                                      child: Text(
                                        '#${_fmtNum(r.rank, isBn)}',
                                        style: const TextStyle(
                                          fontFamily: 'monospace',
                                          fontSize: 12,
                                          fontWeight: FontWeight.w800,
                                          color: BrandColors.dashboardGreen,
                                        ),
                                      ),
                                    ),
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment:
                                            CrossAxisAlignment.start,
                                        children: [
                                          Text(
                                            r.applicantNameEn.isNotEmpty
                                                ? r.applicantNameEn
                                                : r.trackingCode,
                                            style: const TextStyle(
                                              fontSize: 12.5,
                                              fontWeight: FontWeight.w700,
                                              color: BrandColors.darkInk,
                                            ),
                                          ),
                                          Text(
                                            r.trackingCode,
                                            style: const TextStyle(
                                              fontFamily: 'monospace',
                                              fontSize: 10.5,
                                              color: BrandColors.textSubtle,
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                    Container(
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 6,
                                        vertical: 2,
                                      ),
                                      decoration: BoxDecoration(
                                        color: BrandColors.dashboardGreenTint,
                                        border: Border.all(
                                          color: const Color(0xFFA7F3D0),
                                        ),
                                      ),
                                      child: Text(
                                        _fmtNum(r.calculatedScore, isBn),
                                        style: const TextStyle(
                                          fontFamily: 'monospace',
                                          fontSize: 11,
                                          fontWeight: FontWeight.w800,
                                          color: BrandColors.dashboardGreen,
                                        ),
                                      ),
                                    ),
                                    const SizedBox(width: 6),
                                    Container(
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 6,
                                        vertical: 2,
                                      ),
                                      decoration: BoxDecoration(
                                        color: BrandColors.surfaceBand,
                                        border: Border.all(
                                          color: BrandColors.borderLight,
                                        ),
                                      ),
                                      child: Text(
                                        r.selectionStatus,
                                        style: const TextStyle(
                                          fontSize: 10,
                                          fontWeight: FontWeight.w700,
                                          color: BrandColors.darkInk,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                        ],
                      ),
                    );
                  }).toList(),
                ),
            ],
          ),
        ),
      ],
    );
  }
}

// ---------------------------------------------------------------------------
// Dialogs (each owns and disposes its own TextEditingControllers safely)
// ---------------------------------------------------------------------------

class _ViewApplicantDialog extends StatelessWidget {
  const _ViewApplicantDialog({
    required this.app,
    required this.isBn,
    required this.canManage,
    required this.loadingDocId,
    required this.onOpenDoc,
  });

  final _ApplicationItem app;
  final bool isBn;
  final bool canManage;
  final String? loadingDocId;
  final Future<void> Function(_ApplicationDoc doc) onOpenDoc;

  @override
  Widget build(BuildContext context) {
    return Dialog(
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.zero),
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    isBn ? 'আবেদনকারীর বিস্তারিত তথ্য' : 'Applicant Details',
                    style: const TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w800,
                      color: BrandColors.darkInk,
                    ),
                  ),
                ),
                _StatusBadge(status: app.status, isBn: isBn),
              ],
            ),
            const SizedBox(height: 12),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: BrandColors.surfaceBand,
                border: Border.all(color: BrandColors.borderLight),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    app.displayName(isBn),
                    style: const TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w800,
                      color: BrandColors.darkInk,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    '${isBn ? 'ট্র্যাকিং কোড:' : 'Tracking Code:'} ${app.trackingCode}',
                    style: const TextStyle(
                      fontFamily: 'monospace',
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: BrandColors.dashboardGreen,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 12),
            _DetailRow(
              label: isBn ? 'জন্ম তারিখ' : 'Date of Birth',
              value: app.dateOfBirth.isNotEmpty ? app.dateOfBirth : '—',
            ),
            _DetailRow(
              label: isBn ? 'লিঙ্গ' : 'Gender',
              value: app.gender.isNotEmpty ? app.gender : '—',
            ),
            _DetailRow(
              label: isBn ? 'জন্ম নিবন্ধন (BRN)' : 'Birth Reg (BRN)',
              value: app.birthRegNo.isNotEmpty ? app.birthRegNo : '—',
            ),
            _DetailRow(
              label: isBn ? 'রক্তের গ্রুপ' : 'Blood Group',
              value: app.bloodGroup.isNotEmpty ? app.bloodGroup : '—',
            ),
            _DetailRow(
              label: isBn ? 'অভিভাবক' : 'Guardian',
              value: '${app.displayGuardian(isBn)} (${app.guardianRelationship})',
            ),
            _DetailRow(
              label: isBn ? 'মোবাইল নম্বর' : 'Mobile Number',
              value: app.guardianPhone,
            ),
            _DetailRow(
              label: isBn ? 'পূর্বের বিদ্যালয়' : 'Previous School',
              value: app.previousSchool.isNotEmpty
                  ? '${app.previousSchool} (GPA: ${app.previousGpa ?? '—'})'
                  : '—',
            ),
            _DetailRow(
              label: isBn ? 'কোটা' : 'Quota',
              value: app.quotaApplied.isNotEmpty
                  ? app.quotaApplied
                  : (isBn ? 'সাধারণ' : 'General'),
            ),
            if (app.documents.isNotEmpty) ...[
              const SizedBox(height: 12),
              Text(
                isBn ? 'সংযুক্ত ডকুমেন্টসমূহ' : 'Uploaded Documents',
                style: const TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w800,
                  color: BrandColors.darkInk,
                ),
              ),
              const SizedBox(height: 6),
              ...app.documents.map(
                (doc) => Container(
                  margin: const EdgeInsets.only(bottom: 6),
                  padding: const EdgeInsets.symmetric(
                    horizontal: 10,
                    vertical: 8,
                  ),
                  decoration: BoxDecoration(
                    border: Border.all(color: BrandColors.borderLight),
                  ),
                  child: Row(
                    children: [
                      const Icon(
                        Icons.description_outlined,
                        size: 16,
                        color: BrandColors.dashboardGreen,
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          doc.fileName,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(fontSize: 12),
                        ),
                      ),
                      _SquareBtn(
                        label: loadingDocId == doc.id
                            ? (isBn ? 'খুলছে...' : 'Opening...')
                            : (isBn ? 'দেখুন' : 'View'),
                        borderColor: BrandColors.dashboardGreen,
                        textColor: BrandColors.dashboardGreen,
                        onTap: loadingDocId == doc.id
                            ? null
                            : () => onOpenDoc(doc),
                      ),
                    ],
                  ),
                ),
              ),
            ],
            const SizedBox(height: 14),
            Row(
              mainAxisAlignment: MainAxisAlignment.end,
              children: [
                if (canManage && app.status != 'ENROLLED') ...[
                  _SquareBtn(
                    label: isBn ? 'তথ্য সংশোধন' : 'Edit Details',
                    borderColor: const Color(0xFFFCD34D),
                    textColor: const Color(0xFF92400E),
                    onTap: () => Navigator.of(context).pop(true),
                  ),
                  const SizedBox(width: 8),
                ],
                _SquareBtn(
                  label: isBn ? 'বন্ধ করুন' : 'Close',
                  primary: true,
                  onTap: () => Navigator.of(context).pop(false),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _EditApplicantDialog extends StatefulWidget {
  const _EditApplicantDialog({
    required this.app,
    required this.isBn,
    required this.api,
  });

  final _ApplicationItem app;
  final bool isBn;
  final ApiClient api;

  @override
  State<_EditApplicantDialog> createState() => _EditApplicantDialogState();
}

class _EditApplicantDialogState extends State<_EditApplicantDialog> {
  late final TextEditingController _nameBnCtrl;
  late final TextEditingController _nameEnCtrl;
  late final TextEditingController _dobCtrl;
  late final TextEditingController _brnCtrl;
  late final TextEditingController _guardianCtrl;
  late final TextEditingController _phoneCtrl;
  late final TextEditingController _schoolCtrl;
  late final TextEditingController _gpaCtrl;
  late String _gender;
  late String _relation;
  bool _saving = false;
  String? _err;

  @override
  void initState() {
    super.initState();
    final a = widget.app;
    _nameBnCtrl = TextEditingController(text: a.applicantNameBn);
    _nameEnCtrl = TextEditingController(text: a.applicantNameEn);
    _dobCtrl = TextEditingController(text: a.dateOfBirth);
    _brnCtrl = TextEditingController(text: a.birthRegNo);
    _guardianCtrl = TextEditingController(text: a.guardianNameEn);
    _phoneCtrl = TextEditingController(
      text: a.guardianPhone.contains('*') || a.guardianPhone == '—'
          ? ''
          : a.guardianPhone,
    );
    _schoolCtrl = TextEditingController(text: a.previousSchool);
    _gpaCtrl = TextEditingController(
      text: a.previousGpa != null ? '${a.previousGpa}' : '',
    );
    _gender = const {'MALE', 'FEMALE', 'OTHER'}.contains(a.gender)
        ? a.gender
        : 'MALE';
    _relation =
        const {'FATHER', 'MOTHER', 'LEGAL_GUARDIAN', 'OTHER'}.contains(
          a.guardianRelationship,
        )
        ? a.guardianRelationship
        : 'FATHER';
  }

  @override
  void dispose() {
    _nameBnCtrl.dispose();
    _nameEnCtrl.dispose();
    _dobCtrl.dispose();
    _brnCtrl.dispose();
    _guardianCtrl.dispose();
    _phoneCtrl.dispose();
    _schoolCtrl.dispose();
    _gpaCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_nameEnCtrl.text.trim().isEmpty || _guardianCtrl.text.trim().isEmpty) {
      return;
    }
    setState(() {
      _saving = true;
      _err = null;
    });
    try {
      await widget.api.patchJson(
        '/admissions/applications/${Uri.encodeComponent(widget.app.id)}',
        data: {
          'nameBn': _nameBnCtrl.text.trim().isNotEmpty
              ? _nameBnCtrl.text.trim()
              : _nameEnCtrl.text.trim(),
          'nameEn': _nameEnCtrl.text.trim(),
          if (_dobCtrl.text.trim().isNotEmpty)
            'dateOfBirth': _dobCtrl.text.trim(),
          'gender': _gender,
          if (_brnCtrl.text.trim().isNotEmpty)
            'birthRegNo': _brnCtrl.text.trim(),
          'guardianNameEn': _guardianCtrl.text.trim(),
          'guardianNameBn': _guardianCtrl.text.trim(),
          if (_phoneCtrl.text.trim().isNotEmpty)
            'guardianPhone': _phoneCtrl.text.trim(),
          'guardianRelationship': _relation,
          if (_schoolCtrl.text.trim().isNotEmpty)
            'previousSchool': _schoolCtrl.text.trim(),
          if (double.tryParse(_gpaCtrl.text.trim()) != null)
            'previousGpa': double.parse(_gpaCtrl.text.trim()),
        },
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
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              isBn ? 'আবেদনকারীর তথ্য সংশোধন' : 'Edit Applicant Details',
              style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
            ),
            if (_err != null) ...[
              const SizedBox(height: 8),
              Text(
                _err!,
                style: const TextStyle(fontSize: 12, color: Color(0xFFBE123C)),
              ),
            ],
            const SizedBox(height: 12),
            _SquareInput(
              controller: _nameBnCtrl,
              label: isBn ? 'শিক্ষার্থীর নাম (বাংলা)' : 'Student Name (Bangla)',
            ),
            const SizedBox(height: 8),
            _SquareInput(
              controller: _nameEnCtrl,
              label: isBn
                  ? 'শিক্ষার্থীর নাম (ইংরেজি)'
                  : 'Student Name (English)',
            ),
            const SizedBox(height: 8),
            _SquareInput(
              controller: _dobCtrl,
              label: isBn ? 'জন্ম তারিখ (YYYY-MM-DD)' : 'Date of Birth (YYYY-MM-DD)',
            ),
            const SizedBox(height: 8),
            DropdownButtonFormField<String>(
              initialValue: _gender,
              isDense: true,
              isExpanded: true,
              decoration: InputDecoration(
                labelText: isBn ? 'লিঙ্গ' : 'Gender',
                border: const OutlineInputBorder(
                  borderRadius: BorderRadius.zero,
                ),
              ),
              items: [
                DropdownMenuItem(value: 'MALE', child: Text(isBn ? 'ছাত্র' : 'Male')),
                DropdownMenuItem(value: 'FEMALE', child: Text(isBn ? 'ছাত্রী' : 'Female')),
                DropdownMenuItem(value: 'OTHER', child: Text(isBn ? 'অন্যান্য' : 'Other')),
              ],
              onChanged: (v) {
                if (v != null) setState(() => _gender = v);
              },
            ),
            const SizedBox(height: 8),
            _SquareInput(
              controller: _brnCtrl,
              label: isBn ? 'জন্ম নিবন্ধন নম্বর' : 'Birth Registration No',
            ),
            const SizedBox(height: 8),
            _SquareInput(
              controller: _guardianCtrl,
              label: isBn ? 'অভিভাবকের নাম' : 'Guardian Name',
            ),
            const SizedBox(height: 8),
            _SquareInput(
              controller: _phoneCtrl,
              label: isBn ? 'অভিভাবকের মোবাইল' : 'Guardian Mobile',
            ),
            const SizedBox(height: 8),
            DropdownButtonFormField<String>(
              initialValue: _relation,
              isDense: true,
              isExpanded: true,
              decoration: InputDecoration(
                labelText: isBn ? 'সম্পর্ক' : 'Relationship',
                border: const OutlineInputBorder(
                  borderRadius: BorderRadius.zero,
                ),
              ),
              items: [
                DropdownMenuItem(value: 'FATHER', child: Text(isBn ? 'পিতা' : 'Father')),
                DropdownMenuItem(value: 'MOTHER', child: Text(isBn ? 'মাতা' : 'Mother')),
                DropdownMenuItem(
                  value: 'LEGAL_GUARDIAN',
                  child: Text(isBn ? 'আইনগত অভিভাবক' : 'Legal Guardian'),
                ),
                DropdownMenuItem(value: 'OTHER', child: Text(isBn ? 'অন্যান্য' : 'Other')),
              ],
              onChanged: (v) {
                if (v != null) setState(() => _relation = v);
              },
            ),
            const SizedBox(height: 8),
            _SquareInput(
              controller: _schoolCtrl,
              label: isBn ? 'পূর্ববর্তী বিদ্যালয়' : 'Previous School',
            ),
            const SizedBox(height: 8),
            _SquareInput(
              controller: _gpaCtrl,
              label: isBn ? 'পূর্ববর্তী জিপিএ' : 'Previous Exam GPA',
              keyboardType: const TextInputType.numberWithOptions(
                decimal: true,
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
                  label: _saving
                      ? (isBn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...')
                      : (isBn ? 'সংরক্ষণ করুন' : 'Save Changes'),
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

class _TestMarksDialog extends StatefulWidget {
  const _TestMarksDialog({
    required this.app,
    required this.isBn,
    required this.api,
  });

  final _ApplicationItem app;
  final bool isBn;
  final ApiClient api;

  @override
  State<_TestMarksDialog> createState() => _TestMarksDialogState();
}

class _TestMarksDialogState extends State<_TestMarksDialog> {
  late final TextEditingController _marksCtrl;
  bool _saving = false;
  String? _err;

  @override
  void initState() {
    super.initState();
    _marksCtrl = TextEditingController(
      text: widget.app.testScore > 0 ? '${widget.app.testScore}' : '',
    );
  }

  @override
  void dispose() {
    _marksCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final marks = double.tryParse(_marksCtrl.text.trim());
    if (marks == null || marks < 0 || marks > 100) {
      setState(() {
        _err = widget.isBn
            ? '০ থেকে ১০০-এর মধ্যে বৈধ নম্বর দিন।'
            : 'Enter a valid score between 0 and 100.';
      });
      return;
    }
    setState(() {
      _saving = true;
      _err = null;
    });
    try {
      await widget.api.postJson(
        '/admissions/applications/${Uri.encodeComponent(widget.app.id)}/test-marks',
        data: {'testMarks': marks},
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
              isBn ? 'ভর্তি পরীক্ষার নম্বর প্রদান' : 'Enter Admission Test Marks',
              style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 6),
            Text(
              '${widget.app.displayName(isBn)} (${widget.app.displayClass(isBn)})',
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
            const SizedBox(height: 12),
            _SquareInput(
              key: const Key('test_marks_input'),
              controller: _marksCtrl,
              label: isBn
                  ? 'প্রাপ্ত নম্বর (১০০-এর মধ্যে)'
                  : 'Obtained Marks (out of 100)',
              keyboardType: const TextInputType.numberWithOptions(
                decimal: true,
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
                  key: const Key('save_marks_btn'),
                  label: _saving
                      ? (isBn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...')
                      : (isBn ? 'সংরক্ষণ করুন' : 'Save Marks'),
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

class _EnrollApplicantDialog extends StatefulWidget {
  const _EnrollApplicantDialog({
    required this.app,
    required this.isBn,
    required this.sections,
    required this.allowDirectEnroll,
    required this.api,
  });

  final _ApplicationItem app;
  final bool isBn;
  final List<_SectionOption> sections;
  final bool allowDirectEnroll;
  final ApiClient api;

  @override
  State<_EnrollApplicantDialog> createState() => _EnrollApplicantDialogState();
}

class _EnrollApplicantDialogState extends State<_EnrollApplicantDialog> {
  late String _sectionId;
  late final TextEditingController _rollCtrl;
  bool _saving = false;
  String? _err;

  @override
  void initState() {
    super.initState();
    _sectionId = widget.sections.isNotEmpty ? widget.sections.first.id : '';
    _rollCtrl = TextEditingController(text: '1');
  }

  @override
  void dispose() {
    _rollCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_sectionId.isEmpty) return;
    setState(() {
      _saving = true;
      _err = null;
    });
    try {
      await widget.api.postJson(
        '/admissions/applications/${Uri.encodeComponent(widget.app.id)}/enroll',
        data: {
          'sectionId': _sectionId,
          'rollNumber': _rollCtrl.text.trim().isNotEmpty
              ? _rollCtrl.text.trim()
              : '1',
          if (widget.allowDirectEnroll) 'allowDirectEnroll': true,
        },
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
              isBn ? 'চূড়ান্ত ভর্তি ও রোল বরাদ্দ' : 'Enroll Student & Assign Roll',
              style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 6),
            Text(
              '${widget.app.displayName(isBn)} (${widget.app.displayClass(isBn)})',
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
            const SizedBox(height: 12),
            if (widget.sections.isEmpty)
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: const Color(0xFFFFFBEB),
                  border: Border.all(color: const Color(0xFFFDE68A)),
                ),
                child: Text(
                  isBn
                      ? 'ডাটাবেসে কোনো সেকশন পাওয়া যায়নি। আগে একাডেমিক সেটআপ থেকে সেকশন তৈরি করুন।'
                      : 'No sections found in database. Create a section in Academic Setup first.',
                  style: const TextStyle(
                    fontSize: 12,
                    color: Color(0xFF92400E),
                  ),
                ),
              )
            else
              DropdownButtonFormField<String>(
                initialValue: _sectionId,
                isDense: true,
                isExpanded: true,
                decoration: InputDecoration(
                  labelText: isBn ? 'সেকশন নির্বাচন করুন' : 'Select Section',
                  border: const OutlineInputBorder(
                    borderRadius: BorderRadius.zero,
                  ),
                ),
                items: widget.sections
                    .map(
                      (s) => DropdownMenuItem(value: s.id, child: Text(s.name)),
                    )
                    .toList(),
                onChanged: (v) {
                  if (v != null) setState(() => _sectionId = v);
                },
              ),
            const SizedBox(height: 10),
            _SquareInput(
              key: const Key('enroll_roll_input'),
              controller: _rollCtrl,
              label: isBn ? 'শ্রেণি রোল নম্বর' : 'Class Roll Number',
              keyboardType: TextInputType.number,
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
                  key: const Key('confirm_enroll_btn'),
                  label: _saving
                      ? (isBn ? 'ভর্তি হচ্ছে...' : 'Enrolling...')
                      : (isBn ? 'ভর্তি সম্পন্ন করুন' : 'Complete Enrollment'),
                  primary: true,
                  onTap: _saving || widget.sections.isEmpty ? null : _submit,
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _RejectApplicantDialog extends StatefulWidget {
  const _RejectApplicantDialog({required this.app, required this.isBn});

  final _ApplicationItem app;
  final bool isBn;

  @override
  State<_RejectApplicantDialog> createState() => _RejectApplicantDialogState();
}

class _RejectApplicantDialogState extends State<_RejectApplicantDialog> {
  final TextEditingController _reasonCtrl = TextEditingController();

  @override
  void dispose() {
    _reasonCtrl.dispose();
    super.dispose();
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
              isBn ? 'আবেদন বাতিল করুন' : 'Reject Application',
              style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 10),
            _SquareInput(
              controller: _reasonCtrl,
              label: isBn ? 'বাতিলের কারণ' : 'Reason for Rejection',
            ),
            const SizedBox(height: 14),
            Row(
              mainAxisAlignment: MainAxisAlignment.end,
              children: [
                _SquareBtn(
                  label: isBn ? 'বাতিল' : 'Cancel',
                  onTap: () => Navigator.of(context).pop(null),
                ),
                const SizedBox(width: 8),
                _SquareBtn(
                  label: isBn ? 'আবেদন বাতিল করুন' : 'Confirm Reject',
                  borderColor: const Color(0xFFBE123C),
                  textColor: const Color(0xFFBE123C),
                  onTap: () =>
                      Navigator.of(context).pop(_reasonCtrl.text.trim()),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _CycleFormDialog extends StatefulWidget {
  const _CycleFormDialog({
    required this.editing,
    required this.isBn,
    required this.years,
    required this.levels,
    required this.api,
  });

  final _CycleItem? editing;
  final bool isBn;
  final List<_YearOption> years;
  final List<_LevelOption> levels;
  final ApiClient api;

  @override
  State<_CycleFormDialog> createState() => _CycleFormDialogState();
}

class _CycleFormDialogState extends State<_CycleFormDialog> {
  late final TextEditingController _nameCtrl;
  late final TextEditingController _openCtrl;
  late final TextEditingController _closeCtrl;
  late final TextEditingController _seatsCtrl;
  late final TextEditingController _feeCtrl;
  late String _yearId;
  late String _singleLevelId;
  late Set<String> _selectedLevelIds;
  late String _status;
  bool _saving = false;
  String? _err;

  @override
  void initState() {
    super.initState();
    final e = widget.editing;
    final now = DateTime.now();
    final todayIso =
        '${now.year}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}';
    final nextMonth = now.add(const Duration(days: 30));
    final closeIso =
        '${nextMonth.year}-${nextMonth.month.toString().padLeft(2, '0')}-${nextMonth.day.toString().padLeft(2, '0')}';

    _nameCtrl = TextEditingController(
      text: e != null
          ? e.displayName(widget.isBn)
          : (widget.isBn
                ? 'ভর্তি সার্কুলার ${now.year}'
                : 'Admission Circular ${now.year}'),
    );
    _openCtrl = TextEditingController(
      text: e != null && e.openDate.isNotEmpty ? e.openDate : todayIso,
    );
    _closeCtrl = TextEditingController(
      text: e != null && e.closeDate.isNotEmpty ? e.closeDate : closeIso,
    );
    _seatsCtrl = TextEditingController(text: '${e?.seatCount ?? 60}');
    _feeCtrl = TextEditingController(text: '${e?.applicationFee ?? 500}');
    _yearId = e != null && e.academicYearId.isNotEmpty
        ? e.academicYearId
        : (widget.years.isNotEmpty ? widget.years.first.id : '');
    _singleLevelId = e != null && e.levelId.isNotEmpty
        ? e.levelId
        : (widget.levels.isNotEmpty ? widget.levels.first.id : '');
    _selectedLevelIds = e != null
        ? {if (_singleLevelId.isNotEmpty) _singleLevelId}
        : widget.levels.map((l) => l.id).toSet();
    _status = e?.status ?? 'OPEN';
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _openCtrl.dispose();
    _closeCtrl.dispose();
    _seatsCtrl.dispose();
    _feeCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_yearId.isEmpty) {
      setState(() {
        _err = widget.isBn
            ? 'অনুগ্রহ করে শিক্ষাবর্ষ নির্বাচন করুন।'
            : 'Please select an academic year.';
      });
      return;
    }
    if (widget.editing != null && _singleLevelId.isEmpty) {
      setState(() {
        _err = widget.isBn
            ? 'অনুগ্রহ করে শ্রেণি নির্বাচন করুন।'
            : 'Please select a class.';
      });
      return;
    }
    if (widget.editing == null && _selectedLevelIds.isEmpty) {
      setState(() {
        _err = widget.isBn
            ? 'অনুগ্রহ করে অন্তত একটি শ্রেণি নির্বাচন করুন।'
            : 'Please select at least one class.';
      });
      return;
    }

    setState(() {
      _saving = true;
      _err = null;
    });
    try {
      final openIso = DateTime.parse(_openCtrl.text.trim()).toIso8601String();
      final closeIso = DateTime.parse(_closeCtrl.text.trim()).toIso8601String();
      final seats = int.tryParse(_seatsCtrl.text.trim()) ?? 60;
      final fee = int.tryParse(_feeCtrl.text.trim()) ?? 0;

      if (widget.editing != null) {
        await widget.api.putJson(
          '/admissions/cycles/${Uri.encodeComponent(widget.editing!.id)}',
          data: {
            'name': _nameCtrl.text.trim(),
            'academicYearId': _yearId,
            'levelId': _singleLevelId,
            'openDate': openIso,
            'closeDate': closeIso,
            'seatCount': seats,
            'applicationFee': fee,
            'status': _status,
          },
        );
      } else {
        await Future.wait(
          _selectedLevelIds.map((lvlId) {
            final lvl = widget.levels.where((l) => l.id == lvlId).firstOrNull;
            final cycleName = _selectedLevelIds.length == 1
                ? _nameCtrl.text.trim()
                : '${_nameCtrl.text.trim()} - ${lvl?.displayName(widget.isBn) ?? ''}';
            return widget.api.postJson(
              '/admissions/cycles',
              data: {
                'name': cycleName,
                'academicYearId': _yearId,
                'levelId': lvlId,
                'openDate': openIso,
                'closeDate': closeIso,
                'seatCount': seats,
                'applicationFee': fee,
                'status': _status,
              },
            );
          }),
        );
      }
      if (mounted) Navigator.of(context).pop(true);
    } on ApiException catch (e) {
      if (mounted) setState(() => _err = e.message);
    } catch (_) {
      if (mounted) {
        setState(() {
          _err = widget.isBn
              ? 'তারিখ YYYY-MM-DD ফরম্যাটে দিন।'
              : 'Please enter valid YYYY-MM-DD dates.';
        });
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isBn = widget.isBn;
    final editing = widget.editing != null;
    return Dialog(
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.zero),
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              editing
                  ? (isBn ? 'ভর্তি সার্কুলার সম্পাদনা' : 'Edit Admission Cycle')
                  : (isBn
                        ? 'নতুন ভর্তি সার্কুলার তৈরি'
                        : 'Create Admission Cycle'),
              style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
            ),
            if (_err != null) ...[
              const SizedBox(height: 8),
              Text(
                _err!,
                style: const TextStyle(fontSize: 12, color: Color(0xFFBE123C)),
              ),
            ],
            const SizedBox(height: 12),
            _SquareInput(
              controller: _nameCtrl,
              label: isBn ? 'সার্কুলার / সেশনের নাম *' : 'Circular / Cycle Name *',
            ),
            const SizedBox(height: 8),
            DropdownButtonFormField<String>(
              initialValue: widget.years.any((y) => y.id == _yearId)
                  ? _yearId
                  : null,
              isDense: true,
              isExpanded: true,
              decoration: InputDecoration(
                labelText: isBn ? 'শিক্ষাবর্ষ *' : 'Academic Year *',
                border: const OutlineInputBorder(
                  borderRadius: BorderRadius.zero,
                ),
              ),
              items: widget.years
                  .map((y) => DropdownMenuItem(value: y.id, child: Text(y.name)))
                  .toList(),
              onChanged: (v) {
                if (v != null) setState(() => _yearId = v);
              },
            ),
            const SizedBox(height: 8),
            if (editing)
              DropdownButtonFormField<String>(
                initialValue: widget.levels.any((l) => l.id == _singleLevelId)
                    ? _singleLevelId
                    : null,
                isDense: true,
                isExpanded: true,
                decoration: InputDecoration(
                  labelText: isBn ? 'শ্রেণি *' : 'Class / Level *',
                  border: const OutlineInputBorder(
                    borderRadius: BorderRadius.zero,
                  ),
                ),
                items: widget.levels
                    .map(
                      (l) => DropdownMenuItem(
                        value: l.id,
                        child: Text(l.displayName(isBn)),
                      ),
                    )
                    .toList(),
                onChanged: (v) {
                  if (v != null) setState(() => _singleLevelId = v);
                },
              )
            else ...[
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    isBn ? 'শ্রেণি নির্বাচন করুন *' : 'Select Classes *',
                    style: const TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  Row(
                    children: [
                      TextButton(
                        onPressed: () => setState(
                          () => _selectedLevelIds = widget.levels
                              .map((l) => l.id)
                              .toSet(),
                        ),
                        child: Text(isBn ? 'সবগুলো' : 'Select All'),
                      ),
                      TextButton(
                        onPressed: () =>
                            setState(() => _selectedLevelIds.clear()),
                        child: Text(isBn ? 'মুছুন' : 'Clear'),
                      ),
                    ],
                  ),
                ],
              ),
              Container(
                constraints: const BoxConstraints(maxHeight: 160),
                decoration: BoxDecoration(
                  color: BrandColors.surfaceBand,
                  border: Border.all(color: BrandColors.borderLight),
                ),
                child: ListView(
                  shrinkWrap: true,
                  children: widget.levels.map((l) {
                    final checked = _selectedLevelIds.contains(l.id);
                    return CheckboxListTile(
                      dense: true,
                      activeColor: BrandColors.dashboardGreen,
                      title: Text(
                        l.displayName(isBn),
                        style: const TextStyle(fontSize: 12.5),
                      ),
                      value: checked,
                      onChanged: (v) {
                        setState(() {
                          if (v == true) {
                            _selectedLevelIds.add(l.id);
                          } else {
                            _selectedLevelIds.remove(l.id);
                          }
                        });
                      },
                    );
                  }).toList(),
                ),
              ),
            ],
            const SizedBox(height: 8),
            Row(
              children: [
                Expanded(
                  child: _SquareInput(
                    controller: _openCtrl,
                    label: isBn ? 'শুরুর তারিখ *' : 'Open Date *',
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: _SquareInput(
                    controller: _closeCtrl,
                    label: isBn ? 'শেষ তারিখ *' : 'Close Date *',
                  ),
                ),
              ],
            ),
            const SizedBox(height: 8),
            Row(
              children: [
                Expanded(
                  child: _SquareInput(
                    controller: _seatsCtrl,
                    label: isBn ? 'মোট আসন *' : 'Total Seats *',
                    keyboardType: TextInputType.number,
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: _SquareInput(
                    controller: _feeCtrl,
                    label: isBn ? 'আবেদন ফি (টাকা) *' : 'Fee (BDT) *',
                    keyboardType: TextInputType.number,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 8),
            DropdownButtonFormField<String>(
              initialValue: _status,
              isDense: true,
              isExpanded: true,
              decoration: InputDecoration(
                labelText: isBn ? 'সার্কুলার স্ট্যাটাস *' : 'Circular Status *',
                border: const OutlineInputBorder(
                  borderRadius: BorderRadius.zero,
                ),
              ),
              items: [
                DropdownMenuItem(value: 'OPEN', child: Text(isBn ? 'চলমান' : 'Open')),
                DropdownMenuItem(value: 'DRAFT', child: Text(isBn ? 'খসড়া' : 'Draft')),
                DropdownMenuItem(value: 'CLOSED', child: Text(isBn ? 'বন্ধ' : 'Closed')),
                DropdownMenuItem(
                  value: 'ARCHIVED',
                  child: Text(isBn ? 'সংরক্ষিত' : 'Archived'),
                ),
              ],
              onChanged: (v) {
                if (v != null) setState(() => _status = v);
              },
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
                  label: _saving
                      ? (isBn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...')
                      : (isBn ? 'সংরক্ষণ করুন' : 'Save Cycle'),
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

// ---------------------------------------------------------------------------
// 4-Corner Shared UI Helpers
// ---------------------------------------------------------------------------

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

class _SquareInput extends StatelessWidget {
  const _SquareInput({
    super.key,
    required this.controller,
    required this.label,
    this.keyboardType,
  });

  final TextEditingController controller;
  final String label;
  final TextInputType? keyboardType;

  @override
  Widget build(BuildContext context) {
    return TextField(
      controller: controller,
      keyboardType: keyboardType,
      decoration: InputDecoration(
        isDense: true,
        labelText: label,
        border: const OutlineInputBorder(borderRadius: BorderRadius.zero),
        contentPadding: const EdgeInsets.symmetric(
          horizontal: 10,
          vertical: 10,
        ),
      ),
    );
  }
}

class _WorkflowToggleTile extends StatelessWidget {
  const _WorkflowToggleTile({
    required this.title,
    required this.subtitle,
    required this.value,
    required this.enabled,
    required this.onChanged,
  });

  final String title;
  final String subtitle;
  final bool value;
  final bool enabled;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: BrandColors.surfaceWhite,
        border: Border.all(color: BrandColors.borderLight),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 22,
            height: 22,
            child: Checkbox(
              value: value,
              activeColor: BrandColors.dashboardGreen,
              shape: const RoundedRectangleBorder(
                borderRadius: BorderRadius.zero,
              ),
              onChanged: enabled ? (v) => onChanged(v ?? false) : null,
            ),
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color: BrandColors.darkInk,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  subtitle,
                  style: const TextStyle(
                    fontSize: 11,
                    color: BrandColors.textMuted,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _StatusBadge extends StatelessWidget {
  const _StatusBadge({required this.status, required this.isBn});

  final String status;
  final bool isBn;

  @override
  Widget build(BuildContext context) {
    Color bg = BrandColors.surfaceBand;
    Color fg = BrandColors.darkInk;
    Color bd = BrandColors.borderLight;
    String text = status;

    switch (status) {
      case 'SUBMITTED':
        text = isBn ? 'দাখিলকৃত' : 'Submitted';
      case 'UNDER_REVIEW':
        bg = const Color(0xFFFFFBEB);
        fg = const Color(0xFF92400E);
        bd = const Color(0xFFFDE68A);
        text = isBn ? 'যাচাইাধীন' : 'Under Review';
      case 'TEST_SCHEDULED':
        bg = const Color(0xFFF0F9FF);
        fg = const Color(0xFF075985);
        bd = const Color(0xFFBAE6FD);
        text = isBn ? 'পরীক্ষা নির্ধারিত' : 'Test Scheduled';
      case 'TEST_RESULT_ENTERED':
        text = isBn ? 'নম্বর সংরক্ষিত' : 'Marks Entered';
      case 'SHORTLISTED':
        bg = BrandColors.dashboardGreenTint;
        fg = BrandColors.dashboardGreen;
        bd = const Color(0xFFA7F3D0);
        text = isBn ? 'বাছাইকৃত' : 'Shortlisted';
      case 'SELECTED':
      case 'ACCEPTED':
        bg = BrandColors.dashboardGreenTint;
        fg = BrandColors.dashboardGreen;
        bd = const Color(0xFF6EE7B7);
        text = isBn ? 'মেধাতালিকায় নির্বাচিত' : 'Selected on Merit';
      case 'WAITLISTED':
        bg = const Color(0xFFFFF7ED);
        fg = const Color(0xFF9A3412);
        bd = const Color(0xFFFED7AA);
        text = isBn ? 'অপেক্ষমাণ' : 'Waitlisted';
      case 'ENROLLED':
        bg = BrandColors.dashboardGreen;
        fg = Colors.white;
        bd = BrandColors.dashboardGreen;
        text = isBn ? 'ভর্তিকৃত' : 'Enrolled';
      case 'REJECTED':
        bg = const Color(0xFFFFF1F2);
        fg = const Color(0xFFBE123C);
        bd = const Color(0xFFFECDD3);
        text = isBn ? 'বাতিল' : 'Rejected';
      case 'WITHDRAWN':
        text = isBn ? 'প্রত্যাহারকৃত' : 'Withdrawn';
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
      decoration: BoxDecoration(
        color: bg,
        border: Border.all(color: bd),
      ),
      child: Text(
        text,
        style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w700, color: fg),
      ),
    );
  }
}

class _CycleStatusBadge extends StatelessWidget {
  const _CycleStatusBadge({required this.status, required this.isBn});

  final String status;
  final bool isBn;

  @override
  Widget build(BuildContext context) {
    Color bg = BrandColors.surfaceBand;
    Color fg = BrandColors.darkInk;
    Color bd = BrandColors.borderLight;
    String label = status;

    switch (status) {
      case 'OPEN':
        bg = BrandColors.dashboardGreenTint;
        fg = BrandColors.dashboardGreen;
        bd = const Color(0xFFA7F3D0);
        label = isBn ? 'চলমান' : 'Open';
      case 'DRAFT':
        label = isBn ? 'খসড়া' : 'Draft';
      case 'CLOSED':
        bg = const Color(0xFFFFF1F2);
        fg = const Color(0xFFBE123C);
        bd = const Color(0xFFFECDD3);
        label = isBn ? 'বন্ধ' : 'Closed';
      case 'ARCHIVED':
        bg = const Color(0xFFFFFBEB);
        fg = const Color(0xFF92400E);
        bd = const Color(0xFFFDE68A);
        label = isBn ? 'সংরক্ষিত' : 'Archived';
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
      decoration: BoxDecoration(
        color: bg,
        border: Border.all(color: bd),
      ),
      child: Text(
        label,
        style: TextStyle(
          fontSize: 10.5,
          fontWeight: FontWeight.w700,
          color: fg,
        ),
      ),
    );
  }
}

class _MiniStat extends StatelessWidget {
  const _MiniStat({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: const TextStyle(fontSize: 10.5, color: BrandColors.textSubtle),
        ),
        const SizedBox(height: 2),
        Text(
          value,
          style: const TextStyle(
            fontSize: 12,
            fontWeight: FontWeight.w700,
            color: BrandColors.darkInk,
          ),
        ),
      ],
    );
  }
}

class _DetailRow extends StatelessWidget {
  const _DetailRow({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 6),
      decoration: const BoxDecoration(
        border: Border(bottom: BorderSide(color: BrandColors.borderLight)),
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(
            label,
            style: const TextStyle(fontSize: 12, color: BrandColors.textMuted),
          ),
          const SizedBox(width: 8),
          Flexible(
            child: Text(
              value,
              textAlign: TextAlign.right,
              style: const TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w700,
                color: BrandColors.darkInk,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _BannerAlert extends StatelessWidget {
  const _BannerAlert({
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

class _PermissionDeniedCard extends StatelessWidget {
  const _PermissionDeniedCard({super.key, required this.message});

  final String message;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: BrandColors.surfaceWhite,
        border: Border.all(color: BrandColors.borderLight),
      ),
      child: Text(
        message,
        style: const TextStyle(fontSize: 13, color: BrandColors.textMuted),
      ),
    );
  }
}
