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

enum _ExamTab { marks, schedules, publish, reportCards }

class _ExamItem {
  const _ExamItem({
    required this.id,
    required this.name,
    required this.examType,
    required this.startDate,
    required this.endDate,
    required this.status,
  });

  final String id;
  final String name;
  final String examType;
  final String startDate;
  final String endDate;
  final String status;
}

class _ScheduleItem {
  const _ScheduleItem({
    required this.id,
    required this.examId,
    required this.levelId,
    required this.sectionId,
    required this.subjectId,
    required this.examDate,
    required this.startTime,
    required this.endTime,
    required this.roomNumber,
    required this.maxMarks,
    required this.passMarks,
    required this.levelNameEn,
    required this.levelNameBn,
    required this.subjectNameEn,
    required this.subjectNameBn,
  });

  final String id;
  final String examId;
  final String levelId;
  final String? sectionId;
  final String subjectId;
  final String examDate;
  final String startTime;
  final String endTime;
  final String roomNumber;
  final int maxMarks; // hundredths, e.g. 10000 = 100
  final int passMarks;
  final String levelNameEn;
  final String levelNameBn;
  final String subjectNameEn;
  final String subjectNameBn;

  int get maxMarksWhole => (maxMarks / 100).round();
  int get passMarksWhole => (passMarks / 100).round();

  String displayLevel(bool isBn) => isBn
      ? (levelNameBn.isNotEmpty ? levelNameBn : levelNameEn)
      : (levelNameEn.isNotEmpty ? levelNameEn : levelNameBn);

  String displaySubject(bool isBn) => isBn
      ? (subjectNameBn.isNotEmpty ? subjectNameBn : subjectNameEn)
      : (subjectNameEn.isNotEmpty ? subjectNameEn : subjectNameBn);
}

class _OptionItem {
  const _OptionItem({
    required this.id,
    required this.nameEn,
    required this.nameBn,
    this.code = '',
    this.scaleType = '',
  });

  final String id;
  final String nameEn;
  final String nameBn;
  final String code;
  final String scaleType;

  String displayName(bool isBn) => isBn
      ? (nameBn.isNotEmpty ? nameBn : nameEn)
      : (nameEn.isNotEmpty ? nameEn : nameBn);
}

class _MarkRow {
  _MarkRow({
    required this.studentId,
    required this.nameEn,
    required this.nameBn,
    required this.roll,
    required this.obtainedMarks,
    this.letterGrade,
    this.isAbsent = false,
    this.isWithheld = false,
  });

  final String studentId;
  final String nameEn;
  final String nameBn;
  final String roll;
  String obtainedMarks;
  final String? letterGrade;
  bool isAbsent;
  bool isWithheld;
}

class _PresetCfg {
  const _PresetCfg({
    required this.key,
    required this.nameEn,
    required this.nameBn,
    required this.policyName,
    required this.policyCode,
    required this.passMarkPercentage,
    required this.descEn,
    required this.descBn,
  });

  final String key;
  final String nameEn;
  final String nameBn;
  final String policyName;
  final String policyCode;
  final int passMarkPercentage;
  final String descEn;
  final String descBn;
}

const List<_PresetCfg> _presets = [
  _PresetCfg(
    key: 'GPA_5',
    nameEn: 'Bangladesh GPA 5.0',
    nameBn: 'বাংলাদেশ GPA 5.0',
    policyName: 'Bangladesh National GPA 5.0 Policy',
    policyCode: 'BD_GPA_5',
    passMarkPercentage: 3300,
    descEn: 'School, Madrasa & College (A+ to F, 33% pass mark)',
    descBn: 'স্কুল, মাদ্রাসা ও কলেজ (A+ থেকে F, ৩৩% পাস নম্বর)',
  ),
  _PresetCfg(
    key: 'CGPA_4',
    nameEn: 'UGC / Polytechnic CGPA 4.0',
    nameBn: 'পলিটেকনিক / বিশ্ববিদ্যালয় CGPA 4.0',
    policyName: 'Polytechnic & UGC CGPA 4.0 Policy',
    policyCode: 'BD_CGPA_4',
    passMarkPercentage: 4000,
    descEn: 'Polytechnic & Higher Ed (4.00 scale, 40% pass mark)',
    descBn: 'পলিটেকনিক ও উচ্চশিক্ষা (৪.০০ স্কেল, ৪০% পাস নম্বর)',
  ),
  _PresetCfg(
    key: 'PERCENTAGE',
    nameEn: 'Percentage Pass / Fail',
    nameBn: 'শতকরা পাস / ফেল',
    policyName: 'Percentage Pass/Fail Policy',
    policyCode: 'BD_PERCENTAGE',
    passMarkPercentage: 3300,
    descEn: 'KG & Primary simple pass/fail (33% pass mark)',
    descBn: 'কেজি ও প্রাইমারি সহজ পাস/ফেল (৩৩% পাস নম্বর)',
  ),
];

String _dhakaDateIso() {
  final now = DateTime.now().toUtc().add(const Duration(hours: 6));
  return '${now.year}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}';
}

/// Mobile Exams & Results screen matching web `/dashboard/exams` in strict
/// 4-corner sharp style (`BorderRadius.zero`), PeopleDesk green accents,
/// RBAC gating, and event-driven RAM caching.
class ExamsScreen extends ConsumerStatefulWidget {
  const ExamsScreen({super.key});

  @override
  ConsumerState<ExamsScreen> createState() => _ExamsScreenState();
}

class _ExamsScreenState extends ConsumerState<ExamsScreen> {
  _ExamTab _activeTab = _ExamTab.marks;

  List<_ExamItem> _exams = const [];
  List<_ScheduleItem> _schedules = const [];
  List<_OptionItem> _years = const [];
  List<_OptionItem> _levels = const [];
  List<_OptionItem> _subjects = const [];
  List<_OptionItem> _policies = const [];
  List<_OptionItem> _allStudents = const [];

  String _selectedExamId = '';
  String _selectedScheduleId = '';
  List<_MarkRow> _markRows = [];

  bool _loading = true;
  bool _loadingMarks = false;
  bool _submitting = false;
  String? _creatingPolicyKey;
  bool _showPolicySetup = false;
  String? _errorMsg;
  String? _successMsg;

  // Create Exam controllers
  final TextEditingController _examNameCtrl = TextEditingController();
  late final TextEditingController _examStartCtrl;
  late final TextEditingController _examEndCtrl;
  String _examType = 'TERM';
  String _examYearId = '';
  String _examPolicyId = '';

  // Create Schedule controllers
  String _schedLevelId = '';
  String _schedSubjectId = '';
  late final TextEditingController _schedDateCtrl;
  final TextEditingController _schedStartCtrl = TextEditingController(
    text: '10:00',
  );
  final TextEditingController _schedEndCtrl = TextEditingController(
    text: '13:00',
  );
  final TextEditingController _schedMaxCtrl = TextEditingController(
    text: '100',
  );
  final TextEditingController _schedPassCtrl = TextEditingController(
    text: '33',
  );
  final TextEditingController _schedRoomCtrl = TextEditingController();

  // Publish & Report Cards
  String _publishLevelId = '';
  String _reportStudentId = '';

  @override
  void initState() {
    super.initState();
    final today = _dhakaDateIso();
    _examStartCtrl = TextEditingController(text: today);
    _examEndCtrl = TextEditingController(text: today);
    _schedDateCtrl = TextEditingController(text: today);
    Future.microtask(() => _loadMetadata(forceRefresh: false));
  }

  @override
  void dispose() {
    _examNameCtrl.dispose();
    _examStartCtrl.dispose();
    _examEndCtrl.dispose();
    _schedDateCtrl.dispose();
    _schedStartCtrl.dispose();
    _schedEndCtrl.dispose();
    _schedMaxCtrl.dispose();
    _schedPassCtrl.dispose();
    _schedRoomCtrl.dispose();
    super.dispose();
  }

  List<Map<String, dynamic>> _extractMaps(dynamic raw) {
    if (raw is List) return raw.whereType<Map<String, dynamic>>().toList();
    if (raw is Map<String, dynamic>) {
      for (final k in const ['data', 'items', 'marks']) {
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
            .getJson('/exams', forceRefresh: forceRefresh)
            .catchError((_) => <String, dynamic>{}),
        api
            .getJson('/academic-structure/years', forceRefresh: forceRefresh)
            .catchError((_) => <String, dynamic>{}),
        api
            .getJson('/academic-structure/levels', forceRefresh: forceRefresh)
            .catchError((_) => <String, dynamic>{}),
        api
            .getJson('/academic-structure/subjects', forceRefresh: forceRefresh)
            .catchError((_) => <String, dynamic>{}),
        api
            .getJson('/grading/policies', forceRefresh: forceRefresh)
            .catchError((_) => <String, dynamic>{}),
        api
            .getJson(
              '/students',
              queryParameters: const {'limit': 100},
              forceRefresh: forceRefresh,
            )
            .catchError((_) => <String, dynamic>{}),
      ]);

      final exams = _extractMaps(res[0]).map((e) {
        final sRaw = (e['startDate'] ?? '').toString();
        final eRaw = (e['endDate'] ?? '').toString();
        return _ExamItem(
          id: (e['id'] ?? '').toString(),
          name: (e['name'] ?? '').toString(),
          examType: (e['examType'] ?? 'TERM').toString(),
          startDate: sRaw.contains('T') ? sRaw.split('T').first : sRaw,
          endDate: eRaw.contains('T') ? eRaw.split('T').first : eRaw,
          status: (e['status'] ?? '').toString(),
        );
      }).where((e) => e.id.isNotEmpty).toList();

      List<_OptionItem> parseOpts(Map<String, dynamic> m) =>
          _extractMaps(m).map((o) {
            final en = (o['name'] ?? o['nameEn'] ?? '').toString();
            final bn = (o['nameBn'] ?? en).toString();
            return _OptionItem(
              id: (o['id'] ?? '').toString(),
              nameEn: en.isNotEmpty ? en : bn,
              nameBn: bn.isNotEmpty ? bn : en,
              code: (o['code'] ?? o['studentCode'] ?? '').toString(),
              scaleType: (o['scaleType'] ?? '').toString(),
            );
          }).where((o) => o.id.isNotEmpty).toList();

      final years = parseOpts(res[1]);
      final levels = parseOpts(res[2]);
      final subjects = parseOpts(res[3]);
      final policies = parseOpts(res[4]);
      final students = parseOpts(res[5]);

      if (!mounted) return;
      final nextExamId = exams.any((e) => e.id == _selectedExamId)
          ? _selectedExamId
          : (exams.isNotEmpty ? exams.first.id : '');

      setState(() {
        _exams = exams;
        _years = years;
        _levels = levels;
        _subjects = subjects;
        _policies = policies;
        _allStudents = students;
        _selectedExamId = nextExamId;
        if (_examYearId.isEmpty && years.isNotEmpty) {
          _examYearId = years.first.id;
        }
        if (_schedLevelId.isEmpty && levels.isNotEmpty) {
          _schedLevelId = levels.first.id;
        }
        if (_schedSubjectId.isEmpty && subjects.isNotEmpty) {
          _schedSubjectId = subjects.first.id;
        }
        if (_examPolicyId.isEmpty && policies.isNotEmpty) {
          _examPolicyId = policies.first.id;
        }
        if (_reportStudentId.isEmpty && students.isNotEmpty) {
          _reportStudentId = students.first.id;
        }
      });

      if (nextExamId.isNotEmpty) {
        await _loadSchedules(nextExamId, forceRefresh: forceRefresh);
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _loadSchedules(
    String examId, {
    required bool forceRefresh,
  }) async {
    if (examId.isEmpty) {
      if (mounted) {
        setState(() {
          _schedules = const [];
          _selectedScheduleId = '';
          _markRows = [];
        });
      }
      return;
    }
    final api = ref.read(apiClientProvider);
    try {
      final res = await api.getJson(
        '/exams/${Uri.encodeComponent(examId)}/schedules',
        forceRefresh: forceRefresh,
      );
      final list = _extractMaps(res).map((s) {
        final lvl = s['level'] is Map<String, dynamic>
            ? s['level'] as Map<String, dynamic>
            : null;
        final sub = s['subject'] is Map<String, dynamic>
            ? s['subject'] as Map<String, dynamic>
            : null;
        final dtRaw = (s['examDate'] ?? '').toString();
        return _ScheduleItem(
          id: (s['id'] ?? '').toString(),
          examId: (s['examId'] ?? examId).toString(),
          levelId: (s['levelId'] ?? '').toString(),
          sectionId: s['sectionId']?.toString(),
          subjectId: (s['subjectId'] ?? '').toString(),
          examDate: dtRaw.contains('T') ? dtRaw.split('T').first : dtRaw,
          startTime: (s['startTime'] ?? '').toString(),
          endTime: (s['endTime'] ?? '').toString(),
          roomNumber: (s['roomNumber'] ?? '').toString(),
          maxMarks: int.tryParse('${s['maxMarks'] ?? 10000}') ?? 10000,
          passMarks: int.tryParse('${s['passMarks'] ?? 3300}') ?? 3300,
          levelNameEn: (lvl?['name'] ?? '').toString(),
          levelNameBn: (lvl?['nameBn'] ?? lvl?['name'] ?? '').toString(),
          subjectNameEn: (sub?['name'] ?? '').toString(),
          subjectNameBn: (sub?['nameBn'] ?? sub?['name'] ?? '').toString(),
        );
      }).where((s) => s.id.isNotEmpty).toList();

      if (!mounted) return;
      final nextSchedId = list.any((s) => s.id == _selectedScheduleId)
          ? _selectedScheduleId
          : (list.isNotEmpty ? list.first.id : '');
      setState(() {
        _schedules = list;
        _selectedScheduleId = nextSchedId;
      });
      if (nextSchedId.isNotEmpty) {
        await _loadMarksGrid(nextSchedId, forceRefresh: forceRefresh);
      } else {
        setState(() => _markRows = []);
      }
    } catch (_) {
      if (mounted) {
        setState(() {
          _schedules = const [];
          _selectedScheduleId = '';
          _markRows = [];
        });
      }
    }
  }

  Future<void> _loadMarksGrid(
    String scheduleId, {
    required bool forceRefresh,
  }) async {
    final sched = _schedules.where((s) => s.id == scheduleId).firstOrNull;
    if (sched == null) return;
    final api = ref.read(apiClientProvider);
    if (mounted) setState(() => _loadingMarks = true);
    try {
      final qp = <String, dynamic>{'limit': 100};
      if (sched.levelId.isNotEmpty) qp['levelId'] = sched.levelId;
      if (sched.sectionId != null && sched.sectionId!.isNotEmpty) {
        qp['sectionId'] = sched.sectionId;
      }

      final res = await Future.wait<Map<String, dynamic>>([
        api
            .getJson('/students', queryParameters: qp, forceRefresh: forceRefresh)
            .catchError((_) => <String, dynamic>{}),
        api
            .getJson(
              '/exams/schedules/${Uri.encodeComponent(scheduleId)}/marks',
              forceRefresh: forceRefresh,
            )
            .catchError((_) => <String, dynamic>{}),
      ]);

      final existingMap = <String, Map<String, dynamic>>{};
      for (final m in _extractMaps(res[1])) {
        final sid = (m['studentId'] ?? '').toString();
        if (sid.isNotEmpty) existingMap[sid] = m;
      }

      final students = _extractMaps(res[0]);
      final rows = <_MarkRow>[];
      for (var i = 0; i < students.length; i++) {
        final s = students[i];
        final id = (s['id'] ?? '').toString();
        if (id.isEmpty) continue;
        final saved = existingMap[id];
        final isAbsent = saved?['isAbsent'] == true;
        final isWithheld = saved?['isWithheld'] == true;
        String obtainedStr = '';
        if (saved != null && !isAbsent) {
          final rawVal =
              saved['totalObtained'] ??
              saved['totalObtainedMarks'] ??
              saved['obtainedMarks'] ??
              0;
          final numVal = double.tryParse('$rawVal') ?? 0;
          final whole = numVal / 100.0;
          obtainedStr = whole == whole.roundToDouble()
              ? '${whole.round()}'
              : whole.toStringAsFixed(1);
        }
        rows.add(
          _MarkRow(
            studentId: id,
            nameEn: (s['nameEn'] ?? s['nameBn'] ?? 'Student').toString(),
            nameBn: (s['nameBn'] ?? s['nameEn'] ?? 'শিক্ষার্থী').toString(),
            roll: (s['currentRollNumber'] ?? '${i + 1}').toString(),
            obtainedMarks: obtainedStr,
            letterGrade: saved?['letterGrade']?.toString(),
            isAbsent: isAbsent,
            isWithheld: isWithheld,
          ),
        );
      }

      if (mounted) setState(() => _markRows = rows);
    } finally {
      if (mounted) setState(() => _loadingMarks = false);
    }
  }

  Future<void> _quickCreatePolicy(_PresetCfg cfg, bool isBn) async {
    final api = ref.read(apiClientProvider);
    setState(() {
      _creatingPolicyKey = cfg.key;
      _errorMsg = null;
      _successMsg = null;
    });
    try {
      final scalesRes = await api
          .getJson('/grading/scales', forceRefresh: true)
          .catchError((_) => <String, dynamic>{});
      final scales = _extractMaps(scalesRes);
      String scaleId = '';
      for (final sc in scales) {
        if ('${sc['scaleType'] ?? ''}' == cfg.key) {
          scaleId = '${sc['id'] ?? ''}';
          break;
        }
      }
      if (scaleId.isEmpty) {
        final created = await api.postJson(
          '/grading/scales/preset/${Uri.encodeComponent(cfg.key)}',
          data: const <String, dynamic>{},
        );
        scaleId = '${created['id'] ?? ''}';
      }
      if (scaleId.isEmpty) {
        throw const ApiException(
          statusCode: 400,
          errorCode: 'SCALE_MISSING',
          message: 'Could not resolve grade scale ID.',
        );
      }

      final hasCode = _policies.any((p) => p.code == cfg.policyCode);
      final uniqueCode = hasCode
          ? '${cfg.policyCode}_${DateTime.now().millisecondsSinceEpoch % 10000}'
          : cfg.policyCode;

      final createdPolicy = await api.postJson(
        '/grading/policies',
        data: {
          'name': cfg.policyName,
          'code': uniqueCode,
          'gradeScaleId': scaleId,
          'passMarkPercentage': cfg.passMarkPercentage,
          'componentPassRequired': true,
          'failAnySubjectFailsAll': true,
          'isDefault': _policies.isEmpty,
        },
      );

      if (!mounted) return;
      setState(() {
        if ('${createdPolicy['id'] ?? ''}'.isNotEmpty) {
          _examPolicyId = '${createdPolicy['id']}';
        }
        _showPolicySetup = false;
        _successMsg = isBn
            ? 'গ্রেডিং নীতি "${cfg.nameBn}" সফলভাবে তৈরি ও নির্বাচিত হয়েছে!'
            : 'Grading policy "${cfg.policyName}" created and selected!';
      });
      await _loadMetadata(forceRefresh: true);
    } on ApiException catch (e) {
      if (mounted) setState(() => _errorMsg = e.message);
    } finally {
      if (mounted) setState(() => _creatingPolicyKey = null);
    }
  }

  Future<void> _saveMarks(bool isBn) async {
    final sched = _schedules
        .where((s) => s.id == _selectedScheduleId)
        .firstOrNull;
    if (sched == null || _markRows.isEmpty) return;

    setState(() {
      _submitting = true;
      _errorMsg = null;
      _successMsg = null;
    });
    try {
      await ref.read(apiClientProvider).postJson(
        '/exams/marks/bulk',
        data: {
          'examScheduleId': sched.id,
          'marks': _markRows.map((r) {
            final parsed = double.tryParse(r.obtainedMarks) ?? 0;
            return {
              'studentId': r.studentId,
              'isAbsent': r.isAbsent,
              'isWithheld': r.isWithheld,
              'componentMarks': [
                {
                  'componentId': 'total',
                  'name': 'Total',
                  'maxMarks': sched.maxMarks,
                  'passMarks': sched.passMarks,
                  'obtainedMarks': r.isAbsent ? 0 : (parsed * 100).round(),
                  'isAbsent': r.isAbsent,
                  'isWithheld': r.isWithheld,
                },
              ],
            };
          }).toList(),
        },
      );
      if (!mounted) return;
      setState(() {
        _successMsg = isBn
            ? 'নম্বর ডাটাবেসে সফলভাবে সংরক্ষিত হয়েছে।'
            : 'Marks saved to database successfully.';
      });
      await _loadMarksGrid(sched.id, forceRefresh: true);
    } on ApiException catch (e) {
      if (mounted) setState(() => _errorMsg = e.message);
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Future<void> _createExam(bool isBn) async {
    if (_examNameCtrl.text.trim().isEmpty ||
        _examYearId.isEmpty ||
        _examPolicyId.isEmpty) {
      return;
    }
    setState(() {
      _submitting = true;
      _errorMsg = null;
      _successMsg = null;
    });
    try {
      final created = await ref.read(apiClientProvider).postJson(
        '/exams',
        data: {
          'name': _examNameCtrl.text.trim(),
          'examType': _examType,
          'academicYearId': _examYearId,
          'gradingPolicyId': _examPolicyId,
          'startDate': _examStartCtrl.text.trim(),
          'endDate': _examEndCtrl.text.trim(),
        },
      );
      if (!mounted) return;
      _examNameCtrl.clear();
      setState(() {
        if ('${created['id'] ?? ''}'.isNotEmpty) {
          _selectedExamId = '${created['id']}';
        }
        _successMsg = isBn
            ? 'পরীক্ষা সফলভাবে তৈরি হয়েছে।'
            : 'Exam created successfully.';
      });
      await _loadMetadata(forceRefresh: true);
    } on ApiException catch (e) {
      if (mounted) setState(() => _errorMsg = e.message);
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Future<void> _createSchedule(bool isBn) async {
    if (_selectedExamId.isEmpty ||
        _schedLevelId.isEmpty ||
        _schedSubjectId.isEmpty) {
      return;
    }
    setState(() {
      _submitting = true;
      _errorMsg = null;
      _successMsg = null;
    });
    try {
      final maxM = ((double.tryParse(_schedMaxCtrl.text.trim()) ?? 100) * 100)
          .round();
      final passM = ((double.tryParse(_schedPassCtrl.text.trim()) ?? 33) * 100)
          .round();
      await ref.read(apiClientProvider).postJson(
        '/exams/schedules',
        data: {
          'examId': _selectedExamId,
          'levelId': _schedLevelId,
          'subjectId': _schedSubjectId,
          'examDate': _schedDateCtrl.text.trim(),
          'startTime': _schedStartCtrl.text.trim(),
          'endTime': _schedEndCtrl.text.trim(),
          'maxMarks': maxM,
          'passMarks': passM,
          if (_schedRoomCtrl.text.trim().isNotEmpty)
            'roomNumber': _schedRoomCtrl.text.trim(),
          'marksDistribution': const <dynamic>[],
        },
      );
      if (!mounted) return;
      _schedRoomCtrl.clear();
      setState(() {
        _successMsg = isBn ? 'পরীক্ষার রুটিন যোগ হয়েছে।' : 'Exam schedule added.';
      });
      await _loadSchedules(_selectedExamId, forceRefresh: true);
    } on ApiException catch (e) {
      if (mounted) setState(() => _errorMsg = e.message);
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Future<void> _publishResults(bool isBn) async {
    if (_selectedExamId.isEmpty) return;
    setState(() {
      _submitting = true;
      _errorMsg = null;
      _successMsg = null;
    });
    try {
      await ref.read(apiClientProvider).postJson(
        '/exams/results/publish',
        data: {
          'examId': _selectedExamId,
          if (_publishLevelId.isNotEmpty) 'levelId': _publishLevelId,
        },
      );
      if (!mounted) return;
      setState(() {
        _successMsg = isBn
            ? 'পরীক্ষার ফলাফল সফলভাবে প্রকাশিত হয়েছে।'
            : 'Exam results published successfully.';
      });
      await _loadMetadata(forceRefresh: true);
    } on ApiException catch (e) {
      if (mounted) setState(() => _errorMsg = e.message);
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Future<void> _openReportPdf({required bool inline}) async {
    if (_selectedExamId.isEmpty || _reportStudentId.isEmpty) return;
    final suffix = inline ? '?inline=1' : '';
    final url =
        '${AppConfig.apiBaseUrl}/exams/${Uri.encodeComponent(_selectedExamId)}/results/students/${Uri.encodeComponent(_reportStudentId)}/pdf$suffix';
    final uri = Uri.tryParse(url);
    if (uri != null && await canLaunchUrl(uri)) {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isBn = ref.watch(appStringsProvider).isBn;
    final user = ref.watch(authProvider).user;

    final canEnterMarks =
        user != null &&
        (user.isPrincipalOrAdmin || user.hasPermission('marks.enter'));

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
              key: const Key('exams_header_card'),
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
                              ? 'পরীক্ষা, নম্বর এন্ট্রি ও ফলাফল'
                              : 'Exams & Results',
                          style: const TextStyle(
                            fontSize: 18,
                            fontWeight: FontWeight.w800,
                            color: BrandColors.darkInk,
                          ),
                        ),
                        const SizedBox(height: 3),
                        Text(
                          isBn
                              ? 'পরীক্ষা ও রুটিন তৈরি, নম্বর এন্ট্রি, ফলাফল প্রকাশ এবং রিপোর্ট কার্ড দেখুন।'
                              : 'Create exams & schedules, enter marks, publish results, and view student report cards.',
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
                    key: const Key('exams_tab_marks'),
                    label: isBn ? '১. নম্বর এন্ট্রি' : '1. Marks Entry',
                    primary: _activeTab == _ExamTab.marks,
                    onTap: () => setState(() => _activeTab = _ExamTab.marks),
                  ),
                  _SquareBtn(
                    key: const Key('exams_tab_schedules'),
                    label: isBn
                        ? '২. পরীক্ষা ও রুটিন (${_fmtNum(_exams.length, true)})'
                        : '2. Exams & Schedules (${_exams.length})',
                    primary: _activeTab == _ExamTab.schedules,
                    onTap: () =>
                        setState(() => _activeTab = _ExamTab.schedules),
                  ),
                  _SquareBtn(
                    key: const Key('exams_tab_publish'),
                    label: isBn ? '৩. ফলাফল প্রকাশ' : '3. Publish Results',
                    primary: _activeTab == _ExamTab.publish,
                    onTap: () => setState(() => _activeTab = _ExamTab.publish),
                  ),
                  _SquareBtn(
                    key: const Key('exams_tab_report_cards'),
                    label: isBn ? '৪. রিপোর্ট কার্ড' : '4. Report Cards',
                    primary: _activeTab == _ExamTab.reportCards,
                    onTap: () =>
                        setState(() => _activeTab = _ExamTab.reportCards),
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

            // 3. Active Tab Content
            if (_activeTab == _ExamTab.marks)
              _buildMarksTab(isBn: isBn, canEnterMarks: canEnterMarks)
            else if (_activeTab == _ExamTab.schedules)
              _buildSchedulesTab(isBn: isBn)
            else if (_activeTab == _ExamTab.publish)
              _buildPublishTab(isBn: isBn)
            else
              _buildReportCardsTab(isBn: isBn),
          ],
        ),
      ),
    );
  }

  Widget _buildMarksTab({required bool isBn, required bool canEnterMarks}) {
    if (!canEnterMarks) {
      return Container(
        key: const Key('marks_permission_denied'),
        width: double.infinity,
        padding: const EdgeInsets.all(18),
        decoration: BoxDecoration(
          color: BrandColors.surfaceWhite,
          border: Border.all(color: BrandColors.borderLight),
        ),
        child: Text(
          isBn
              ? 'নম্বর এন্ট্রি করার অনুমতি আপনার নেই।'
              : 'You do not have permission to enter marks.',
          style: const TextStyle(fontSize: 12.5, color: Color(0xFFBE123C)),
        ),
      );
    }

    final currentSched = _schedules
        .where((s) => s.id == _selectedScheduleId)
        .firstOrNull;
    final maxDisplay = currentSched?.maxMarksWhole ?? 100;

    return Container(
      key: const Key('exams_marks_section'),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: BrandColors.surfaceWhite,
        border: Border.all(color: BrandColors.borderLight),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          DropdownButtonFormField<String>(
            initialValue: _exams.any((e) => e.id == _selectedExamId)
                ? _selectedExamId
                : null,
            isDense: true,
            isExpanded: true,
            decoration: InputDecoration(
              labelText: isBn ? 'পরীক্ষা নির্বাচন করুন *' : 'Select Exam *',
              border: const OutlineInputBorder(borderRadius: BorderRadius.zero),
              hintText: isBn
                  ? 'আগে ট্যাব ২-এ পরীক্ষা তৈরি করুন'
                  : 'Create an exam in Tab 2 first',
            ),
            items: _exams
                .map(
                  (e) => DropdownMenuItem(
                    value: e.id,
                    child: Text(e.name, overflow: TextOverflow.ellipsis),
                  ),
                )
                .toList(),
            onChanged: (v) {
              if (v != null) {
                setState(() => _selectedExamId = v);
                _loadSchedules(v, forceRefresh: false);
              }
            },
          ),
          const SizedBox(height: 10),
          DropdownButtonFormField<String>(
            initialValue: _schedules.any((s) => s.id == _selectedScheduleId)
                ? _selectedScheduleId
                : null,
            isDense: true,
            isExpanded: true,
            decoration: InputDecoration(
              labelText: isBn
                  ? 'বিষয় ও শ্রেণির রুটিন *'
                  : 'Select Subject Schedule *',
              border: const OutlineInputBorder(borderRadius: BorderRadius.zero),
              hintText: isBn
                  ? 'আগে ট্যাব ২-এ রুটিন যোগ করুন'
                  : 'Add a schedule in Tab 2 first',
            ),
            items: _schedules
                .map(
                  (sc) => DropdownMenuItem(
                    value: sc.id,
                    child: Text(
                      '${sc.displayLevel(isBn)} — ${sc.displaySubject(isBn)} (${isBn ? 'পূর্ণমান' : 'Max'}: ${_fmtNum(sc.maxMarksWhole, isBn)})',
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                )
                .toList(),
            onChanged: (v) {
              if (v != null) {
                setState(() => _selectedScheduleId = v);
                _loadMarksGrid(v, forceRefresh: false);
              }
            },
          ),
          const SizedBox(height: 12),
          if (_loading || _loadingMarks)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 28),
              child: Center(
                child: CircularProgressIndicator(
                  strokeWidth: 2,
                  color: BrandColors.dashboardGreen,
                ),
              ),
            )
          else if (_markRows.isEmpty)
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
                        ? 'কোনো শিক্ষার্থী বা পরীক্ষার রুটিন পাওয়া যায়নি। আগে ট্যাব ২ থেকে পরীক্ষা ও রুটিন তৈরি করুন।'
                        : 'No students or exam schedule found. Create an Exam & Schedule in Tab 2 first.',
                    textAlign: TextAlign.center,
                    style: const TextStyle(
                      fontSize: 12,
                      color: BrandColors.textMuted,
                    ),
                  ),
                  const SizedBox(height: 10),
                  _SquareBtn(
                    label: isBn
                        ? 'পরীক্ষা ও রুটিন ট্যাবে যান'
                        : 'Go to Exams & Schedules',
                    primary: true,
                    onTap: () =>
                        setState(() => _activeTab = _ExamTab.schedules),
                  ),
                ],
              ),
            )
          else ...[
            ..._markRows.map((row) {
              return Container(
                key: Key('mark_row_${row.studentId}'),
                margin: const EdgeInsets.only(bottom: 8),
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: BrandColors.surfaceWhite,
                  border: Border.all(color: BrandColors.borderLight),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 6,
                            vertical: 2,
                          ),
                          color: BrandColors.surfaceBand,
                          child: Text(
                            '#${row.roll}',
                            style: const TextStyle(
                              fontFamily: 'monospace',
                              fontSize: 11,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            isBn ? row.nameBn : row.nameEn,
                            style: const TextStyle(
                              fontSize: 13,
                              fontWeight: FontWeight.w700,
                              color: BrandColors.darkInk,
                            ),
                          ),
                        ),
                        if (row.letterGrade != null &&
                            row.letterGrade!.isNotEmpty)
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
                              row.letterGrade!,
                              style: const TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w800,
                                color: BrandColors.dashboardGreen,
                              ),
                            ),
                          ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Row(
                      children: [
                        SizedBox(
                          width: 110,
                          child: TextFormField(
                            key: Key('mark_input_${row.studentId}'),
                            initialValue: row.isAbsent ? '' : row.obtainedMarks,
                            enabled: !row.isAbsent,
                            keyboardType: const TextInputType.numberWithOptions(
                              decimal: true,
                            ),
                            decoration: InputDecoration(
                              isDense: true,
                              hintText: '0–$maxDisplay',
                              border: const OutlineInputBorder(
                                borderRadius: BorderRadius.zero,
                              ),
                              contentPadding: const EdgeInsets.symmetric(
                                horizontal: 8,
                                vertical: 8,
                              ),
                            ),
                            onChanged: (v) {
                              final parsed = double.tryParse(v);
                              if (v.isNotEmpty &&
                                  (parsed == null ||
                                      parsed < 0 ||
                                      parsed > maxDisplay)) {
                                setState(() {
                                  _errorMsg = isBn
                                      ? 'প্রাপ্ত নম্বর ০ থেকে $maxDisplay এর মধ্যে হতে হবে।'
                                      : 'Obtained marks must be between 0 and $maxDisplay.';
                                });
                                return;
                              }
                              setState(() {
                                _errorMsg = null;
                                row.obtainedMarks = v;
                              });
                            },
                          ),
                        ),
                        const SizedBox(width: 10),
                        InkWell(
                          onTap: () =>
                              setState(() => row.isAbsent = !row.isAbsent),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              SizedBox(
                                width: 20,
                                height: 20,
                                child: Checkbox(
                                  value: row.isAbsent,
                                  activeColor: BrandColors.dashboardGreen,
                                  shape: const RoundedRectangleBorder(
                                    borderRadius: BorderRadius.zero,
                                  ),
                                  onChanged: (v) => setState(
                                    () => row.isAbsent = v ?? false,
                                  ),
                                ),
                              ),
                              const SizedBox(width: 4),
                              Text(
                                isBn ? 'অনুপস্থিত' : 'Absent',
                                style: const TextStyle(fontSize: 11.5),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 10),
                        InkWell(
                          onTap: () =>
                              setState(() => row.isWithheld = !row.isWithheld),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              SizedBox(
                                width: 20,
                                height: 20,
                                child: Checkbox(
                                  value: row.isWithheld,
                                  activeColor: BrandColors.dashboardGreen,
                                  shape: const RoundedRectangleBorder(
                                    borderRadius: BorderRadius.zero,
                                  ),
                                  onChanged: (v) => setState(
                                    () => row.isWithheld = v ?? false,
                                  ),
                                ),
                              ),
                              const SizedBox(width: 4),
                              Text(
                                isBn ? 'স্থগিত' : 'Withheld',
                                style: const TextStyle(fontSize: 11.5),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              );
            }),
            const SizedBox(height: 8),
            Align(
              alignment: Alignment.centerRight,
              child: _SquareBtn(
                key: const Key('save_marks_bulk_btn'),
                label: _submitting
                    ? (isBn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...')
                    : (isBn ? 'নম্বর সংরক্ষণ করুন' : 'Save Marks'),
                primary: true,
                onTap: _submitting ? null : () => _saveMarks(isBn),
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildSchedulesTab({required bool isBn}) {
    return Column(
      key: const Key('exams_schedules_section'),
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // 1-Click Grading Policy Quick Setup
        if (_policies.isEmpty || _showPolicySetup) ...[
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: BrandColors.surfaceWhite,
              border: Border(
                left: const BorderSide(
                  color: BrandColors.dashboardGreen,
                  width: 3,
                ),
                top: const BorderSide(color: Color(0xFFA7F3D0)),
                right: const BorderSide(color: Color(0xFFA7F3D0)),
                bottom: const BorderSide(color: Color(0xFFA7F3D0)),
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        isBn
                            ? 'দ্রুত সেটআপ: গ্রেডিং নীতি (১ ক্লিকে তৈরি করুন)'
                            : 'Quick Setup: Grading Policy (1-Click)',
                        style: const TextStyle(
                          fontSize: 13.5,
                          fontWeight: FontWeight.w800,
                          color: BrandColors.darkInk,
                        ),
                      ),
                    ),
                    if (_policies.isNotEmpty)
                      IconButton(
                        visualDensity: VisualDensity.compact,
                        onPressed: () =>
                            setState(() => _showPolicySetup = false),
                        icon: const Icon(Icons.close, size: 16),
                      ),
                  ],
                ),
                const SizedBox(height: 8),
                ..._presets.map((cfg) {
                  final busy = _creatingPolicyKey == cfg.key;
                  return Container(
                    margin: const EdgeInsets.only(bottom: 8),
                    padding: const EdgeInsets.all(10),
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
                                isBn ? cfg.nameBn : cfg.nameEn,
                                style: const TextStyle(
                                  fontSize: 12.5,
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                              Text(
                                isBn ? cfg.descBn : cfg.descEn,
                                style: const TextStyle(
                                  fontSize: 11,
                                  color: BrandColors.textMuted,
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 8),
                        _SquareBtn(
                          key: Key('preset_policy_${cfg.key}'),
                          label: busy
                              ? (isBn ? 'তৈরি হচ্ছে...' : 'Creating...')
                              : (isBn ? 'চালু করুন' : 'Use Policy'),
                          primary: true,
                          onTap: _creatingPolicyKey != null
                              ? null
                              : () => _quickCreatePolicy(cfg, isBn),
                        ),
                      ],
                    ),
                  );
                }),
              ],
            ),
          ),
          const SizedBox(height: 12),
        ],

        // Step 1: Create New Exam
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
                  Text(
                    isBn
                        ? 'ধাপ ১: নতুন পরীক্ষা তৈরি করুন'
                        : 'Step 1: Create New Exam',
                    style: const TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.w800,
                      color: BrandColors.darkInk,
                    ),
                  ),
                  if (_policies.isNotEmpty && !_showPolicySetup)
                    _SquareBtn(
                      label: isBn ? '+ গ্রেডিং নীতি' : '+ Policy',
                      borderColor: BrandColors.dashboardGreen,
                      textColor: BrandColors.dashboardGreen,
                      onTap: () => setState(() => _showPolicySetup = true),
                    ),
                ],
              ),
              const SizedBox(height: 10),
              TextField(
                key: const Key('create_exam_name_input'),
                controller: _examNameCtrl,
                decoration: InputDecoration(
                  isDense: true,
                  labelText: isBn ? 'পরীক্ষার নাম *' : 'Exam Name *',
                  hintText: isBn
                      ? 'যেমন: বার্ষিক পরীক্ষা ২০২৬'
                      : 'e.g. Annual Examination 2026',
                  border: const OutlineInputBorder(
                    borderRadius: BorderRadius.zero,
                  ),
                ),
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(
                    child: DropdownButtonFormField<String>(
                      initialValue: _examType,
                      isDense: true,
                      isExpanded: true,
                      decoration: InputDecoration(
                        labelText: isBn ? 'পরীক্ষার ধরন *' : 'Exam Type *',
                        border: const OutlineInputBorder(
                          borderRadius: BorderRadius.zero,
                        ),
                      ),
                      items: [
                        DropdownMenuItem(
                          value: 'TERM',
                          child: Text(isBn ? 'টার্ম পরীক্ষা' : 'Term Exam'),
                        ),
                        DropdownMenuItem(
                          value: 'FINAL',
                          child: Text(isBn ? 'বার্ষিক পরীক্ষা' : 'Final Exam'),
                        ),
                        DropdownMenuItem(
                          value: 'CLASS_TEST',
                          child: Text(isBn ? 'ক্লাস টেস্ট' : 'Class Test'),
                        ),
                        DropdownMenuItem(
                          value: 'BOARD_STYLE',
                          child: Text(isBn ? 'বোর্ড স্টাইল' : 'Board Style'),
                        ),
                      ],
                      onChanged: (v) {
                        if (v != null) setState(() => _examType = v);
                      },
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: DropdownButtonFormField<String>(
                      initialValue: _years.any((y) => y.id == _examYearId)
                          ? _examYearId
                          : null,
                      isDense: true,
                      isExpanded: true,
                      decoration: InputDecoration(
                        labelText: isBn ? 'শিক্ষাবর্ষ *' : 'Academic Year *',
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
                        if (v != null) setState(() => _examYearId = v);
                      },
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              DropdownButtonFormField<String>(
                initialValue: _policies.any((p) => p.id == _examPolicyId)
                    ? _examPolicyId
                    : null,
                isDense: true,
                isExpanded: true,
                decoration: InputDecoration(
                  labelText: isBn ? 'গ্রেডিং নীতি *' : 'Grading Policy *',
                  border: const OutlineInputBorder(
                    borderRadius: BorderRadius.zero,
                  ),
                ),
                items: _policies
                    .map(
                      (p) => DropdownMenuItem(
                        value: p.id,
                        child: Text(
                          p.displayName(isBn),
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                    )
                    .toList(),
                onChanged: (v) {
                  if (v != null) setState(() => _examPolicyId = v);
                },
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _examStartCtrl,
                      decoration: InputDecoration(
                        isDense: true,
                        labelText: isBn ? 'শুরুর তারিখ *' : 'Start Date *',
                        border: const OutlineInputBorder(
                          borderRadius: BorderRadius.zero,
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: TextField(
                      controller: _examEndCtrl,
                      decoration: InputDecoration(
                        isDense: true,
                        labelText: isBn ? 'শেষ তারিখ *' : 'End Date *',
                        border: const OutlineInputBorder(
                          borderRadius: BorderRadius.zero,
                        ),
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              _SquareBtn(
                key: const Key('create_exam_btn'),
                label: _submitting
                    ? (isBn ? 'তৈরি হচ্ছে...' : 'Creating...')
                    : (isBn ? '+ পরীক্ষা তৈরি করুন' : '+ Create Exam'),
                primary: true,
                onTap: _submitting || _examYearId.isEmpty || _examPolicyId.isEmpty
                    ? null
                    : () => _createExam(isBn),
              ),
            ],
          ),
        ),

        if (_exams.isNotEmpty) ...[
          const SizedBox(height: 12),
          // Created Exams list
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
                  isBn ? 'তৈরিকৃত পরীক্ষাসমূহ' : 'Created Exams',
                  style: const TextStyle(
                    fontSize: 13.5,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 8),
                ..._exams.map((ex) {
                  final active = ex.id == _selectedExamId;
                  return InkWell(
                    onTap: () {
                      setState(() => _selectedExamId = ex.id);
                      _loadSchedules(ex.id, forceRefresh: false);
                    },
                    child: Container(
                      width: double.infinity,
                      margin: const EdgeInsets.only(bottom: 8),
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(
                        color: active
                            ? BrandColors.dashboardGreenTint
                            : BrandColors.surfaceWhite,
                        border: Border(
                          left: BorderSide(
                            color: active
                                ? BrandColors.dashboardGreen
                                : BrandColors.borderButton,
                            width: 3,
                          ),
                          top: BorderSide(
                            color: active
                                ? const Color(0xFFA7F3D0)
                                : BrandColors.borderLight,
                          ),
                          right: BorderSide(
                            color: active
                                ? const Color(0xFFA7F3D0)
                                : BrandColors.borderLight,
                          ),
                          bottom: BorderSide(
                            color: active
                                ? const Color(0xFFA7F3D0)
                                : BrandColors.borderLight,
                          ),
                        ),
                      ),
                      child: Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  ex.name,
                                  style: const TextStyle(
                                    fontSize: 13,
                                    fontWeight: FontWeight.w800,
                                  ),
                                ),
                                Text(
                                  '${ex.examType}${ex.startDate.isNotEmpty ? ' · ${ex.startDate}' : ''}${ex.endDate.isNotEmpty ? ' → ${ex.endDate}' : ''}',
                                  style: const TextStyle(
                                    fontSize: 11,
                                    color: BrandColors.textMuted,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          if (ex.status.isNotEmpty)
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
                                ex.status,
                                style: const TextStyle(
                                  fontSize: 10,
                                  fontWeight: FontWeight.w800,
                                  color: BrandColors.dashboardGreen,
                                ),
                              ),
                            ),
                        ],
                      ),
                    ),
                  );
                }),
              ],
            ),
          ),

          const SizedBox(height: 12),

          // Step 2: Add Subject Schedule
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
                      ? 'ধাপ ২: বিষয়ভিত্তিক রুটিন যোগ করুন'
                      : 'Step 2: Add Subject Schedule',
                  style: const TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        initialValue: _levels.any((l) => l.id == _schedLevelId)
                            ? _schedLevelId
                            : null,
                        isDense: true,
                        isExpanded: true,
                        decoration: InputDecoration(
                          labelText: isBn ? 'শ্রেণি *' : 'Class *',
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
                          if (v != null) setState(() => _schedLevelId = v);
                        },
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        initialValue:
                            _subjects.any((s) => s.id == _schedSubjectId)
                            ? _schedSubjectId
                            : null,
                        isDense: true,
                        isExpanded: true,
                        decoration: InputDecoration(
                          labelText: isBn ? 'বিষয় *' : 'Subject *',
                          border: const OutlineInputBorder(
                            borderRadius: BorderRadius.zero,
                          ),
                        ),
                        items: _subjects
                            .map(
                              (s) => DropdownMenuItem(
                                value: s.id,
                                child: Text(
                                  s.displayName(isBn),
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ),
                            )
                            .toList(),
                        onChanged: (v) {
                          if (v != null) setState(() => _schedSubjectId = v);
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
                        controller: _schedDateCtrl,
                        decoration: InputDecoration(
                          isDense: true,
                          labelText: isBn ? 'তারিখ *' : 'Date *',
                          border: const OutlineInputBorder(
                            borderRadius: BorderRadius.zero,
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: TextField(
                        controller: _schedStartCtrl,
                        decoration: InputDecoration(
                          isDense: true,
                          labelText: isBn ? 'শুরু *' : 'Start *',
                          border: const OutlineInputBorder(
                            borderRadius: BorderRadius.zero,
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: TextField(
                        controller: _schedEndCtrl,
                        decoration: InputDecoration(
                          isDense: true,
                          labelText: isBn ? 'শেষ *' : 'End *',
                          border: const OutlineInputBorder(
                            borderRadius: BorderRadius.zero,
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _schedMaxCtrl,
                        keyboardType: TextInputType.number,
                        decoration: InputDecoration(
                          isDense: true,
                          labelText: isBn ? 'পূর্ণমান *' : 'Full Marks *',
                          border: const OutlineInputBorder(
                            borderRadius: BorderRadius.zero,
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: TextField(
                        controller: _schedPassCtrl,
                        keyboardType: TextInputType.number,
                        decoration: InputDecoration(
                          isDense: true,
                          labelText: isBn ? 'পাস নম্বর *' : 'Pass Marks *',
                          border: const OutlineInputBorder(
                            borderRadius: BorderRadius.zero,
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: TextField(
                        controller: _schedRoomCtrl,
                        decoration: InputDecoration(
                          isDense: true,
                          labelText: isBn ? 'কক্ষ' : 'Room',
                          border: const OutlineInputBorder(
                            borderRadius: BorderRadius.zero,
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                _SquareBtn(
                  key: const Key('create_schedule_btn'),
                  label: isBn ? '+ রুটিন যোগ করুন' : '+ Add Schedule',
                  primary: true,
                  onTap:
                      _submitting ||
                          _schedLevelId.isEmpty ||
                          _schedSubjectId.isEmpty
                      ? null
                      : () => _createSchedule(isBn),
                ),

                if (_schedules.isNotEmpty) ...[
                  const SizedBox(height: 14),
                  const Divider(height: 1, color: BrandColors.borderLight),
                  const SizedBox(height: 10),
                  Text(
                    '${isBn ? 'নির্বাচিত পরীক্ষার রুটিনসমূহ' : 'Schedules for Selected Exam'} (${_fmtNum(_schedules.length, isBn)})',
                    style: const TextStyle(
                      fontSize: 12.5,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  const SizedBox(height: 8),
                  ..._schedules.map((sc) {
                    return Container(
                      margin: const EdgeInsets.only(bottom: 8),
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(
                        border: Border.all(color: BrandColors.borderLight),
                      ),
                      child: Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  '${sc.displayLevel(isBn)} — ${sc.displaySubject(isBn)}',
                                  style: const TextStyle(
                                    fontSize: 12.5,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                                Text(
                                  '${sc.examDate} (${sc.startTime}–${sc.endTime}) · ${_fmtNum(sc.maxMarksWhole, isBn)}/${_fmtNum(sc.passMarksWhole, isBn)}',
                                  style: const TextStyle(
                                    fontFamily: 'monospace',
                                    fontSize: 11,
                                    color: BrandColors.textMuted,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          _SquareBtn(
                            label: isBn ? 'নম্বর দিন' : 'Enter Marks',
                            borderColor: BrandColors.dashboardGreen,
                            textColor: BrandColors.dashboardGreen,
                            onTap: () {
                              setState(() {
                                _selectedScheduleId = sc.id;
                                _activeTab = _ExamTab.marks;
                              });
                              _loadMarksGrid(sc.id, forceRefresh: false);
                            },
                          ),
                        ],
                      ),
                    );
                  }),
                ],
              ],
            ),
          ),
        ],
      ],
    );
  }

  Widget _buildPublishTab({required bool isBn}) {
    return Container(
      key: const Key('exams_publish_section'),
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
                ? 'পরীক্ষার চূড়ান্ত ফলাফল প্রকাশ করুন'
                : 'Publish Official Exam Results',
            style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w800),
          ),
          const SizedBox(height: 3),
          Text(
            isBn
                ? 'সংরক্ষিত নম্বর থেকে জিপিএ, গ্রেড ও মেধাক্রম গণনা করে ফলাফল প্রকাশ করবে।'
                : 'Computes GPA, letter grades, and merit positions from entered marks and makes report cards available.',
            style: const TextStyle(fontSize: 11.5, color: BrandColors.textMuted),
          ),
          const SizedBox(height: 12),
          DropdownButtonFormField<String>(
            initialValue: _exams.any((e) => e.id == _selectedExamId)
                ? _selectedExamId
                : null,
            isDense: true,
            isExpanded: true,
            decoration: InputDecoration(
              labelText: isBn ? 'পরীক্ষা নির্বাচন করুন *' : 'Select Exam *',
              border: const OutlineInputBorder(borderRadius: BorderRadius.zero),
            ),
            items: _exams
                .map(
                  (e) => DropdownMenuItem(
                    value: e.id,
                    child: Text(e.name, overflow: TextOverflow.ellipsis),
                  ),
                )
                .toList(),
            onChanged: (v) {
              if (v != null) setState(() => _selectedExamId = v);
            },
          ),
          const SizedBox(height: 10),
          DropdownButtonFormField<String>(
            initialValue: _publishLevelId,
            isDense: true,
            isExpanded: true,
            decoration: InputDecoration(
              labelText: isBn ? 'শ্রেণি (ঐচ্ছিক)' : 'Class / Level (Optional)',
              border: const OutlineInputBorder(borderRadius: BorderRadius.zero),
            ),
            items: [
              DropdownMenuItem(
                value: '',
                child: Text(isBn ? 'সকল শ্রেণি' : 'All Classes'),
              ),
              ..._levels.map(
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
              if (v != null) setState(() => _publishLevelId = v);
            },
          ),
          const SizedBox(height: 12),
          _SquareBtn(
            key: const Key('publish_results_btn'),
            label: _submitting
                ? (isBn ? 'প্রকাশ হচ্ছে...' : 'Publishing...')
                : (isBn ? 'ফলাফল প্রকাশ করুন' : 'Publish Results'),
            primary: true,
            onTap: _submitting || _selectedExamId.isEmpty
                ? null
                : () => _publishResults(isBn),
          ),
        ],
      ),
    );
  }

  Widget _buildReportCardsTab({required bool isBn}) {
    return Container(
      key: const Key('exams_report_cards_section'),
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
                ? 'শিক্ষার্থীর রিপোর্ট কার্ড (PDF)'
                : 'Student Report Cards (PDF)',
            style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w800),
          ),
          const SizedBox(height: 12),
          DropdownButtonFormField<String>(
            initialValue: _exams.any((e) => e.id == _selectedExamId)
                ? _selectedExamId
                : null,
            isDense: true,
            isExpanded: true,
            decoration: InputDecoration(
              labelText: isBn ? 'পরীক্ষা নির্বাচন করুন *' : 'Select Exam *',
              border: const OutlineInputBorder(borderRadius: BorderRadius.zero),
            ),
            items: _exams
                .map(
                  (e) => DropdownMenuItem(
                    value: e.id,
                    child: Text(e.name, overflow: TextOverflow.ellipsis),
                  ),
                )
                .toList(),
            onChanged: (v) {
              if (v != null) setState(() => _selectedExamId = v);
            },
          ),
          const SizedBox(height: 10),
          DropdownButtonFormField<String>(
            initialValue: _allStudents.any((s) => s.id == _reportStudentId)
                ? _reportStudentId
                : null,
            isDense: true,
            isExpanded: true,
            decoration: InputDecoration(
              labelText: isBn ? 'শিক্ষার্থী নির্বাচন করুন *' : 'Select Student *',
              border: const OutlineInputBorder(borderRadius: BorderRadius.zero),
            ),
            items: _allStudents
                .map(
                  (s) => DropdownMenuItem(
                    value: s.id,
                    child: Text(
                      '${s.displayName(isBn)}${s.code.isNotEmpty ? ' (${s.code})' : ''}',
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                )
                .toList(),
            onChanged: (v) {
              if (v != null) setState(() => _reportStudentId = v);
            },
          ),
          const SizedBox(height: 12),
          if (_selectedExamId.isNotEmpty && _reportStudentId.isNotEmpty)
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                _SquareBtn(
                  label: isBn ? 'রিপোর্ট দেখুন (PDF)' : 'View PDF',
                  borderColor: BrandColors.dashboardGreen,
                  textColor: BrandColors.dashboardGreen,
                  onTap: () => _openReportPdf(inline: true),
                ),
                _SquareBtn(
                  label: isBn ? 'PDF ডাউনলোড করুন' : 'Download Report Card PDF',
                  primary: true,
                  onTap: () => _openReportPdf(inline: false),
                ),
              ],
            ),
        ],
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
