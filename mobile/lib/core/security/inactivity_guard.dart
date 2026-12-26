import 'dart:async';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../features/auth/auth_state.dart';
import '../config/app_config.dart';
import '../l10n/app_strings.dart';

/// Enforces the 15-minute inactivity timeout mandated by platform security rules.
///
/// Tracks user touch/pointer interactions AND background/resume timestamps so
/// unattended devices lock out even while backgrounded.
class InactivityGuard extends ConsumerStatefulWidget {
  const InactivityGuard({super.key, required this.child});

  final Widget child;

  @override
  ConsumerState<InactivityGuard> createState() => _InactivityGuardState();
}

class _InactivityGuardState extends ConsumerState<InactivityGuard>
    with WidgetsBindingObserver {
  Timer? _timer;
  DateTime _lastInteraction = DateTime.now();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _resetTimer();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _timer?.cancel();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      final elapsed = DateTime.now().difference(_lastInteraction);
      if (elapsed >= AppConfig.inactivityTimeout) {
        _triggerTimeoutLogout();
      } else {
        _resetTimer();
      }
    }
  }

  void _recordInteraction() {
    _lastInteraction = DateTime.now();
    _resetTimer();
  }

  void _resetTimer() {
    _timer?.cancel();
    _timer = Timer(AppConfig.inactivityTimeout, _triggerTimeoutLogout);
  }

  void _triggerTimeoutLogout() {
    final auth = ref.read(authProvider);
    if (!auth.isAuthenticated) return;
    final notice = ref.read(appStringsProvider).t('inactivity_locked');
    ref.read(authProvider.notifier).logout(notice: notice);
  }

  @override
  Widget build(BuildContext context) {
    return Listener(
      behavior: HitTestBehavior.translucent,
      onPointerDown: (_) => _recordInteraction(),
      onPointerMove: (_) => _recordInteraction(),
      child: widget.child,
    );
  }
}
