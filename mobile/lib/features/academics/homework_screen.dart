import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/l10n/app_strings.dart';
import '../../core/network/api_client.dart';
import '../../core/network/api_exception.dart';
import '../../core/theme/brand_theme.dart';
import '../../core/utils/money_formatter.dart';
import '../auth/auth_state.dart';

enum _HwTab { list, submissions }

class _HomeworkItem {
  const _HomeworkItem({
    required this.id,
    required this.courseId,
    required this.title,
    required this.description,
    required this.totalPoints,
    required this.dueDate,
    required this.status,
    required this.gradesReleased,
    required this.submissionsCount,
    required this.courseTitle,
    required this.classNameEn,
    required this.classNameBn,
    required this.sectionName,
    required this.subjectName,
    required this.teacherName,
    required this.teacherDesignation,
  });

  final String id;
  final String courseId;
  final String title;
  final String description;
  final int totalPoints;
  final String dueDate;
  final String status;
  final bool gradesReleased;
  final int submissionsCount;
  final String courseTitle;
  final String classNameEn;
  final String classNameBn;
  final String sectionName;
  final String subjectName;
  final String teacherName;
  final String teacherDesignation;

  _HomeworkItem copyWith({bool? gradesReleased}) => _HomeworkItem(
    id: id,
    courseId: courseId,
    title: title,
    description: description,
    totalPoints: totalPoints,
    dueDate: dueDate,
    status: status,
    gradesReleased: gradesReleased ?? this.gradesReleased,
    submissionsCount: submissionsCount,
    courseTitle: courseTitle,
    classNameEn: classNameEn,
    classNameBn: classNameBn,
    sectionName: sectionName,
    subjectName: subjectName,
    teacherName: teacherName,
    teacherDesignation: teacherDesignation,
  );
}

class _SubmissionItem {
  const _SubmissionItem({
    required this.id,
    required this.studentId,
    required this.studentNameEn,
    required this.studentNameBn,
    required this.submissionText,
    required this.submittedAt,
    required this.status,
    required this.gradePoints,
    required this.feedback,
  });

  final String id;
  final String studentId;
  final String studentNameEn;
  final String studentNameBn;
  final String submissionText;
  final String submittedAt;
  final String status;
  final num? gradePoints;
  final String feedback;
}

class _OptionItem {
  const _OptionItem({
    required this.id,
    required this.nameEn,
    required this.nameBn,
    this.extra = '',
  });

  final String id;
  final String nameEn;
  final String nameBn;
  final String extra;

  String displayName(bool isBn) {
    final base = isBn
        ? (nameBn.isNotEmpty ? nameBn : nameEn)
        : (nameEn.isNotEmpty ? nameEn : nameBn);
    return extra.isNotEmpty ? '$base ($extra)' : base;
  }
}

String _formatDhakaDateTime(String iso, bool isBn) {
  final dt = DateTime.tryParse(iso);
  if (dt == null) return iso.isNotEmpty ? iso : '—';
  final d = dt.toUtc().add(const Duration(hours: 6));
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  final hour12 = d.hour % 12 == 0 ? 12 : d.hour % 12;
  final ampm = d.hour >= 12 ? 'PM' : 'AM';
  final raw =
      '${d.day.toString().padLeft(2, '0')} ${months[d.month - 1]} ${d.year}, ${hour12.toString().padLeft(2, '0')}:${d.minute.toString().padLeft(2, '0')} $ampm';
  return isBn ? MoneyFormatter.toBanglaDigits(raw) : raw;
}

/// Mobile Homework & Assignments screen matching web `/dashboard/academics/homework`
/// in strict 4-corner sharp style (`BorderRadius.zero`), PeopleDesk green accents,
/// RBAC gating (`academic.manage`), and event-driven RAM caching.
class HomeworkScreen extends ConsumerStatefulWidget {
  const HomeworkScreen({super.key});

  @override
  ConsumerState<HomeworkScreen> createState() => _HomeworkScreenState();
}

class _HomeworkScreenState extends ConsumerState<HomeworkScreen> {
  _HwTab _activeTab = _HwTab.list;

  List<_HomeworkItem> _assignments = const [];
  List<_OptionItem> _courses = const [];
  List<_OptionItem> _teachers = const [];
  String _filterTeacherId = '';
  String _filterCourseId = '';

  _HomeworkItem? _selectedHw;
  List<_SubmissionItem> _submissions = const [];

  bool _loading = true;
  bool _loadingSubs = false;
  bool _releasingGrades = false;
  String? _errorMsg;
  String? _successMsg;

  @override
  void initState() {
    super.initState();
    Future.microtask(() => _loadData(forceRefresh: false));
  }

  List<Map<String, dynamic>> _extractMaps(dynamic raw) {
    if (raw is List) return raw.whereType<Map<String, dynamic>>().toList();
    if (raw is Map<String, dynamic>) {
      for (final k in const ['data', 'items']) {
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

  Future<void> _loadData({required bool forceRefresh}) async {
    final api = ref.read(apiClientProvider);
    if (mounted) {
      setState(() {
        _loading = true;
        _errorMsg = null;
      });
    }
    try {
      final qp = <String, dynamic>{'limit': 100};
      if (_filterTeacherId.isNotEmpty) qp['teacherId'] = _filterTeacherId;
      if (_filterCourseId.isNotEmpty) qp['courseId'] = _filterCourseId;

      final res = await Future.wait<Map<String, dynamic>>([
        api
            .getJson(
              '/lms/assignments',
              queryParameters: qp,
              forceRefresh: forceRefresh,
            )
            .catchError((_) => <String, dynamic>{}),
        api
            .getJson('/lms/courses', forceRefresh: forceRefresh)
            .catchError((_) => <String, dynamic>{}),
        api
            .getJson(
              '/teachers',
              queryParameters: const {'limit': 100},
              forceRefresh: forceRefresh,
            )
            .catchError((_) => <String, dynamic>{}),
      ]);

      final assignments = _extractMaps(res[0]).map((h) {
        return _HomeworkItem(
          id: (h['id'] ?? '').toString(),
          courseId: (h['courseId'] ?? '').toString(),
          title: (h['title'] ?? '').toString(),
          description: (h['description'] ?? '').toString(),
          totalPoints: int.tryParse('${h['totalPoints'] ?? 20}') ?? 20,
          dueDate: (h['dueDate'] ?? '').toString(),
          status: (h['status'] ?? 'DRAFT').toString().toUpperCase(),
          gradesReleased: h['gradesReleased'] == true,
          submissionsCount: int.tryParse('${h['submissionsCount'] ?? 0}') ?? 0,
          courseTitle: (h['courseTitle'] ?? '').toString(),
          classNameEn: (h['className'] ?? '').toString(),
          classNameBn: (h['classNameBn'] ?? h['className'] ?? '').toString(),
          sectionName: (h['sectionName'] ?? '').toString(),
          subjectName: (h['subjectName'] ?? '').toString(),
          teacherName: (h['teacherName'] ?? '').toString(),
          teacherDesignation: (h['teacherDesignation'] ?? '').toString(),
        );
      }).where((h) => h.id.isNotEmpty).toList();

      final courses = _extractMaps(res[1])
          .map(
            (c) => _OptionItem(
              id: (c['id'] ?? '').toString(),
              nameEn: (c['title'] ?? '').toString(),
              nameBn: (c['title'] ?? '').toString(),
            ),
          )
          .where((c) => c.id.isNotEmpty)
          .toList();

      final teachers = _extractMaps(res[2])
          .map(
            (t) => _OptionItem(
              id: (t['id'] ?? '').toString(),
              nameEn: (t['nameEn'] ?? t['fullName'] ?? '').toString(),
              nameBn: (t['nameBn'] ?? t['nameEn'] ?? t['fullName'] ?? '')
                  .toString(),
              extra: (t['designation'] ?? '').toString(),
            ),
          )
          .where((t) => t.id.isNotEmpty)
          .toList();

      if (!mounted) return;
      setState(() {
        _assignments = assignments;
        _courses = courses;
        _teachers = teachers;
      });
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _openSubmissions(
    _HomeworkItem hw, {
    bool forceRefresh = false,
  }) async {
    setState(() {
      _selectedHw = hw;
      _activeTab = _HwTab.submissions;
      _loadingSubs = true;
      _errorMsg = null;
    });
    try {
      final detail = await ref.read(apiClientProvider).getJson(
        '/lms/assignments/${Uri.encodeComponent(hw.id)}',
        forceRefresh: forceRefresh,
      );
      final rawSubs = detail['submissions'] is List
          ? detail['submissions'] as List
          : const [];
      final subs = rawSubs.whereType<Map<String, dynamic>>().map((s) {
        final st = s['student'] is Map<String, dynamic>
            ? s['student'] as Map<String, dynamic>
            : null;
        final sid = (s['studentId'] ?? '').toString();
        final fallback = sid.length > 8 ? sid.substring(0, 8) : sid;
        return _SubmissionItem(
          id: (s['id'] ?? '').toString(),
          studentId: sid,
          studentNameEn: (st?['nameEn'] ?? st?['nameBn'] ?? fallback)
              .toString(),
          studentNameBn: (st?['nameBn'] ?? st?['nameEn'] ?? fallback)
              .toString(),
          submissionText: (s['submissionText'] ?? '').toString(),
          submittedAt: (s['submittedAt'] ?? '').toString(),
          status: (s['status'] ?? 'SUBMITTED').toString().toUpperCase(),
          gradePoints: s['gradePoints'] is num
              ? s['gradePoints'] as num
              : num.tryParse('${s['gradePoints'] ?? ''}'),
          feedback: (s['feedback'] ?? '').toString(),
        );
      }).toList();

      if (!mounted) return;
      setState(() {
        _submissions = subs;
        if (detail['gradesReleased'] is bool && _selectedHw?.id == hw.id) {
          _selectedHw = _selectedHw!.copyWith(
            gradesReleased: detail['gradesReleased'] as bool,
          );
        }
      });
    } on ApiException catch (e) {
      if (mounted) {
        setState(() {
          _submissions = const [];
          _errorMsg = e.message;
        });
      }
    } finally {
      if (mounted) setState(() => _loadingSubs = false);
    }
  }

  Future<void> _publishDraft(String hwId, bool isBn) async {
    setState(() {
      _errorMsg = null;
      _successMsg = null;
    });
    try {
      await ref.read(apiClientProvider).postJson(
        '/lms/assignments/${Uri.encodeComponent(hwId)}/publish',
        data: const <String, dynamic>{},
      );
      if (!mounted) return;
      setState(() {
        _successMsg = isBn ? 'হোমওয়ার্ক প্রকাশিত হয়েছে।' : 'Homework published.';
      });
      await _loadData(forceRefresh: true);
    } on ApiException catch (e) {
      if (mounted) setState(() => _errorMsg = e.message);
    }
  }

  Future<void> _releaseGrades(bool isBn) async {
    if (_selectedHw == null) return;
    setState(() {
      _releasingGrades = true;
      _errorMsg = null;
      _successMsg = null;
    });
    try {
      await ref.read(apiClientProvider).postJson(
        '/lms/assignments/${Uri.encodeComponent(_selectedHw!.id)}/release-grades',
        data: const <String, dynamic>{},
      );
      if (!mounted) return;
      setState(() {
        _selectedHw = _selectedHw!.copyWith(gradesReleased: true);
        _successMsg = isBn
            ? 'নম্বর প্রকাশিত হয়েছে! শিক্ষার্থী ও অভিভাবকরা এখন ফলাফল দেখতে পারবেন।'
            : 'Grades released! Students and guardians can now view their scores.';
      });
      await _loadData(forceRefresh: true);
    } on ApiException catch (e) {
      if (mounted) setState(() => _errorMsg = e.message);
    } finally {
      if (mounted) setState(() => _releasingGrades = false);
    }
  }

  Future<void> _openCreateModal(bool isBn) async {
    final created = await showDialog<bool>(
      context: context,
      builder: (_) => _CreateHomeworkDialog(
        isBn: isBn,
        courses: _courses,
        api: ref.read(apiClientProvider),
      ),
    );
    if (created == true && mounted) {
      setState(() {
        _successMsg = isBn
            ? 'হোমওয়ার্ক সফলভাবে পোস্ট ও প্রকাশিত হয়েছে।'
            : 'Homework posted and published successfully.';
      });
      await _loadData(forceRefresh: true);
    }
  }

  Future<void> _openGradeModal(_SubmissionItem sub, bool isBn) async {
    if (_selectedHw == null) return;
    final graded = await showDialog<bool>(
      context: context,
      builder: (_) => _GradeSubmissionDialog(
        isBn: isBn,
        submission: sub,
        maxPoints: _selectedHw!.totalPoints,
        api: ref.read(apiClientProvider),
      ),
    );
    if (graded == true && mounted) {
      setState(() {
        _successMsg = isBn
            ? 'শিক্ষার্থীর খাতা মূল্যায়ন সংরক্ষিত হয়েছে।'
            : 'Student submission graded successfully.';
      });
      await _openSubmissions(_selectedHw!, forceRefresh: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isBn = ref.watch(appStringsProvider).isBn;
    final user = ref.watch(authProvider).user;

    final canManage =
        user != null &&
        (user.isPrincipalOrAdmin || user.hasPermission('academic.manage'));

    return Container(
      color: BrandColors.dashboardCanvas,
      child: RefreshIndicator(
        color: BrandColors.dashboardGreen,
        onRefresh: () async {
          await _loadData(forceRefresh: true);
          if (_activeTab == _HwTab.submissions && _selectedHw != null) {
            await _openSubmissions(_selectedHw!, forceRefresh: true);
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
              key: const Key('homework_header_card'),
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: BrandColors.surfaceWhite,
                border: Border.all(color: BrandColors.borderLight),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    isBn ? 'হোমওয়ার্ক ও মূল্যায়ন' : 'Homework & Assignments',
                    style: const TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w800,
                      color: BrandColors.darkInk,
                    ),
                  ),
                  const SizedBox(height: 3),
                  Text(
                    isBn
                        ? 'হোমওয়ার্ক প্রদান, শিক্ষক ও কোর্স অনুযায়ী পর্যবেক্ষণ এবং শিক্ষার্থীদের খাতা মূল্যায়ন করুন।'
                        : 'Assign class homework, track submissions by teacher or course, and publish grades.',
                    style: const TextStyle(
                      fontSize: 12,
                      color: BrandColors.textMuted,
                    ),
                  ),
                  const SizedBox(height: 12),
                  Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    children: [
                      _SquareBtn(
                        label: isBn ? 'রিফ্রেশ' : 'Refresh',
                        onTap: () => _loadData(forceRefresh: true),
                      ),
                      if (canManage)
                        _SquareBtn(
                          key: const Key('post_homework_btn'),
                          label: isBn ? '+ নতুন হোমওয়ার্ক' : '+ Post Homework',
                          primary: true,
                          onTap: () => _openCreateModal(isBn),
                        ),
                    ],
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

            // 2. Tabs + Filters Bar
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: BrandColors.surfaceWhite,
                border: Border.all(color: BrandColors.borderLight),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    children: [
                      _SquareBtn(
                        key: const Key('hw_tab_list'),
                        label: isBn
                            ? 'হোমওয়ার্ক তালিকা (${_fmtNum(_assignments.length, true)})'
                            : 'Homework List (${_assignments.length})',
                        primary: _activeTab == _HwTab.list,
                        onTap: () => setState(() => _activeTab = _HwTab.list),
                      ),
                      if (_selectedHw != null)
                        _SquareBtn(
                          key: const Key('hw_tab_submissions'),
                          label: isBn
                              ? 'জমাকৃত কাজ: ${_selectedHw!.title}'
                              : 'Submissions: ${_selectedHw!.title}',
                          primary: _activeTab == _HwTab.submissions,
                          onTap: () =>
                              setState(() => _activeTab = _HwTab.submissions),
                        ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        child: DropdownButtonFormField<String>(
                          initialValue:
                              _teachers.any((t) => t.id == _filterTeacherId)
                              ? _filterTeacherId
                              : '',
                          isDense: true,
                          isExpanded: true,
                          decoration: InputDecoration(
                            labelText: isBn
                                ? 'শিক্ষক অনুযায়ী'
                                : 'Filter Teacher',
                            border: const OutlineInputBorder(
                              borderRadius: BorderRadius.zero,
                            ),
                          ),
                          items: [
                            DropdownMenuItem(
                              value: '',
                              child: Text(isBn ? 'সকল শিক্ষক' : 'All Teachers'),
                            ),
                            ..._teachers.map(
                              (t) => DropdownMenuItem(
                                value: t.id,
                                child: Text(
                                  t.displayName(isBn),
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ),
                            ),
                          ],
                          onChanged: (v) {
                            if (v == null) return;
                            setState(() => _filterTeacherId = v);
                            _loadData(forceRefresh: false);
                          },
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: DropdownButtonFormField<String>(
                          initialValue:
                              _courses.any((c) => c.id == _filterCourseId)
                              ? _filterCourseId
                              : '',
                          isDense: true,
                          isExpanded: true,
                          decoration: InputDecoration(
                            labelText: isBn ? 'কোর্স অনুযায়ী' : 'Filter Course',
                            border: const OutlineInputBorder(
                              borderRadius: BorderRadius.zero,
                            ),
                          ),
                          items: [
                            DropdownMenuItem(
                              value: '',
                              child: Text(isBn ? 'সকল কোর্স' : 'All Courses'),
                            ),
                            ..._courses.map(
                              (c) => DropdownMenuItem(
                                value: c.id,
                                child: Text(
                                  c.displayName(isBn),
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ),
                            ),
                          ],
                          onChanged: (v) {
                            if (v == null) return;
                            setState(() => _filterCourseId = v);
                            _loadData(forceRefresh: false);
                          },
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),

            const SizedBox(height: 12),

            if (_activeTab == _HwTab.list)
              _buildListTab(isBn)
            else
              _buildSubmissionsTab(isBn),
          ],
        ),
      ),
    );
  }

  Widget _buildListTab(bool isBn) {
    if (_loading) {
      return const Padding(
        padding: EdgeInsets.symmetric(vertical: 28),
        child: Center(
          child: CircularProgressIndicator(
            strokeWidth: 2,
            color: BrandColors.dashboardGreen,
          ),
        ),
      );
    }

    if (_assignments.isEmpty) {
      return Container(
        width: double.infinity,
        padding: const EdgeInsets.all(24),
        decoration: BoxDecoration(
          color: BrandColors.surfaceWhite,
          border: Border.all(color: BrandColors.borderLight),
        ),
        child: Text(
          isBn
              ? 'কোনো হোমওয়ার্ক পাওয়া যায়নি। নতুন হোমওয়ার্ক যোগ করতে "+ নতুন হোমওয়ার্ক" ক্লিক করুন।'
              : 'No homework assignments found. Tap "+ Post Homework" to create one.',
          textAlign: TextAlign.center,
          style: const TextStyle(fontSize: 12, color: BrandColors.textMuted),
        ),
      );
    }

    return Column(
      key: const Key('hw_list_section'),
      children: _assignments.map((hw) {
        final cls = isBn
            ? (hw.classNameBn.isNotEmpty ? hw.classNameBn : hw.classNameEn)
            : (hw.classNameEn.isNotEmpty ? hw.classNameEn : hw.classNameBn);
        final published = hw.status == 'PUBLISHED';
        return Container(
          key: Key('hw_card_${hw.id}'),
          margin: const EdgeInsets.only(bottom: 10),
          padding: const EdgeInsets.all(14),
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
                    child: Text(
                      '$cls${hw.sectionName.isNotEmpty ? ' · ${hw.sectionName}' : ''}',
                      style: const TextStyle(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w800,
                        color: BrandColors.dashboardGreen,
                      ),
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 6,
                      vertical: 2,
                    ),
                    decoration: BoxDecoration(
                      color: BrandColors.surfaceBand,
                      border: Border.all(color: BrandColors.borderLight),
                    ),
                    child: Text(
                      hw.subjectName.isNotEmpty
                          ? hw.subjectName
                          : hw.courseTitle,
                      style: const TextStyle(
                        fontSize: 10.5,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 5),
              Text(
                hw.title,
                style: const TextStyle(
                  fontSize: 14,
                  fontWeight: FontWeight.w800,
                  color: BrandColors.darkInk,
                ),
              ),
              if (hw.description.isNotEmpty) ...[
                const SizedBox(height: 3),
                Text(
                  hw.description,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 12,
                    color: BrandColors.textMuted,
                  ),
                ),
              ],
              const SizedBox(height: 8),
              Wrap(
                spacing: 6,
                runSpacing: 6,
                children: [
                  if (hw.teacherName.isNotEmpty)
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 6,
                        vertical: 2,
                      ),
                      decoration: BoxDecoration(
                        color: BrandColors.dashboardGreenTint,
                        border: Border.all(color: const Color(0xFFA7F3D0)),
                      ),
                      child: Text(
                        '${isBn ? 'শিক্ষক:' : 'Teacher:'} ${hw.teacherName}',
                        style: const TextStyle(
                          fontSize: 10.5,
                          fontWeight: FontWeight.w700,
                          color: BrandColors.dashboardGreen,
                        ),
                      ),
                    ),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 6,
                      vertical: 2,
                    ),
                    decoration: BoxDecoration(
                      color: published
                          ? BrandColors.dashboardGreenTint
                          : const Color(0xFFFFFBEB),
                      border: Border.all(
                        color: published
                            ? const Color(0xFFA7F3D0)
                            : const Color(0xFFFDE68A),
                      ),
                    ),
                    child: Text(
                      published
                          ? (isBn ? 'প্রকাশিত' : 'Published')
                          : (isBn ? 'খসড়া' : 'Draft'),
                      style: TextStyle(
                        fontSize: 10.5,
                        fontWeight: FontWeight.w700,
                        color: published
                            ? BrandColors.dashboardGreen
                            : const Color(0xFF92400E),
                      ),
                    ),
                  ),
                  if (hw.gradesReleased)
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 6,
                        vertical: 2,
                      ),
                      decoration: BoxDecoration(
                        color: const Color(0xFFF0F9FF),
                        border: Border.all(color: const Color(0xFFBAE6FD)),
                      ),
                      child: Text(
                        isBn ? 'নম্বর প্রকাশিত' : 'Grades Released',
                        style: const TextStyle(
                          fontSize: 10.5,
                          fontWeight: FontWeight.w700,
                          color: Color(0xFF075985),
                        ),
                      ),
                    ),
                ],
              ),
              const SizedBox(height: 8),
              Wrap(
                spacing: 12,
                runSpacing: 4,
                children: [
                  Text(
                    '${isBn ? 'পূর্ণমান:' : 'Full Marks:'} ${_fmtNum(hw.totalPoints, isBn)}',
                    style: const TextStyle(
                      fontSize: 11.5,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  Text(
                    '${isBn ? 'শেষ সময়:' : 'Due:'} ${_formatDhakaDateTime(hw.dueDate, isBn)}',
                    style: const TextStyle(
                      fontSize: 11.5,
                      fontWeight: FontWeight.w600,
                      color: Color(0xFFBE123C),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              const Divider(height: 1, color: BrandColors.borderLight),
              const SizedBox(height: 8),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    '${_fmtNum(hw.submissionsCount, isBn)} ${isBn ? 'জমা দিয়েছে' : 'submitted'}',
                    style: const TextStyle(
                      fontSize: 11.5,
                      fontWeight: FontWeight.w700,
                      color: BrandColors.dashboardGreen,
                    ),
                  ),
                  Wrap(
                    spacing: 6,
                    children: [
                      if (!published)
                        _SquareBtn(
                          key: Key('publish_hw_${hw.id}'),
                          label: isBn ? 'প্রকাশ করুন' : 'Publish',
                          primary: true,
                          onTap: () => _publishDraft(hw.id, isBn),
                        ),
                      _SquareBtn(
                        key: Key('view_subs_${hw.id}'),
                        label: isBn
                            ? 'জমাকৃত কাজ ও মূল্যায়ন'
                            : 'Submissions & Grade',
                        borderColor: BrandColors.dashboardGreen,
                        textColor: BrandColors.dashboardGreen,
                        onTap: () => _openSubmissions(hw),
                      ),
                    ],
                  ),
                ],
              ),
            ],
          ),
        );
      }).toList(),
    );
  }

  Widget _buildSubmissionsTab(bool isBn) {
    final hw = _selectedHw;
    if (hw == null) return const SizedBox.shrink();

    return Container(
      key: const Key('hw_submissions_section'),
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
                      hw.title,
                      style: const TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    Text(
                      '${hw.teacherName.isNotEmpty ? '${isBn ? 'শিক্ষক:' : 'Teacher:'} ${hw.teacherName} · ' : ''}${isBn ? 'পূর্ণমান:' : 'Full Marks:'} ${_fmtNum(hw.totalPoints, isBn)}',
                      style: const TextStyle(
                        fontSize: 11.5,
                        color: BrandColors.textMuted,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 6,
            runSpacing: 6,
            children: [
              if (!hw.gradesReleased)
                _SquareBtn(
                  key: const Key('release_grades_btn'),
                  label: _releasingGrades
                      ? (isBn ? 'প্রকাশ হচ্ছে...' : 'Releasing...')
                      : (isBn ? 'নম্বর প্রকাশ করুন' : 'Release Grades'),
                  primary: true,
                  onTap: _releasingGrades ? null : () => _releaseGrades(isBn),
                )
              else
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 8,
                    vertical: 6,
                  ),
                  decoration: BoxDecoration(
                    color: BrandColors.dashboardGreenTint,
                    border: Border.all(color: const Color(0xFFA7F3D0)),
                  ),
                  child: Text(
                    isBn ? 'নম্বর প্রকাশিত' : 'Grades Released',
                    style: const TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w700,
                      color: BrandColors.dashboardGreen,
                    ),
                  ),
                ),
              _SquareBtn(
                label: isBn ? 'তালিকায় ফিরুন' : 'Back to List',
                onTap: () => setState(() => _activeTab = _HwTab.list),
              ),
            ],
          ),
          const SizedBox(height: 12),
          const Divider(height: 1, color: BrandColors.borderLight),
          const SizedBox(height: 10),
          if (_loadingSubs)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 24),
              child: Center(
                child: CircularProgressIndicator(
                  strokeWidth: 2,
                  color: BrandColors.dashboardGreen,
                ),
              ),
            )
          else if (_submissions.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 20),
              child: Center(
                child: Text(
                  isBn
                      ? 'এই হোমওয়ার্কের জন্য এখনো কোনো শিক্ষার্থী জমা দেয়নি।'
                      : 'No student submissions yet for this homework.',
                  style: const TextStyle(
                    fontSize: 12,
                    color: BrandColors.textMuted,
                  ),
                ),
              ),
            )
          else
            ..._submissions.map((sub) {
              return Container(
                key: Key('sub_card_${sub.id}'),
                margin: const EdgeInsets.only(bottom: 8),
                padding: const EdgeInsets.all(10),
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
                            isBn ? sub.studentNameBn : sub.studentNameEn,
                            style: const TextStyle(
                              fontSize: 13,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 6,
                            vertical: 2,
                          ),
                          decoration: BoxDecoration(
                            color: BrandColors.surfaceBand,
                            border: Border.all(color: BrandColors.borderLight),
                          ),
                          child: Text(
                            sub.status,
                            style: const TextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text(
                      sub.submittedAt.isNotEmpty
                          ? _formatDhakaDateTime(sub.submittedAt, isBn)
                          : '—',
                      style: const TextStyle(
                        fontSize: 11,
                        color: BrandColors.textSubtle,
                      ),
                    ),
                    if (sub.submissionText.isNotEmpty) ...[
                      const SizedBox(height: 5),
                      Text(
                        sub.submissionText,
                        style: const TextStyle(
                          fontSize: 12,
                          color: BrandColors.darkInk,
                        ),
                      ),
                    ],
                    const SizedBox(height: 8),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          sub.gradePoints != null
                              ? '${_fmtNum(sub.gradePoints!, isBn)} / ${_fmtNum(hw.totalPoints, isBn)}'
                              : '—',
                          style: const TextStyle(
                            fontFamily: 'monospace',
                            fontSize: 12.5,
                            fontWeight: FontWeight.w800,
                            color: BrandColors.dashboardGreen,
                          ),
                        ),
                        _SquareBtn(
                          key: Key('grade_sub_${sub.id}'),
                          label: isBn ? 'নম্বর দিন' : 'Grade',
                          borderColor: BrandColors.dashboardGreen,
                          textColor: BrandColors.dashboardGreen,
                          onTap: () => _openGradeModal(sub, isBn),
                        ),
                      ],
                    ),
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

class _CreateHomeworkDialog extends StatefulWidget {
  const _CreateHomeworkDialog({
    required this.isBn,
    required this.courses,
    required this.api,
  });

  final bool isBn;
  final List<_OptionItem> courses;
  final ApiClient api;

  @override
  State<_CreateHomeworkDialog> createState() => _CreateHomeworkDialogState();
}

class _CreateHomeworkDialogState extends State<_CreateHomeworkDialog> {
  late String _courseId;
  final TextEditingController _titleCtrl = TextEditingController();
  final TextEditingController _descCtrl = TextEditingController();
  final TextEditingController _instrCtrl = TextEditingController();
  final TextEditingController _pointsCtrl = TextEditingController(text: '20');
  late final TextEditingController _dueCtrl;
  bool _saving = false;
  String? _err;

  @override
  void initState() {
    super.initState();
    _courseId = widget.courses.isNotEmpty ? widget.courses.first.id : '';
    final due = DateTime.now()
        .toUtc()
        .add(const Duration(days: 3, hours: 6));
    _dueCtrl = TextEditingController(
      text:
          '${due.year}-${due.month.toString().padLeft(2, '0')}-${due.day.toString().padLeft(2, '0')}T17:00',
    );
  }

  @override
  void dispose() {
    _titleCtrl.dispose();
    _descCtrl.dispose();
    _instrCtrl.dispose();
    _pointsCtrl.dispose();
    _dueCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_courseId.isEmpty ||
        _titleCtrl.text.trim().isEmpty ||
        _descCtrl.text.trim().isEmpty) {
      setState(() {
        _err = widget.isBn
            ? 'কোর্স, শিরোনাম ও বিবরণ পূরণ করুন।'
            : 'Please select a course and enter title and description.';
      });
      return;
    }
    setState(() {
      _saving = true;
      _err = null;
    });
    try {
      final dueIso =
          (DateTime.tryParse(_dueCtrl.text.trim()) ??
                  DateTime.now().add(const Duration(days: 3)))
              .toUtc()
              .toIso8601String();
      final created = await widget.api.postJson(
        '/lms/courses/${Uri.encodeComponent(_courseId)}/assignments',
        data: {
          'title': _titleCtrl.text.trim(),
          'description': _descCtrl.text.trim(),
          if (_instrCtrl.text.trim().isNotEmpty)
            'instructions': _instrCtrl.text.trim(),
          'totalPoints': (int.tryParse(_pointsCtrl.text.trim()) ?? 20).clamp(
            1,
            1000,
          ),
          'dueDate': dueIso,
          'allowLateSubmissions': true,
        },
      );
      final id = '${created['id'] ?? ''}';
      if (id.isNotEmpty) {
        await widget.api
            .postJson(
              '/lms/assignments/${Uri.encodeComponent(id)}/publish',
              data: const <String, dynamic>{},
            )
            .catchError((_) => <String, dynamic>{});
      }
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
              isBn ? 'নতুন হোমওয়ার্ক পোস্ট করুন' : 'Post New Homework',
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
            if (widget.courses.isEmpty)
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: const Color(0xFFFFFBEB),
                  border: Border.all(color: const Color(0xFFFDE68A)),
                ),
                child: Text(
                  isBn
                      ? 'কোনো কোর্স পাওয়া যায়নি। আগে সিলেবাস থেকে একটি কোর্স তৈরি করুন।'
                      : 'No courses found yet. Create a course in Syllabus first.',
                  style: const TextStyle(
                    fontSize: 12,
                    color: Color(0xFF92400E),
                  ),
                ),
              )
            else
              DropdownButtonFormField<String>(
                initialValue: widget.courses.any((c) => c.id == _courseId)
                    ? _courseId
                    : null,
                isDense: true,
                isExpanded: true,
                decoration: InputDecoration(
                  labelText: isBn ? 'কোর্স নির্বাচন করুন *' : 'Select Course *',
                  border: const OutlineInputBorder(
                    borderRadius: BorderRadius.zero,
                  ),
                ),
                items: widget.courses
                    .map(
                      (c) => DropdownMenuItem(
                        value: c.id,
                        child: Text(
                          c.displayName(isBn),
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                    )
                    .toList(),
                onChanged: (v) {
                  if (v != null) setState(() => _courseId = v);
                },
              ),
            const SizedBox(height: 8),
            TextField(
              key: const Key('hw_title_input'),
              controller: _titleCtrl,
              decoration: InputDecoration(
                isDense: true,
                labelText: isBn ? 'হোমওয়ার্কের শিরোনাম *' : 'Homework Title *',
                border: const OutlineInputBorder(
                  borderRadius: BorderRadius.zero,
                ),
              ),
            ),
            const SizedBox(height: 8),
            TextField(
              key: const Key('hw_desc_input'),
              controller: _descCtrl,
              maxLines: 2,
              decoration: InputDecoration(
                isDense: true,
                labelText: isBn ? 'বিবরণ *' : 'Description *',
                border: const OutlineInputBorder(
                  borderRadius: BorderRadius.zero,
                ),
              ),
            ),
            const SizedBox(height: 8),
            TextField(
              controller: _instrCtrl,
              maxLines: 2,
              decoration: InputDecoration(
                isDense: true,
                labelText: isBn ? 'নির্দেশনা (ঐচ্ছিক)' : 'Instructions',
                border: const OutlineInputBorder(
                  borderRadius: BorderRadius.zero,
                ),
              ),
            ),
            const SizedBox(height: 8),
            Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _pointsCtrl,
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
                  flex: 2,
                  child: TextField(
                    controller: _dueCtrl,
                    decoration: InputDecoration(
                      isDense: true,
                      labelText: isBn ? 'শেষ সময় *' : 'Due DateTime *',
                      border: const OutlineInputBorder(
                        borderRadius: BorderRadius.zero,
                      ),
                    ),
                  ),
                ),
              ],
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
                  key: const Key('submit_homework_btn'),
                  label: _saving
                      ? (isBn ? 'পোস্ট হচ্ছে...' : 'Posting...')
                      : (isBn ? 'পোস্ট ও প্রকাশ করুন' : 'Post & Publish'),
                  primary: true,
                  onTap: _saving || widget.courses.isEmpty ? null : _submit,
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _GradeSubmissionDialog extends StatefulWidget {
  const _GradeSubmissionDialog({
    required this.isBn,
    required this.submission,
    required this.maxPoints,
    required this.api,
  });

  final bool isBn;
  final _SubmissionItem submission;
  final int maxPoints;
  final ApiClient api;

  @override
  State<_GradeSubmissionDialog> createState() => _GradeSubmissionDialogState();
}

class _GradeSubmissionDialogState extends State<_GradeSubmissionDialog> {
  late final TextEditingController _pointsCtrl;
  late final TextEditingController _feedbackCtrl;
  bool _saving = false;
  String? _err;

  @override
  void initState() {
    super.initState();
    _pointsCtrl = TextEditingController(
      text: widget.submission.gradePoints != null
          ? '${widget.submission.gradePoints}'
          : '',
    );
    _feedbackCtrl = TextEditingController(text: widget.submission.feedback);
  }

  @override
  void dispose() {
    _pointsCtrl.dispose();
    _feedbackCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final pts = double.tryParse(_pointsCtrl.text.trim());
    if (pts == null || pts < 0 || pts > widget.maxPoints) {
      setState(() {
        _err = widget.isBn
            ? '০ থেকে ${widget.maxPoints}-এর মধ্যে বৈধ নম্বর দিন।'
            : 'Enter valid marks between 0 and ${widget.maxPoints}.';
      });
      return;
    }
    setState(() {
      _saving = true;
      _err = null;
    });
    try {
      await widget.api.postJson(
        '/lms/submissions/${Uri.encodeComponent(widget.submission.id)}/grade',
        data: {
          'gradePoints': pts,
          if (_feedbackCtrl.text.trim().isNotEmpty)
            'feedback': _feedbackCtrl.text.trim(),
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
              isBn ? 'শিক্ষার্থীর খাতা মূল্যায়ন' : 'Grade Student Submission',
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
              key: const Key('grade_points_input'),
              controller: _pointsCtrl,
              keyboardType: const TextInputType.numberWithOptions(
                decimal: true,
              ),
              decoration: InputDecoration(
                isDense: true,
                labelText: isBn
                    ? 'প্রাপ্ত নম্বর (সর্বোচ্চ: ${widget.maxPoints}) *'
                    : 'Marks Obtained (Max: ${widget.maxPoints}) *',
                border: const OutlineInputBorder(
                  borderRadius: BorderRadius.zero,
                ),
              ),
            ),
            const SizedBox(height: 8),
            TextField(
              controller: _feedbackCtrl,
              maxLines: 2,
              decoration: InputDecoration(
                isDense: true,
                labelText: isBn
                    ? 'শিক্ষকের মন্তব্য (ঐচ্ছিক)'
                    : 'Teacher Feedback (Optional)',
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
                  key: const Key('save_grade_btn'),
                  label: _saving
                      ? (isBn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...')
                      : (isBn ? 'নম্বর সংরক্ষণ' : 'Save Grade'),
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
