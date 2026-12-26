import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../core/config/app_config.dart';
import '../../core/l10n/app_strings.dart';
import '../../core/network/api_client.dart';
import '../../core/network/api_exception.dart';
import '../../core/theme/brand_theme.dart';
import '../../core/utils/money_formatter.dart';
import '../auth/auth_state.dart';

enum _ReportsTab { builder, saved, queue, dashboards }

class _DatasetField {
  const _DatasetField({
    required this.id,
    required this.labelBn,
    required this.labelEn,
    this.sensitivity = 'PUBLIC',
    this.filterable = true,
  });

  final String id;
  final String labelBn;
  final String labelEn;
  final String sensitivity;
  final bool filterable;

  bool get isRestricted =>
      sensitivity == 'SENSITIVE' || sensitivity == 'RESTRICTED';
}

class _DatasetSpec {
  const _DatasetSpec({
    required this.datasetId,
    required this.nameBn,
    required this.nameEn,
    required this.descBn,
    required this.descEn,
    required this.category,
    required this.defaultFields,
    required this.fields,
  });

  final String datasetId;
  final String nameBn;
  final String nameEn;
  final String descBn;
  final String descEn;
  final String category;
  final List<String> defaultFields;
  final List<_DatasetField> fields;
}

const List<_DatasetSpec> _kBuiltinDatasets = [
  _DatasetSpec(
    datasetId: 'students_enrollment',
    nameBn: 'শিক্ষার্থী ভর্তি ও পরিসংখ্যান',
    nameEn: 'Student Enrollment Statistics',
    descBn: 'শিক্ষার্থীদের প্রোফাইল, লিঙ্গভিত্তিক ও শ্রেণিভিত্তিক তথ্য',
    descEn: 'Student profiles, gender breakdown, and enrollment details',
    category: 'Academic',
    defaultFields: ['studentCode', 'nameBn', 'nameEn', 'gender', 'rollNo', 'status'],
    fields: [
      _DatasetField(id: 'studentCode', labelBn: 'শিক্ষার্থী কোড', labelEn: 'Student Code', sensitivity: 'INTERNAL'),
      _DatasetField(id: 'nameBn', labelBn: 'নাম (বাংলা)', labelEn: 'Name (Bangla)'),
      _DatasetField(id: 'nameEn', labelBn: 'নাম (ইংরেজি)', labelEn: 'Name (English)'),
      _DatasetField(id: 'gender', labelBn: 'লিঙ্গ', labelEn: 'Gender'),
      _DatasetField(id: 'rollNo', labelBn: 'রোল নম্বর', labelEn: 'Roll Number'),
      _DatasetField(id: 'status', labelBn: 'অবস্থা', labelEn: 'Status', sensitivity: 'INTERNAL'),
      _DatasetField(id: 'phone', labelBn: 'মোবাইল (সুরক্ষিত)', labelEn: 'Phone Number', sensitivity: 'SENSITIVE', filterable: false),
      _DatasetField(id: 'nidEncrypted', labelBn: 'এনআইডি / জন্ম নিবন্ধন', labelEn: 'NID / Birth Reg', sensitivity: 'RESTRICTED', filterable: false),
    ],
  ),
  _DatasetSpec(
    datasetId: 'attendance_summary',
    nameBn: 'উপস্থিতির সারসংক্ষেপ',
    nameEn: 'Attendance Summary',
    descBn: 'দৈনিক শিক্ষার্থী উপস্থিতি ও অনুপস্থিতি হার',
    descEn: 'Daily student attendance and absence rates',
    category: 'Attendance',
    defaultFields: ['date', 'studentId', 'status', 'branchId'],
    fields: [
      _DatasetField(id: 'date', labelBn: 'তারিখ', labelEn: 'Date'),
      _DatasetField(id: 'studentId', labelBn: 'শিক্ষার্থী আইডি', labelEn: 'Student ID', sensitivity: 'INTERNAL'),
      _DatasetField(id: 'status', labelBn: 'অবস্থা', labelEn: 'Status'),
      _DatasetField(id: 'branchId', labelBn: 'শাখা আইডি', labelEn: 'Branch ID', sensitivity: 'INTERNAL'),
    ],
  ),
  _DatasetSpec(
    datasetId: 'fee_collection_aging',
    nameBn: 'ফি আদায় ও বকেয়া বিশ্লেষণ',
    nameEn: 'Fee Collection & Aging',
    descBn: 'ইনভয়েস, আদায়কৃত অর্থ ও বকেয়ার মেয়াদ',
    descEn: 'Invoices, collected fees, and outstanding dues aging',
    category: 'Finance',
    defaultFields: ['invoiceNumber', 'studentId', 'totalAmountPoisha', 'paidAmountPoisha', 'dueAmountPoisha', 'status'],
    fields: [
      _DatasetField(id: 'invoiceNumber', labelBn: 'ইনভয়েস নম্বর', labelEn: 'Invoice Number', sensitivity: 'INTERNAL'),
      _DatasetField(id: 'studentId', labelBn: 'শিক্ষার্থী আইডি', labelEn: 'Student ID', sensitivity: 'INTERNAL'),
      _DatasetField(id: 'totalAmountPoisha', labelBn: 'মোট ফি', labelEn: 'Total Amount', sensitivity: 'INTERNAL'),
      _DatasetField(id: 'paidAmountPoisha', labelBn: 'আদায়কৃত ফি', labelEn: 'Paid Amount', sensitivity: 'INTERNAL'),
      _DatasetField(id: 'dueAmountPoisha', labelBn: 'বকেয়া ফি', labelEn: 'Due Amount', sensitivity: 'INTERNAL'),
      _DatasetField(id: 'status', labelBn: 'স্ট্যাটাস', labelEn: 'Status', sensitivity: 'INTERNAL'),
    ],
  ),
  _DatasetSpec(
    datasetId: 'exam_results_analysis',
    nameBn: 'পরীক্ষার ফলাফল বিশ্লেষণ',
    nameEn: 'Exam Results Analysis',
    descBn: 'প্রাপ্ত নম্বর, জিপিএ ও পাশের হার',
    descEn: 'Obtained marks, GPA distribution, and pass rates',
    category: 'Exams',
    defaultFields: ['examId', 'studentId', 'obtainedMarks', 'gpa', 'letterGrade', 'isPass'],
    fields: [
      _DatasetField(id: 'examId', labelBn: 'পরীক্ষা আইডি', labelEn: 'Exam ID', sensitivity: 'INTERNAL'),
      _DatasetField(id: 'studentId', labelBn: 'শিক্ষার্থী আইডি', labelEn: 'Student ID', sensitivity: 'INTERNAL'),
      _DatasetField(id: 'obtainedMarks', labelBn: 'প্রাপ্ত নম্বর', labelEn: 'Marks'),
      _DatasetField(id: 'gpa', labelBn: 'জিপিএ', labelEn: 'GPA'),
      _DatasetField(id: 'letterGrade', labelBn: 'গ্রেড', labelEn: 'Grade'),
      _DatasetField(id: 'isPass', labelBn: 'উত্তীর্ণ', labelEn: 'Pass Status'),
    ],
  ),
  _DatasetSpec(
    datasetId: 'teacher_workload',
    nameBn: 'শিক্ষকদের কর্মভার',
    nameEn: 'Teacher Workload',
    descBn: 'শিক্ষকদের পদবি ও বর্তমান অবস্থা',
    descEn: 'Teacher designations and current status',
    category: 'HR',
    defaultFields: ['nameBn', 'nameEn', 'designation', 'status'],
    fields: [
      _DatasetField(id: 'nameBn', labelBn: 'নাম (বাংলা)', labelEn: 'Name (Bangla)'),
      _DatasetField(id: 'nameEn', labelBn: 'নাম (ইংরেজি)', labelEn: 'Name (English)'),
      _DatasetField(id: 'designation', labelBn: 'পদবি', labelEn: 'Designation'),
      _DatasetField(id: 'status', labelBn: 'অবস্থা', labelEn: 'Status', sensitivity: 'INTERNAL'),
      _DatasetField(id: 'salaryAmountPoisha', labelBn: 'বেতন (গোপনীয়)', labelEn: 'Salary', sensitivity: 'SENSITIVE', filterable: false),
    ],
  ),
];

/// Mirrors `http://demo.localhost:3000/dashboard/reports` (`ReportsPage`)
/// in strict 4-corner (`BorderRadius.zero`) PeopleDesk green (`#2E7D32`) style:
/// - Tab 1: Report Builder (Dataset cards, Column picker with sensitive lock, Filters,
///   Live Preview table, Export CSV/Excel/PDF, Save Report, Schedule)
/// - Tab 2: Saved Reports & Scheduled Reports
/// - Tab 3: Exports Queue (Download & Delete)
/// - Tab 4: Analytics (Principal / Accountant / Teacher / Owner live DB metrics)
class ReportsScreen extends ConsumerStatefulWidget {
  const ReportsScreen({super.key});

  @override
  ConsumerState<ReportsScreen> createState() => _ReportsScreenState();
}

class _ReportsScreenState extends ConsumerState<ReportsScreen> {
  _ReportsTab _activeTab = _ReportsTab.builder;

  // Builder state
  List<_DatasetSpec> _datasets = _kBuiltinDatasets;
  String _selectedDatasetId = 'students_enrollment';
  List<String> _selectedFields = List<String>.from(
    _kBuiltinDatasets.first.defaultFields,
  );
  bool _includeSensitive = false;

  final List<({String field, String operator, String value})> _filters = [];
  String _newFilterField = 'gender';
  String _newFilterOp = 'eq';
  final _filterValCtrl = TextEditingController();

  bool _previewLoading = false;
  String? _previewError;
  List<Map<String, dynamic>> _previewRows = const [];

  String? _noticeMsg;
  bool _noticeIsError = false;

  // Saved / Schedules / Exports
  List<Map<String, dynamic>> _savedReports = const [];
  List<Map<String, dynamic>> _schedules = const [];
  List<Map<String, dynamic>> _exports = const [];
  bool _exportsLoading = false;

  // Role Analytics state
  String _dashboardRole = 'PRINCIPAL';
  Map<String, dynamic>? _dashboardMetrics;
  bool _dashboardLoading = false;
  String? _dashboardError;

  _DatasetSpec get _currentDataset => _datasets.firstWhere(
    (d) => d.datasetId == _selectedDatasetId,
    orElse: () => _datasets.first,
  );

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _loadInitial();
    });
  }

  @override
  void dispose() {
    _filterValCtrl.dispose();
    super.dispose();
  }

  List<Map<String, dynamic>> _extractList(
    Map<String, dynamic> res,
    List<String> keys,
  ) {
    for (final k in keys) {
      final raw = res[k];
      if (raw is List) {
        return raw
            .whereType<Map>()
            .map((m) => m.map((key, val) => MapEntry(key.toString(), val)))
            .toList();
      }
    }
    return const [];
  }

  Future<void> _loadInitial({bool forceRefresh = false}) async {
    final api = ref.read(apiClientProvider);

    await Future.wait([
      _loadDatasets(api, forceRefresh: forceRefresh),
      _loadExports(api, forceRefresh: forceRefresh),
      _loadSavedAndSchedules(api, forceRefresh: forceRefresh),
    ]);
  }

  Future<void> _loadDatasets(ApiClient api, {bool forceRefresh = false}) async {
    try {
      final res =
          (!forceRefresh ? api.peekCachedJson('/reporting/datasets') : null) ??
          await api.getJson(
            '/reporting/datasets',
            forceRefresh: forceRefresh,
          );
      final rawList = _extractList(res, const ['datasets', 'data']);
      if (rawList.isNotEmpty && mounted) {
        final merged = rawList.map((apiDs) {
          final id = (apiDs['datasetId'] ?? '').toString();
          final fb = _kBuiltinDatasets
              .where((b) => b.datasetId == id)
              .firstOrNull;
          final rawFields = apiDs['fields'];
          final fields = rawFields is List
              ? rawFields.whereType<Map>().map((f) {
                  return _DatasetField(
                    id: (f['id'] ?? '').toString(),
                    labelBn: (f['labelBn'] ?? f['labelEn'] ?? f['id'] ?? '')
                        .toString(),
                    labelEn: (f['labelEn'] ?? f['labelBn'] ?? f['id'] ?? '')
                        .toString(),
                    sensitivity: (f['sensitivity'] ?? 'PUBLIC').toString(),
                    filterable: f['filterable'] != false,
                  );
                }).toList()
              : (fb?.fields ?? const <_DatasetField>[]);
          final rawDefaults = apiDs['defaultFields'];
          final defaults = rawDefaults is List
              ? rawDefaults.map((e) => e.toString()).toList()
              : (fb?.defaultFields ?? fields.take(5).map((e) => e.id).toList());
          return _DatasetSpec(
            datasetId: id,
            nameBn: (apiDs['nameBn'] ?? fb?.nameBn ?? id).toString(),
            nameEn: (apiDs['nameEn'] ?? fb?.nameEn ?? id).toString(),
            descBn: (fb?.descBn ?? apiDs['description'] ?? '').toString(),
            descEn: (apiDs['description'] ?? fb?.descEn ?? '').toString(),
            category: (apiDs['category'] ?? fb?.category ?? 'General')
                .toString(),
            defaultFields: defaults,
            fields: fields,
          );
        }).toList();
        if (merged.isNotEmpty) {
          setState(() => _datasets = merged);
        }
      }
    } catch (_) {
      // Keep built-in dataset registry fallback
    }
  }

  Future<void> _loadExports(ApiClient api, {bool forceRefresh = false}) async {
    final cached = forceRefresh
        ? null
        : api.peekCachedJson('/reporting/exports');
    if (cached != null) {
      if (mounted) {
        setState(
          () => _exports = _extractList(cached, const ['exports', 'data']),
        );
      }
      return;
    }
    if (mounted) setState(() => _exportsLoading = true);
    try {
      final res = await api.getJson(
        '/reporting/exports',
        forceRefresh: forceRefresh,
      );
      if (mounted) {
        setState(
          () => _exports = _extractList(res, const ['exports', 'data']),
        );
      }
    } catch (_) {
      // Ignore offline errors
    } finally {
      if (mounted) setState(() => _exportsLoading = false);
    }
  }

  Future<void> _loadSavedAndSchedules(
    ApiClient api, {
    bool forceRefresh = false,
  }) async {
    try {
      final savedRes =
          (!forceRefresh ? api.peekCachedJson('/reporting/saved') : null) ??
          await api
              .getJson('/reporting/saved', forceRefresh: forceRefresh)
              .catchError((_) => const <String, dynamic>{});
      final schedRes =
          (!forceRefresh ? api.peekCachedJson('/reporting/schedules') : null) ??
          await api
              .getJson('/reporting/schedules', forceRefresh: forceRefresh)
              .catchError((_) => const <String, dynamic>{});
      if (mounted) {
        setState(() {
          _savedReports = _extractList(savedRes, const ['reports', 'data']);
          _schedules = _extractList(schedRes, const ['schedules', 'data']);
        });
      }
    } catch (_) {
      // Ignore offline errors
    }
  }

  Future<void> _loadRoleDashboard(
    String role, {
    bool forceRefresh = false,
  }) async {
    final api = ref.read(apiClientProvider);
    final path = '/reporting/dashboards/$role';
    final query = forceRefresh ? const {'refresh': '1'} : null;

    if (!forceRefresh) {
      final cached = api.peekCachedJson(path);
      if (cached != null) {
        final rawMetrics = cached['metrics'];
        if (mounted) {
          setState(() {
            _dashboardMetrics = rawMetrics is Map
                ? rawMetrics.map((k, v) => MapEntry(k.toString(), v))
                : null;
            _dashboardError = null;
            _dashboardLoading = false;
          });
        }
        return;
      }
    }

    if (mounted) {
      setState(() {
        _dashboardLoading = true;
        _dashboardError = null;
      });
    }

    try {
      final res = await api.getJson(
        path,
        queryParameters: query,
        forceRefresh: forceRefresh,
      );
      final rawMetrics = res['metrics'];
      if (mounted) {
        setState(() {
          _dashboardMetrics = rawMetrics is Map
              ? rawMetrics.map((k, v) => MapEntry(k.toString(), v))
              : null;
          _dashboardLoading = false;
        });
      }
    } on ApiException catch (e) {
      if (mounted) {
        setState(() {
          _dashboardMetrics = null;
          _dashboardError = e.message;
          _dashboardLoading = false;
        });
      }
    }
  }

  void _selectDataset(String datasetId) {
    final ds = _datasets.firstWhere(
      (d) => d.datasetId == datasetId,
      orElse: () => _datasets.first,
    );
    final firstFilterable = ds.fields.where((f) => f.filterable).firstOrNull;
    setState(() {
      _selectedDatasetId = ds.datasetId;
      _selectedFields = List<String>.from(ds.defaultFields);
      _filters.clear();
      _previewRows = const [];
      _previewError = null;
      _newFilterField = firstFilterable?.id ?? '';
      _filterValCtrl.clear();
    });
  }

  void _toggleField(String fieldId) {
    setState(() {
      if (_selectedFields.contains(fieldId)) {
        if (_selectedFields.length > 1) {
          _selectedFields = _selectedFields.where((f) => f != fieldId).toList();
        }
      } else {
        _selectedFields = [..._selectedFields, fieldId];
      }
    });
  }

  Future<void> _runPreview(bool canSensitive) async {
    setState(() {
      _previewLoading = true;
      _previewError = null;
    });
    try {
      final res = await ref
          .read(apiClientProvider)
          .postJson(
            '/reporting/query',
            data: {
              'datasetId': _selectedDatasetId,
              'selectedFields': _selectedFields,
              'includeSensitive': canSensitive && _includeSensitive,
              'filters': _filters
                  .map(
                    (f) => {
                      'field': f.field,
                      'operator': f.operator,
                      'value': f.value,
                    },
                  )
                  .toList(),
              'page': 1,
              'pageSize': 20,
            },
          );
      final rows = _extractList(res, const ['rows', 'data']);
      if (mounted) {
        setState(() {
          _previewRows = rows;
          _previewLoading = false;
        });
      }
    } on ApiException catch (e) {
      if (mounted) {
        setState(() {
          _previewError = e.message;
          _previewLoading = false;
        });
      }
    }
  }

  Future<void> _requestExport(
    String format,
    bool canSensitive,
    bool isBn,
  ) async {
    setState(() {
      _noticeMsg = null;
      _noticeIsError = false;
    });
    try {
      await ref
          .read(apiClientProvider)
          .postJson(
            '/reporting/export',
            data: {
              'datasetId': _selectedDatasetId,
              'format': format,
              'selectedFields': _selectedFields,
              'includeSensitive': canSensitive && _includeSensitive,
              'filters': _filters
                  .map(
                    (f) => {
                      'field': f.field,
                      'operator': f.operator,
                      'value': f.value,
                    },
                  )
                  .toList(),
            },
          );
      if (mounted) {
        setState(() {
          _noticeIsError = false;
          _noticeMsg = isBn
              ? '$format রিপোর্ট তৈরি হয়েছে! "এক্সপোর্ট" ট্যাবে দেখুন।'
              : '$format report generated! Open the "Exports" tab to download.';
        });
      }
      await _loadExports(ref.read(apiClientProvider), forceRefresh: true);
    } on ApiException catch (e) {
      if (mounted) {
        setState(() {
          _noticeIsError = true;
          _noticeMsg = e.message;
        });
      }
    }
  }

  Future<void> _openSaveModal(bool canSensitive, bool isBn) async {
    final saved = await showDialog<bool>(
      context: context,
      builder: (_) => _SaveReportDialog(
        isBn: isBn,
        api: ref.read(apiClientProvider),
        datasetId: _selectedDatasetId,
        selectedFields: _selectedFields,
        includeSensitive: canSensitive && _includeSensitive,
      ),
    );
    if (saved == true && mounted) {
      setState(() {
        _noticeIsError = false;
        _noticeMsg = isBn
            ? 'রিপোর্ট সফলভাবে সংরক্ষিত হয়েছে।'
            : 'Report saved successfully.';
      });
      await _loadSavedAndSchedules(
        ref.read(apiClientProvider),
        forceRefresh: true,
      );
    }
  }

  Future<void> _openScheduleModal(bool canSensitive, bool isBn) async {
    final existingId = _savedReports.isNotEmpty
        ? (_savedReports.first['id'] ?? '').toString()
        : '';
    final scheduled = await showDialog<bool>(
      context: context,
      builder: (_) => _ScheduleReportDialog(
        isBn: isBn,
        api: ref.read(apiClientProvider),
        existingReportId: existingId,
        datasetId: _selectedDatasetId,
        selectedFields: _selectedFields,
        includeSensitive: canSensitive && _includeSensitive,
      ),
    );
    if (scheduled == true && mounted) {
      setState(() {
        _noticeIsError = false;
        _noticeMsg = isBn
            ? 'স্বয়ংক্রিয় শিডিউল সফলভাবে কার্যকর করা হয়েছে।'
            : 'Automated schedule activated successfully.';
      });
      await _loadSavedAndSchedules(
        ref.read(apiClientProvider),
        forceRefresh: true,
      );
    }
  }

  Future<void> _deleteExport(String exportId) async {
    try {
      await ref
          .read(apiClientProvider)
          .deleteJson('/reporting/exports/${Uri.encodeComponent(exportId)}');
      if (mounted) {
        setState(() {
          _exports = _exports
              .where((e) => (e['exportId'] ?? '').toString() != exportId)
              .toList();
        });
      }
    } on ApiException catch (e) {
      if (mounted) {
        setState(() {
          _noticeIsError = true;
          _noticeMsg = e.message;
        });
      }
    }
  }

  Future<void> _deleteSavedReport(String reportId) async {
    try {
      await ref
          .read(apiClientProvider)
          .deleteJson('/reporting/saved/${Uri.encodeComponent(reportId)}');
      if (mounted) {
        setState(() {
          _savedReports = _savedReports
              .where((r) => (r['id'] ?? '').toString() != reportId)
              .toList();
        });
      }
    } catch (_) {
      // Keep list unchanged
    }
  }

  Future<void> _deleteSchedule(String scheduleId) async {
    try {
      await ref
          .read(apiClientProvider)
          .deleteJson('/reporting/schedules/${Uri.encodeComponent(scheduleId)}');
      if (mounted) {
        setState(() {
          _schedules = _schedules
              .where((s) => (s['id'] ?? '').toString() != scheduleId)
              .toList();
        });
      }
    } catch (_) {
      // Keep list unchanged
    }
  }

  Future<void> _launchDownload(String rawUrl) async {
    final fullUrl = rawUrl.startsWith('http')
        ? rawUrl
        : '${AppConfig.socketOrigin}$rawUrl';
    final uri = Uri.tryParse(fullUrl);
    if (uri != null && await canLaunchUrl(uri)) {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    }
  }

  String _fmtCount(dynamic val, bool isBn) {
    final n = val is num ? val.round() : int.tryParse('$val') ?? 0;
    return isBn ? MoneyFormatter.toBanglaDigits('$n') : '$n';
  }

  String _fmtPct(dynamic val, bool isBn) {
    final d = val is num ? val.toDouble() : double.tryParse('$val') ?? 0;
    final s = d.toStringAsFixed(1);
    return '${isBn ? MoneyFormatter.toBanglaDigits(s) : s}%';
  }

  String _fmtPoisha(dynamic val, bool isBn) {
    return MoneyFormatter.formatBdt(
      MoneyFormatter.parsePoisha(val),
      banglaDigits: isBn,
    );
  }

  @override
  Widget build(BuildContext context) {
    final isBn = ref.watch(appStringsProvider).isBn;
    final user = ref.watch(authProvider).user;

    final canSensitive =
        user != null &&
        (user.normalizedRole == 'SUPER_ADMIN' ||
            user.hasPermission('report.sensitive'));
    final canBuild =
        user != null &&
        (user.isPrincipalOrAdmin || user.hasPermission('report.build'));
    final canExport =
        user != null &&
        (user.isPrincipalOrAdmin || user.hasPermission('report.export'));
    final canSchedule =
        user != null &&
        (user.isPrincipalOrAdmin || user.hasPermission('report.schedule'));
    final canViewOwner =
        user != null &&
        (user.isPrincipalOrAdmin || user.hasPermission('org.dashboard.read'));

    final expCount = isBn
        ? MoneyFormatter.toBanglaDigits('${_exports.length}')
        : '${_exports.length}';

    return Container(
      color: BrandColors.dashboardCanvas,
      child: RefreshIndicator(
        color: BrandColors.dashboardGreen,
        onRefresh: () async {
          await _loadInitial(forceRefresh: true);
          if (_activeTab == _ReportsTab.dashboards) {
            await _loadRoleDashboard(_dashboardRole, forceRefresh: true);
          }
        },
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(
            parent: ClampingScrollPhysics(),
          ),
          padding: const EdgeInsets.all(14),
          children: [
            // 1. Header Card (4-corner)
            Container(
              key: const Key('reports_header_card'),
              padding: const EdgeInsets.all(16),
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
                              isBn ? 'রিপোর্ট সেন্টার' : 'Report Center',
                              style: const TextStyle(
                                fontSize: 18,
                                fontWeight: FontWeight.w800,
                                color: BrandColors.darkInk,
                              ),
                            ),
                            const SizedBox(height: 3),
                            Text(
                              isBn
                                  ? 'শিক্ষার্থী, উপস্থিতি, পরীক্ষা ও আর্থিক রিপোর্ট তৈরি, প্রিভিউ এবং এক্সপোর্ট করুন।'
                                  : 'Build, filter, preview, and export student, attendance, exam, and finance reports.',
                              style: const TextStyle(
                                fontSize: 12,
                                color: BrandColors.textMuted,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(width: 8),
                      Container(
                        key: const Key('reports_audit_badge'),
                        padding: const EdgeInsets.symmetric(
                          horizontal: 8,
                          vertical: 5,
                        ),
                        decoration: BoxDecoration(
                          color: BrandColors.dashboardGreenTint,
                          border: Border.all(color: const Color(0xFFA7F3D0)),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(
                              Icons.verified_user_outlined,
                              size: 14,
                              color: BrandColors.dashboardGreen,
                            ),
                            const SizedBox(width: 4),
                            Text(
                              isBn ? 'অডিট সুরক্ষিত' : 'Audit Protected',
                              style: const TextStyle(
                                fontSize: 10.5,
                                fontWeight: FontWeight.w700,
                                color: BrandColors.dashboardGreen,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),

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
                    key: const Key('reports_tab_builder'),
                    label: isBn ? 'রিপোর্ট তৈরি' : 'Report Builder',
                    primary: _activeTab == _ReportsTab.builder,
                    onTap: () =>
                        setState(() => _activeTab = _ReportsTab.builder),
                  ),
                  _SquareBtn(
                    key: const Key('reports_tab_saved'),
                    label: isBn ? 'সংরক্ষিত রিপোর্ট' : 'Saved Reports',
                    primary: _activeTab == _ReportsTab.saved,
                    onTap: () {
                      setState(() => _activeTab = _ReportsTab.saved);
                      _loadSavedAndSchedules(ref.read(apiClientProvider));
                    },
                  ),
                  _SquareBtn(
                    key: const Key('reports_tab_queue'),
                    label: isBn
                        ? 'এক্সপোর্ট ($expCount)'
                        : 'Exports ($expCount)',
                    primary: _activeTab == _ReportsTab.queue,
                    onTap: () {
                      setState(() => _activeTab = _ReportsTab.queue);
                      _loadExports(ref.read(apiClientProvider));
                    },
                  ),
                  _SquareBtn(
                    key: const Key('reports_tab_dashboards'),
                    label: isBn ? 'পরিসংখ্যান' : 'Analytics',
                    primary: _activeTab == _ReportsTab.dashboards,
                    onTap: () {
                      setState(() => _activeTab = _ReportsTab.dashboards);
                      _loadRoleDashboard(_dashboardRole);
                    },
                  ),
                ],
              ),
            ),

            if (_noticeMsg != null) ...[
              const SizedBox(height: 12),
              Container(
                key: const Key('reports_notice_banner'),
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: _noticeIsError
                      ? const Color(0xFFFFF1F2)
                      : BrandColors.dashboardGreenTint,
                  border: Border.all(
                    color: _noticeIsError
                        ? const Color(0xFFFECDD3)
                        : const Color(0xFFA7F3D0),
                  ),
                ),
                child: Text(
                  _noticeMsg!,
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                    color: _noticeIsError
                        ? const Color(0xFF9F1239)
                        : BrandColors.dashboardGreen,
                  ),
                ),
              ),
            ],

            const SizedBox(height: 14),

            // 3. Active Tab Content
            if (_activeTab == _ReportsTab.builder)
              _buildBuilderTab(
                isBn: isBn,
                canSensitive: canSensitive,
                canBuild: canBuild,
                canExport: canExport,
                canSchedule: canSchedule,
              )
            else if (_activeTab == _ReportsTab.saved)
              _buildSavedTab(isBn)
            else if (_activeTab == _ReportsTab.queue)
              _buildExportsTab(isBn, canExport)
            else
              _buildAnalyticsTab(isBn, canViewOwner),

            const SizedBox(height: 16),
          ],
        ),
      ),
    );
  }

  Widget _buildBuilderTab({
    required bool isBn,
    required bool canSensitive,
    required bool canBuild,
    required bool canExport,
    required bool canSchedule,
  }) {
    final ds = _currentDataset;
    final filterableFields = ds.fields.where((f) => f.filterable).toList();
    final activeFilterField =
        filterableFields.any((f) => f.id == _newFilterField)
        ? _newFilterField
        : (filterableFields.firstOrNull?.id ?? '');

    return Column(
      key: const Key('reports_builder_section'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // Step 1: Select Report Type
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: BrandColors.surfaceWhite,
            border: Border.all(color: BrandColors.borderLight),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                isBn
                    ? '১. রিপোর্টের ধরন নির্বাচন করুন'
                    : '1. Select Report Type',
                style: const TextStyle(
                  fontSize: 14,
                  fontWeight: FontWeight.w800,
                  color: BrandColors.darkInk,
                ),
              ),
              const SizedBox(height: 10),
              Column(
                children: _datasets.map((item) {
                  final selected = item.datasetId == _selectedDatasetId;
                  return Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: InkWell(
                      key: Key('dataset_card_${item.datasetId}'),
                      onTap: () => _selectDataset(item.datasetId),
                      child: Container(
                        width: double.infinity,
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: selected
                              ? BrandColors.dashboardGreenTint
                              : BrandColors.surfaceWhite,
                          border: Border(
                            left: BorderSide(
                              color: selected
                                  ? BrandColors.dashboardGreen
                                  : BrandColors.borderButton,
                              width: 3,
                            ),
                            top: BorderSide(
                              color: selected
                                  ? const Color(0xFFA7F3D0)
                                  : BrandColors.borderLight,
                            ),
                            right: BorderSide(
                              color: selected
                                  ? const Color(0xFFA7F3D0)
                                  : BrandColors.borderLight,
                            ),
                            bottom: BorderSide(
                              color: selected
                                  ? const Color(0xFFA7F3D0)
                                  : BrandColors.borderLight,
                            ),
                          ),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 6,
                                vertical: 2,
                              ),
                              color: selected
                                  ? BrandColors.dashboardGreen
                                  : BrandColors.surfaceBand,
                              child: Text(
                                item.category.toUpperCase(),
                                style: TextStyle(
                                  fontSize: 9.5,
                                  fontWeight: FontWeight.w800,
                                  color: selected
                                      ? Colors.white
                                      : BrandColors.textMuted,
                                ),
                              ),
                            ),
                            const SizedBox(height: 6),
                            Text(
                              isBn ? item.nameBn : item.nameEn,
                              style: const TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.w800,
                                color: BrandColors.darkInk,
                              ),
                            ),
                            if ((isBn ? item.descBn : item.descEn)
                                .isNotEmpty) ...[
                              const SizedBox(height: 2),
                              Text(
                                isBn ? item.descBn : item.descEn,
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontSize: 11,
                                  color: BrandColors.textMuted,
                                ),
                              ),
                            ],
                          ],
                        ),
                      ),
                    ),
                  );
                }).toList(),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),

        // Step 2: Select Columns
        Container(
          padding: const EdgeInsets.all(16),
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
                  Text(
                    isBn ? '২. কলাম নির্বাচন করুন' : '2. Select Columns',
                    style: const TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.w800,
                      color: BrandColors.darkInk,
                    ),
                  ),
                ],
              ),
              if (canSensitive) ...[
                const SizedBox(height: 8),
                InkWell(
                  onTap: () =>
                      setState(() => _includeSensitive = !_includeSensitive),
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 6,
                    ),
                    decoration: BoxDecoration(
                      color: BrandColors.dashboardGreenTint,
                      border: Border.all(color: const Color(0xFFA7F3D0)),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        SizedBox(
                          width: 20,
                          height: 20,
                          child: Checkbox(
                            value: _includeSensitive,
                            activeColor: BrandColors.dashboardGreen,
                            shape: const RoundedRectangleBorder(
                              borderRadius: BorderRadius.zero,
                            ),
                            onChanged: (v) =>
                                setState(() => _includeSensitive = v ?? false),
                          ),
                        ),
                        const SizedBox(width: 6),
                        Text(
                          isBn
                              ? 'গোপনীয় তথ্য অন্তর্ভুক্ত করুন'
                              : 'Include Sensitive Fields',
                          style: const TextStyle(
                            fontSize: 11.5,
                            fontWeight: FontWeight.w700,
                            color: BrandColors.dashboardGreen,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
              const SizedBox(height: 10),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: ds.fields.map((f) {
                  final locked = f.isRestricted && !canSensitive;
                  final checked = _selectedFields.contains(f.id);
                  return InkWell(
                    key: Key('field_chip_${f.id}'),
                    onTap: locked ? null : () => _toggleField(f.id),
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 7,
                      ),
                      decoration: BoxDecoration(
                        color: locked
                            ? BrandColors.surfaceBand
                            : checked
                            ? BrandColors.dashboardGreenTint
                            : BrandColors.surfaceWhite,
                        border: Border.all(
                          color: locked
                              ? BrandColors.borderLight
                              : checked
                              ? BrandColors.dashboardGreen
                              : BrandColors.borderButton,
                        ),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(
                            locked
                                ? Icons.lock_outline_rounded
                                : checked
                                ? Icons.check_box_rounded
                                : Icons.check_box_outline_blank_rounded,
                            size: 15,
                            color: locked
                                ? const Color(0xFFE11D48)
                                : checked
                                ? BrandColors.dashboardGreen
                                : BrandColors.textMuted,
                          ),
                          const SizedBox(width: 6),
                          Text(
                            isBn ? f.labelBn : f.labelEn,
                            style: TextStyle(
                              fontSize: 11.5,
                              fontWeight: checked
                                  ? FontWeight.w700
                                  : FontWeight.w500,
                              color: locked
                                  ? BrandColors.textSubtle
                                  : BrandColors.darkInk,
                            ),
                          ),
                        ],
                      ),
                    ),
                  );
                }).toList(),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),

        // Step 3: Filters & Actions
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: BrandColors.surfaceWhite,
            border: Border.all(color: BrandColors.borderLight),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                isBn ? '৩. ফিল্টার ও অ্যাকশন' : '3. Filters & Actions',
                style: const TextStyle(
                  fontSize: 14,
                  fontWeight: FontWeight.w800,
                  color: BrandColors.darkInk,
                ),
              ),
              if (filterableFields.isNotEmpty) ...[
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      flex: 3,
                      child: DropdownButtonFormField<String>(
                        initialValue: activeFilterField,
                        isDense: true,
                        isExpanded: true,
                        decoration: const InputDecoration(
                          isDense: true,
                          contentPadding: EdgeInsets.symmetric(
                            horizontal: 10,
                            vertical: 10,
                          ),
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.zero,
                          ),
                        ),
                        items: filterableFields
                            .map(
                              (f) => DropdownMenuItem(
                                value: f.id,
                                child: Text(
                                  isBn ? f.labelBn : f.labelEn,
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ),
                            )
                            .toList(),
                        onChanged: (v) {
                          if (v != null) setState(() => _newFilterField = v);
                        },
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      flex: 2,
                      child: DropdownButtonFormField<String>(
                        initialValue: _newFilterOp,
                        isDense: true,
                        isExpanded: true,
                        decoration: const InputDecoration(
                          isDense: true,
                          contentPadding: EdgeInsets.symmetric(
                            horizontal: 10,
                            vertical: 10,
                          ),
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.zero,
                          ),
                        ),
                        items: [
                          DropdownMenuItem(
                            value: 'eq',
                            child: Text(
                              isBn ? 'সমান' : 'Equals',
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                          DropdownMenuItem(
                            value: 'contains',
                            child: Text(
                              isBn ? 'অন্তর্ভুক্ত' : 'Contains',
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                          DropdownMenuItem(
                            value: 'gt',
                            child: Text(
                              isBn ? 'বড়' : 'Greater',
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                          DropdownMenuItem(
                            value: 'lt',
                            child: Text(
                              isBn ? 'ছোট' : 'Less',
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                        ],
                        onChanged: (v) {
                          if (v != null) setState(() => _newFilterOp = v);
                        },
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _filterValCtrl,
                        decoration: InputDecoration(
                          isDense: true,
                          hintText: isBn ? 'ফিল্টার মান...' : 'Filter value...',
                          border: const OutlineInputBorder(
                            borderRadius: BorderRadius.zero,
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    _SquareBtn(
                      label: isBn ? '+ যোগ' : '+ Add',
                      primary: false,
                      onTap: () {
                        final val = _filterValCtrl.text.trim();
                        if (activeFilterField.isNotEmpty && val.isNotEmpty) {
                          setState(() {
                            _filters.add((
                              field: activeFilterField,
                              operator: _newFilterOp,
                              value: val,
                            ));
                            _filterValCtrl.clear();
                          });
                        }
                      },
                    ),
                  ],
                ),
              ],
              if (_filters.isNotEmpty) ...[
                const SizedBox(height: 10),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: List.generate(_filters.length, (idx) {
                    final flt = _filters[idx];
                    return Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 4,
                      ),
                      decoration: BoxDecoration(
                        color: BrandColors.surfaceBand,
                        border: Border.all(color: BrandColors.borderLight),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(
                            '${flt.field} ${flt.operator} "${flt.value}"',
                            style: const TextStyle(
                              fontSize: 11,
                              fontFamily: 'monospace',
                            ),
                          ),
                          const SizedBox(width: 6),
                          InkWell(
                            onTap: () => setState(() => _filters.removeAt(idx)),
                            child: const Icon(Icons.close_rounded, size: 14),
                          ),
                        ],
                      ),
                    );
                  }),
                ),
              ],
              const SizedBox(height: 14),
              const Divider(),
              const SizedBox(height: 12),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  _SquareBtn(
                    key: const Key('reports_run_preview_btn'),
                    label: _previewLoading
                        ? (isBn ? 'লোড হচ্ছে...' : 'Loading...')
                        : (isBn ? 'প্রিভিউ দেখুন' : 'Run Preview'),
                    primary: true,
                    onTap: _previewLoading
                        ? null
                        : () => _runPreview(canSensitive),
                  ),
                  if (canExport) ...[
                    _SquareBtn(
                      key: const Key('reports_export_csv_btn'),
                      label: 'CSV',
                      primary: false,
                      greenOutline: true,
                      onTap: () => _requestExport('CSV', canSensitive, isBn),
                    ),
                    _SquareBtn(
                      label: 'Excel',
                      primary: false,
                      greenOutline: true,
                      onTap: () => _requestExport('XLSX', canSensitive, isBn),
                    ),
                    _SquareBtn(
                      label: 'PDF',
                      primary: false,
                      greenOutline: true,
                      onTap: () => _requestExport('PDF', canSensitive, isBn),
                    ),
                  ],
                  if (canBuild)
                    _SquareBtn(
                      key: const Key('reports_save_btn'),
                      label: isBn ? 'সংরক্ষণ করুন' : 'Save Report',
                      primary: false,
                      onTap: () => _openSaveModal(canSensitive, isBn),
                    ),
                  if (canSchedule)
                    _SquareBtn(
                      key: const Key('reports_schedule_btn'),
                      label: isBn ? 'শিডিউল করুন' : 'Schedule',
                      primary: false,
                      onTap: () => _openScheduleModal(canSensitive, isBn),
                    ),
                ],
              ),
            ],
          ),
        ),

        // Preview Table Results
        if (_previewError != null) ...[
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: const Color(0xFFFFF1F2),
              border: Border.all(color: const Color(0xFFFECDD3)),
            ),
            child: Text(
              _previewError!,
              style: const TextStyle(fontSize: 12, color: Color(0xFF9F1239)),
            ),
          ),
        ] else if (_previewRows.isNotEmpty) ...[
          const SizedBox(height: 12),
          Container(
            key: const Key('reports_preview_table'),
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
                      ? 'প্রিভিউ ফলাফল (${MoneyFormatter.toBanglaDigits('${_previewRows.length}')})'
                      : 'Preview Results (${_previewRows.length})',
                  style: const TextStyle(
                    fontSize: 13.5,
                    fontWeight: FontWeight.w800,
                    color: BrandColors.darkInk,
                  ),
                ),
                const SizedBox(height: 10),
                SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: DataTable(
                    headingRowHeight: 38,
                    dataRowMinHeight: 36,
                    dataRowMaxHeight: 44,
                    columnSpacing: 16,
                    border: TableBorder.all(color: BrandColors.borderLight),
                    headingRowColor: WidgetStateProperty.all(
                      BrandColors.surfaceBand,
                    ),
                    columns: _selectedFields
                        .map(
                          (fid) => DataColumn(
                            label: Text(
                              fid,
                              style: const TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                          ),
                        )
                        .toList(),
                    rows: _previewRows
                        .take(20)
                        .map(
                          (row) => DataRow(
                            cells: _selectedFields
                                .map(
                                  (fid) => DataCell(
                                    Text(
                                      (row[fid] ?? '—').toString(),
                                      style: const TextStyle(fontSize: 11.5),
                                    ),
                                  ),
                                )
                                .toList(),
                          ),
                        )
                        .toList(),
                  ),
                ),
              ],
            ),
          ),
        ],
      ],
    );
  }

  Widget _buildSavedTab(bool isBn) {
    return Column(
      key: const Key('reports_saved_section'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: BrandColors.surfaceWhite,
            border: Border.all(color: BrandColors.borderLight),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                isBn ? 'সংরক্ষিত রিপোর্টসমূহ' : 'Saved Report Definitions',
                style: const TextStyle(
                  fontSize: 14.5,
                  fontWeight: FontWeight.w800,
                  color: BrandColors.darkInk,
                ),
              ),
              const SizedBox(height: 10),
              if (_savedReports.isEmpty)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 18),
                  child: Center(
                    child: Text(
                      isBn
                          ? 'কোনো সংরক্ষিত রিপোর্ট নেই।'
                          : 'No saved reports yet.',
                      style: const TextStyle(
                        fontSize: 12.5,
                        color: BrandColors.textMuted,
                      ),
                    ),
                  ),
                )
              else
                Column(
                  children: _savedReports.map((r) {
                    final rid = (r['id'] ?? '').toString();
                    final name = (r['name'] ?? 'Report').toString();
                    final dsId = (r['datasetId'] ?? '').toString();
                    final rawFields = r['selectedFields'];
                    final fields = rawFields is List
                        ? rawFields.map((e) => e.toString()).toList()
                        : <String>[];
                    return Container(
                      margin: const EdgeInsets.only(bottom: 8),
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: BrandColors.surfaceBand,
                        border: Border.all(color: BrandColors.borderLight),
                      ),
                      child: Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  name,
                                  style: const TextStyle(
                                    fontSize: 13,
                                    fontWeight: FontWeight.w800,
                                    color: BrandColors.darkInk,
                                  ),
                                ),
                                Text(
                                  '$dsId · ${fields.length} cols',
                                  style: const TextStyle(
                                    fontSize: 11,
                                    color: BrandColors.textMuted,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          _SquareBtn(
                            label: isBn ? 'লোড' : 'Load',
                            primary: false,
                            greenOutline: true,
                            onTap: () {
                              setState(() {
                                _selectedDatasetId = dsId;
                                if (fields.isNotEmpty) {
                                  _selectedFields = fields;
                                }
                                _filters.clear();
                                _previewRows = const [];
                                _activeTab = _ReportsTab.builder;
                              });
                            },
                          ),
                          const SizedBox(width: 6),
                          InkWell(
                            onTap: () => _deleteSavedReport(rid),
                            child: Padding(
                              padding: const EdgeInsets.all(6),
                              child: Text(
                                isBn ? 'মুছুন' : 'Delete',
                                style: const TextStyle(
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.w700,
                                  color: Color(0xFFE11D48),
                                ),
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
        const SizedBox(height: 12),
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: BrandColors.surfaceWhite,
            border: Border.all(color: BrandColors.borderLight),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                isBn ? 'স্বয়ংক্রিয় শিডিউলসমূহ' : 'Automated Schedules',
                style: const TextStyle(
                  fontSize: 14.5,
                  fontWeight: FontWeight.w800,
                  color: BrandColors.darkInk,
                ),
              ),
              const SizedBox(height: 10),
              if (_schedules.isEmpty)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 14),
                  child: Center(
                    child: Text(
                      isBn
                          ? 'কোনো শিডিউল রিপোর্ট নেই।'
                          : 'No scheduled reports yet.',
                      style: const TextStyle(
                        fontSize: 12.5,
                        color: BrandColors.textMuted,
                      ),
                    ),
                  ),
                )
              else
                Column(
                  children: _schedules.map((sc) {
                    final sid = (sc['id'] ?? '').toString();
                    final freq = (sc['frequency'] ?? 'WEEKLY').toString();
                    final fmt = (sc['format'] ?? 'CSV').toString();
                    final emails = sc['recipientEmails'] is List
                        ? (sc['recipientEmails'] as List).join(', ')
                        : '';
                    return Container(
                      margin: const EdgeInsets.only(bottom: 8),
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: BrandColors.surfaceBand,
                        border: Border.all(color: BrandColors.borderLight),
                      ),
                      child: Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  '$freq · $fmt',
                                  style: const TextStyle(
                                    fontSize: 12.5,
                                    fontWeight: FontWeight.w800,
                                    color: BrandColors.darkInk,
                                  ),
                                ),
                                if (emails.isNotEmpty)
                                  Text(
                                    emails,
                                    style: const TextStyle(
                                      fontSize: 11,
                                      color: BrandColors.textMuted,
                                    ),
                                  ),
                              ],
                            ),
                          ),
                          InkWell(
                            onTap: () => _deleteSchedule(sid),
                            child: Padding(
                              padding: const EdgeInsets.all(6),
                              child: Text(
                                isBn ? 'মুছুন' : 'Delete',
                                style: const TextStyle(
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.w700,
                                  color: Color(0xFFE11D48),
                                ),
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

  Widget _buildExportsTab(bool isBn, bool canExport) {
    return Container(
      key: const Key('reports_exports_section'),
      padding: const EdgeInsets.all(16),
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
              Text(
                isBn ? 'এক্সপোর্ট তালিকা' : 'Exported Files',
                style: const TextStyle(
                  fontSize: 14.5,
                  fontWeight: FontWeight.w800,
                  color: BrandColors.darkInk,
                ),
              ),
              _SquareBtn(
                label: isBn ? 'রিফ্রেশ' : 'Refresh',
                primary: false,
                onTap: () => _loadExports(
                  ref.read(apiClientProvider),
                  forceRefresh: true,
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          if (_exportsLoading)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 28),
              child: Center(
                child: CircularProgressIndicator(
                  color: BrandColors.dashboardGreen,
                ),
              ),
            )
          else if (_exports.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 24),
              child: Center(
                child: Text(
                  isBn
                      ? 'এখনও কোনো ফাইল এক্সপোর্ট করা হয়নি।'
                      : 'No files exported yet. Use CSV, Excel, or PDF in Report Builder.',
                  textAlign: TextAlign.center,
                  style: const TextStyle(
                    fontSize: 12.5,
                    color: BrandColors.textMuted,
                  ),
                ),
              ),
            )
          else
            Column(
              children: _exports.map((ex) {
                final exportId = (ex['exportId'] ?? '').toString();
                final dsId = (ex['datasetId'] ?? '').toString();
                final format = (ex['format'] ?? 'CSV').toString();
                final status = (ex['status'] ?? 'COMPLETED').toString();
                final rowCount = _fmtCount(ex['rowCount'] ?? 0, isBn);
                final downloadUrl = ex['downloadUrl']?.toString();
                final dsMatch = _datasets
                    .where((d) => d.datasetId == dsId)
                    .firstOrNull;
                final dsTitle = dsMatch != null
                    ? (isBn ? dsMatch.nameBn : dsMatch.nameEn)
                    : dsId;

                return Container(
                  margin: const EdgeInsets.only(bottom: 10),
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: BrandColors.surfaceBand,
                    border: Border.all(color: BrandColors.borderLight),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              dsTitle,
                              style: const TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.w800,
                                color: BrandColors.darkInk,
                              ),
                            ),
                          ),
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 7,
                              vertical: 2,
                            ),
                            color: BrandColors.dashboardGreenTint,
                            child: Text(
                              status,
                              style: const TextStyle(
                                fontSize: 10.5,
                                fontWeight: FontWeight.w800,
                                color: BrandColors.dashboardGreen,
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Text(
                        '$format · $rowCount ${isBn ? 'রেকর্ড' : 'rows'}',
                        style: const TextStyle(
                          fontSize: 11.5,
                          color: BrandColors.textMuted,
                        ),
                      ),
                      const SizedBox(height: 10),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.end,
                        children: [
                          if (downloadUrl != null && downloadUrl.isNotEmpty)
                            _SquareBtn(
                              label: isBn ? 'ডাউনলোড' : 'Download',
                              primary: true,
                              onTap: () => _launchDownload(downloadUrl),
                            ),
                          if (canExport) ...[
                            const SizedBox(width: 8),
                            InkWell(
                              onTap: () => _deleteExport(exportId),
                              child: Padding(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 8,
                                  vertical: 6,
                                ),
                                child: Text(
                                  isBn ? 'মুছুন' : 'Delete',
                                  style: const TextStyle(
                                    fontSize: 11.5,
                                    fontWeight: FontWeight.w700,
                                    color: Color(0xFFE11D48),
                                  ),
                                ),
                              ),
                            ),
                          ],
                        ],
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

  Widget _buildAnalyticsTab(bool isBn, bool canViewOwner) {
    final roles = [
      ('PRINCIPAL', isBn ? 'অধ্যক্ষ' : 'Principal'),
      ('ACCOUNTANT', isBn ? 'হিসাবরক্ষক' : 'Accountant'),
      ('TEACHER', isBn ? 'শিক্ষক' : 'Teacher'),
      if (canViewOwner) ('OWNER', isBn ? 'পরিচালক' : 'Owner'),
    ];
    final m = _dashboardMetrics;

    return Column(
      key: const Key('reports_analytics_section'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: BrandColors.surfaceWhite,
            border: Border.all(color: BrandColors.borderLight),
          ),
          child: Row(
            children: [
              Expanded(
                child: Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: roles.map((r) {
                    return _SquareBtn(
                      key: Key('analytics_role_${r.$1}'),
                      label: r.$2,
                      primary: _dashboardRole == r.$1,
                      onTap: () {
                        setState(() => _dashboardRole = r.$1);
                        _loadRoleDashboard(r.$1);
                      },
                    );
                  }).toList(),
                ),
              ),
              const SizedBox(width: 6),
              _SquareBtn(
                label: isBn ? 'রিফ্রেশ' : 'Refresh',
                primary: false,
                onTap: _dashboardLoading
                    ? null
                    : () => _loadRoleDashboard(
                        _dashboardRole,
                        forceRefresh: true,
                      ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),

        if (_dashboardLoading)
          Container(
            padding: const EdgeInsets.all(32),
            decoration: BoxDecoration(
              color: BrandColors.surfaceWhite,
              border: Border.all(color: BrandColors.borderLight),
            ),
            child: const Center(
              child: CircularProgressIndicator(
                color: BrandColors.dashboardGreen,
              ),
            ),
          )
        else if (_dashboardError != null)
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: const Color(0xFFFFF1F2),
              border: Border.all(color: const Color(0xFFFECDD3)),
            ),
            child: Text(
              _dashboardError!,
              style: const TextStyle(fontSize: 12.5, color: Color(0xFF9F1239)),
            ),
          )
        else if (m == null)
          Container(
            padding: const EdgeInsets.all(24),
            decoration: BoxDecoration(
              color: BrandColors.surfaceWhite,
              border: Border.all(color: BrandColors.borderLight),
            ),
            child: Center(
              child: Text(
                isBn
                    ? 'কোনো পরিসংখ্যান পাওয়া যায়নি।'
                    : 'No analytics data available.',
                style: const TextStyle(
                  fontSize: 12.5,
                  color: BrandColors.textMuted,
                ),
              ),
            ),
          )
        else
          Column(
            children: _buildRoleMetricCards(m, isBn),
          ),
      ],
    );
  }

  List<Widget> _buildRoleMetricCards(Map<String, dynamic> m, bool isBn) {
    if (_dashboardRole == 'PRINCIPAL') {
      return [
        _AnalyticsMetricCard(
          label: isBn ? 'মোট শিক্ষার্থী' : 'Total Students',
          value: _fmtCount(m['totalStudents'], isBn),
          accent: BrandColors.dashboardGreen,
        ),
        _AnalyticsMetricCard(
          label: isBn ? 'মোট শিক্ষক' : 'Total Teachers',
          value: _fmtCount(m['totalTeachers'], isBn),
          accent: BrandColors.darkSlate,
        ),
        _AnalyticsMetricCard(
          label: isBn ? 'দৈনিক শিক্ষার্থী উপস্থিতি' : 'Daily Student Attendance',
          value: _fmtPct(m['dailyAttendancePercentage'], isBn),
          subtitle:
              '${isBn ? 'আজ মার্ক হয়েছে:' : 'Marked today:'} ${_fmtCount(m['todayStudentAttendanceMarked'], isBn)}',
          accent: BrandColors.dashboardGreen,
        ),
        _AnalyticsMetricCard(
          label: isBn ? 'পরীক্ষায় পাশের হার' : 'Published Exam Pass Rate',
          value: _fmtPct(m['publishedExamPassRate'], isBn),
          subtitle:
              '${isBn ? 'প্রকাশিত ফলাফল:' : 'Published results:'} ${_fmtCount(m['publishedExamResultsCount'], isBn)}',
          accent: const Color(0xFF0284C7),
        ),
        _AnalyticsMetricCard(
          label: isBn ? 'আজকের শিক্ষক উপস্থিতি' : 'Teacher Attendance Today',
          value: _fmtPct(m['teacherAttendancePercentage'], isBn),
          subtitle:
              '${isBn ? 'আজ মার্ক হয়েছে:' : 'Marked today:'} ${_fmtCount(m['todayStaffAttendanceMarked'], isBn)}',
          accent: BrandColors.darkSlate,
        ),
      ];
    }

    if (_dashboardRole == 'ACCOUNTANT') {
      final aging = m['duesAging'] is Map
          ? (m['duesAging'] as Map).map((k, v) => MapEntry(k.toString(), v))
          : const <String, dynamic>{};
      return [
        _AnalyticsMetricCard(
          label: isBn ? 'মাসিক আদায়কৃত ফি' : 'Monthly Fee Collected',
          value: _fmtPoisha(m['monthlyCollectedPoisha'], isBn),
          subtitle:
              '${isBn ? 'মোট আদায়:' : 'Total collected:'} ${_fmtPoisha(m['totalCollectedPoisha'], isBn)}',
          accent: BrandColors.dashboardGreen,
        ),
        _AnalyticsMetricCard(
          label: isBn ? 'মোট বকেয়া ফি' : 'Total Outstanding Dues',
          value: _fmtPoisha(m['totalDuesPoisha'], isBn),
          subtitle:
              '${isBn ? 'মোট ইনভয়েস:' : 'Total invoiced:'} ${_fmtPoisha(m['totalInvoicedPoisha'], isBn)}',
          accent: const Color(0xFFE11D48),
        ),
        _AnalyticsMetricCard(
          label: isBn ? 'আদায়ের হার' : 'Collection Rate',
          value: _fmtPct(m['collectionRatePercentage'], isBn),
          subtitle:
              '${isBn ? 'ইনভয়েস সংখ্যা:' : 'Invoices:'} ${_fmtCount(m['invoiceCount'], isBn)}',
          accent: const Color(0xFF0284C7),
        ),
        _AnalyticsMetricCard(
          label: isBn ? 'বকেয়ার মেয়াদ (০-৩০ / ৩১-৬০ / ৬০+)' : 'Dues Aging (0-30 / 31-60 / 60+)',
          value: _fmtPoisha(aging['bucket0To30Poisha'], isBn),
          subtitle:
              '31-60d: ${_fmtPoisha(aging['bucket31To60Poisha'], isBn)} · 60+d: ${_fmtPoisha(aging['bucket60PlusPoisha'], isBn)}',
          accent: const Color(0xFFD97706),
        ),
      ];
    }

    if (_dashboardRole == 'TEACHER') {
      return [
        _AnalyticsMetricCard(
          label: isBn ? 'নির্ধারিত সেকশন' : 'Assigned Sections',
          value: _fmtCount(m['assignedSectionsCount'], isBn),
          accent: BrandColors.darkSlate,
        ),
        _AnalyticsMetricCard(
          label: isBn ? 'আজকের শিক্ষার্থী উপস্থিতি' : 'Today Student Attendance',
          value: _fmtPct(m['studentAttendanceTodayPercentage'], isBn),
          subtitle:
              '${isBn ? 'আজ মার্ক হয়েছে:' : 'Marked today:'} ${_fmtCount(m['todayAttendanceMarkedCount'], isBn)}',
          accent: BrandColors.dashboardGreen,
        ),
        _AnalyticsMetricCard(
          label: isBn ? 'আসন্ন পরীক্ষা' : 'Upcoming Exams',
          value: _fmtCount(m['upcomingExamsCount'], isBn),
          accent: const Color(0xFF0284C7),
        ),
        _AnalyticsMetricCard(
          label: isBn ? 'মূল্যায়নের অপেক্ষায় জমা' : 'Pending Grading Submissions',
          value: _fmtCount(m['pendingGradingSubmissionsCount'], isBn),
          subtitle:
              '${isBn ? 'মূল্যায়ন হার:' : 'Graded rate:'} ${_fmtPct(m['homeworkSubmissionRatePercentage'], isBn)}',
          accent: const Color(0xFFD97706),
        ),
      ];
    }

    // OWNER
    return [
      _AnalyticsMetricCard(
        label: isBn ? 'বার্ষিক ক্যাম্পাস আয়' : 'Annual Campus Revenue',
        value: _fmtPoisha(m['totalAnnualRevenuePoisha'], isBn),
        accent: BrandColors.dashboardGreen,
      ),
      _AnalyticsMetricCard(
        label: isBn ? 'শিক্ষার্থী ধরে রাখার হার' : 'Student Retention Rate',
        value: _fmtPct(m['studentRetentionRatePercentage'], isBn),
        subtitle:
            '${isBn ? 'সক্রিয় / মোট:' : 'Active / Total:'} ${_fmtCount(m['activeStudentsCount'], isBn)} / ${_fmtCount(m['totalStudentsCount'], isBn)}',
        accent: const Color(0xFF0284C7),
      ),
      _AnalyticsMetricCard(
        label: isBn ? 'মোট শাখা ও উপস্থিতি' : 'Total Branches & Attendance',
        value: _fmtCount(m['totalBranchesCount'], isBn),
        subtitle:
            '${isBn ? 'আজকের উপস্থিতি:' : 'Org attendance today:'} ${_fmtPct(m['orgAttendanceRatePercentage'], isBn)}',
        accent: BrandColors.darkSlate,
      ),
    ];
  }
}

class _AnalyticsMetricCard extends StatelessWidget {
  const _AnalyticsMetricCard({
    required this.label,
    required this.value,
    required this.accent,
    this.subtitle,
  });

  final String label;
  final String value;
  final Color accent;
  final String? subtitle;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: BrandColors.surfaceWhite,
        border: Border(
          left: BorderSide(color: accent, width: 3),
          top: const BorderSide(color: BrandColors.borderLight),
          right: const BorderSide(color: BrandColors.borderLight),
          bottom: const BorderSide(color: BrandColors.borderLight),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: const TextStyle(
              fontSize: 11.5,
              fontWeight: FontWeight.w700,
              color: BrandColors.textMuted,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            value,
            style: TextStyle(
              fontSize: 24,
              fontWeight: FontWeight.w900,
              color: accent,
              height: 1.1,
            ),
          ),
          if (subtitle != null) ...[
            const SizedBox(height: 4),
            Text(
              subtitle!,
              style: const TextStyle(
                fontSize: 11,
                color: BrandColors.textSubtle,
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _SquareBtn extends StatelessWidget {
  const _SquareBtn({
    super.key,
    required this.label,
    required this.primary,
    required this.onTap,
    this.greenOutline = false,
  });

  final String label;
  final bool primary;
  final VoidCallback? onTap;
  final bool greenOutline;

  @override
  Widget build(BuildContext context) {
    final bg = primary ? BrandColors.dashboardGreen : BrandColors.surfaceWhite;
    final fg = primary
        ? Colors.white
        : (greenOutline ? BrandColors.dashboardGreen : BrandColors.textBody);
    final border = primary || greenOutline
        ? BrandColors.dashboardGreen
        : BrandColors.borderButton;
    return Material(
      color: bg,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.zero,
        side: BorderSide(color: border),
      ),
      child: InkWell(
        borderRadius: BorderRadius.zero,
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
          child: Text(
            label,
            style: TextStyle(
              fontSize: 11.5,
              fontWeight: FontWeight.w700,
              color: fg,
            ),
          ),
        ),
      ),
    );
  }
}

class _SaveReportDialog extends StatefulWidget {
  const _SaveReportDialog({
    required this.isBn,
    required this.api,
    required this.datasetId,
    required this.selectedFields,
    required this.includeSensitive,
  });

  final bool isBn;
  final ApiClient api;
  final String datasetId;
  final List<String> selectedFields;
  final bool includeSensitive;

  @override
  State<_SaveReportDialog> createState() => _SaveReportDialogState();
}

class _SaveReportDialogState extends State<_SaveReportDialog> {
  final _nameCtrl = TextEditingController();
  final _descCtrl = TextEditingController();
  bool _isPublic = false;
  bool _saving = false;
  String? _err;

  @override
  void dispose() {
    _nameCtrl.dispose();
    _descCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final name = _nameCtrl.text.trim();
    if (name.isEmpty) {
      setState(
        () => _err = widget.isBn
            ? 'রিপোর্টের নাম লিখুন।'
            : 'Report name is required.',
      );
      return;
    }
    setState(() {
      _saving = true;
      _err = null;
    });
    try {
      await widget.api.postJson(
        '/reporting/saved',
        data: {
          'name': name,
          if (_descCtrl.text.trim().isNotEmpty)
            'description': _descCtrl.text.trim(),
          'datasetId': widget.datasetId,
          'selectedFields': widget.selectedFields,
          'includeSensitive': widget.includeSensitive,
          'isPublic': _isPublic,
        },
      );
      if (mounted) Navigator.of(context).pop(true);
    } on ApiException catch (e) {
      if (mounted) {
        setState(() {
          _saving = false;
          _err = e.message;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final isBn = widget.isBn;
    return Dialog(
      backgroundColor: BrandColors.surfaceWhite,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.zero),
      child: Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: BrandColors.surfaceWhite,
          border: Border.all(color: BrandColors.borderLight),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              isBn ? 'রিপোর্ট সংরক্ষণ করুন' : 'Save Report Definition',
              style: const TextStyle(
                fontSize: 15,
                fontWeight: FontWeight.w800,
                color: BrandColors.darkInk,
              ),
            ),
            const SizedBox(height: 12),
            if (_err != null) ...[
              Text(
                _err!,
                style: const TextStyle(fontSize: 12, color: Color(0xFF9F1239)),
              ),
              const SizedBox(height: 8),
            ],
            TextField(
              controller: _nameCtrl,
              decoration: InputDecoration(
                isDense: true,
                labelText: isBn ? 'রিপোর্টের নাম *' : 'Report Name *',
                border: const OutlineInputBorder(
                  borderRadius: BorderRadius.zero,
                ),
              ),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: _descCtrl,
              decoration: InputDecoration(
                isDense: true,
                labelText: isBn ? 'বিবরণ (ঐচ্ছিক)' : 'Description (Optional)',
                border: const OutlineInputBorder(
                  borderRadius: BorderRadius.zero,
                ),
              ),
            ),
            const SizedBox(height: 8),
            InkWell(
              onTap: () => setState(() => _isPublic = !_isPublic),
              child: Row(
                children: [
                  Checkbox(
                    value: _isPublic,
                    activeColor: BrandColors.dashboardGreen,
                    shape: const RoundedRectangleBorder(
                      borderRadius: BorderRadius.zero,
                    ),
                    onChanged: (v) => setState(() => _isPublic = v ?? false),
                  ),
                  Text(
                    isBn ? 'সবার জন্য শেয়ার করুন' : 'Share with team',
                    style: const TextStyle(fontSize: 12),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 12),
            Row(
              mainAxisAlignment: MainAxisAlignment.end,
              children: [
                _SquareBtn(
                  label: isBn ? 'বাতিল' : 'Cancel',
                  primary: false,
                  onTap: () => Navigator.of(context).pop(false),
                ),
                const SizedBox(width: 8),
                _SquareBtn(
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

class _ScheduleReportDialog extends StatefulWidget {
  const _ScheduleReportDialog({
    required this.isBn,
    required this.api,
    required this.existingReportId,
    required this.datasetId,
    required this.selectedFields,
    required this.includeSensitive,
  });

  final bool isBn;
  final ApiClient api;
  final String existingReportId;
  final String datasetId;
  final List<String> selectedFields;
  final bool includeSensitive;

  @override
  State<_ScheduleReportDialog> createState() => _ScheduleReportDialogState();
}

class _ScheduleReportDialogState extends State<_ScheduleReportDialog> {
  final _emailCtrl = TextEditingController();
  String _freq = 'WEEKLY';
  String _format = 'CSV';
  bool _saving = false;
  String? _err;

  @override
  void dispose() {
    _emailCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final email = _emailCtrl.text.trim();
    if (email.isEmpty || !email.contains('@')) {
      setState(
        () => _err = widget.isBn
            ? 'সঠিক ইমেইল ঠিকানা দিন।'
            : 'Enter a valid recipient email.',
      );
      return;
    }
    setState(() {
      _saving = true;
      _err = null;
    });
    try {
      var defId = widget.existingReportId;
      if (defId.isEmpty) {
        final created = await widget.api.postJson(
          '/reporting/saved',
          data: {
            'name': 'Scheduled ${widget.datasetId} Report',
            'datasetId': widget.datasetId,
            'selectedFields': widget.selectedFields,
            'includeSensitive': widget.includeSensitive,
            'isPublic': false,
          },
        );
        defId = (created['id'] ?? '').toString();
      }
      await widget.api.postJson(
        '/reporting/schedules',
        data: {
          'reportDefinitionId': defId,
          'frequency': _freq,
          'format': _format,
          'recipientEmails': [email],
          'includeSensitive': widget.includeSensitive,
        },
      );
      if (mounted) Navigator.of(context).pop(true);
    } on ApiException catch (e) {
      if (mounted) {
        setState(() {
          _saving = false;
          _err = e.message;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final isBn = widget.isBn;
    return Dialog(
      backgroundColor: BrandColors.surfaceWhite,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.zero),
      child: Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: BrandColors.surfaceWhite,
          border: Border.all(color: BrandColors.borderLight),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              isBn ? 'রিপোর্ট শিডিউল করুন' : 'Schedule Automated Report',
              style: const TextStyle(
                fontSize: 15,
                fontWeight: FontWeight.w800,
                color: BrandColors.darkInk,
              ),
            ),
            const SizedBox(height: 12),
            if (_err != null) ...[
              Text(
                _err!,
                style: const TextStyle(fontSize: 12, color: Color(0xFF9F1239)),
              ),
              const SizedBox(height: 8),
            ],
            Row(
              children: [
                Expanded(
                  child: DropdownButtonFormField<String>(
                    initialValue: _freq,
                    isDense: true,
                    decoration: const InputDecoration(
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.zero,
                      ),
                    ),
                    items: const [
                      DropdownMenuItem(value: 'DAILY', child: Text('DAILY')),
                      DropdownMenuItem(value: 'WEEKLY', child: Text('WEEKLY')),
                      DropdownMenuItem(
                        value: 'MONTHLY',
                        child: Text('MONTHLY'),
                      ),
                    ],
                    onChanged: (v) {
                      if (v != null) setState(() => _freq = v);
                    },
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: DropdownButtonFormField<String>(
                    initialValue: _format,
                    isDense: true,
                    decoration: const InputDecoration(
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.zero,
                      ),
                    ),
                    items: const [
                      DropdownMenuItem(value: 'CSV', child: Text('CSV')),
                      DropdownMenuItem(value: 'XLSX', child: Text('XLSX')),
                      DropdownMenuItem(value: 'PDF', child: Text('PDF')),
                    ],
                    onChanged: (v) {
                      if (v != null) setState(() => _format = v);
                    },
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            TextField(
              controller: _emailCtrl,
              keyboardType: TextInputType.emailAddress,
              decoration: InputDecoration(
                isDense: true,
                labelText: isBn ? 'প্রাপকের ইমেইল *' : 'Recipient Email *',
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
                  primary: false,
                  onTap: () => Navigator.of(context).pop(false),
                ),
                const SizedBox(width: 8),
                _SquareBtn(
                  label: _saving
                      ? (isBn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...')
                      : (isBn ? 'শিডিউল চালু করুন' : 'Activate'),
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
