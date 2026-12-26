import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/l10n/app_strings.dart';
import '../../core/network/api_client.dart';
import '../../core/network/api_exception.dart';
import '../../core/theme/brand_theme.dart';
import '../../core/utils/dhaka_time.dart';
import '../auth/auth_state.dart';

class AttendanceScreen extends ConsumerStatefulWidget {
  const AttendanceScreen({super.key});

  @override
  ConsumerState<AttendanceScreen> createState() => _AttendanceScreenState();
}

class _AttendanceScreenState extends ConsumerState<AttendanceScreen> {
  bool _loading = true;
  bool _saving = false;
  String? _error;
  final String _selectedDate = DhakaTime.todayIsoDate();
  List<Map<String, dynamic>> _sections = [];
  String? _selectedSectionId;
  List<Map<String, dynamic>> _records = [];
  final Map<String, String> _statusOverrides = {};

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _initLoad());
  }

  Future<void> _initLoad({bool forceRefresh = false}) async {
    final isStaff = ref.read(authProvider).user?.isTeacherOrStaff ?? false;
    if (isStaff) {
      await _loadSections(forceRefresh: forceRefresh);
    } else {
      await _loadPortalAttendance(forceRefresh: forceRefresh);
    }
  }

  Future<void> _loadSections({bool forceRefresh = false}) async {
    final api = ref.read(apiClientProvider);
    final cached = forceRefresh
        ? null
        : api.peekCachedJson('/academic-structure/sections');
    if (cached == null) {
      setState(() {
        _loading = true;
        _error = null;
      });
    }
    try {
      final res = cached ??
          await api.getJson(
            '/academic-structure/sections',
            forceRefresh: forceRefresh,
          );
      final raw = res['data'] ?? res['sections'] ?? res['items'];
      final list = raw is List
          ? raw
                .whereType<Map>()
                .map((m) => m.map((k, v) => MapEntry(k.toString(), v)))
                .toList()
          : <Map<String, dynamic>>[];

      setState(() {
        _sections = list;
        _selectedSectionId = list.isNotEmpty
            ? list.first['id']?.toString()
            : null;
        _loading = false;
      });

      if (_selectedSectionId != null) {
        await _loadSectionRecords(
          _selectedSectionId!,
          forceRefresh: forceRefresh,
        );
      }
    } on ApiException catch (e) {
      setState(() {
        _error = e.message;
        _loading = false;
      });
    }
  }

  Future<void> _loadSectionRecords(
    String sectionId, {
    bool forceRefresh = false,
  }) async {
    final api = ref.read(apiClientProvider);
    final query = {
      'sectionId': sectionId,
      'date': _selectedDate,
      'period': 'DAILY',
    };
    final cached = forceRefresh
        ? null
        : api.peekCachedJson('/attendance/students/records', queryParameters: query);

    if (cached == null) {
      setState(() {
        _loading = true;
        _error = null;
        _statusOverrides.clear();
      });
    } else {
      _statusOverrides.clear();
    }
    try {
      final res = cached ??
          await api.getJson(
            '/attendance/students/records',
            queryParameters: query,
            forceRefresh: forceRefresh,
          );
      final raw = res['records'] ?? res['students'] ?? res['data'];
      final list = raw is List
          ? raw
                .whereType<Map>()
                .map((m) => m.map((k, v) => MapEntry(k.toString(), v)))
                .toList()
          : <Map<String, dynamic>>[];

      setState(() {
        _records = list;
        for (final rec in list) {
          final sid = (rec['studentId'] ?? rec['id'] ?? '').toString();
          if (sid.isNotEmpty) {
            _statusOverrides[sid] =
                (rec['status'] ?? 'PRESENT').toString().toUpperCase();
          }
        }
        _loading = false;
      });
    } on ApiException catch (e) {
      setState(() {
        _error = e.message;
        _loading = false;
      });
    }
  }

  Future<void> _saveBulkAttendance() async {
    if (_selectedSectionId == null || _statusOverrides.isEmpty) return;
    setState(() => _saving = true);
    try {
      await ref
          .read(apiClientProvider)
          .postJson(
            '/attendance/students/bulk',
            data: {
              'sectionId': _selectedSectionId,
              'date': _selectedDate,
              'period': 'DAILY',
              'records': _statusOverrides.entries
                  .map((e) => {'studentId': e.key, 'status': e.value})
                  .toList(),
            },
          );
      if (mounted) {
        final s = ref.read(appStringsProvider);
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              s.isBn
                  ? 'উপস্থিতি সফলভাবে সংরক্ষিত হয়েছে'
                  : 'Attendance saved successfully',
            ),
          ),
        );
      }
    } on ApiException catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(e.message)));
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _loadPortalAttendance({bool forceRefresh = false}) async {
    final api = ref.read(apiClientProvider);
    final cachedStudents = forceRefresh
        ? null
        : api.peekCachedJson('/students');
    if (cachedStudents == null) {
      setState(() {
        _loading = true;
        _error = null;
      });
    }
    try {
      final res = cachedStudents ??
          await api.getJson('/students', forceRefresh: forceRefresh);
      final raw = res['data'] ?? res['items'] ?? res['students'];
      final list = raw is List
          ? raw
                .whereType<Map>()
                .map((m) => m.map((k, v) => MapEntry(k.toString(), v)))
                .toList()
          : <Map<String, dynamic>>[];

      if (list.isEmpty) {
        setState(() {
          _records = [];
          _loading = false;
        });
        return;
      }

      final studentId = list.first['id']?.toString();
      if (studentId != null && studentId.isNotEmpty) {
        final month = _selectedDate.substring(0, 7);
        final calRes = await api.getJson(
          '/attendance/students/$studentId/calendar',
          queryParameters: {'month': month},
          forceRefresh: forceRefresh,
        );
        final rawDays = calRes['days'] ?? calRes['records'] ?? calRes['data'];
        setState(() {
          _records = rawDays is List
              ? rawDays
                    .whereType<Map>()
                    .map((m) => m.map((k, v) => MapEntry(k.toString(), v)))
                    .toList()
              : [];
          _loading = false;
        });
      } else {
        setState(() => _loading = false);
      }
    } on ApiException catch (e) {
      setState(() {
        _error = e.message;
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = ref.watch(appStringsProvider);
    final isStaff = ref.watch(authProvider).user?.isTeacherOrStaff ?? false;
    final theme = Theme.of(context);

    return Container(
      color: BrandColors.dashboardCanvas,
      child: Column(
        children: [
          // Date, Section & Refresh Toolbar
          Container(
            padding: const EdgeInsets.fromLTRB(16, 12, 12, 10),
            decoration: const BoxDecoration(
              color: BrandColors.surfaceWhite,
              border: Border(bottom: BorderSide(color: BrandColors.borderLight)),
            ),
            child: Row(
              children: [
                Chip(
                  visualDensity: VisualDensity.compact,
                  avatar: const Icon(
                    Icons.today_rounded,
                    size: 15,
                    color: BrandColors.dashboardGreen,
                  ),
                  label: Text(_selectedDate),
                ),
                const SizedBox(width: 8),
                if (isStaff && _sections.isNotEmpty)
                  Expanded(
                    child: DropdownButtonFormField<String>(
                      initialValue: _selectedSectionId,
                      isDense: true,
                      decoration: InputDecoration(
                        contentPadding: const EdgeInsets.symmetric(
                          horizontal: 10,
                          vertical: 8,
                        ),
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(4),
                        ),
                      ),
                      items: _sections.map((sec) {
                        final id = (sec['id'] ?? '').toString();
                        final name = (sec['name'] ?? sec['title'] ?? 'Section')
                            .toString();
                        return DropdownMenuItem(value: id, child: Text(name));
                      }).toList(),
                      onChanged: (val) {
                        if (val != null) {
                          setState(() => _selectedSectionId = val);
                          _loadSectionRecords(val);
                        }
                      },
                    ),
                  )
                else
                  const Spacer(),
                IconButton(
                  icon: const Icon(
                    Icons.refresh_rounded,
                    color: BrandColors.dashboardGreen,
                  ),
                  onPressed: () => _initLoad(forceRefresh: true),
                ),
              ],
            ),
          ),

          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : _error != null
                ? Center(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(_error!, textAlign: TextAlign.center),
                        const SizedBox(height: 10),
                        FilledButton(
                          onPressed: () => _initLoad(forceRefresh: true),
                          child: Text(s.t('retry')),
                        ),
                      ],
                    ),
                  )
                : _records.isEmpty
                ? Center(child: Text(s.t('no_data')))
                : ListView.separated(
                    padding: const EdgeInsets.all(16),
                    itemCount: _records.length,
                    separatorBuilder: (_, _) => const SizedBox(height: 8),
                    itemBuilder: (context, index) {
                      final rec = _records[index];
                      if (isStaff) {
                        final sid = (rec['studentId'] ?? rec['id'] ?? '')
                            .toString();
                        final name =
                            (rec['studentName'] ??
                                    rec['fullName'] ??
                                    rec['name'] ??
                                    'Student')
                                .toString();
                        final roll = (rec['rollNumber'] ?? '-').toString();
                        final currentStatus =
                            _statusOverrides[sid] ?? 'PRESENT';
                        return Card(
                          child: Padding(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 14,
                              vertical: 10,
                            ),
                            child: Row(
                              children: [
                                CircleAvatar(child: Text(roll)),
                                const SizedBox(width: 12),
                                Expanded(
                                  child: Text(
                                    name,
                                    style: theme.textTheme.titleSmall,
                                  ),
                                ),
                                SegmentedButton<String>(
                                  showSelectedIcon: false,
                                  segments: const [
                                    ButtonSegment(value: 'PRESENT', label: Text('P')),
                                    ButtonSegment(value: 'ABSENT', label: Text('A')),
                                    ButtonSegment(value: 'LATE', label: Text('L')),
                                  ],
                                  selected: {currentStatus},
                                  onSelectionChanged: (set) {
                                    setState(
                                      () => _statusOverrides[sid] = set.first,
                                    );
                                  },
                                ),
                              ],
                            ),
                          ),
                        );
                      }

                      // Portal student/guardian day record
                      final date = DhakaTime.formatDate(
                        rec['date']?.toString(),
                        bangla: s.isBn,
                      );
                      final status = (rec['status'] ?? '-')
                          .toString()
                          .toUpperCase();
                      final isPresent = status == 'PRESENT';
                      return Card(
                        child: ListTile(
                          leading: Icon(
                            isPresent
                                ? Icons.check_circle_rounded
                                : Icons.cancel_rounded,
                            color: isPresent ? Colors.green : Colors.red,
                          ),
                          title: Text(date),
                          trailing: Chip(label: Text(status)),
                        ),
                      );
                    },
                  ),
          ),

          if (isStaff && _records.isNotEmpty)
            SafeArea(
              top: false,
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: FilledButton.icon(
                  onPressed: _saving ? null : _saveBulkAttendance,
                  style: FilledButton.styleFrom(
                    minimumSize: const Size.fromHeight(50),
                  ),
                  icon: _saving
                      ? const SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        )
                      : const Icon(Icons.save_rounded),
                  label: Text(s.t('save_attendance')),
                ),
              ),
            ),
        ],
      ),
    );
  }
}
