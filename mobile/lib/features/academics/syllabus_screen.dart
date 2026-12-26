import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/l10n/app_strings.dart';
import '../../core/network/api_client.dart';
import '../../core/network/api_exception.dart';
import '../../core/theme/brand_theme.dart';
import '../../core/utils/money_formatter.dart';
import '../auth/auth_state.dart';

class _LmsLesson {
  const _LmsLesson({
    required this.id,
    required this.moduleId,
    required this.unitTitle,
    required this.title,
    required this.summary,
    required this.content,
    required this.status,
  });

  final String id;
  final String moduleId;
  final String unitTitle;
  final String title;
  final String summary;
  final String content;
  final String status;
}

class _LmsModule {
  const _LmsModule({
    required this.id,
    required this.title,
    required this.lessons,
  });

  final String id;
  final String title;
  final List<_LmsLesson> lessons;
}

class _LmsCourse {
  const _LmsCourse({
    required this.id,
    required this.title,
    required this.levelNameEn,
    required this.levelNameBn,
    this.modules = const [],
  });

  final String id;
  final String title;
  final String levelNameEn;
  final String levelNameBn;
  final List<_LmsModule> modules;

  String displayLabel(bool isBn) {
    final lvl = isBn
        ? (levelNameBn.isNotEmpty ? levelNameBn : levelNameEn)
        : (levelNameEn.isNotEmpty ? levelNameEn : levelNameBn);
    return lvl.isNotEmpty ? '$title ($lvl)' : title;
  }
}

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

/// Mobile Syllabus & Lesson Plans screen matching web `/dashboard/academics/syllabus`
/// in strict 4-corner sharp style (`BorderRadius.zero`), PeopleDesk green accents,
/// RBAC gating (`academic.manage`), and event-driven RAM caching.
class SyllabusScreen extends ConsumerStatefulWidget {
  const SyllabusScreen({super.key});

  @override
  ConsumerState<SyllabusScreen> createState() => _SyllabusScreenState();
}

class _SyllabusScreenState extends ConsumerState<SyllabusScreen> {
  List<_LmsCourse> _courses = const [];
  String _selectedCourseId = '';
  _LmsCourse? _courseDetail;

  List<_OptionItem> _years = const [];
  List<_OptionItem> _levels = const [];
  List<_OptionItem> _sections = const [];
  List<_OptionItem> _subjects = const [];
  List<_OptionItem> _teachers = const [];

  bool _loading = true;
  String? _togglingLessonId;
  String? _errorMsg;
  String? _successMsg;

  @override
  void initState() {
    super.initState();
    Future.microtask(() => _loadBase(forceRefresh: false));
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
    final s = '${n.round()}';
    return isBn ? MoneyFormatter.toBanglaDigits(s) : s;
  }

  Future<void> _loadBase({required bool forceRefresh}) async {
    final api = ref.read(apiClientProvider);
    if (mounted) {
      setState(() {
        _loading = true;
        _errorMsg = null;
      });
    }
    try {
      final res = await Future.wait<Map<String, dynamic>>([
        api
            .getJson('/lms/courses', forceRefresh: forceRefresh)
            .catchError((_) => <String, dynamic>{}),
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
            .getJson('/academic-structure/subjects', forceRefresh: forceRefresh)
            .catchError((_) => <String, dynamic>{}),
        api
            .getJson(
              '/teachers',
              queryParameters: const {'limit': 100},
              forceRefresh: forceRefresh,
            )
            .catchError((_) => <String, dynamic>{}),
      ]);

      final courses = _extractMaps(res[0]).map((c) {
        final lvl = c['level'] is Map<String, dynamic>
            ? c['level'] as Map<String, dynamic>
            : null;
        return _LmsCourse(
          id: (c['id'] ?? '').toString(),
          title: (c['title'] ?? '').toString(),
          levelNameEn: (lvl?['name'] ?? '').toString(),
          levelNameBn: (lvl?['nameBn'] ?? lvl?['name'] ?? '').toString(),
        );
      }).where((c) => c.id.isNotEmpty).toList();

      List<_OptionItem> parseOpts(Map<String, dynamic> m) =>
          _extractMaps(m).map((o) {
            final userMap = o['user'] is Map<String, dynamic>
                ? o['user'] as Map<String, dynamic>
                : null;
            final en =
                (o['nameEn'] ??
                        o['name'] ??
                        o['fullName'] ??
                        userMap?['fullName'] ??
                        '')
                    .toString();
            final bn = (o['nameBn'] ?? en).toString();
            return _OptionItem(
              id: (o['id'] ?? '').toString(),
              nameEn: en.isNotEmpty ? en : bn,
              nameBn: bn.isNotEmpty ? bn : en,
              levelId: (o['levelId'] ?? '').toString(),
            );
          }).where((o) => o.id.isNotEmpty).toList();

      final years = parseOpts(res[1]);
      final levels = parseOpts(res[2]);
      final sections = parseOpts(res[3]);
      final subjects = parseOpts(res[4]);
      final teachers = parseOpts(res[5]);

      if (!mounted) return;
      final nextCourseId = courses.any((c) => c.id == _selectedCourseId)
          ? _selectedCourseId
          : (courses.isNotEmpty ? courses.first.id : '');

      setState(() {
        _courses = courses;
        _years = years;
        _levels = levels;
        _sections = sections;
        _subjects = subjects;
        _teachers = teachers;
        _selectedCourseId = nextCourseId;
      });
      if (nextCourseId.isNotEmpty) {
        await _loadCourseDetail(nextCourseId, forceRefresh: forceRefresh);
      } else {
        setState(() => _courseDetail = null);
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _loadCourseDetail(
    String courseId, {
    required bool forceRefresh,
  }) async {
    if (courseId.isEmpty) {
      if (mounted) setState(() => _courseDetail = null);
      return;
    }
    try {
      final res = await ref.read(apiClientProvider).getJson(
        '/lms/courses/${Uri.encodeComponent(courseId)}',
        forceRefresh: forceRefresh,
      );
      final rawMods = res['modules'] is List ? res['modules'] as List : const [];
      final modules = rawMods.whereType<Map<String, dynamic>>().map((m) {
        final modId = (m['id'] ?? '').toString();
        final modTitle = (m['title'] ?? '').toString();
        final rawLessons = m['lessons'] is List ? m['lessons'] as List : const [];
        final lessons = rawLessons.whereType<Map<String, dynamic>>().map((l) {
          return _LmsLesson(
            id: (l['id'] ?? '').toString(),
            moduleId: (l['moduleId'] ?? modId).toString(),
            unitTitle: modTitle,
            title: (l['title'] ?? '').toString(),
            summary: (l['summary'] ?? '').toString(),
            content: (l['content'] ?? '').toString(),
            status: (l['status'] ?? 'DRAFT').toString().toUpperCase(),
          );
        }).toList();
        return _LmsModule(id: modId, title: modTitle, lessons: lessons);
      }).toList();

      final lvl = res['level'] is Map<String, dynamic>
          ? res['level'] as Map<String, dynamic>
          : null;
      if (!mounted) return;
      setState(() {
        _courseDetail = _LmsCourse(
          id: (res['id'] ?? courseId).toString(),
          title: (res['title'] ?? '').toString(),
          levelNameEn: (lvl?['name'] ?? '').toString(),
          levelNameBn: (lvl?['nameBn'] ?? lvl?['name'] ?? '').toString(),
          modules: modules,
        );
      });
    } on ApiException catch (e) {
      if (mounted) setState(() => _errorMsg = e.message);
    }
  }

  Future<void> _toggleLessonStatus(_LmsLesson lesson) async {
    final nextStatus = lesson.status == 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED';
    setState(() {
      _togglingLessonId = lesson.id;
      _errorMsg = null;
    });
    try {
      await ref.read(apiClientProvider).putJson(
        '/lms/lessons/${Uri.encodeComponent(lesson.id)}',
        data: {'status': nextStatus},
      );
      if (_selectedCourseId.isNotEmpty) {
        await _loadCourseDetail(_selectedCourseId, forceRefresh: true);
      }
    } on ApiException catch (e) {
      if (mounted) setState(() => _errorMsg = e.message);
    } finally {
      if (mounted) setState(() => _togglingLessonId = null);
    }
  }

  Future<void> _openCreateCourseModal(bool isBn) async {
    final createdId = await showDialog<String>(
      context: context,
      builder: (_) => _CreateCourseDialog(
        isBn: isBn,
        years: _years,
        levels: _levels,
        sections: _sections,
        subjects: _subjects,
        teachers: _teachers,
        api: ref.read(apiClientProvider),
      ),
    );
    if (createdId != null && mounted) {
      setState(() {
        _successMsg = isBn
            ? 'সিলেবাস কোর্স সফলভাবে তৈরি হয়েছে।'
            : 'Syllabus course created successfully.';
      });
      await _loadBase(forceRefresh: true);
      if (createdId.isNotEmpty && mounted) {
        setState(() => _selectedCourseId = createdId);
        await _loadCourseDetail(createdId, forceRefresh: true);
      }
    }
  }

  Future<void> _openCreateModuleModal(bool isBn) async {
    if (_selectedCourseId.isEmpty) return;
    final saved = await showDialog<bool>(
      context: context,
      builder: (_) => _CreateModuleDialog(
        isBn: isBn,
        courseId: _selectedCourseId,
        nextOrderIndex: (_courseDetail?.modules.length ?? 0) + 1,
        api: ref.read(apiClientProvider),
      ),
    );
    if (saved == true && mounted) {
      setState(() {
        _successMsg = isBn
            ? 'নতুন অধ্যায় সিলেবাসে যুক্ত হয়েছে।'
            : 'Chapter added to syllabus.';
      });
      await _loadCourseDetail(_selectedCourseId, forceRefresh: true);
    }
  }

  Future<void> _openLessonModal(_LmsLesson? editing, bool isBn) async {
    final mods = _courseDetail?.modules ?? const <_LmsModule>[];
    if (editing == null && mods.isEmpty) return;
    final saved = await showDialog<bool>(
      context: context,
      builder: (_) => _LessonFormDialog(
        isBn: isBn,
        editing: editing,
        modules: mods,
        api: ref.read(apiClientProvider),
      ),
    );
    if (saved == true && mounted) {
      setState(() {
        _successMsg = editing != null
            ? (isBn ? 'পাঠপরিকল্পনা আপডেট হয়েছে।' : 'Lesson plan updated.')
            : (isBn ? 'নতুন পাঠপরিকল্পনা তৈরি হয়েছে।' : 'Lesson plan created.');
      });
      if (_selectedCourseId.isNotEmpty) {
        await _loadCourseDetail(_selectedCourseId, forceRefresh: true);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final isBn = ref.watch(appStringsProvider).isBn;
    final user = ref.watch(authProvider).user;

    final canManage =
        user != null &&
        (user.isPrincipalOrAdmin || user.hasPermission('academic.manage'));

    final modules = _courseDetail?.modules ?? const <_LmsModule>[];
    final flatLessons = <_LmsLesson>[
      for (final m in modules) ...m.lessons,
    ];
    final total = flatLessons.length;
    final completed = flatLessons.where((l) => l.status == 'PUBLISHED').length;
    final planned = flatLessons.where((l) => l.status == 'DRAFT').length;
    final coveragePct = total > 0 ? ((completed * 100) / total).round() : 0;

    return Container(
      color: BrandColors.dashboardCanvas,
      child: RefreshIndicator(
        color: BrandColors.dashboardGreen,
        onRefresh: () => _loadBase(forceRefresh: true),
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(
            parent: ClampingScrollPhysics(),
          ),
          padding: const EdgeInsets.all(14),
          children: [
            // 1. Header Card (4-corner)
            Container(
              key: const Key('syllabus_header_card'),
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: BrandColors.surfaceWhite,
                border: Border.all(color: BrandColors.borderLight),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    isBn ? 'সিলেবাস ও পাঠপরিকল্পনা' : 'Syllabus & Lesson Plans',
                    style: const TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w800,
                      color: BrandColors.darkInk,
                    ),
                  ),
                  const SizedBox(height: 3),
                  Text(
                    isBn
                        ? 'শ্রেণি ও বিষয়ভিত্তিক সিলেবাস অধ্যায়, পাঠপরিকল্পনা এবং সম্পন্নতার অগ্রগতি পরিচালনা করুন।'
                        : 'Organize class-wise chapters, lesson plans, and track syllabus completion progress.',
                    style: const TextStyle(
                      fontSize: 12,
                      color: BrandColors.textMuted,
                    ),
                  ),
                  if (canManage) ...[
                    const SizedBox(height: 12),
                    Wrap(
                      spacing: 6,
                      runSpacing: 6,
                      children: [
                        _SquareBtn(
                          key: const Key('new_syllabus_btn'),
                          label: isBn ? '+ নতুন সিলেবাস' : '+ New Syllabus',
                          borderColor: BrandColors.dashboardGreen,
                          textColor: BrandColors.dashboardGreen,
                          onTap: () => _openCreateCourseModal(isBn),
                        ),
                        _SquareBtn(
                          key: const Key('add_chapter_btn'),
                          label: isBn ? '+ অধ্যায় যোগ' : '+ Add Chapter',
                          onTap: _selectedCourseId.isNotEmpty
                              ? () => _openCreateModuleModal(isBn)
                              : null,
                        ),
                        _SquareBtn(
                          key: const Key('add_lesson_btn'),
                          label: isBn
                              ? '+ নতুন পাঠপরিকল্পনা'
                              : '+ Add Lesson Plan',
                          primary: true,
                          onTap: _selectedCourseId.isNotEmpty && modules.isNotEmpty
                              ? () => _openLessonModal(null, isBn)
                              : null,
                        ),
                      ],
                    ),
                  ],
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

            // 2. Course Selector Card (4-corner)
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: BrandColors.surfaceWhite,
                border: Border.all(color: BrandColors.borderLight),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  DropdownButtonFormField<String>(
                    initialValue: _courses.any((c) => c.id == _selectedCourseId)
                        ? _selectedCourseId
                        : null,
                    isDense: true,
                    isExpanded: true,
                    decoration: InputDecoration(
                      labelText: isBn
                          ? 'সিলেবাস কোর্স নির্বাচন করুন'
                          : 'Select Syllabus Course',
                      border: const OutlineInputBorder(
                        borderRadius: BorderRadius.zero,
                      ),
                    ),
                    items: _courses
                        .map(
                          (c) => DropdownMenuItem(
                            value: c.id,
                            child: Text(
                              c.displayLabel(isBn),
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                        )
                        .toList(),
                    onChanged: (v) {
                      if (v != null) {
                        setState(() => _selectedCourseId = v);
                        _loadCourseDetail(v, forceRefresh: false);
                      }
                    },
                  ),
                  const SizedBox(height: 8),
                  Text(
                    isBn
                        ? 'অধ্যায়: ${_fmtNum(modules.length, true)} · পাঠ: ${_fmtNum(total, true)}'
                        : 'Chapters: ${modules.length} · Lessons: $total',
                    style: const TextStyle(
                      fontSize: 11.5,
                      color: BrandColors.textMuted,
                    ),
                  ),
                ],
              ),
            ),

            const SizedBox(height: 12),

            // 3. Progress Card (4-corner with green left accent)
            Container(
              key: const Key('syllabus_progress_card'),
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
                  Text(
                    isBn
                        ? 'সিলেবাস সম্পন্নতার অগ্রগতি'
                        : 'SYLLABUS COVERAGE PROGRESS',
                    style: const TextStyle(
                      fontSize: 10.5,
                      fontWeight: FontWeight.w800,
                      color: BrandColors.textMuted,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.baseline,
                    textBaseline: TextBaseline.alphabetic,
                    children: [
                      Text(
                        '${_fmtNum(coveragePct, isBn)}%',
                        style: const TextStyle(
                          fontSize: 26,
                          fontWeight: FontWeight.w900,
                          color: BrandColors.dashboardGreen,
                        ),
                      ),
                      const SizedBox(width: 8),
                      Text(
                        '(${_fmtNum(completed, isBn)} / ${_fmtNum(total, isBn)} ${isBn ? 'সম্পন্ন' : 'completed'})',
                        style: const TextStyle(
                          fontSize: 12,
                          color: BrandColors.textMuted,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    children: [
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 8,
                          vertical: 4,
                        ),
                        decoration: BoxDecoration(
                          color: BrandColors.dashboardGreenTint,
                          border: Border.all(color: const Color(0xFFA7F3D0)),
                        ),
                        child: Text(
                          '${isBn ? 'সম্পন্ন' : 'Completed'}: ${_fmtNum(completed, isBn)}',
                          style: const TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                            color: BrandColors.dashboardGreen,
                          ),
                        ),
                      ),
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 8,
                          vertical: 4,
                        ),
                        decoration: BoxDecoration(
                          color: const Color(0xFFFFFBEB),
                          border: Border.all(color: const Color(0xFFFDE68A)),
                        ),
                        child: Text(
                          '${isBn ? 'পরিকল্পিত' : 'Planned'}: ${_fmtNum(planned, isBn)}',
                          style: const TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                            color: Color(0xFF92400E),
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  LinearProgressIndicator(
                    value: total > 0 ? completed / total : 0,
                    minHeight: 8,
                    backgroundColor: BrandColors.surfaceBand,
                    valueColor: const AlwaysStoppedAnimation<Color>(
                      BrandColors.dashboardGreen,
                    ),
                  ),
                ],
              ),
            ),

            const SizedBox(height: 12),

            // 4. Lesson Plans List (4-corner)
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
                          _courseDetail != null
                              ? '${_courseDetail!.title} — ${isBn ? 'পাঠপরিকল্পনা তালিকা' : 'Lesson Plans'}'
                              : (isBn ? 'পাঠপরিকল্পনা তালিকা' : 'Lesson Plans'),
                          style: const TextStyle(
                            fontSize: 14,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                      ),
                      Text(
                        '${isBn ? 'মোট' : 'Total'}: ${_fmtNum(total, isBn)}',
                        style: const TextStyle(
                          fontSize: 11.5,
                          fontWeight: FontWeight.w700,
                          color: BrandColors.textMuted,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  if (_loading)
                    const Padding(
                      padding: EdgeInsets.symmetric(vertical: 24),
                      child: Center(
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          color: BrandColors.dashboardGreen,
                        ),
                      ),
                    )
                  else if (_courses.isEmpty)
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
                                ? 'এখনো কোনো সিলেবাস কোর্স তৈরি করা হয়নি।'
                                : 'No syllabus courses created yet.',
                            style: const TextStyle(
                              fontSize: 12,
                              color: BrandColors.textMuted,
                            ),
                          ),
                          if (canManage) ...[
                            const SizedBox(height: 10),
                            _SquareBtn(
                              label: isBn
                                  ? '+ প্রথম সিলেবাস তৈরি করুন'
                                  : '+ Create First Syllabus',
                              primary: true,
                              onTap: () => _openCreateCourseModal(isBn),
                            ),
                          ],
                        ],
                      ),
                    )
                  else if (flatLessons.isEmpty)
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(20),
                      decoration: BoxDecoration(
                        color: BrandColors.surfaceBand,
                        border: Border.all(color: BrandColors.borderLight),
                      ),
                      child: Text(
                        isBn
                            ? 'এই সিলেবাসে এখনো কোনো পাঠপরিকল্পনা নেই। প্রথমে একটি অধ্যায় যোগ করুন, তারপর পাঠপরিকল্পনা যুক্ত করুন।'
                            : 'No lesson plans in this syllabus yet. Add a Chapter first, then add Lesson Plans.',
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                          fontSize: 12,
                          color: BrandColors.textMuted,
                        ),
                      ),
                    )
                  else
                    ...flatLessons.map((lesson) {
                      final isDone = lesson.status == 'PUBLISHED';
                      final toggling = _togglingLessonId == lesson.id;
                      return Container(
                        key: Key('lesson_card_${lesson.id}'),
                        margin: const EdgeInsets.only(bottom: 8),
                        padding: const EdgeInsets.all(10),
                        decoration: BoxDecoration(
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
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        lesson.title,
                                        style: const TextStyle(
                                          fontSize: 13,
                                          fontWeight: FontWeight.w800,
                                        ),
                                      ),
                                      Text(
                                        lesson.unitTitle,
                                        style: const TextStyle(
                                          fontSize: 11,
                                          color: BrandColors.textMuted,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                const SizedBox(width: 8),
                                Container(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 7,
                                    vertical: 2,
                                  ),
                                  decoration: BoxDecoration(
                                    color: isDone
                                        ? BrandColors.dashboardGreenTint
                                        : const Color(0xFFFFFBEB),
                                    border: Border.all(
                                      color: isDone
                                          ? const Color(0xFFA7F3D0)
                                          : const Color(0xFFFDE68A),
                                    ),
                                  ),
                                  child: Text(
                                    isDone
                                        ? (isBn ? 'সম্পন্ন' : 'Completed')
                                        : (isBn ? 'পরিকল্পিত' : 'Planned'),
                                    style: TextStyle(
                                      fontSize: 10.5,
                                      fontWeight: FontWeight.w700,
                                      color: isDone
                                          ? BrandColors.dashboardGreen
                                          : const Color(0xFF92400E),
                                    ),
                                  ),
                                ),
                              ],
                            ),
                            if (lesson.summary.isNotEmpty ||
                                lesson.content.isNotEmpty) ...[
                              const SizedBox(height: 6),
                              Text(
                                lesson.summary.isNotEmpty
                                    ? lesson.summary
                                    : lesson.content,
                                style: const TextStyle(
                                  fontSize: 11.5,
                                  color: BrandColors.textMuted,
                                ),
                              ),
                            ],
                            if (canManage) ...[
                              const SizedBox(height: 8),
                              Wrap(
                                spacing: 6,
                                runSpacing: 6,
                                children: [
                                  _SquareBtn(
                                    key: Key('toggle_lesson_${lesson.id}'),
                                    label: isDone
                                        ? (isBn
                                              ? 'পরিকল্পিত করুন'
                                              : 'Mark Planned')
                                        : (isBn
                                              ? 'সম্পন্ন করুন'
                                              : 'Mark Completed'),
                                    borderColor: BrandColors.dashboardGreen,
                                    textColor: BrandColors.dashboardGreen,
                                    onTap: toggling
                                        ? null
                                        : () => _toggleLessonStatus(lesson),
                                  ),
                                  _SquareBtn(
                                    key: Key('edit_lesson_${lesson.id}'),
                                    label: isBn ? 'সম্পাদনা' : 'Edit',
                                    onTap: () => _openLessonModal(lesson, isBn),
                                  ),
                                ],
                              ),
                            ],
                          ],
                        ),
                      );
                    }),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Modals
// ---------------------------------------------------------------------------

class _CreateCourseDialog extends StatefulWidget {
  const _CreateCourseDialog({
    required this.isBn,
    required this.years,
    required this.levels,
    required this.sections,
    required this.subjects,
    required this.teachers,
    required this.api,
  });

  final bool isBn;
  final List<_OptionItem> years;
  final List<_OptionItem> levels;
  final List<_OptionItem> sections;
  final List<_OptionItem> subjects;
  final List<_OptionItem> teachers;
  final ApiClient api;

  @override
  State<_CreateCourseDialog> createState() => _CreateCourseDialogState();
}

class _CreateCourseDialogState extends State<_CreateCourseDialog> {
  final TextEditingController _titleCtrl = TextEditingController();
  late String _yearId;
  late String _levelId;
  late String _sectionId;
  late String _subjectId;
  late String _teacherId;
  bool _saving = false;
  String? _err;

  @override
  void initState() {
    super.initState();
    _yearId = widget.years.isNotEmpty ? widget.years.first.id : '';
    _levelId = widget.levels.isNotEmpty ? widget.levels.first.id : '';
    final matched = widget.sections.where((s) => s.levelId == _levelId).toList();
    final secPool = matched.isNotEmpty ? matched : widget.sections;
    _sectionId = secPool.isNotEmpty ? secPool.first.id : '';
    _subjectId = widget.subjects.isNotEmpty ? widget.subjects.first.id : '';
    _teacherId = widget.teachers.isNotEmpty ? widget.teachers.first.id : '';
  }

  @override
  void dispose() {
    _titleCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_titleCtrl.text.trim().isEmpty ||
        _yearId.isEmpty ||
        _levelId.isEmpty ||
        _sectionId.isEmpty ||
        _subjectId.isEmpty ||
        _teacherId.isEmpty) {
      setState(() {
        _err = widget.isBn
            ? 'সকল প্রয়োজনীয় ফিল্ড পূরণ করুন।'
            : 'Please fill all required syllabus fields.';
      });
      return;
    }
    setState(() {
      _saving = true;
      _err = null;
    });
    try {
      final res = await widget.api.postJson(
        '/lms/courses',
        data: {
          'title': _titleCtrl.text.trim(),
          'academicYearId': _yearId,
          'levelId': _levelId,
          'sectionId': _sectionId,
          'subjectId': _subjectId,
          'teacherId': _teacherId,
        },
      );
      if (mounted) Navigator.of(context).pop('${res['id'] ?? ''}');
    } on ApiException catch (e) {
      if (mounted) setState(() => _err = e.message);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isBn = widget.isBn;
    final matchedSec = widget.sections
        .where((s) => _levelId.isEmpty || s.levelId == _levelId)
        .toList();
    final secPool = matchedSec.isNotEmpty ? matchedSec : widget.sections;

    return Dialog(
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.zero),
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              isBn ? 'নতুন সিলেবাস কোর্স তৈরি করুন' : 'Create Syllabus Course',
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
              controller: _titleCtrl,
              decoration: InputDecoration(
                isDense: true,
                labelText: isBn ? 'সিলেবাসের শিরোনাম *' : 'Syllabus Title *',
                border: const OutlineInputBorder(
                  borderRadius: BorderRadius.zero,
                ),
              ),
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
                  .map(
                    (y) => DropdownMenuItem(
                      value: y.id,
                      child: Text(y.displayName(isBn)),
                    ),
                  )
                  .toList(),
              onChanged: (v) {
                if (v != null) setState(() => _yearId = v);
              },
            ),
            const SizedBox(height: 8),
            DropdownButtonFormField<String>(
              initialValue: widget.levels.any((l) => l.id == _levelId)
                  ? _levelId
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
                if (v != null) {
                  setState(() {
                    _levelId = v;
                    final m = widget.sections.where((s) => s.levelId == v);
                    _sectionId = m.isNotEmpty
                        ? m.first.id
                        : (widget.sections.isNotEmpty
                              ? widget.sections.first.id
                              : '');
                  });
                }
              },
            ),
            const SizedBox(height: 8),
            DropdownButtonFormField<String>(
              initialValue: secPool.any((s) => s.id == _sectionId)
                  ? _sectionId
                  : null,
              isDense: true,
              isExpanded: true,
              decoration: InputDecoration(
                labelText: isBn ? 'সেকশন *' : 'Section *',
                border: const OutlineInputBorder(
                  borderRadius: BorderRadius.zero,
                ),
              ),
              items: secPool
                  .map(
                    (s) => DropdownMenuItem(
                      value: s.id,
                      child: Text(s.displayName(isBn)),
                    ),
                  )
                  .toList(),
              onChanged: (v) {
                if (v != null) setState(() => _sectionId = v);
              },
            ),
            const SizedBox(height: 8),
            DropdownButtonFormField<String>(
              initialValue: widget.subjects.any((s) => s.id == _subjectId)
                  ? _subjectId
                  : null,
              isDense: true,
              isExpanded: true,
              decoration: InputDecoration(
                labelText: isBn ? 'বিষয় *' : 'Subject *',
                border: const OutlineInputBorder(
                  borderRadius: BorderRadius.zero,
                ),
              ),
              items: widget.subjects
                  .map(
                    (s) => DropdownMenuItem(
                      value: s.id,
                      child: Text(s.displayName(isBn)),
                    ),
                  )
                  .toList(),
              onChanged: (v) {
                if (v != null) setState(() => _subjectId = v);
              },
            ),
            const SizedBox(height: 8),
            DropdownButtonFormField<String>(
              initialValue: widget.teachers.any((t) => t.id == _teacherId)
                  ? _teacherId
                  : null,
              isDense: true,
              isExpanded: true,
              decoration: InputDecoration(
                labelText: isBn ? 'দায়িত্বপ্রাপ্ত শিক্ষক *' : 'Assigned Teacher *',
                border: const OutlineInputBorder(
                  borderRadius: BorderRadius.zero,
                ),
              ),
              items: widget.teachers
                  .map(
                    (t) => DropdownMenuItem(
                      value: t.id,
                      child: Text(
                        t.displayName(isBn),
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  )
                  .toList(),
              onChanged: (v) {
                if (v != null) setState(() => _teacherId = v);
              },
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
                  label: _saving
                      ? (isBn ? 'তৈরি হচ্ছে...' : 'Creating...')
                      : (isBn ? 'সিলেবাস তৈরি করুন' : 'Create Syllabus'),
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

class _CreateModuleDialog extends StatefulWidget {
  const _CreateModuleDialog({
    required this.isBn,
    required this.courseId,
    required this.nextOrderIndex,
    required this.api,
  });

  final bool isBn;
  final String courseId;
  final int nextOrderIndex;
  final ApiClient api;

  @override
  State<_CreateModuleDialog> createState() => _CreateModuleDialogState();
}

class _CreateModuleDialogState extends State<_CreateModuleDialog> {
  final TextEditingController _titleCtrl = TextEditingController();
  final TextEditingController _descCtrl = TextEditingController();
  bool _saving = false;
  String? _err;

  @override
  void dispose() {
    _titleCtrl.dispose();
    _descCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_titleCtrl.text.trim().isEmpty) return;
    setState(() {
      _saving = true;
      _err = null;
    });
    try {
      await widget.api.postJson(
        '/lms/courses/${Uri.encodeComponent(widget.courseId)}/modules',
        data: {
          'title': _titleCtrl.text.trim(),
          if (_descCtrl.text.trim().isNotEmpty)
            'description': _descCtrl.text.trim(),
          'orderIndex': widget.nextOrderIndex,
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
              isBn ? 'নতুন অধ্যায় যোগ করুন' : 'Add Chapter / Unit',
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
              key: const Key('chapter_title_input'),
              controller: _titleCtrl,
              decoration: InputDecoration(
                isDense: true,
                labelText: isBn ? 'অধ্যায়ের শিরোনাম *' : 'Chapter Title *',
                border: const OutlineInputBorder(
                  borderRadius: BorderRadius.zero,
                ),
              ),
            ),
            const SizedBox(height: 8),
            TextField(
              controller: _descCtrl,
              maxLines: 2,
              decoration: InputDecoration(
                isDense: true,
                labelText: isBn ? 'বিবরণ (ঐচ্ছিক)' : 'Description (Optional)',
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
                  key: const Key('save_chapter_btn'),
                  label: _saving
                      ? (isBn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...')
                      : (isBn ? 'অধ্যায় সংরক্ষণ' : 'Save Chapter'),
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

class _LessonFormDialog extends StatefulWidget {
  const _LessonFormDialog({
    required this.isBn,
    required this.editing,
    required this.modules,
    required this.api,
  });

  final bool isBn;
  final _LmsLesson? editing;
  final List<_LmsModule> modules;
  final ApiClient api;

  @override
  State<_LessonFormDialog> createState() => _LessonFormDialogState();
}

class _LessonFormDialogState extends State<_LessonFormDialog> {
  late String _moduleId;
  late final TextEditingController _titleCtrl;
  late final TextEditingController _summaryCtrl;
  late final TextEditingController _contentCtrl;
  late String _status;
  bool _saving = false;
  String? _err;

  @override
  void initState() {
    super.initState();
    final e = widget.editing;
    _moduleId =
        e?.moduleId ??
        (widget.modules.isNotEmpty ? widget.modules.first.id : '');
    _titleCtrl = TextEditingController(text: e?.title ?? '');
    _summaryCtrl = TextEditingController(text: e?.summary ?? '');
    _contentCtrl = TextEditingController(text: e?.content ?? '');
    _status = e?.status ?? 'DRAFT';
  }

  @override
  void dispose() {
    _titleCtrl.dispose();
    _summaryCtrl.dispose();
    _contentCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_titleCtrl.text.trim().isEmpty) return;
    setState(() {
      _saving = true;
      _err = null;
    });
    try {
      if (widget.editing != null) {
        await widget.api.putJson(
          '/lms/lessons/${Uri.encodeComponent(widget.editing!.id)}',
          data: {
            'title': _titleCtrl.text.trim(),
            'summary': _summaryCtrl.text.trim(),
            'content': _contentCtrl.text.trim(),
            'status': _status,
          },
        );
      } else {
        await widget.api.postJson(
          '/lms/modules/${Uri.encodeComponent(_moduleId)}/lessons',
          data: {
            'title': _titleCtrl.text.trim(),
            if (_summaryCtrl.text.trim().isNotEmpty)
              'summary': _summaryCtrl.text.trim(),
            if (_contentCtrl.text.trim().isNotEmpty)
              'content': _contentCtrl.text.trim(),
          },
        );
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
                  ? (isBn ? 'পাঠপরিকল্পনা সম্পাদনা' : 'Edit Lesson Plan')
                  : (isBn ? 'নতুন পাঠপরিকল্পনা যোগ করুন' : 'Add Lesson Plan'),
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
            if (!editing) ...[
              DropdownButtonFormField<String>(
                initialValue: widget.modules.any((m) => m.id == _moduleId)
                    ? _moduleId
                    : null,
                isDense: true,
                isExpanded: true,
                decoration: InputDecoration(
                  labelText: isBn ? 'অধ্যায় *' : 'Chapter / Unit *',
                  border: const OutlineInputBorder(
                    borderRadius: BorderRadius.zero,
                  ),
                ),
                items: widget.modules
                    .map(
                      (m) => DropdownMenuItem(
                        value: m.id,
                        child: Text(m.title, overflow: TextOverflow.ellipsis),
                      ),
                    )
                    .toList(),
                onChanged: (v) {
                  if (v != null) setState(() => _moduleId = v);
                },
              ),
              const SizedBox(height: 8),
            ],
            TextField(
              key: const Key('lesson_title_input'),
              controller: _titleCtrl,
              decoration: InputDecoration(
                isDense: true,
                labelText: isBn ? 'পাঠের শিরোনাম *' : 'Lesson Title *',
                border: const OutlineInputBorder(
                  borderRadius: BorderRadius.zero,
                ),
              ),
            ),
            const SizedBox(height: 8),
            TextField(
              controller: _summaryCtrl,
              decoration: InputDecoration(
                isDense: true,
                labelText: isBn
                    ? 'শিখনফল / সারসংক্ষেপ'
                    : 'Learning Objective / Summary',
                border: const OutlineInputBorder(
                  borderRadius: BorderRadius.zero,
                ),
              ),
            ),
            const SizedBox(height: 8),
            TextField(
              controller: _contentCtrl,
              maxLines: 3,
              decoration: InputDecoration(
                isDense: true,
                labelText: isBn ? 'বিস্তারিত বিবরণ' : 'Lesson Content',
                border: const OutlineInputBorder(
                  borderRadius: BorderRadius.zero,
                ),
              ),
            ),
            if (editing) ...[
              const SizedBox(height: 8),
              DropdownButtonFormField<String>(
                initialValue: _status,
                isDense: true,
                isExpanded: true,
                decoration: InputDecoration(
                  labelText: isBn ? 'অবস্থা' : 'Status',
                  border: const OutlineInputBorder(
                    borderRadius: BorderRadius.zero,
                  ),
                ),
                items: [
                  DropdownMenuItem(
                    value: 'DRAFT',
                    child: Text(isBn ? 'পরিকল্পিত' : 'Planned (Draft)'),
                  ),
                  DropdownMenuItem(
                    value: 'PUBLISHED',
                    child: Text(isBn ? 'সম্পন্ন' : 'Completed (Published)'),
                  ),
                  DropdownMenuItem(
                    value: 'ARCHIVED',
                    child: Text(isBn ? 'সংরক্ষিত' : 'Archived'),
                  ),
                ],
                onChanged: (v) {
                  if (v != null) setState(() => _status = v);
                },
              ),
            ],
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
                  key: const Key('save_lesson_btn'),
                  label: _saving
                      ? (isBn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...')
                      : (isBn ? 'সংরক্ষণ করুন' : 'Save Lesson'),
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
